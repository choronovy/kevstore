const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { LocalDatabase } = require("../electron/db.cjs");
const { ApiClient } = require("../electron/api-client.cjs");
const { SyncEngine, resolveAkunStatus, parseAccountLine } = require("../electron/sync-engine.cjs");
const { parseBulkAccountRows } = require("../electron/bulk-parser.cjs");
const { buildAccountsXlsxBuffer } = require("../electron/xlsx-writer.cjs");

function makeMockServer({ initialOnline = true } = {}) {
  let online = initialOnline;
  let nextAkunId = 100;
  let nextNoteId = 50;

  const state = {
    online,
    akun: [
      {
        id_akun: 1,
        nama_akun: "GEMINI",
        kategori: "private",
        status: "aktif",
        username: "gemini1@example.com",
        password: "pw1",
        website: "https://gemini.google.com",
        note: "stok awal",
        max_user: 0,
        expired_password: null,
        last_edited_at: "2026-12-18 10:00:00",
      },
      {
        id_akun: 2,
        nama_akun: "SPOTIFY",
        kategori: "sharing",
        status: "aktif",
        username: "spotify1@example.com",
        password: "pw2",
        website: "https://spotify.com",
        note: "",
        max_user: 2,
        expired_password: "2026-12-20",
        last_edited_at: "2026-12-18 10:00:00",
      },
    ],
    jenis_akun: [
      { id_jenis_akun: 1, nama_akun: "GEMINI", slug: "gemini", status: "aktif" },
    ],
    akun_bin: [],
    notes: [{ id: 1, title: "Catatan Awal", content: "Isi awal" }],
    activity: [],
    kepegawaian: { bulan: "2026-12", pegawai: [], absensi: [] },
  };

  function jsonResp(body, status = 200) {
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: {
        getSetCookie: () => [],
        get: () => null,
      },
      text: async () => JSON.stringify(body),
    };
  }

  const fetchImpl = async (url, opts = {}) => {
    if (!state.online) {
      throw new Error("ECONNREFUSED");
    }

    const u = new URL(url);
    const p = u.pathname.replace(/^\/+/, "");
    const method = (opts.method || "GET").toUpperCase();
    const body = opts.body ? JSON.parse(opts.body) : {};

    if (p === "api/health" && method === "GET") {
      return jsonResp({ status: "success", message: "OK" });
    }
    if (p === "api/login" && method === "POST") {
      return jsonResp({
        status: "success",
        user: { id_user: 1, username: body.username, nama_user: "Admin Kev", tipe_user: "admin" },
      });
    }
    if (p === "api/me" && method === "GET") {
      return jsonResp({
        status: "success",
        user: { id_user: 1, username: "admin", nama_user: "Admin Kev", tipe_user: "admin" },
      });
    }
    if (p === "api/sync/snapshot" && method === "GET") {
      return jsonResp({
        status: "success",
        synced_at: "2026-12-18 12:00:00",
        akun: state.akun,
        jenis_akun: state.jenis_akun,
        akun_bin: state.akun_bin,
        notes: state.notes,
        activity: state.activity,
        kepegawaian: state.kepegawaian,
      });
    }
    if (p === "api/akun" && method === "POST") {
      const created = { id_akun: nextAkunId++, ...body, last_edited_at: "2026-12-18 12:01:00" };
      state.akun.unshift(created);
      return jsonResp({ status: "success", data: created }, 201);
    }
    if (p.startsWith("api/akun/") && p.endsWith("/tambah-max-user") && method === "POST") {
      const id = Number(p.split("/")[2]);
      const found = state.akun.find((a) => a.id_akun === id);
      if (!found) return jsonResp({ status: "error", message: "Not found" }, 404);
      found.max_user = Number(found.max_user) + 1;
      if (found.nama_akun === "GEMINI" && found.max_user >= 1) {
        found.status = "terjual";
        found.kategori = "done";
      }
      return jsonResp({ status: "success", data: found });
    }
    if (p.startsWith("api/akun/") && method === "PUT") {
      const id = Number(p.split("/")[2]);
      const found = state.akun.find((a) => a.id_akun === id);
      if (!found) return jsonResp({ status: "error", message: "Not found" }, 404);
      Object.assign(found, body);
      return jsonResp({ status: "success", data: found });
    }
    if (p === "api/notes" && method === "POST") {
      const created = { id: nextNoteId++, ...body };
      state.notes.unshift(created);
      return jsonResp({ status: "success", data: created }, 201);
    }

    return jsonResp({ status: "error", message: "Not found" }, 404);
  };

  return { state, fetchImpl };
}

test("Offline-first CRUD, local backup, and auto-sync replay when server recovers", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kevstore-test-"));
  const dataDir = path.join(tmpDir, "data");
  const backupDir = path.join(tmpDir, "backup");

  try {
    const db = await new LocalDatabase(dataDir).init();
    const mock = makeMockServer({ initialOnline: true });
    const api = new ApiClient({ db, defaultServerUrl: "https://kevs.my.id", fetchImpl: mock.fetchImpl });
    const engine = new SyncEngine({ db, api, backupDir });

    // 1. Login online & pull initial snapshot
    const loginRes = await engine.login("admin", "secret123");
    assert.equal(loginRes.mode, "online");
    await engine.syncNow();
    assert.equal(engine.listAkunLocal().data.length, 2);
    assert.equal(engine.listNotesLocal().data.length, 1);

    // 2. Simulate web server going down / 502 error
    mock.state.online = false;

    // 3. Create account, update max_user, create note while offline
    const offlineCreate = await engine.createAkun({
      nama_akun: "ADOBE",
      kategori: "sharing",
      username: "adobe-offline@example.com",
      password: "pw-adobe",
    });
    assert.equal(offlineCreate.mode, "offline");
    assert.ok(offlineCreate.data.local_id);

    // Edit the newly created offline account BEFORE it even has a server id_akun
    const offlineEdit = await engine.updateAkun(offlineCreate.data.local_id, {
      note: "diedit saat offline",
    });
    assert.equal(offlineEdit.mode, "offline");
    assert.equal(offlineEdit.data.note, "diedit saat offline");

    // Increment max_user on existing server account #1 while offline
    const maxRes = await engine.tambahMaxUser(1);
    assert.equal(maxRes.mode, "offline");
    assert.equal(maxRes.data.max_user, 1);
    assert.equal(maxRes.data.status, "terjual");

    // Create note while offline
    const noteRes = await engine.createNote({ title: "Catatan Offline", content: "Tetap aman" });
    assert.equal(noteRes.mode, "offline");

    // Verify sync queue has 4 pending items & offline login works
    assert.equal(engine.getStatus().pendingCount, 4);
    const offlineLogin = await engine.login("admin", "secret123");
    assert.equal(offlineLogin.mode, "offline");
    assert.equal(offlineLogin.offlineLogin, true);

    // 4. Server recovers -> health check triggers auto-sync!
    mock.state.online = true;
    const health = await engine.checkHealthAndAutoSync();
    assert.equal(health.online, true);
    assert.equal(engine.getStatus().pendingCount, 0);

    // Verify server received all offline mutations in order
    const syncedAdobe = mock.state.akun.find((a) => a.username === "adobe-offline@example.com");
    assert.ok(syncedAdobe);
    assert.equal(syncedAdobe.note, "diedit saat offline");

    const syncedGemini = mock.state.akun.find((a) => a.id_akun === 1);
    assert.equal(syncedGemini.max_user, 1);
    assert.equal(syncedGemini.status, "terjual");

    assert.ok(mock.state.notes.some((n) => n.title === "Catatan Offline"));

    // 5. Verify SQL & JSON backup exports
    const sqlDump = db.exportSql();
    assert.match(sqlDump, /adobe-offline@example\.com/);
    const jsonDump = JSON.parse(db.exportJson());
    assert.equal(jsonDump.tables.akun.length, 3);
    assert.ok(db.listBackups(backupDir).length >= 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("Helper rules match PHP Api.php logic", () => {
  assert.equal(resolveAkunStatus("private", 1, "aktif"), "terjual");
  assert.equal(resolveAkunStatus("sharing", 3, "aktif"), "aktif");
  assert.equal(resolveAkunStatus("sharing", 4, "aktif"), "terjual");
  assert.deepEqual(parseAccountLine("u@mail.com|pass123|catatan vip"), {
    username: "u@mail.com",
    password: "pass123",
    note: "catatan vip",
  });
});

test("HTML 404 on api/health and api/sync/snapshot falls back to paginated sync without going offline", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kevstore-404-"));
  const dataDir = path.join(tmpDir, "data");
  const backupDir = path.join(tmpDir, "backup");

  try {
    const db = await new LocalDatabase(dataDir).init();
    const html404Fetch = async (url) => {
      const p = new URL(url).pathname.replace(/^\/+/, "");
      if (p === "api/health" || p === "api/sync/snapshot" || p === "api/jenis-akun") {
        return {
          ok: false,
          status: 404,
          headers: { getSetCookie: () => [], get: () => "text/html" },
          text: async () => "<!DOCTYPE html><html><title>404 Page Not Found</title></html>",
        };
      }
      if (p === "api/me") {
        return {
          ok: false,
          status: 401,
          headers: { getSetCookie: () => [], get: () => "application/json" },
          text: async () => JSON.stringify({ status: "error", message: "Unauthorized" }),
        };
      }
      if (p === "api/akun") {
        const off = Number(new URL(url).searchParams.get("offset") || 0);
        const data = off === 0 ? [{ id_akun: 77, nama_akun: "GEMINI", kategori: "private", status: "aktif", username: "g@mail.com", password: "123", max_user: 0 }] : [];
        return {
          ok: true,
          status: 200,
          headers: { getSetCookie: () => [], get: () => "application/json" },
          text: async () => JSON.stringify({ status: "success", data }),
        };
      }
      return {
        ok: true,
        status: 200,
        headers: { getSetCookie: () => [], get: () => "application/json" },
        text: async () => JSON.stringify({ status: "success", data: [] }),
      };
    };

    const api = new ApiClient({ db, defaultServerUrl: "https://kevs.my.id", fetchImpl: html404Fetch });
    const engine = new SyncEngine({ db, api, backupDir });

    const res = await engine.checkHealthAndAutoSync();
    assert.equal(res.online, true);
    assert.equal(res.status.mode, "online");
    assert.equal(res.status.localAkunCount, 1);
    assert.equal(engine.listAkunLocal().data[0].username, "g@mail.com");
    assert.deepEqual(
      engine.listJenisAkunLocal().data.map((j) => j.nama_akun),
      ["ADOBE", "APPLE MUSIC", "GEMINI", "SPOTIFY", "ZOOM"],
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("parseBulkAccountRows matches web Admin::parse_bulk_account_rows formats", async () => {
  // 1. Adobe 2-line format with optional '-' separator
  const adobeTwoLine = parseBulkAccountRows(
    "PassAkun1!\nuser1@hotmail.com:PassAkses1:tok:uuid1\n-\nPassAkun2!\nuser2@hotmail.com|PassAkses2|tok|uuid2",
    "ADOBE",
  );
  assert.equal(adobeTwoLine.length, 2);
  assert.equal(adobeTwoLine[0].username, "user1@hotmail.com");
  assert.equal(adobeTwoLine[0].password, "PassAkun1!");
  assert.equal(adobeTwoLine[0].password_akses, "PassAkses1");
  assert.equal(adobeTwoLine[0].note, "user1@hotmail.com:PassAkses1:tok:uuid1");
  assert.equal(adobeTwoLine[1].password_akses, "PassAkses2");

  // 2. Adobe Syarat & Ketentuan (empty password allowed)
  const adobeTerms = parseBulkAccountRows(
    "u1@example.com\nu2@example.com\n\nSyarat & Ketentuan\n- Akses email mail.example.com",
    "ADOBE",
  );
  assert.equal(adobeTerms.length, 2);
  assert.equal(adobeTerms[0].allow_empty_password, true);
  assert.equal(adobeTerms[0].password, "");
  assert.equal(adobeTerms[0].note, "Akses email mail.example.com");

  // 3. Gemini numbered Email / Password / 2FA including markdown link
  const geminiRows = parseBulkAccountRows(
    "1. Email: gem1@gmail.com\n- Password: pw1 2fa : [totp](https://totp.example/#/SECRET1)\n2. Email: gem2@gmail.com\n- Password: pw2\n- 2fa: SECRET2",
    "GEMINI",
  );
  assert.equal(geminiRows.length, 2);
  assert.equal(geminiRows[0].username, "gem1@gmail.com");
  assert.equal(geminiRows[0].password, "pw1");
  assert.equal(geminiRows[0].two_fa, "https://totp.example/#/SECRET1");
  assert.equal(geminiRows[1].two_fa, "SECRET2");

  // 4. Spotify, Apple Music & Zoom mixed formats
  const appleZoomRows = parseBulkAccountRows(
    "username1|password1\n1. arthurlubo59@orderbyaa.online | Termination$30\n\n3. Email: witarupa45@dusasla.com\n- Password: Masuk@123",
    "APPLE MUSIC",
  );
  assert.equal(appleZoomRows.length, 3);
  assert.equal(appleZoomRows[0].username, "witarupa45@dusasla.com");
  assert.equal(appleZoomRows[0].password, "Masuk@123");
  assert.equal(appleZoomRows[1].username, "username1");
  assert.equal(appleZoomRows[2].username, "arthurlubo59@orderbyaa.online");
  assert.equal(appleZoomRows[2].password, "Termination$30");

  const spotifyRows = parseBulkAccountRows(
    "spotuser1|spotpass1\n2. spot2@example.com | Spot$22\n\nEmail : user@outlook.com\nPassword : Premium123@",
    "SPOTIFY",
  );
  assert.equal(spotifyRows.length, 3);
  assert.equal(spotifyRows[0].username, "user@outlook.com");
  assert.equal(spotifyRows[0].password, "Premium123@");
  assert.equal(spotifyRows[1].username, "spotuser1");
  assert.equal(spotifyRows[1].password, "spotpass1");
  assert.equal(spotifyRows[2].username, "spot2@example.com");
  assert.equal(spotifyRows[2].password, "Spot$22");
});

test("buildAccountsXlsxBuffer generates valid ZIP/OOXML Excel file with escaped account data", async () => {
  const zlib = require("node:zlib");
  const buf = buildAccountsXlsxBuffer([
    {
      nama_akun: "ZOOM 14 HARI",
      durasi_zoom: "14_hari",
      username: "user&1@example.com",
      password: "P@ss<123>",
      two_fa: "SECRET",
      kategori: "belum_terjual",
      status: "aktif",
      max_user: 1,
      expired_password: "2026-12-31",
      website: "https://zoom.us",
      password_akses: "aks1",
      note: "Line 1\nLine 2 & extra",
      created_by: "Admin 1",
      last_edited_by: "Admin 2",
      last_edited_at: "2026-12-18 10:00:00",
    },
  ]);

  assert.equal(buf.subarray(0, 4).toString("binary"), "PK\x03\x04");
  const eocdOffset = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(eocdOffset > 0, "Expected ZIP EOCD record");
  assert.equal(buf.readUInt16LE(eocdOffset + 8), 6, "Expected 6 OOXML archive parts");

  // Locate and inflate xl/worksheets/sheet1.xml from local headers
  let pos = 0;
  const entries = {};
  while (pos < eocdOffset && buf.readUInt32LE(pos) === 0x04034b50) {
    const compSize = buf.readUInt32LE(pos + 18);
    const nameLen = buf.readUInt16LE(pos + 26);
    const extraLen = buf.readUInt16LE(pos + 28);
    const name = buf.subarray(pos + 30, pos + 30 + nameLen).toString("utf8");
    const dataStart = pos + 30 + nameLen + extraLen;
    entries[name] = zlib.inflateRawSync(buf.subarray(dataStart, dataStart + compSize)).toString("utf8");
    pos = dataStart + compSize;
  }

  assert.ok(entries["[Content_Types].xml"]);
  assert.ok(entries["xl/workbook.xml"]);
  assert.ok(entries["xl/styles.xml"]);
  assert.ok(entries["xl/worksheets/sheet1.xml"]);

  const sheetXml = entries["xl/worksheets/sheet1.xml"];
  assert.match(sheetXml, /<t>Nama Akun<\/t>/);
  assert.match(sheetXml, /<t>ZOOM 14 HARI<\/t>/);
  assert.match(sheetXml, /<t>14 Hari<\/t>/);
  assert.match(sheetXml, /user&amp;1@example\.com/);
  assert.match(sheetXml, /P@ss&lt;123&gt;/);
  assert.match(sheetXml, /Belum Terjual/);
  assert.match(sheetXml, /31-12-2026/);
});

test("Background auto-pull updates local SQLite from web changes and re-auths via credentialVault", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kevstore-autopull-"));
  const dataDir = path.join(tmpDir, "data");
  const backupDir = path.join(tmpDir, "backup");

  try {
    const db = await new LocalDatabase(dataDir).init();
    const mock = makeMockServer({ initialOnline: true });
    let requireCookieAuth = false;
    const vault = {
      encrypt: (txt) => Buffer.from(txt, "utf8").toString("base64"),
      decrypt: (b64) => Buffer.from(b64, "base64").toString("utf8"),
    };

    const guardedFetch = async (url, opts = {}) => {
      const p = new URL(url).pathname.replace(/^\/+/, "");
      if (p === "api/login") {
        requireCookieAuth = false;
      } else if (requireCookieAuth && p === "api/sync/snapshot") {
        return {
          ok: false,
          status: 401,
          headers: { getSetCookie: () => [], get: () => "application/json" },
          text: async () => JSON.stringify({ status: "error", message: "Unauthorized" }),
        };
      }
      return mock.fetchImpl(url, opts);
    };

    const api = new ApiClient({ db, defaultServerUrl: "https://kevs.my.id", fetchImpl: guardedFetch });
    const engine = new SyncEngine({
      db,
      api,
      backupDir,
      autoPullIntervalMs: 5000,
      credentialVault: vault,
    });

    await engine.login("admin", "secret123");
    await engine.syncNow();
    assert.equal(engine.listAkunLocal().data.length, 2);

    // Web adds a new account while desktop stays online with 0 pending items
    mock.state.akun.push({
      id_akun: 99,
      nama_akun: "ADOBE",
      kategori: "belum_terjual",
      status: "aktif",
      username: "web-added@example.com",
      password: "pw99",
      max_user: 0,
    });

    // Simulate app restart (in-memory password cleared) + expired PHP cookie (401 on snapshot)
    engine.memoryCredential = null;
    requireCookieAuth = true;

    // Immediate forcePull re-authenticates silently from vault & pulls web-added row!
    const pullRes = await engine.checkHealthAndAutoSync({ forcePull: true });
    assert.equal(pullRes.online, true);
    assert.equal(engine.listAkunLocal().data.length, 3);
    assert.ok(engine.listAkunLocal().data.some((a) => a.username === "web-added@example.com"));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
