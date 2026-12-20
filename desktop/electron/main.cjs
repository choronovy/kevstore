const fs = require("node:fs");
const path = require("node:path");
const { app, BrowserWindow, ipcMain, dialog, shell, Tray, Menu, nativeImage, safeStorage, powerMonitor } = require("electron");
const { LocalDatabase } = require("./db.cjs");
const { ApiClient } = require("./api-client.cjs");
const { SyncEngine } = require("./sync-engine.cjs");
const { buildAccountsXlsxBuffer } = require("./xlsx-writer.cjs");

let mainWindow = null;
let tray = null;
let db = null;
let api = null;
let syncEngine = null;
let healthTimer = null;
let isQuitting = false;
let shownTrayHint = false;
let lastWindowSyncCheckAt = 0;

function getBackupDir() {
  return path.join(app.getPath("documents"), "KevstoreBackup");
}

function getIconPath() {
  return path.join(__dirname, "../build/icon.png");
}

function createCredentialVault() {
  return {
    encrypt(text) {
      if (!safeStorage || !safeStorage.isEncryptionAvailable()) return null;
      return safeStorage.encryptString(String(text)).toString("base64");
    },
    decrypt(base64Cipher) {
      if (!safeStorage || !safeStorage.isEncryptionAvailable() || !base64Cipher) return null;
      return safeStorage.decryptString(Buffer.from(String(base64Cipher), "base64"));
    },
  };
}

function getAutoStartConfig() {
  const metaVal = db ? db.getMeta("auto_start_enabled") : null;
  if (metaVal === "0" || metaVal === "1") {
    return metaVal === "1";
  }
  return app.isPackaged;
}

function applyAutoStartSetting(enabled) {
  const next = Boolean(enabled);
  if (db) {
    db.setMeta("auto_start_enabled", next ? "1" : "0");
  }
  if (process.platform === "win32" || process.platform === "darwin") {
    const args = app.isPackaged ? ["--background"] : [path.resolve(__dirname, ".."), "--background"];
    try {
      app.setLoginItemSettings({
        openAtLogin: next,
        path: process.execPath,
        args,
      });
    } catch {
      // Ignore if OS denies login item modification
    }
  }
  refreshTrayMenu(syncEngine ? syncEngine.getStatus() : null);
  return next;
}

function triggerWindowSyncCheck() {
  if (!syncEngine) return;
  const now = Date.now();
  if (now - lastWindowSyncCheckAt < 5000) return;
  lastWindowSyncCheckAt = now;
  syncEngine.checkHealthAndAutoSync({ forcePull: true }).catch(() => undefined);
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow({ show: true });
    triggerWindowSyncCheck();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  triggerWindowSyncCheck();
}

function refreshTrayMenu(status) {
  if (!tray || tray.isDestroyed()) return;
  const s = status || (syncEngine ? syncEngine.getStatus() : null);
  const modeLabel = s
    ? s.isSyncing
      ? "Syncing..."
      : s.mode === "online"
        ? `Live · ${s.localAkunCount || 0} akun`
        : `Offline · ${s.localAkunCount || 0} akun`
    : "Memuat...";
  const pendingTxt = s && Number(s.pendingCount || 0) > 0 ? ` (${s.pendingCount} pending)` : "";
  const tooltipText = `Kevstore Desktop — ${modeLabel}${pendingTxt}`;
  tray.setToolTip(tooltipText);

  const autoStart = getAutoStartConfig();
  const menu = Menu.buildFromTemplate([
    { label: `Status: ${modeLabel}${pendingTxt}`, enabled: false },
    { type: "separator" },
    { label: "Buka Kevstore Desktop", click: () => showMainWindow() },
    {
      label: "Sync Sekarang",
      click: () => {
        if (syncEngine) syncEngine.syncNow().catch(() => undefined);
      },
    },
    {
      label: "Auto-Sync Saat Windows Nyala",
      type: "checkbox",
      checked: autoStart,
      click: (item) => applyAutoStartSetting(item.checked),
    },
    { type: "separator" },
    {
      label: "Keluar Aplikasi",
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  if (tray) return;
  const iconPath = getIconPath();
  let trayIcon = nativeImage.createEmpty();
  if (fs.existsSync(iconPath)) {
    trayIcon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  }
  tray = new Tray(trayIcon);
  tray.on("click", () => showMainWindow());
  tray.on("double-click", () => showMainWindow());
  refreshTrayMenu();
}

function broadcastSyncStatus(status) {
  refreshTrayMenu(status);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("sync:status", status);
  }
}

function createWindow({ show = true } = {}) {
  const iconPath = getIconPath();
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    show,
    title: "Kevstore Desktop",
    backgroundColor: "#050507",
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.on("close", (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
      if (process.platform === "win32" && tray && !shownTrayHint) {
        shownTrayHint = true;
        try {
          tray.displayBalloon({
            title: "Kevstore Desktop Tetap Aktif",
            content: "Aplikasi berjalan di System Tray agar data lokal selalu tersinkron otomatis dengan web.",
          });
        } catch {
          // Ignore if OS balloon unsupported
        }
      }
    }
  });

  mainWindow.on("show", () => triggerWindowSyncCheck());
  mainWindow.on("focus", () => triggerWindowSyncCheck());

  const devUrl = process.env.KEVSTORE_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist-renderer/index.html"));
  }
}

function wrapIpc(handler) {
  return async (_event, ...args) => {
    try {
      return await handler(...args);
    } catch (err) {
      return {
        status: "error",
        message: err?.message || "Terjadi kesalahan pada aplikasi desktop.",
        errorStatus: err?.status || 500,
      };
    }
  };
}

function registerIpcHandlers() {
  ipcMain.handle("auth:me", wrapIpc(() => syncEngine.me()));
  ipcMain.handle("auth:login", wrapIpc((payload) => syncEngine.login(payload?.username, payload?.password)));
  ipcMain.handle("auth:logout", wrapIpc(() => syncEngine.logout()));

  ipcMain.handle("sync:status", wrapIpc(() => ({ status: "success", data: syncEngine.getStatus() })));
  ipcMain.handle("sync:now", wrapIpc(() => syncEngine.syncNow()));
  ipcMain.handle("sync:check", wrapIpc(() => syncEngine.checkHealthAndAutoSync()));
  ipcMain.handle("sync:queue", wrapIpc(() => ({ status: "success", data: syncEngine.getPendingQueue() })));
  ipcMain.handle("sync:retryQueue", wrapIpc(() => syncEngine.retryErroredQueue()));
  ipcMain.handle("sync:discardQueueItem", wrapIpc((id) => ({ status: "success", data: syncEngine.discardQueueItem(id) })));

  ipcMain.handle(
    "settings:setServerUrl",
    wrapIpc(async (url) => {
      const updated = api.setServerUrl(url);
      const check = await syncEngine.checkHealthAndAutoSync({ forcePull: true });
      return { status: "success", serverUrl: updated, check };
    }),
  );

  ipcMain.handle(
    "settings:getAutoStart",
    wrapIpc(() => ({
      status: "success",
      autoStart: getAutoStartConfig(),
      backgroundTray: true,
      isPackaged: app.isPackaged,
    })),
  );

  ipcMain.handle(
    "settings:setAutoStart",
    wrapIpc((enabled) => {
      const autoStart = applyAutoStartSetting(Boolean(enabled));
      return { status: "success", autoStart };
    }),
  );

  ipcMain.handle("store:dashboard", wrapIpc(() => syncEngine.getDashboardLocal()));
  ipcMain.handle("store:listAkun", wrapIpc((filters) => syncEngine.listAkunLocal(filters || {})));
  ipcMain.handle("store:createAkun", wrapIpc((payload) => syncEngine.createAkun(payload)));
  ipcMain.handle("store:updateAkun", wrapIpc((id, payload) => syncEngine.updateAkun(id, payload)));
  ipcMain.handle("store:deleteAkun", wrapIpc((id) => syncEngine.deleteAkun(id)));
  ipcMain.handle("store:tambahMaxUser", wrapIpc((id) => syncEngine.tambahMaxUser(id)));
  ipcMain.handle("store:bulkCreateAkun", wrapIpc((payload) => syncEngine.bulkCreateAkun(payload)));
  ipcMain.handle("store:bulkUpdateAkun", wrapIpc((accounts) => syncEngine.bulkUpdateAkun(accounts)));
  ipcMain.handle("store:bulkDeleteAkun", wrapIpc((ids) => syncEngine.bulkDeleteAkun(ids)));
  ipcMain.handle(
    "store:exportAkunExcel",
    wrapIpc(async (payload = {}) => {
      const rows = Array.isArray(payload?.rows)
        ? payload.rows
        : syncEngine.listAkunLocal(payload?.filters || {}).data || [];

      if (!rows.length) {
        return { status: "error", message: "Tidak ada data akun untuk diekspor." };
      }

      const dateStamp = new Date().toISOString().slice(0, 10);
      const scopeRaw = String(payload?.scopeLabel || "semua")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      const defaultName = `kevstore-akun-${scopeRaw || "semua"}-${dateStamp}.xlsx`;
      const defaultPath = path.join(app.getPath("documents"), defaultName);

      const result = await dialog.showSaveDialog(mainWindow, {
        title: "Export Data Akun ke Excel (.xlsx)",
        defaultPath,
        filters: [{ name: "Excel Workbook (*.xlsx)", extensions: ["xlsx"] }],
      });

      if (result.canceled || !result.filePath) {
        return { status: "canceled", message: "Export Excel dibatalkan." };
      }

      const buffer = buildAccountsXlsxBuffer(rows, {
        sheetName: payload?.sheetName || "Data Akun",
      });
      fs.writeFileSync(result.filePath, buffer);
      return {
        status: "success",
        filePath: result.filePath,
        count: rows.length,
        message: `${rows.length} data akun berhasil diekspor ke Excel.`,
      };
    }),
  );

  ipcMain.handle("store:listJenisAkun", wrapIpc(() => syncEngine.listJenisAkunLocal()));
  ipcMain.handle("store:createJenisAkun", wrapIpc((payload) => syncEngine.createJenisAkun(payload)));
  ipcMain.handle("store:deleteJenisAkun", wrapIpc((id) => syncEngine.deleteJenisAkun(id)));

  ipcMain.handle("store:listBin", wrapIpc(() => syncEngine.listBinLocal()));
  ipcMain.handle("store:restoreBin", wrapIpc((id) => syncEngine.restoreBin(id)));

  ipcMain.handle("store:listNotes", wrapIpc(() => syncEngine.listNotesLocal()));
  ipcMain.handle("store:createNote", wrapIpc((payload) => syncEngine.createNote(payload)));
  ipcMain.handle("store:updateNote", wrapIpc((id, payload) => syncEngine.updateNote(id, payload)));
  ipcMain.handle("store:deleteNote", wrapIpc((id) => syncEngine.deleteNote(id)));

  ipcMain.handle("store:listActivity", wrapIpc(() => syncEngine.listActivityLocal()));
  ipcMain.handle("store:deleteActivity", wrapIpc((id) => syncEngine.deleteActivity(id)));
  ipcMain.handle("store:getKepegawaian", wrapIpc((bulan) => syncEngine.getKepegawaianLocal(bulan)));
  ipcMain.handle("store:saveAbsensi", wrapIpc((payload) => syncEngine.saveAbsensi(payload)));

  ipcMain.handle("api:get", wrapIpc((apiPath) => syncEngine.passthroughGet(apiPath)));
  ipcMain.handle("api:post", wrapIpc((apiPath, body) => syncEngine.passthroughPost(apiPath, body)));
  ipcMain.handle(
    "api:postForm",
    wrapIpc((apiPath, fields) => syncEngine.passthroughPostMultipart(apiPath, fields)),
  );

  ipcMain.handle(
    "backup:list",
    wrapIpc(() => {
      const backupDir = getBackupDir();
      return {
        status: "success",
        backupDir,
        data: db.listBackups(backupDir),
      };
    }),
  );

  ipcMain.handle(
    "backup:createNow",
    wrapIpc(() => {
      const backupDir = getBackupDir();
      const result = db.createAutoBackup(backupDir, { force: true });
      syncEngine.emitStatus();
      return { status: "success", ...result };
    }),
  );

  ipcMain.handle(
    "backup:openFolder",
    wrapIpc(async () => {
      const backupDir = getBackupDir();
      fs.mkdirSync(backupDir, { recursive: true });
      await shell.openPath(backupDir);
      return { status: "success", backupDir };
    }),
  );

  ipcMain.handle(
    "backup:export",
    wrapIpc(async (format = "sql") => {
      const dateStamp = new Date().toISOString().slice(0, 10);
      const extMap = {
        sql: { name: "SQL Dump", ext: "sql" },
        json: { name: "JSON Backup", ext: "json" },
        db: { name: "SQLite Database", ext: "db" },
      };
      const meta = extMap[format] || extMap.sql;
      const defaultPath = path.join(getBackupDir(), `kevstore-backup-${dateStamp}.${meta.ext}`);
      fs.mkdirSync(getBackupDir(), { recursive: true });

      const result = await dialog.showSaveDialog(mainWindow, {
        title: `Export Backup (${meta.ext.toUpperCase()})`,
        defaultPath,
        filters: [{ name: meta.name, extensions: [meta.ext] }],
      });

      if (result.canceled || !result.filePath) {
        return { status: "canceled", message: "Export dibatalkan." };
      }

      if (meta.ext === "db") {
        fs.writeFileSync(result.filePath, db.exportDbBuffer());
      } else if (meta.ext === "json") {
        fs.writeFileSync(result.filePath, db.exportJson(), "utf8");
      } else {
        fs.writeFileSync(result.filePath, db.exportSql(), "utf8");
      }

      return { status: "success", filePath: result.filePath, message: "Backup berhasil disimpan." };
    }),
  );
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv = []) => {
    if (!argv.includes("--background")) {
      showMainWindow();
    }
  });

  app.whenReady().then(async () => {
    const startInBackground = process.argv.includes("--background");
    const dataDir = path.join(app.getPath("userData"), "kevstore-data");
    const backupDir = getBackupDir();
    db = await new LocalDatabase(dataDir).init();
    api = new ApiClient({ db, defaultServerUrl: "https://kevstore.web.id" });
    syncEngine = new SyncEngine({
      db,
      api,
      backupDir,
      onStatusChange: broadcastSyncStatus,
      autoPullIntervalMs: 30000,
      credentialVault: createCredentialVault(),
    });

    if (app.isPackaged || db.getMeta("auto_start_enabled") === "1") {
      applyAutoStartSetting(getAutoStartConfig());
    }

    registerIpcHandlers();
    createTray();
    createWindow({ show: !startInBackground });

    // Immediate startup health check & auto-sync (retry fast after 4s/10s if Windows Wi-Fi isn't ready yet)
    syncEngine
      .checkHealthAndAutoSync({ forcePull: true })
      .then((res) => {
        if (!res?.online) {
          setTimeout(() => syncEngine.checkHealthAndAutoSync({ forcePull: true }).catch(() => undefined), 4000);
          setTimeout(() => syncEngine.checkHealthAndAutoSync({ forcePull: true }).catch(() => undefined), 10000);
        }
      })
      .catch(() => undefined);

    if (powerMonitor) {
      powerMonitor.on("resume", () => {
        setTimeout(() => syncEngine.checkHealthAndAutoSync({ forcePull: true }).catch(() => undefined), 2000);
      });
      powerMonitor.on("unlock-screen", () => {
        syncEngine.checkHealthAndAutoSync({ forcePull: true }).catch(() => undefined);
      });
      powerMonitor.on("shutdown", () => {
        isQuitting = true;
        if (healthTimer) clearInterval(healthTimer);
      });
    }

    // Check health & auto-sync every 20 seconds (even when window is hidden in tray)
    healthTimer = setInterval(() => {
      syncEngine.checkHealthAndAutoSync().catch(() => undefined);
    }, 20000);
  });

  app.on("before-quit", () => {
    isQuitting = true;
    if (healthTimer) clearInterval(healthTimer);
  });

  app.on("window-all-closed", () => {
    // Keep background sync & tray running unless user explicitly chose Keluar Aplikasi
    if (isQuitting) {
      app.quit();
    }
  });
}
