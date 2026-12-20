const fs = require("node:fs");
const path = require("node:path");
const initSqlJs = require("sql.js");

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS akun (
  row_uid INTEGER PRIMARY KEY AUTOINCREMENT,
  id_akun INTEGER UNIQUE,
  local_id TEXT UNIQUE,
  nama_akun TEXT NOT NULL,
  durasi_zoom TEXT,
  jenis_akun_id INTEGER,
  kategori TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'aktif',
  username TEXT NOT NULL,
  password TEXT NOT NULL,
  two_fa TEXT,
  website TEXT,
  password_akses TEXT,
  note TEXT,
  max_user INTEGER NOT NULL DEFAULT 0,
  expired_password TEXT,
  created_by TEXT,
  last_edited_by TEXT,
  last_edited_at TEXT,
  is_dirty INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_akun_username ON akun(username);
CREATE INDEX IF NOT EXISTS idx_akun_status ON akun(status);
CREATE INDEX IF NOT EXISTS idx_akun_kategori ON akun(kategori);

CREATE TABLE IF NOT EXISTS jenis_akun (
  row_uid INTEGER PRIMARY KEY AUTOINCREMENT,
  id_jenis_akun INTEGER UNIQUE,
  local_id TEXT UNIQUE,
  nama_akun TEXT NOT NULL,
  slug TEXT NOT NULL,
  website_resmi TEXT,
  status TEXT NOT NULL DEFAULT 'aktif',
  created_at TEXT,
  is_dirty INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS akun_bin (
  id INTEGER PRIMARY KEY,
  original_id INTEGER,
  nama_akun TEXT NOT NULL,
  username TEXT,
  account_data TEXT NOT NULL,
  sold_at TEXT,
  binned_at TEXT NOT NULL,
  purge_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notes (
  row_uid INTEGER PRIMARY KEY AUTOINCREMENT,
  id INTEGER UNIQUE,
  local_id TEXT UNIQUE,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  is_dirty INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS activity_log (
  id INTEGER PRIMARY KEY,
  akun_id INTEGER,
  akun_nama_snapshot TEXT,
  akun_username_snapshot TEXT,
  akun_username_before TEXT,
  akun_username_after TEXT,
  akun_before_snapshot TEXT,
  akun_after_snapshot TEXT,
  action TEXT NOT NULL,
  changed_by TEXT,
  changed_by_name TEXT,
  nama_akun TEXT,
  akun_username TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pegawai (
  id_user INTEGER PRIMARY KEY,
  username TEXT NOT NULL,
  nama_user TEXT,
  tipe_user TEXT,
  no_wa TEXT
);

CREATE TABLE IF NOT EXISTS absensi (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  server_id INTEGER,
  id_user INTEGER NOT NULL,
  tanggal TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT,
  UNIQUE(id_user, tanggal)
);

CREATE TABLE IF NOT EXISTS sync_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity TEXT NOT NULL,
  action TEXT NOT NULL,
  local_id TEXT,
  server_id INTEGER,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT
);
`;

function sqlEscape(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "'" + String(value).replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\r/g, "\\r").replace(/\n/g, "\\n") + "'";
}

class LocalDatabase {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.dbPath = path.join(dataDir, "kevstore.db");
    this.db = null;
    this.inTransaction = false;
  }

  async init() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    const wasmDir = path.dirname(require.resolve("sql.js/dist/sql-wasm.wasm"));
    const SQL = await initSqlJs({
      locateFile: (file) => path.join(wasmDir, file),
    });

    if (fs.existsSync(this.dbPath)) {
      const fileBuffer = fs.readFileSync(this.dbPath);
      this.db = new SQL.Database(new Uint8Array(fileBuffer));
    } else {
      this.db = new SQL.Database();
    }

    this.db.run(SCHEMA_SQL);
    this.persist();
    return this;
  }

  persist() {
    if (!this.db || this.inTransaction) return;
    const data = this.db.export();
    const tmpPath = `${this.dbPath}.tmp`;
    fs.writeFileSync(tmpPath, Buffer.from(data));
    fs.renameSync(tmpPath, this.dbPath);
  }

  queryAll(sql, params = []) {
    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    stmt.free();
    return rows;
  }

  queryOne(sql, params = []) {
    const rows = this.queryAll(sql, params);
    return rows[0] ?? null;
  }

  execute(sql, params = [], { skipPersist = false } = {}) {
    this.db.run(sql, params);
    const lastIdRow = this.queryOne("SELECT last_insert_rowid() AS id");
    if (!skipPersist) {
      this.persist();
    }
    return {
      lastInsertRowid: Number(lastIdRow?.id ?? 0),
    };
  }

  transaction(fn) {
    if (this.inTransaction) {
      return fn();
    }
    this.inTransaction = true;
    this.db.run("BEGIN TRANSACTION");
    try {
      const result = fn();
      this.db.run("COMMIT");
      this.inTransaction = false;
      this.persist();
      return result;
    } catch (err) {
      this.db.run("ROLLBACK");
      this.inTransaction = false;
      throw err;
    }
  }

  getMeta(key, fallback = null) {
    const row = this.queryOne("SELECT value FROM app_meta WHERE key = ?", [key]);
    return row ? row.value : fallback;
  }

  setMeta(key, value) {
    if (value === null || value === undefined) {
      this.execute("DELETE FROM app_meta WHERE key = ?", [key]);
      return;
    }
    this.execute(
      "INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      [key, String(value)],
    );
  }

  createAutoBackup(backupDir, { force = false } = {}) {
    fs.mkdirSync(backupDir, { recursive: true });
    const today = new Date().toISOString().slice(0, 10);
    const filename = `kevstore-backup-${today}.db`;
    const targetPath = path.join(backupDir, filename);

    if (!force && fs.existsSync(targetPath)) {
      return { created: false, path: targetPath };
    }

    const data = Buffer.from(this.db.export());
    fs.writeFileSync(targetPath, data);
    this.setMeta("last_backup_at", new Date().toISOString());

    const files = fs
      .readdirSync(backupDir)
      .filter((name) => /^kevstore-backup-\d{4}-\d{2}-\d{2}\.db$/.test(name))
      .sort();

    if (files.length > 30) {
      const toDelete = files.slice(0, files.length - 30);
      for (const oldFile of toDelete) {
        fs.unlinkSync(path.join(backupDir, oldFile));
      }
    }

    return { created: true, path: targetPath };
  }

  listBackups(backupDir) {
    if (!fs.existsSync(backupDir)) return [];
    return fs
      .readdirSync(backupDir)
      .filter((name) => name.endsWith(".db") || name.endsWith(".json") || name.endsWith(".sql"))
      .map((name) => {
        const fullPath = path.join(backupDir, name);
        const stat = fs.statSync(fullPath);
        return {
          name,
          path: fullPath,
          size: stat.size,
          modified_at: stat.mtime.toISOString(),
        };
      })
      .sort((a, b) => b.modified_at.localeCompare(a.modified_at));
  }

  exportDbBuffer() {
    return Buffer.from(this.db.export());
  }

  exportJson() {
    return JSON.stringify(
      {
        exported_at: new Date().toISOString(),
        last_sync_at: this.getMeta("last_sync_at"),
        server_url: this.getMeta("server_url"),
        tables: {
          akun: this.queryAll("SELECT * FROM akun ORDER BY COALESCE(id_akun, 0) DESC, row_uid DESC"),
          jenis_akun: this.queryAll("SELECT * FROM jenis_akun ORDER BY nama_akun ASC"),
          akun_bin: this.queryAll("SELECT * FROM akun_bin ORDER BY binned_at DESC"),
          notes: this.queryAll("SELECT * FROM notes ORDER BY COALESCE(id, 0) DESC, row_uid DESC"),
          activity_log: this.queryAll("SELECT * FROM activity_log ORDER BY created_at DESC"),
          pegawai: this.queryAll("SELECT * FROM pegawai ORDER BY nama_user ASC"),
          absensi: this.queryAll("SELECT * FROM absensi ORDER BY tanggal DESC"),
          sync_queue: this.queryAll("SELECT * FROM sync_queue ORDER BY id ASC"),
        },
      },
      null,
      2,
    );
  }

  exportSql() {
    const lines = [
      `-- Kevstore Backup SQL`,
      `-- Exported at: ${new Date().toISOString()}`,
      `SET NAMES utf8mb4;`,
      ``,
    ];

    const akunRows = this.queryAll("SELECT * FROM akun ORDER BY COALESCE(id_akun, row_uid) ASC");
    for (const row of akunRows) {
      const cols = [
        "id_akun",
        "nama_akun",
        "durasi_zoom",
        "jenis_akun_id",
        "kategori",
        "status",
        "username",
        "password",
        "two_fa",
        "website",
        "password_akses",
        "note",
        "max_user",
        "expired_password",
        "created_by",
        "last_edited_by",
        "last_edited_at",
      ];
      if (!row.id_akun) {
        const noIdCols = cols.slice(1);
        const vals = noIdCols.map((c) => sqlEscape(row[c]));
        lines.push(`INSERT INTO \`akun\` (${noIdCols.map((c) => `\`${c}\``).join(", ")}) VALUES (${vals.join(", ")});`);
      } else {
        const vals = cols.map((c) => sqlEscape(row[c]));
        const updates = cols.slice(1).map((c) => `\`${c}\` = VALUES(\`${c}\`)`);
        lines.push(
          `INSERT INTO \`akun\` (${cols.map((c) => `\`${c}\``).join(", ")}) VALUES (${vals.join(", ")}) ON DUPLICATE KEY UPDATE ${updates.join(", ")};`,
        );
      }
    }

    lines.push("");
    const jenisRows = this.queryAll("SELECT * FROM jenis_akun ORDER BY COALESCE(id_jenis_akun, row_uid) ASC");
    for (const row of jenisRows) {
      if (!row.id_jenis_akun) continue;
      lines.push(
        `INSERT INTO \`jenis_akun\` (\`id_jenis_akun\`, \`nama_akun\`, \`slug\`, \`website_resmi\`, \`status\`, \`created_at\`) VALUES (${sqlEscape(row.id_jenis_akun)}, ${sqlEscape(row.nama_akun)}, ${sqlEscape(row.slug)}, ${sqlEscape(row.website_resmi)}, ${sqlEscape(row.status)}, ${sqlEscape(row.created_at)}) ON DUPLICATE KEY UPDATE \`nama_akun\` = VALUES(\`nama_akun\`), \`website_resmi\` = VALUES(\`website_resmi\`), \`status\` = VALUES(\`status\`);`,
      );
    }

    lines.push("");
    const noteRows = this.queryAll("SELECT * FROM notes ORDER BY COALESCE(id, row_uid) ASC");
    for (const row of noteRows) {
      if (!row.id) {
        lines.push(`INSERT INTO \`notes\` (\`title\`, \`content\`) VALUES (${sqlEscape(row.title)}, ${sqlEscape(row.content)});`);
      } else {
        lines.push(
          `INSERT INTO \`notes\` (\`id\`, \`title\`, \`content\`) VALUES (${sqlEscape(row.id)}, ${sqlEscape(row.title)}, ${sqlEscape(row.content)}) ON DUPLICATE KEY UPDATE \`title\` = VALUES(\`title\`), \`content\` = VALUES(\`content\`);`,
        );
      }
    }

    return lines.join("\n");
  }
}

module.exports = { LocalDatabase };
