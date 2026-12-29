const crypto = require("node:crypto");
const { ApiUnavailableError, ApiAuthError, ApiClientError } = require("./api-client.cjs");
const { parseBulkAccountRows, resolveStatusFromNote, normalizeBulkProduct } = require("./bulk-parser.cjs");

function nowSql() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function todaySql() {
  return nowSql().slice(0, 10);
}

function normalizeStatus(status) {
  return String(status || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function resolveAkunStatus(kategori, maxUser, status) {
  const manual = new Set(["deactived", "tidak_preimum", "lainnya", "ban", "verif", "terjual"]);
  const normStatus = normalizeStatus(status);
  const normKat = String(kategori || "").trim().toLowerCase();

  if (manual.has(normStatus)) return normStatus;
  if (normKat === "done") return "terjual";

  const m = Math.max(0, Number(maxUser || 0));
  if (normKat === "private") return m >= 1 ? "terjual" : "aktif";
  if (normKat === "sharing") return m >= 4 ? "terjual" : "aktif";
  return "aktif";
}

function normalizeDate(value) {
  const v = String(value || "").trim();
  if (!v) return null;
  const dmy = v.match(/^(\d{2})[\/-](\d{2})[\/-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  return null;
}

function parseAccountLine(line) {
  const trimmed = String(line || "").trim();
  if (!trimmed) return { username: "", password: "", note: "" };

  let parts;
  if (trimmed.includes("|")) {
    parts = trimmed.split("|");
  } else if (trimmed.includes("\t")) {
    parts = trimmed.split(/\t+/);
  } else if (trimmed.includes(":") && /^\S+@\S+:\S+/.test(trimmed)) {
    parts = trimmed.split(":");
  } else {
    parts = trimmed.split(/\s+/);
  }

  return {
    username: String(parts[0] ?? "").trim(),
    password: String(parts[1] ?? "").trim(),
    note: parts.slice(2).join(" ").trim(),
  };
}

function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(String(password), String(salt), 10000, 32, "sha256").toString("hex");
}

function productLimit(namaAkun, kategori) {
  const product = String(namaAkun || "").trim().toUpperCase();
  const isSingle = ["SPOTIFY", "APPLE MUSIC", "GEMINI", "ADOBE"].includes(product) || /^ZOOM(?:\s|$)/.test(product);
  if (product === "ADOBE") return { limit: 2, isSingleUse: true };
  if (isSingle) return { limit: 1, isSingleUse: true };
  return { limit: String(kategori || "").toLowerCase() === "private" ? 1 : 4, isSingleUse: false };
}

class SyncEngine {
  constructor({ db, api, backupDir, onStatusChange = null, autoPullIntervalMs = 30000, credentialVault = null }) {
    this.db = db;
    this.api = api;
    this.backupDir = backupDir;
    this.onStatusChange = onStatusChange;
    this.autoPullIntervalMs = Math.max(5000, Number(autoPullIntervalMs) || 30000);
    this.credentialVault = credentialVault;
    this.mode = "online";
    this.serverOnline = true;
    this.isSyncing = false;
    this.lastError = null;
    this.memoryCredential = null;
    this.lastAutoPullAt = 0;
  }

  emitStatus() {
    if (typeof this.onStatusChange === "function") {
      this.onStatusChange(this.getStatus());
    }
  }

  getPendingQueue() {
    return this.db.queryAll("SELECT * FROM sync_queue ORDER BY id ASC");
  }

  getStatus() {
    const pendingRow = this.db.queryOne(
      "SELECT COUNT(*) AS cnt FROM sync_queue WHERE status IN ('pending', 'error')",
    );
    const akunCountRow = this.db.queryOne("SELECT COUNT(*) AS cnt FROM akun");
    return {
      mode: this.mode,
      serverOnline: this.serverOnline,
      serverUrl: this.api.getServerUrl(),
      pendingCount: Number(pendingRow?.cnt ?? 0),
      localAkunCount: Number(akunCountRow?.cnt ?? 0),
      lastSyncAt: this.db.getMeta("last_sync_at"),
      lastBackupAt: this.db.getMeta("last_backup_at"),
      lastError: this.lastError,
      isSyncing: this.isSyncing,
      syncProgress: this.syncProgress || null,
    };
  }

  setOffline(reason) {
    const changed = this.mode !== "offline" || this.serverOnline !== false || this.lastError !== reason;
    this.mode = "offline";
    this.serverOnline = false;
    this.lastError = reason || "Server web tidak terjangkau";
    if (changed) this.emitStatus();
  }

  setOnline() {
    const changed = this.mode !== "online" || this.serverOnline !== true || this.lastError !== null;
    this.mode = "online";
    this.serverOnline = true;
    this.lastError = null;
    if (changed) this.emitStatus();
  }

  getCachedAuth() {
    try {
      const raw = this.db.getMeta("offline_auth_json");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  saveCachedAuth(user, password = null) {
    const existing = this.getCachedAuth() || {};
    let salt = existing.salt;
    let passwordHash = existing.passwordHash;
    if (password) {
      salt = crypto.randomBytes(16).toString("hex");
      passwordHash = hashPassword(password, salt);
    }
    this.db.setMeta(
      "offline_auth_json",
      JSON.stringify({
        user,
        username: user?.username || existing.username || "",
        salt,
        passwordHash,
        cachedAt: new Date().toISOString(),
      }),
    );
  }

  actorName() {
    const auth = this.getCachedAuth();
    return auth?.user?.nama_user || auth?.user?.username || "desktop-admin";
  }

  async checkHealthAndAutoSync({ forcePull = false } = {}) {
    try {
      try {
        await this.api.request("api/health", { method: "GET", timeoutMs: 5000 });
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 404) {
          // Older backend without /api/health — fallback check via /api/me
          try {
            await this.api.request("api/me", { method: "GET", timeoutMs: 5000 });
          } catch (meErr) {
            if (meErr instanceof ApiAuthError) {
              await this.ensureAuthenticatedOnline().catch(() => false);
            } else {
              throw meErr;
            }
          }
        } else {
          throw err;
        }
      }

      const wasOffline = !this.serverOnline;
      this.setOnline();

      const pending = this.db.queryOne(
        "SELECT COUNT(*) AS cnt FROM sync_queue WHERE status = 'pending'",
      );
      const localCount = this.db.queryOne("SELECT COUNT(*) AS cnt FROM akun");
      const lastSyncAt = this.db.getMeta("last_sync_at");
      const lastSyncMs = lastSyncAt ? Date.parse(lastSyncAt) || 0 : 0;
      const latestPullMs = Math.max(this.lastAutoPullAt || 0, lastSyncMs);
      const pullDue = Date.now() - latestPullMs >= this.autoPullIntervalMs;

      if (
        forcePull ||
        Number(pending?.cnt ?? 0) > 0 ||
        wasOffline ||
        Number(localCount?.cnt ?? 0) === 0 ||
        !lastSyncAt ||
        pullDue
      ) {
        await this.syncNow();
      }

      return { online: true, status: this.getStatus() };
    } catch (err) {
      if (err instanceof ApiUnavailableError) {
        this.setOffline(err.message);
        return { online: false, status: this.getStatus() };
      }
      return { online: this.serverOnline, status: this.getStatus() };
    }
  }

  async login(username, password) {
    const cleanUser = String(username || "").trim();
    const cleanPass = String(password || "");
    if (!cleanUser || !cleanPass) {
      throw new ApiClientError("Username dan password wajib diisi", 422);
    }

    this.memoryCredential = { username: cleanUser, password: cleanPass };

    try {
      const res = await this.api.request("api/login", {
        method: "POST",
        body: { username: cleanUser, password: cleanPass },
      });
      this.setOnline();
      this.saveCachedAuth(res.user, cleanPass);
      this.saveEncryptedCredential(cleanUser, cleanPass);
      // Sync initial batch/snapshot without blocking indefinitely if server has thousands of rows
      this.syncNow().catch(() => undefined);
      return {
        status: "success",
        message: res.message || "Login berhasil",
        user: res.user,
        mode: "online",
      };
    } catch (err) {
      if (!(err instanceof ApiUnavailableError)) {
        throw err;
      }

      this.setOffline(err.message);
      const cached = this.getCachedAuth();
      if (
        cached &&
        cached.user &&
        cached.salt &&
        cached.passwordHash &&
        String(cached.username).toLowerCase() === cleanUser.toLowerCase() &&
        hashPassword(cleanPass, cached.salt) === cached.passwordHash
      ) {
        return {
          status: "success",
          message: "Login Mode Offline (memakai backup lokal)",
          user: cached.user,
          mode: "offline",
          offlineLogin: true,
        };
      }

      throw new Error(
        "Web sedang tidak dapat diakses dan belum ada cache login untuk akun ini di PC. Pastikan minimal pernah login sekali saat online.",
      );
    }
  }

  async me() {
    try {
      const res = await this.api.request("api/me", { method: "GET" });
      this.setOnline();
      if (res.user) {
        this.saveCachedAuth(res.user);
      }
      return {
        status: "success",
        authenticated: Boolean(res.user),
        user: res.user,
        mode: "online",
      };
    } catch (err) {
      if (err instanceof ApiAuthError) {
        // Attempt transparent re-login if we hold session credential in memory or DPAPI vault
        const storedCred = this.getStoredCredential();
        if (storedCred) {
          try {
            const relogin = await this.login(storedCred.username, storedCred.password);
            return {
              status: "success",
              authenticated: true,
              user: relogin.user,
              mode: "online",
            };
          } catch {
            // Fall through to unauthenticated
          }
        }
        return { status: "error", authenticated: false, user: null, mode: "online" };
      }

      if (err instanceof ApiUnavailableError) {
        this.setOffline(err.message);
        const cached = this.getCachedAuth();
        if (cached?.user) {
          return {
            status: "success",
            authenticated: true,
            user: cached.user,
            mode: "offline",
          };
        }
        return { status: "error", authenticated: false, user: null, mode: "offline" };
      }

      throw err;
    }
  }

  async logout() {
    this.memoryCredential = null;
    this.clearEncryptedCredential();
    try {
      await this.api.request("api/logout", { method: "POST", body: {} });
    } catch {
      // Ignore network errors on logout
    }
    this.api.clearCookies();
    return { status: "success", message: "Logout berhasil" };
  }

  saveEncryptedCredential(username, password) {
    if (!this.credentialVault || typeof this.credentialVault.encrypt !== "function") return;
    try {
      const cipher = this.credentialVault.encrypt(JSON.stringify({ username, password }));
      if (cipher) this.db.setMeta("encrypted_auth_json", cipher);
    } catch {
      // Ignore if OS keyring unavailable
    }
  }

  clearEncryptedCredential() {
    try {
      this.db.setMeta("encrypted_auth_json", "");
    } catch {
      // Ignore
    }
  }

  getStoredCredential() {
    if (this.memoryCredential) return this.memoryCredential;
    if (!this.credentialVault || typeof this.credentialVault.decrypt !== "function") return null;
    try {
      const cipher = this.db.getMeta("encrypted_auth_json");
      if (!cipher) return null;
      const plain = this.credentialVault.decrypt(cipher);
      const parsed = plain ? JSON.parse(plain) : null;
      if (parsed && parsed.username && parsed.password) {
        this.memoryCredential = parsed;
        return parsed;
      }
    } catch {
      // Ignore decryption errors
    }
    return null;
  }

  async ensureAuthenticatedOnline() {
    const cred = this.getStoredCredential();
    if (cred) {
      await this.api.request("api/login", {
        method: "POST",
        body: cred,
      });
      return true;
    }
    return false;
  }

  async syncNow() {
    if (this.activeSyncPromise) {
      return this.activeSyncPromise;
    }

    this.isSyncing = true;
    this.syncProgress = "Menghubungkan ke server...";
    this.emitStatus();

    this.activeSyncPromise = (async () => {
      try {
        const flushResult = await this.flushSyncQueue();
        const pullResult = await this.pullSnapshot();
        this.setOnline();
        this.db.createAutoBackup(this.backupDir);
        this.syncProgress = null;
        this.emitStatus();
        return {
          status: "success",
          flushResult,
          pullResult,
          syncStatus: this.getStatus(),
        };
      } catch (err) {
        this.syncProgress = null;
        if (err instanceof ApiUnavailableError) {
          this.setOffline(err.message);
        } else {
          this.lastError = err.message;
          this.emitStatus();
        }
        throw err;
      } finally {
        this.isSyncing = false;
        this.syncProgress = null;
        this.activeSyncPromise = null;
        this.emitStatus();
      }
    })();

    return this.activeSyncPromise;
  }

  async flushSyncQueue() {
    const items = this.db.queryAll(
      "SELECT * FROM sync_queue WHERE status = 'pending' ORDER BY id ASC",
    );

    if (items.length === 0) {
      return { flushed: 0, errors: 0 };
    }

    let flushed = 0;
    let errors = 0;

    for (const item of items) {
      let payload;
      try {
        payload = JSON.parse(item.payload_json || "{}");
      } catch {
        payload = {};
      }

      try {
        await this.processQueueItem(item, payload);
        this.db.execute("DELETE FROM sync_queue WHERE id = ?", [item.id]);
        flushed++;
      } catch (err) {
        if (err instanceof ApiAuthError) {
          const reauthed = await this.ensureAuthenticatedOnline().catch(() => false);
          if (reauthed) {
            try {
              await this.processQueueItem(item, payload);
              this.db.execute("DELETE FROM sync_queue WHERE id = ?", [item.id]);
              flushed++;
              continue;
            } catch (retryErr) {
              err = retryErr;
            }
          }
        }

        if (err instanceof ApiUnavailableError) {
          throw err;
        }

        // Non-retryable client error (e.g. 404 on delete or 409 duplicate username)
        if (err instanceof ApiClientError && err.status === 404 && item.action === "delete") {
          this.db.execute("DELETE FROM sync_queue WHERE id = ?", [item.id]);
          flushed++;
          continue;
        }

        this.db.execute(
          "UPDATE sync_queue SET status = 'error', attempts = attempts + 1, last_error = ? WHERE id = ?",
          [err.message || "Gagal sinkronisasi", item.id],
        );
        errors++;
      }
    }

    return { flushed, errors };
  }

  resolveAkunServerId(item, payload) {
    if (item.server_id) return Number(item.server_id);
    if (payload.id_akun) return Number(payload.id_akun);
    if (item.local_id) {
      const row = this.db.queryOne("SELECT id_akun FROM akun WHERE local_id = ?", [item.local_id]);
      if (row?.id_akun) return Number(row.id_akun);
    }
    return null;
  }

  resolveNoteServerId(item, payload) {
    if (item.server_id) return Number(item.server_id);
    if (payload.id) return Number(payload.id);
    if (item.local_id) {
      const row = this.db.queryOne("SELECT id FROM notes WHERE local_id = ?", [item.local_id]);
      if (row?.id) return Number(row.id);
    }
    return null;
  }

  async processQueueItem(item, payload) {
    if (item.entity === "akun") {
      if (item.action === "create") {
        const res = await this.api.request("api/akun", { method: "POST", body: payload });
        const created = res.data;
        if (created?.id_akun && item.local_id) {
          this.db.execute(
            "UPDATE akun SET id_akun = ?, is_dirty = 0 WHERE local_id = ?",
            [Number(created.id_akun), item.local_id],
          );
        }
        return;
      }

      if (item.action === "update") {
        const serverId = this.resolveAkunServerId(item, payload);
        if (!serverId) throw new ApiClientError("ID akun server belum tersedia", 422);
        await this.api.request(`api/akun/${serverId}`, { method: "PUT", body: payload });
        this.db.execute("UPDATE akun SET is_dirty = 0 WHERE id_akun = ?", [serverId]);
        return;
      }

      if (item.action === "delete") {
        const serverId = this.resolveAkunServerId(item, payload);
        if (!serverId) return;
        await this.api.request(`api/akun/${serverId}`, { method: "DELETE" });
        return;
      }

      if (item.action === "tambah_max_user") {
        const serverId = this.resolveAkunServerId(item, payload);
        if (!serverId) throw new ApiClientError("ID akun server belum tersedia", 422);
        await this.api.request(`api/akun/${serverId}/tambah-max-user`, { method: "POST", body: {} });
        this.db.execute("UPDATE akun SET is_dirty = 0 WHERE id_akun = ?", [serverId]);
        return;
      }

      if (item.action === "bulk_create") {
        await this.api.request("api/akun/bulk", { method: "POST", body: payload });
        return;
      }

      if (item.action === "bulk_update") {
        await this.api.request("api/akun/bulk", { method: "PATCH", body: payload });
        return;
      }

      if (item.action === "bulk_delete") {
        await this.api.request("api/akun/bulk-delete", { method: "POST", body: payload });
      }
      return;
    }

    if (item.entity === "notes") {
      if (item.action === "create") {
        const res = await this.api.request("api/notes", { method: "POST", body: payload });
        const created = res.data;
        if (created?.id && item.local_id) {
          this.db.execute(
            "UPDATE notes SET id = ?, is_dirty = 0 WHERE local_id = ?",
            [Number(created.id), item.local_id],
          );
        }
        return;
      }

      if (item.action === "update") {
        const serverId = this.resolveNoteServerId(item, payload);
        if (!serverId) throw new ApiClientError("ID catatan server belum tersedia", 422);
        await this.api.request(`api/notes/${serverId}`, { method: "PUT", body: payload });
        this.db.execute("UPDATE notes SET is_dirty = 0 WHERE id = ?", [serverId]);
        return;
      }

      if (item.action === "delete") {
        const serverId = this.resolveNoteServerId(item, payload);
        if (!serverId) return;
        await this.api.request(`api/notes/${serverId}`, { method: "DELETE" });
      }
      return;
    }

    if (item.entity === "jenis_akun") {
      if (item.action === "create") {
        await this.api.request("api/jenis-akun", { method: "POST", body: payload });
        return;
      }
      if (item.action === "delete" && item.server_id) {
        await this.api.request(`api/jenis-akun/${item.server_id}`, { method: "DELETE" });
      }
      return;
    }

    if (item.entity === "bin" && item.action === "restore" && item.server_id) {
      await this.api.request(`api/bin/${item.server_id}/pulihkan`, { method: "POST", body: {} });
      return;
    }

    if (item.entity === "kepegawaian" && item.action === "save_absensi") {
      await this.api.request("api/kepegawaian", { method: "POST", body: payload });
    }
  }

  upsertAkunRows(rows) {
    if (!Array.isArray(rows) || rows.length === 0) return;
    this.db.transaction(() => {
      const dirtyRows = this.db.queryAll("SELECT id_akun FROM akun WHERE is_dirty = 1 AND id_akun IS NOT NULL");
      const dirtyIds = new Set(dirtyRows.map((r) => Number(r.id_akun)));
      for (const a of rows) {
        const idAkun = Number(a.id_akun);
        if (!idAkun || dirtyIds.has(idAkun)) continue;
        this.db.execute(
          `INSERT OR REPLACE INTO akun (
            id_akun, local_id, nama_akun, durasi_zoom, jenis_akun_id, kategori, status,
            username, password, two_fa, website, password_akses, note, max_user,
            expired_password, created_by, last_edited_by, last_edited_at, is_dirty
          ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
          [
            idAkun,
            a.nama_akun || "",
            a.durasi_zoom ?? null,
            a.jenis_akun_id ? Number(a.jenis_akun_id) : null,
            a.kategori || "belum_terjual",
            a.status || "aktif",
            a.username || "",
            a.password || "",
            a.two_fa ?? null,
            a.website ?? "",
            a.password_akses ?? null,
            a.note ?? "",
            Number(a.max_user ?? 0),
            a.expired_password ?? null,
            a.created_by ?? null,
            a.last_edited_by ?? null,
            a.last_edited_at ?? null,
          ],
          { skipPersist: true },
        );
      }
    });
  }

  async fetchSnapshotFallback() {
    const limit = 200;
    const concurrency = 4;
    let offset = 0;
    let totalFetched = 0;
    const seenIds = new Set();
    let keepGoing = true;
    let anyFailed = false;

    while (keepGoing) {
      const batchOffsets = Array.from({ length: concurrency }, (_, i) => offset + i * limit);
      const pages = await Promise.all(
        batchOffsets.map((off) =>
          this.api
            .request(`api/akun?limit=${limit}&offset=${off}`, { method: "GET", timeoutMs: 12000 })
            .catch((err) => {
              if (off === 0) throw err;
              return { data: [], _failed: true };
            }),
        ),
      );

      const batchRows = [];
      for (const page of pages) {
        if (page._failed) {
          anyFailed = true;
          keepGoing = false;
          break;
        }
        const rows = page.data || [];
        for (const r of rows) {
          const id = Number(r.id_akun);
          if (!seenIds.has(id)) {
            seenIds.add(id);
            batchRows.push(r);
          }
        }
        if (rows.length < limit) {
          keepGoing = false;
        }
      }

      if (batchRows.length > 0) {
        this.upsertAkunRows(batchRows);
        totalFetched += batchRows.length;
        this.syncProgress = `Menarik data akun: ${totalFetched} akun...`;
        this.emitStatus();
      } else {
        keepGoing = false;
      }

      offset += concurrency * limit;
    }

    if (!anyFailed && seenIds.size > 0) {
      this.db.transaction(() => {
        const localRows = this.db.queryAll("SELECT row_uid, id_akun FROM akun WHERE is_dirty = 0 AND id_akun IS NOT NULL");
        for (const lr of localRows) {
          if (!seenIds.has(Number(lr.id_akun))) {
            this.db.execute("DELETE FROM akun WHERE row_uid = ?", [lr.row_uid], { skipPersist: true });
          }
        }
      });
    }

    const [notesRes, actRes, kepRes, jenisRes] = await Promise.all([
      this.api.request("api/notes", { method: "GET" }).catch(() => ({ data: [] })),
      this.api.request("api/activity", { method: "GET" }).catch(() => ({ data: [] })),
      this.api.request("api/kepegawaian", { method: "GET" }).catch(() => ({ pegawai: [], absensi: [] })),
      this.api.request("api/jenis-akun", { method: "GET" }).catch(() => null),
    ]);

    return {
      _incrementalAkunSaved: true,
      akunCount: totalFetched,
      akun: [],
      jenis_akun: jenisRes && Array.isArray(jenisRes.data) ? jenisRes.data : null,
      akun_bin: [],
      notes: notesRes.data || [],
      activity: actRes.data || [],
      kepegawaian: kepRes,
      synced_at: nowSql(),
    };
  }

  async pullSnapshot() {
    let snapshot;
    try {
      snapshot = await this.api.request("api/sync/snapshot", { method: "GET", timeoutMs: 20000 });
    } catch (err) {
      if (err instanceof ApiAuthError) {
        const reauthed = await this.ensureAuthenticatedOnline().catch(() => false);
        if (reauthed) {
          return this.pullSnapshot();
        }
        throw err;
      }
      if (err instanceof ApiClientError && err.status === 404) {
        try {
          snapshot = await this.fetchSnapshotFallback();
        } catch (fallbackErr) {
          if (fallbackErr instanceof ApiAuthError) {
            const reauthed = await this.ensureAuthenticatedOnline().catch(() => false);
            if (reauthed) {
              return this.pullSnapshot();
            }
          }
          throw fallbackErr;
        }
      } else {
        throw err;
      }
    }

    this.applySnapshotToLocalDb(snapshot);
    const nowIso = new Date().toISOString();
    this.lastAutoPullAt = Date.now();
    this.db.setMeta("last_sync_at", nowIso);
    return {
      akunCount: snapshot._incrementalAkunSaved ? snapshot.akunCount : (snapshot.akun || []).length,
      notesCount: (snapshot.notes || []).length,
      syncedAt: snapshot.synced_at || nowSql(),
    };
  }

  applySnapshotToLocalDb(snapshot) {
    this.db.transaction(() => {
      if (!snapshot._incrementalAkunSaved) {
        // Keep locally created/dirty items that still have pending sync_queue items
        const dirtyAkunRows = this.db.queryAll("SELECT * FROM akun WHERE is_dirty = 1");
        const dirtyServerIds = new Set(dirtyAkunRows.filter((r) => r.id_akun).map((r) => Number(r.id_akun)));

        this.db.execute("DELETE FROM akun WHERE is_dirty = 0", [], { skipPersist: true });
        for (const a of snapshot.akun || []) {
          const idAkun = Number(a.id_akun);
          if (dirtyServerIds.has(idAkun)) continue;
          this.db.execute(
            `INSERT OR REPLACE INTO akun (
              id_akun, local_id, nama_akun, durasi_zoom, jenis_akun_id, kategori, status,
              username, password, two_fa, website, password_akses, note, max_user,
              expired_password, created_by, last_edited_by, last_edited_at, is_dirty
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
            [
              idAkun,
              null,
              a.nama_akun || "",
              a.durasi_zoom ?? null,
              a.jenis_akun_id ? Number(a.jenis_akun_id) : null,
              a.kategori || "belum_terjual",
              a.status || "aktif",
              a.username || "",
              a.password || "",
              a.two_fa ?? null,
              a.website ?? "",
              a.password_akses ?? null,
              a.note ?? "",
              Number(a.max_user ?? 0),
              a.expired_password ?? null,
              a.created_by ?? null,
              a.last_edited_by ?? null,
              a.last_edited_at ?? null,
            ],
            { skipPersist: true },
          );
        }
      }

      if (Array.isArray(snapshot.jenis_akun) && snapshot.jenis_akun.length > 0) {
        this.db.execute("DELETE FROM jenis_akun WHERE is_dirty = 0", [], { skipPersist: true });
        for (const j of snapshot.jenis_akun) {
          this.db.execute(
            `INSERT OR REPLACE INTO jenis_akun (
              id_jenis_akun, local_id, nama_akun, slug, website_resmi, status, created_at, is_dirty
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
            [
              Number(j.id_jenis_akun),
              null,
              j.nama_akun || "",
              j.slug || "",
              j.website_resmi ?? null,
              j.status || "aktif",
              j.created_at ?? null,
            ],
            { skipPersist: true },
          );
        }
        this.db.setMeta("jenis_akun_seeded", "1");
      } else {
        this.ensureDefaultAccountTypesLocal(true);
      }

      if (Array.isArray(snapshot.akun_bin)) {
        this.db.execute("DELETE FROM akun_bin", [], { skipPersist: true });
        for (const b of snapshot.akun_bin) {
          this.db.execute(
            `INSERT INTO akun_bin (id, original_id, nama_akun, username, account_data, sold_at, binned_at, purge_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              Number(b.id),
              b.original_id ? Number(b.original_id) : null,
              b.nama_akun || "",
              b.username ?? null,
              b.account_data || "{}",
              b.sold_at ?? null,
              b.binned_at || nowSql(),
              b.purge_at || nowSql(),
            ],
            { skipPersist: true },
          );
        }
      }

      if (Array.isArray(snapshot.notes)) {
        const dirtyNotes = this.db.queryAll("SELECT id FROM notes WHERE is_dirty = 1 AND id IS NOT NULL");
        const dirtyNoteIds = new Set(dirtyNotes.map((n) => Number(n.id)));
        this.db.execute("DELETE FROM notes WHERE is_dirty = 0", [], { skipPersist: true });
        for (const n of snapshot.notes) {
          const nid = Number(n.id);
          if (dirtyNoteIds.has(nid)) continue;
          this.db.execute(
            "INSERT OR REPLACE INTO notes (id, local_id, title, content, is_dirty) VALUES (?, NULL, ?, ?, 0)",
            [nid, n.title || "", n.content || ""],
            { skipPersist: true },
          );
        }
      }

      if (Array.isArray(snapshot.activity)) {
        this.db.execute("DELETE FROM activity_log", [], { skipPersist: true });
        for (const act of snapshot.activity) {
          this.db.execute(
            `INSERT OR REPLACE INTO activity_log (
              id, akun_id, akun_nama_snapshot, akun_username_snapshot,
              akun_username_before, akun_username_after, akun_before_snapshot, akun_after_snapshot,
              action, changed_by, changed_by_name, nama_akun, akun_username, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              Number(act.id),
              act.akun_id ? Number(act.akun_id) : null,
              act.akun_nama_snapshot ?? null,
              act.akun_username_snapshot ?? null,
              act.akun_username_before ?? null,
              act.akun_username_after ?? null,
              act.akun_before_snapshot ?? null,
              act.akun_after_snapshot ?? null,
              act.action || "",
              act.changed_by ?? null,
              act.changed_by_name ?? null,
              act.nama_akun ?? null,
              act.akun_username ?? null,
              act.created_at || nowSql(),
            ],
            { skipPersist: true },
          );
        }
      }

      if (snapshot.kepegawaian) {
        const pegawai = snapshot.kepegawaian.pegawai || [];
        const absensi = snapshot.kepegawaian.absensi || [];
        this.db.execute("DELETE FROM pegawai", [], { skipPersist: true });
        for (const p of pegawai) {
          this.db.execute(
            "INSERT INTO pegawai (id_user, username, nama_user, tipe_user, no_wa) VALUES (?, ?, ?, ?, ?)",
            [Number(p.id_user), p.username || "", p.nama_user ?? p.username ?? "", p.tipe_user || "user", p.no_wa ?? null],
            { skipPersist: true },
          );
        }
        this.db.execute("DELETE FROM absensi", [], { skipPersist: true });
        for (const ab of absensi) {
          this.db.execute(
            "INSERT OR REPLACE INTO absensi (server_id, id_user, tanggal, status, created_at) VALUES (?, ?, ?, ?, ?)",
            [ab.id ? Number(ab.id) : null, Number(ab.id_user), ab.tanggal || "", ab.status || "masuk", ab.created_at ?? null],
            { skipPersist: true },
          );
        }
      }
    });
  }

  enqueue(entity, action, { localId = null, serverId = null, payload = {} }) {
    this.db.execute(
      `INSERT INTO sync_queue (entity, action, local_id, server_id, payload_json, status, attempts, created_at)
       VALUES (?, ?, ?, ?, ?, 'pending', 0, ?)`,
      [entity, action, localId, serverId, JSON.stringify(payload), nowSql()],
    );
    this.emitStatus();
  }

  retryErroredQueue() {
    this.db.execute("UPDATE sync_queue SET status = 'pending' WHERE status = 'error'");
    this.emitStatus();
    return this.syncNow();
  }

  discardQueueItem(queueId) {
    this.db.execute("DELETE FROM sync_queue WHERE id = ?", [Number(queueId)]);
    this.emitStatus();
    return this.getPendingQueue();
  }

  // =========================================================================
  // LOCAL READS (Always fast & works both online & offline)
  // =========================================================================

  getDashboardLocal() {
    const all = this.db.queryAll("SELECT * FROM akun ORDER BY COALESCE(id_akun, 0) DESC, row_uid DESC");
    const stats = {
      total_akun: all.length,
      verif: 0,
      aktif: 0,
      deactived: 0,
      tidak_preimum: 0,
      lainnya: 0,
      ban: 0,
      terjual: 0,
      belum_terjual: 0,
      available: 0,
    };

    const available = [];
    const problemSet = new Set(["deactived", "tidak_preimum", "lainnya", "ban", "verif"]);
    const statusProblem = [];
    const expiringAccounts = [];
    const expiredAccounts = [];
    const almostExpired = [];
    const today = todaySql();

    for (const row of all) {
      const st = normalizeStatus(row.status);
      if (st in stats) stats[st]++;
      if (row.kategori === "belum_terjual") stats.belum_terjual++;

      const maxU = Number(row.max_user ?? 0);
      const isAvail =
        st === "aktif" &&
        ((row.kategori === "sharing" && maxU < 4) ||
          (row.kategori === "private" && maxU < 1) ||
          row.kategori === "belum_terjual");
      if (isAvail) {
        stats.available++;
        available.push(row);
      }

      if (problemSet.has(st)) {
        statusProblem.push(row);
      }

      if (row.expired_password && /^\d{4}-\d{2}-\d{2}$/.test(row.expired_password) && row.expired_password <= today) {
        expiringAccounts.push(row);
        if (row.expired_password < today) {
          expiredAccounts.push(row);
        } else {
          almostExpired.push(row);
        }
      }
    }

    available.sort((a, b) => Number(a.id_akun || 0) - Number(b.id_akun || 0));
    expiringAccounts.sort((a, b) => String(a.expired_password).localeCompare(String(b.expired_password)));

    return {
      status: "success",
      mode: this.mode,
      stats,
      available_accounts: available,
      notifications: {
        expiring_accounts: expiringAccounts,
        expired_accounts: expiredAccounts,
        almost_expired: almostExpired,
        status_problem: statusProblem,
        notif_count: expiringAccounts.length + statusProblem.length,
      },
    };
  }

  listAkunLocal({ q = "", status = "", kategori = "", produk = "" } = {}) {
    let rows = this.db.queryAll("SELECT * FROM akun ORDER BY COALESCE(id_akun, 0) DESC, row_uid DESC");
    const kw = String(q || "").trim().toLowerCase();
    const st = String(status || "").trim().toLowerCase();
    const kat = String(kategori || "").trim().toLowerCase();
    const prod = String(produk || "").trim().toUpperCase();

    if (kw) {
      rows = rows.filter((r) =>
        [r.nama_akun, r.username, r.password, r.kategori, r.status, r.website, r.note, r.expired_password, r.two_fa]
          .some((field) => String(field || "").toLowerCase().includes(kw)),
      );
    }
    if (st) {
      rows = rows.filter((r) => normalizeStatus(r.status) === normalizeStatus(st));
    }
    if (kat) {
      rows = rows.filter((r) => String(r.kategori || "").toLowerCase() === kat);
    }
    if (prod) {
      if (prod === "ZOOM") {
        rows = rows.filter((r) => String(r.nama_akun || "").trim().toUpperCase().startsWith("ZOOM"));
      } else {
        rows = rows.filter((r) => String(r.nama_akun || "").trim().toUpperCase() === prod);
      }
    }

    return { status: "success", mode: this.mode, data: rows };
  }

  ensureDefaultAccountTypesLocal(skipPersist = false) {
    const countRow = this.db.queryOne("SELECT COUNT(*) AS cnt FROM jenis_akun");
    if (Number(countRow?.cnt || 0) > 0) return;
    if (this.db.getMeta("jenis_akun_seeded") === "1") return;

    const defaults = ["SPOTIFY", "APPLE MUSIC", "GEMINI", "ZOOM", "ADOBE"];
    const now = nowSql();
    for (const name of defaults) {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      this.db.execute(
        `INSERT INTO jenis_akun (id_jenis_akun, local_id, nama_akun, slug, website_resmi, status, created_at, is_dirty)
         VALUES (NULL, ?, ?, ?, NULL, 'aktif', ?, 0)`,
        [`default-jenis-${slug}`, name, slug, now],
        { skipPersist },
      );
    }
    this.db.setMeta("jenis_akun_seeded", "1");
  }

  listJenisAkunLocal() {
    this.ensureDefaultAccountTypesLocal();
    const rows = this.db.queryAll("SELECT * FROM jenis_akun ORDER BY nama_akun ASC");
    return { status: "success", mode: this.mode, data: rows };
  }

  listBinLocal() {
    const rows = this.db.queryAll("SELECT * FROM akun_bin ORDER BY binned_at DESC");
    return { status: "success", mode: this.mode, data: rows };
  }

  listNotesLocal() {
    const rows = this.db.queryAll("SELECT * FROM notes ORDER BY COALESCE(id, 0) DESC, row_uid DESC");
    return { status: "success", mode: this.mode, data: rows };
  }

  listActivityLocal() {
    const rows = this.db.queryAll("SELECT * FROM activity_log ORDER BY created_at DESC, id DESC LIMIT 200");
    return { status: "success", mode: this.mode, data: rows };
  }

  getKepegawaianLocal(bulan = null) {
    const month = bulan || todaySql().slice(0, 7);
    const pegawai = this.db.queryAll("SELECT * FROM pegawai ORDER BY nama_user ASC");
    const absensi = this.db.queryAll("SELECT * FROM absensi WHERE substr(tanggal, 1, 7) = ?", [month]);
    return { status: "success", mode: this.mode, bulan: month, pegawai, absensi };
  }

  // =========================================================================
  // MUTATIONS (Try online first -> seamless offline fallback + Sync Queue)
  // =========================================================================

  findAkunLocal(idOrLocalId) {
    const num = Number(idOrLocalId);
    if (Number.isFinite(num) && num > 0) {
      const byId = this.db.queryOne("SELECT * FROM akun WHERE id_akun = ?", [num]);
      if (byId) return byId;
    }
    return this.db.queryOne("SELECT * FROM akun WHERE local_id = ? OR row_uid = ?", [String(idOrLocalId), num || -1]);
  }

  async createAkun(payload) {
    const nama_akun = String(payload.nama_akun || "").trim();
    const kategori = String(payload.kategori || "").trim();
    const username = String(payload.username || "").trim();
    const password = String(payload.password || "");

    if (!nama_akun || !kategori || !username || !password) {
      throw new ApiClientError("nama_akun, kategori, username, dan password wajib diisi", 422);
    }

    const dup = this.db.queryOne("SELECT id_akun, local_id FROM akun WHERE username = ?", [username]);
    if (dup) {
      throw new ApiClientError("Username sudah ada, gunakan username lain", 409);
    }

    const max_user = Number(payload.max_user ?? 0);
    const status = resolveAkunStatus(kategori, max_user, payload.status || "aktif");
    const cleanPayload = {
      nama_akun,
      durasi_zoom: payload.durasi_zoom || null,
      kategori,
      status,
      username,
      password,
      two_fa: payload.two_fa || null,
      website: payload.website || "",
      password_akses: payload.password_akses || null,
      note: payload.note || "",
      max_user,
      expired_password: normalizeDate(payload.expired_password),
    };

    try {
      const res = await this.api.request("api/akun", { method: "POST", body: cleanPayload });
      this.setOnline();
      const created = res.data;
      if (created) {
        this.insertOrUpdateAkunLocal(created, 0);
      }
      return { ...res, mode: "online" };
    } catch (err) {
      if (!(err instanceof ApiUnavailableError)) throw err;
      this.setOffline(err.message);

      const localId = `local-akun-${crypto.randomUUID()}`;
      const now = nowSql();
      const actor = this.actorName();
      this.db.execute(
        `INSERT INTO akun (
          id_akun, local_id, nama_akun, durasi_zoom, kategori, status, username, password,
          two_fa, website, password_akses, note, max_user, expired_password,
          created_by, last_edited_by, last_edited_at, is_dirty
        ) VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          localId,
          cleanPayload.nama_akun,
          cleanPayload.durasi_zoom,
          cleanPayload.kategori,
          cleanPayload.status,
          cleanPayload.username,
          cleanPayload.password,
          cleanPayload.two_fa,
          cleanPayload.website,
          cleanPayload.password_akses,
          cleanPayload.note,
          cleanPayload.max_user,
          cleanPayload.expired_password,
          actor,
          actor,
          now,
        ],
      );

      this.enqueue("akun", "create", { localId, payload: cleanPayload });
      const createdLocal = this.db.queryOne("SELECT * FROM akun WHERE local_id = ?", [localId]);
      return {
        status: "success",
        message: "Disimpan di Mode Offline (akan otomatis sinkron ke web saat pulih)",
        data: createdLocal,
        mode: "offline",
      };
    }
  }

  insertOrUpdateAkunLocal(a, isDirty = 0) {
    this.db.execute(
      `INSERT OR REPLACE INTO akun (
        id_akun, local_id, nama_akun, durasi_zoom, jenis_akun_id, kategori, status,
        username, password, two_fa, website, password_akses, note, max_user,
        expired_password, created_by, last_edited_by, last_edited_at, is_dirty
      ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(a.id_akun),
        a.nama_akun || "",
        a.durasi_zoom ?? null,
        a.jenis_akun_id ? Number(a.jenis_akun_id) : null,
        a.kategori || "belum_terjual",
        a.status || "aktif",
        a.username || "",
        a.password || "",
        a.two_fa ?? null,
        a.website ?? "",
        a.password_akses ?? null,
        a.note ?? "",
        Number(a.max_user ?? 0),
        a.expired_password ?? null,
        a.created_by ?? null,
        a.last_edited_by ?? null,
        a.last_edited_at ?? null,
        isDirty,
      ],
    );
  }

  async updateAkun(idOrLocalId, payload) {
    const existing = this.findAkunLocal(idOrLocalId);
    if (!existing) {
      throw new ApiClientError("Akun tidak ditemukan", 404);
    }

    const kategori = payload.kategori ?? existing.kategori;
    const max_user = payload.max_user !== undefined ? Number(payload.max_user) : Number(existing.max_user ?? 0);
    const username = payload.username !== undefined ? String(payload.username).trim() : existing.username;
    const status = resolveAkunStatus(kategori, max_user, payload.status ?? existing.status);

    const dup = this.db.queryOne(
      "SELECT row_uid FROM akun WHERE username = ? AND row_uid != ?",
      [username, existing.row_uid],
    );
    if (dup) {
      throw new ApiClientError("Username sudah ada, gunakan username lain", 409);
    }

    const cleanPayload = {
      nama_akun: payload.nama_akun !== undefined ? String(payload.nama_akun).trim() : existing.nama_akun,
      durasi_zoom: payload.durasi_zoom !== undefined ? payload.durasi_zoom : existing.durasi_zoom,
      kategori,
      status,
      username,
      password: payload.password !== undefined ? String(payload.password) : existing.password,
      two_fa: payload.two_fa !== undefined ? payload.two_fa : existing.two_fa,
      website: payload.website !== undefined ? String(payload.website) : existing.website,
      password_akses: payload.password_akses !== undefined ? payload.password_akses : existing.password_akses,
      note: payload.note !== undefined ? String(payload.note) : existing.note,
      max_user,
      expired_password:
        payload.expired_password !== undefined ? normalizeDate(payload.expired_password) : existing.expired_password,
    };

    if (existing.id_akun) {
      try {
        const res = await this.api.request(`api/akun/${existing.id_akun}`, {
          method: "PUT",
          body: cleanPayload,
        });
        this.setOnline();
        if (res.data) {
          this.insertOrUpdateAkunLocal(res.data, 0);
        }
        return { ...res, mode: "online" };
      } catch (err) {
        if (!(err instanceof ApiUnavailableError)) throw err;
        this.setOffline(err.message);
      }
    }

    this.db.execute(
      `UPDATE akun SET
        nama_akun = ?, durasi_zoom = ?, kategori = ?, status = ?, username = ?, password = ?,
        two_fa = ?, website = ?, password_akses = ?, note = ?, max_user = ?, expired_password = ?,
        last_edited_by = ?, last_edited_at = ?, is_dirty = 1
       WHERE row_uid = ?`,
      [
        cleanPayload.nama_akun,
        cleanPayload.durasi_zoom,
        cleanPayload.kategori,
        cleanPayload.status,
        cleanPayload.username,
        cleanPayload.password,
        cleanPayload.two_fa,
        cleanPayload.website,
        cleanPayload.password_akses,
        cleanPayload.note,
        cleanPayload.max_user,
        cleanPayload.expired_password,
        this.actorName(),
        nowSql(),
        existing.row_uid,
      ],
    );

    this.enqueue("akun", "update", {
      localId: existing.local_id,
      serverId: existing.id_akun ? Number(existing.id_akun) : null,
      payload: cleanPayload,
    });

    const updated = this.db.queryOne("SELECT * FROM akun WHERE row_uid = ?", [existing.row_uid]);
    return {
      status: "success",
      message: "Perubahan disimpan di Mode Offline (menunggu sinkron ke web)",
      data: updated,
      mode: "offline",
    };
  }

  async deleteAkun(idOrLocalId) {
    const existing = this.findAkunLocal(idOrLocalId);
    if (!existing) {
      throw new ApiClientError("Akun tidak ditemukan", 404);
    }

    if (existing.id_akun) {
      try {
        const res = await this.api.request(`api/akun/${existing.id_akun}`, { method: "DELETE" });
        this.setOnline();
        this.db.execute("DELETE FROM akun WHERE row_uid = ?", [existing.row_uid]);
        return { ...res, mode: "online" };
      } catch (err) {
        if (!(err instanceof ApiUnavailableError)) throw err;
        this.setOffline(err.message);
      }
    }

    this.db.execute("DELETE FROM akun WHERE row_uid = ?", [existing.row_uid]);
    if (existing.id_akun) {
      this.enqueue("akun", "delete", { serverId: Number(existing.id_akun), payload: { id_akun: existing.id_akun } });
    } else if (existing.local_id) {
      this.db.execute("DELETE FROM sync_queue WHERE entity = 'akun' AND local_id = ?", [existing.local_id]);
    }

    return {
      status: "success",
      message: "Akun dihapus secara lokal (akan sinkron ke web saat pulih)",
      mode: "offline",
    };
  }

  async tambahMaxUser(idOrLocalId) {
    const existing = this.findAkunLocal(idOrLocalId);
    if (!existing) {
      throw new ApiClientError("Akun tidak ditemukan", 404);
    }

    const { limit, isSingleUse } = productLimit(existing.nama_akun, existing.kategori);
    const currentMax = Number(existing.max_user ?? 0);
    if (currentMax >= limit) {
      throw new ApiClientError(`Max user sudah penuh (${limit})`, 422);
    }

    if (existing.id_akun) {
      try {
        const res = await this.api.request(`api/akun/${existing.id_akun}/tambah-max-user`, {
          method: "POST",
          body: {},
        });
        this.setOnline();
        if (res.data) {
          this.insertOrUpdateAkunLocal(res.data, 0);
        }
        return { ...res, mode: "online" };
      } catch (err) {
        if (!(err instanceof ApiUnavailableError)) throw err;
        this.setOffline(err.message);
      }
    }

    const newMax = Math.min(limit, currentMax + 1);
    const newStatus =
      isSingleUse && newMax >= limit ? "terjual" : resolveAkunStatus(existing.kategori, newMax, existing.status);
    const newKategori = newStatus === "terjual" ? "done" : existing.kategori;

    this.db.execute(
      `UPDATE akun SET max_user = ?, status = ?, kategori = ?, last_edited_by = ?, last_edited_at = ?, is_dirty = 1
       WHERE row_uid = ?`,
      [newMax, newStatus, newKategori, this.actorName(), nowSql(), existing.row_uid],
    );

    this.enqueue("akun", "tambah_max_user", {
      localId: existing.local_id,
      serverId: existing.id_akun ? Number(existing.id_akun) : null,
      payload: { id_akun: existing.id_akun },
    });

    const updated = this.db.queryOne("SELECT * FROM akun WHERE row_uid = ?", [existing.row_uid]);
    return {
      status: "success",
      message: `Max user ditambah menjadi ${newMax}/${limit} (Mode Offline)`,
      data: updated,
      limit,
      mode: "offline",
    };
  }

  async bulkCreateAkun(payload) {
    let rows = Array.isArray(payload.accounts) ? payload.accounts : null;
    if (!rows && payload.bulk_accounts) {
      const defaults = payload.defaults || {};
      const productForParser = normalizeBulkProduct(defaults.product || defaults.nama_akun || "APPLE MUSIC");
      const parsedRows = parseBulkAccountRows(String(payload.bulk_accounts), productForParser);
      rows = parsedRows.map((parsed) => ({
        username: parsed.username,
        password: parsed.password,
        two_fa: parsed.two_fa || null,
        website: parsed.website || defaults.website || "",
        password_akses: parsed.password_akses || null,
        note: parsed.note || "",
        allow_empty_password: Boolean(parsed.allow_empty_password),
        nama_akun: defaults.nama_akun || productForParser,
        durasi_zoom: defaults.durasi_zoom || null,
        kategori: defaults.kategori || "belum_terjual",
        status: resolveStatusFromNote(defaults.status || "aktif", parsed.note || "", true),
        max_user: Number(defaults.max_user ?? 0),
        expired_password: defaults.expired_password || null,
      }));
    }

    if (!rows || rows.length === 0) {
      throw new ApiClientError("Data akun bulk kosong", 422);
    }

    try {
      const res = await this.api.request("api/akun/bulk", {
        method: "POST",
        body: { accounts: rows },
      });
      this.setOnline();
      for (const item of res.data || []) {
        this.insertOrUpdateAkunLocal(item, 0);
      }
      return { ...res, mode: "online" };
    } catch (err) {
      if (!(err instanceof ApiUnavailableError)) throw err;
      this.setOffline(err.message);

      const created = [];
      const skipped = [];
      const seen = new Set();
      const now = nowSql();
      const actor = this.actorName();

      for (const row of rows) {
        const username = String(row.username || "").trim();
        const password = String(row.password || "").trim();
        const allowEmptyPassword = Boolean(row.allow_empty_password);
        if (!username || (!password && !allowEmptyPassword)) {
          skipped.push({ username, reason: "Username atau password kosong" });
          continue;
        }
        const key = username.toLowerCase();
        const exists = this.db.queryOne("SELECT row_uid FROM akun WHERE LOWER(username) = ?", [key]);
        if (seen.has(key) || exists) {
          skipped.push({ username, reason: "Username sudah ada" });
          continue;
        }
        seen.add(key);

        const localId = `local-akun-${crypto.randomUUID()}`;
        const kategori = row.kategori || "belum_terjual";
        const maxUser = Number(row.max_user ?? 0);
        const status = resolveAkunStatus(kategori, maxUser, row.status || "aktif");

        this.db.execute(
          `INSERT INTO akun (
            id_akun, local_id, nama_akun, durasi_zoom, kategori, status, username, password,
            two_fa, website, password_akses, note, max_user, expired_password, created_by, last_edited_by, last_edited_at, is_dirty
          ) VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [
            localId,
            row.nama_akun || "APPLE MUSIC",
            row.durasi_zoom || null,
            kategori,
            status,
            username,
            password,
            row.two_fa || null,
            row.website || "",
            row.password_akses || null,
            row.note || "",
            maxUser,
            normalizeDate(row.expired_password),
            actor,
            actor,
            now,
          ],
        );

        const cleanRow = {
          nama_akun: row.nama_akun || "APPLE MUSIC",
          durasi_zoom: row.durasi_zoom || null,
          kategori,
          status,
          username,
          password,
          two_fa: row.two_fa || null,
          website: row.website || "",
          password_akses: row.password_akses || null,
          note: row.note || "",
          max_user: maxUser,
          expired_password: normalizeDate(row.expired_password),
          ...(allowEmptyPassword ? { allow_empty_password: true } : {}),
        };
        this.enqueue("akun", "create", { localId, payload: cleanRow });
        created.push(this.db.queryOne("SELECT * FROM akun WHERE local_id = ?", [localId]));
      }

      if (created.length === 0) {
        throw new ApiClientError(skipped[0]?.reason || "Tidak ada akun valid ditambahkan", 422);
      }

      return {
        status: "success",
        message: `${created.length} akun ditambahkan di Mode Offline`,
        created_count: created.length,
        skipped_count: skipped.length,
        data: created,
        skipped,
        mode: "offline",
      };
    }
  }

  async bulkUpdateAkun(accounts) {
    if (!Array.isArray(accounts) || accounts.length === 0) {
      throw new ApiClientError("Pilih minimal 1 akun untuk bulk edit", 422);
    }

    const serverAccounts = accounts.filter((a) => Number(a.id_akun) > 0);
    if (serverAccounts.length === accounts.length) {
      try {
        const res = await this.api.request("api/akun/bulk", {
          method: "PATCH",
          body: { accounts },
        });
        this.setOnline();
        for (const item of res.data || []) {
          this.insertOrUpdateAkunLocal(item, 0);
        }
        return { ...res, mode: "online" };
      } catch (err) {
        if (!(err instanceof ApiUnavailableError)) throw err;
        this.setOffline(err.message);
      }
    }

    const updated = [];
    for (const row of accounts) {
      const targetId = row.id_akun || row.local_id || row.row_uid;
      const res = await this.updateAkun(targetId, row);
      if (res.data) updated.push(res.data);
    }

    return {
      status: "success",
      message: `${updated.length} akun diperbarui`,
      updated_count: updated.length,
      data: updated,
      mode: this.mode,
    };
  }

  async bulkDeleteAkun(ids) {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new ApiClientError("Pilih akun yang ingin dihapus", 422);
    }

    const numericIds = ids.filter((id) => Number.isFinite(Number(id)) && Number(id) > 0).map(Number);
    if (numericIds.length === ids.length) {
      try {
        const res = await this.api.request("api/akun/bulk-delete", {
          method: "POST",
          body: { ids: numericIds },
        });
        this.setOnline();
        for (const id of numericIds) {
          this.db.execute("DELETE FROM akun WHERE id_akun = ?", [id]);
        }
        return { ...res, mode: "online" };
      } catch (err) {
        if (!(err instanceof ApiUnavailableError) && !(err instanceof ApiClientError && err.status === 404)) {
          throw err;
        }
        if (err instanceof ApiUnavailableError) {
          this.setOffline(err.message);
        }
      }
    }

    for (const id of ids) {
      await this.deleteAkun(id);
    }

    return {
      status: "success",
      message: `${ids.length} akun dihapus`,
      deleted: ids.length,
      mode: this.mode,
    };
  }

  async createNote(payload) {
    const title = String(payload.title || "").trim();
    const content = String(payload.content || "");
    if (!title) throw new ApiClientError("Judul catatan wajib diisi", 422);

    try {
      const res = await this.api.request("api/notes", { method: "POST", body: { title, content } });
      this.setOnline();
      if (res.data?.id) {
        this.db.execute(
          "INSERT OR REPLACE INTO notes (id, local_id, title, content, is_dirty) VALUES (?, NULL, ?, ?, 0)",
          [Number(res.data.id), res.data.title, res.data.content],
        );
      }
      return { ...res, mode: "online" };
    } catch (err) {
      if (!(err instanceof ApiUnavailableError)) throw err;
      this.setOffline(err.message);
      const localId = `local-note-${crypto.randomUUID()}`;
      this.db.execute(
        "INSERT INTO notes (id, local_id, title, content, is_dirty) VALUES (NULL, ?, ?, ?, 1)",
        [localId, title, content],
      );
      this.enqueue("notes", "create", { localId, payload: { title, content } });
      const created = this.db.queryOne("SELECT * FROM notes WHERE local_id = ?", [localId]);
      return { status: "success", message: "Catatan disimpan (Mode Offline)", data: created, mode: "offline" };
    }
  }

  async updateNote(idOrLocalId, payload) {
    const num = Number(idOrLocalId);
    const existing =
      (Number.isFinite(num) && num > 0 ? this.db.queryOne("SELECT * FROM notes WHERE id = ?", [num]) : null) ||
      this.db.queryOne("SELECT * FROM notes WHERE local_id = ? OR row_uid = ?", [String(idOrLocalId), num || -1]);

    if (!existing) throw new ApiClientError("Catatan tidak ditemukan", 404);

    const title = payload.title !== undefined ? String(payload.title).trim() : existing.title;
    const content = payload.content !== undefined ? String(payload.content) : existing.content;
    if (!title) throw new ApiClientError("Judul catatan wajib diisi", 422);

    if (existing.id) {
      try {
        const res = await this.api.request(`api/notes/${existing.id}`, {
          method: "PUT",
          body: { title, content },
        });
        this.setOnline();
        this.db.execute("UPDATE notes SET title = ?, content = ?, is_dirty = 0 WHERE row_uid = ?", [
          title,
          content,
          existing.row_uid,
        ]);
        return { ...res, mode: "online" };
      } catch (err) {
        if (!(err instanceof ApiUnavailableError)) throw err;
        this.setOffline(err.message);
      }
    }

    this.db.execute("UPDATE notes SET title = ?, content = ?, is_dirty = 1 WHERE row_uid = ?", [
      title,
      content,
      existing.row_uid,
    ]);
    this.enqueue("notes", "update", {
      localId: existing.local_id,
      serverId: existing.id ? Number(existing.id) : null,
      payload: { title, content },
    });
    const updated = this.db.queryOne("SELECT * FROM notes WHERE row_uid = ?", [existing.row_uid]);
    return { status: "success", message: "Catatan diperbarui (Mode Offline)", data: updated, mode: "offline" };
  }

  async deleteNote(idOrLocalId) {
    const num = Number(idOrLocalId);
    const existing =
      (Number.isFinite(num) && num > 0 ? this.db.queryOne("SELECT * FROM notes WHERE id = ?", [num]) : null) ||
      this.db.queryOne("SELECT * FROM notes WHERE local_id = ? OR row_uid = ?", [String(idOrLocalId), num || -1]);

    if (!existing) throw new ApiClientError("Catatan tidak ditemukan", 404);

    if (existing.id) {
      try {
        const res = await this.api.request(`api/notes/${existing.id}`, { method: "DELETE" });
        this.setOnline();
        this.db.execute("DELETE FROM notes WHERE row_uid = ?", [existing.row_uid]);
        return { ...res, mode: "online" };
      } catch (err) {
        if (!(err instanceof ApiUnavailableError)) throw err;
        this.setOffline(err.message);
      }
    }

    this.db.execute("DELETE FROM notes WHERE row_uid = ?", [existing.row_uid]);
    if (existing.id) {
      this.enqueue("notes", "delete", { serverId: Number(existing.id), payload: { id: existing.id } });
    } else if (existing.local_id) {
      this.db.execute("DELETE FROM sync_queue WHERE entity = 'notes' AND local_id = ?", [existing.local_id]);
    }
    return { status: "success", message: "Catatan dihapus (Mode Offline)", mode: "offline" };
  }

  async createJenisAkun(payload) {
    const nama_akun = String(payload.nama_akun || "").trim().toUpperCase();
    const slug = String(payload.slug || nama_akun)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const website_resmi = String(payload.website_resmi || "").trim() || null;
    const status = payload.status === "nonaktif" ? "nonaktif" : "aktif";

    if (!nama_akun || !slug) throw new ApiClientError("Nama jenis akun wajib diisi", 422);

    try {
      const res = await this.api.request("api/jenis-akun", {
        method: "POST",
        body: { nama_akun, slug, website_resmi, status },
      });
      this.setOnline();
      if (res.data?.id_jenis_akun) {
        this.db.execute(
          `INSERT OR REPLACE INTO jenis_akun (id_jenis_akun, local_id, nama_akun, slug, website_resmi, status, created_at, is_dirty)
           VALUES (?, NULL, ?, ?, ?, ?, ?, 0)`,
          [Number(res.data.id_jenis_akun), res.data.nama_akun, res.data.slug, res.data.website_resmi, res.data.status, res.data.created_at],
        );
      }
      return { ...res, mode: "online" };
    } catch (err) {
      if (!(err instanceof ApiUnavailableError)) throw err;
      this.setOffline(err.message);
      const localId = `local-jenis-${crypto.randomUUID()}`;
      this.db.execute(
        `INSERT INTO jenis_akun (id_jenis_akun, local_id, nama_akun, slug, website_resmi, status, created_at, is_dirty)
         VALUES (NULL, ?, ?, ?, ?, ?, ?, 1)`,
        [localId, nama_akun, slug, website_resmi, status, nowSql()],
      );
      this.enqueue("jenis_akun", "create", {
        localId,
        payload: { nama_akun, slug, website_resmi, status },
      });
      const created = this.db.queryOne("SELECT * FROM jenis_akun WHERE local_id = ?", [localId]);
      return { status: "success", message: "Jenis akun disimpan (Mode Offline)", data: created, mode: "offline" };
    }
  }

  async deleteJenisAkun(idOrLocalId) {
    const num = Number(idOrLocalId);
    const existing =
      (Number.isFinite(num) && num > 0 ? this.db.queryOne("SELECT * FROM jenis_akun WHERE id_jenis_akun = ?", [num]) : null) ||
      this.db.queryOne("SELECT * FROM jenis_akun WHERE local_id = ? OR row_uid = ?", [String(idOrLocalId), num || -1]);

    if (!existing) throw new ApiClientError("Jenis akun tidak ditemukan", 404);

    if (existing.id_jenis_akun) {
      try {
        const res = await this.api.request(`api/jenis-akun/${existing.id_jenis_akun}`, { method: "DELETE" });
        this.setOnline();
        this.db.execute("DELETE FROM jenis_akun WHERE row_uid = ?", [existing.row_uid]);
        return { ...res, mode: "online" };
      } catch (err) {
        if (!(err instanceof ApiUnavailableError)) throw err;
        this.setOffline(err.message);
      }
    }

    this.db.execute("DELETE FROM jenis_akun WHERE row_uid = ?", [existing.row_uid]);
    if (existing.id_jenis_akun) {
      this.enqueue("jenis_akun", "delete", { serverId: Number(existing.id_jenis_akun), payload: {} });
    }
    return { status: "success", message: "Jenis akun dihapus (Mode Offline)", mode: "offline" };
  }

  async deleteActivity(activityId) {
    const id = Number(activityId);
    const existing = this.db.queryOne("SELECT * FROM activity_log WHERE id = ?", [id]);
    if (!existing) throw new ApiClientError("Log aktivitas tidak ditemukan", 404);

    try {
      const res = await this.api.request(`api/activity/${id}`, { method: "DELETE" });
      this.setOnline();
      this.db.execute("DELETE FROM activity_log WHERE id = ?", [id]);
      return { ...res, mode: "online" };
    } catch (err) {
      if (!(err instanceof ApiUnavailableError) && !(err instanceof ApiClientError && err.status === 404)) {
        throw err;
      }
      if (err instanceof ApiUnavailableError) {
        this.setOffline(err.message);
      }
      this.db.execute("DELETE FROM activity_log WHERE id = ?", [id]);
      return {
        status: "success",
        message: err instanceof ApiUnavailableError ? "Log aktivitas dihapus di Mode Offline" : "Log aktivitas dihapus",
        mode: this.mode,
      };
    }
  }

  async restoreBin(binId) {
    const id = Number(binId);
    const binItem = this.db.queryOne("SELECT * FROM akun_bin WHERE id = ?", [id]);
    if (!binItem) throw new ApiClientError("Data Bin tidak ditemukan", 404);

    try {
      const res = await this.api.request(`api/bin/${id}/pulihkan`, { method: "POST", body: {} });
      this.setOnline();
      this.db.execute("DELETE FROM akun_bin WHERE id = ?", [id]);
      if (res.data?.id_akun) {
        this.insertOrUpdateAkunLocal(res.data, 0);
      }
      return { ...res, mode: "online" };
    } catch (err) {
      if (!(err instanceof ApiUnavailableError)) throw err;
      this.setOffline(err.message);

      let parsed = {};
      try {
        parsed = JSON.parse(binItem.account_data || "{}");
      } catch {
        parsed = {};
      }
      const localId = `local-akun-${crypto.randomUUID()}`;
      this.db.execute(
        `INSERT INTO akun (
          id_akun, local_id, nama_akun, durasi_zoom, kategori, status, username, password,
          two_fa, website, password_akses, note, max_user, expired_password,
          created_by, last_edited_by, last_edited_at, is_dirty
        ) VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          localId,
          parsed.nama_akun || binItem.nama_akun || "",
          parsed.durasi_zoom ?? null,
          parsed.kategori || "belum_terjual",
          parsed.status || "aktif",
          parsed.username || binItem.username || "",
          parsed.password || "",
          parsed.two_fa ?? null,
          parsed.website ?? "",
          parsed.password_akses ?? null,
          parsed.note ?? "",
          Number(parsed.max_user ?? 0),
          parsed.expired_password ?? null,
          parsed.created_by ?? this.actorName(),
          this.actorName(),
          nowSql(),
        ],
      );
      this.db.execute("DELETE FROM akun_bin WHERE id = ?", [id]);
      this.enqueue("bin", "restore", { serverId: id, localId, payload: { id } });
      return { status: "success", message: "Akun dipulihkan di Mode Offline", mode: "offline" };
    }
  }

  async saveAbsensi(payload) {
    const id_user = Number(payload.id_user || 0);
    const tanggal = String(payload.tanggal || "").trim();
    const status = String(payload.status || "").trim();
    if (!id_user || !tanggal || !status) {
      throw new ApiClientError("id_user, tanggal, dan status wajib diisi", 422);
    }

    try {
      const res = await this.api.request("api/kepegawaian", {
        method: "POST",
        body: { id_user, tanggal, status },
      });
      this.setOnline();
      this.db.execute(
        `INSERT INTO absensi (id_user, tanggal, status, created_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(id_user, tanggal) DO UPDATE SET status = excluded.status`,
        [id_user, tanggal, status, nowSql()],
      );
      return { ...res, mode: "online" };
    } catch (err) {
      if (!(err instanceof ApiUnavailableError)) throw err;
      this.setOffline(err.message);
      this.db.execute(
        `INSERT INTO absensi (id_user, tanggal, status, created_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(id_user, tanggal) DO UPDATE SET status = excluded.status`,
        [id_user, tanggal, status, nowSql()],
      );
      this.enqueue("kepegawaian", "save_absensi", { payload: { id_user, tanggal, status } });
      return { status: "success", message: "Absensi disimpan di Mode Offline", mode: "offline" };
    }
  }

  async passthroughGet(apiPath) {
    const res = await this.api.request(apiPath, { method: "GET" });
    this.setOnline();
    return res;
  }

  async passthroughPost(apiPath, body) {
    const res = await this.api.request(apiPath, { method: "POST", body });
    this.setOnline();
    return res;
  }

  async passthroughPostMultipart(apiPath, fields = {}) {
    const formData = new FormData();
    for (const [key, val] of Object.entries(fields)) {
      if (val === undefined || val === null) continue;
      if (val && typeof val === "object" && val.buffer && val.name) {
        const blob = new Blob([Buffer.from(val.buffer)], { type: val.type || "application/octet-stream" });
        formData.append(key, blob, val.name);
      } else {
        formData.append(key, String(val));
      }
    }
    const res = await this.api.request(apiPath, { method: "POST", formData });
    this.setOnline();
    return res;
  }
}

module.exports = {
  SyncEngine,
  resolveAkunStatus,
  parseAccountLine,
  normalizeDate,
};
