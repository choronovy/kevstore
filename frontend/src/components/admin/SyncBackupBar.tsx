import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FolderOpen,
  HardDrive,
  RefreshCw,
  Server,
  Trash2,
  WifiOff,
  X,
} from "lucide-react";
import {
  isDesktopApp,
  storeClient,
  type BackupFileItem,
  type SyncQueueItem,
  type SyncStatus,
} from "@/lib/desktop-bridge";
import { cn } from "@/lib/utils";

interface SyncBackupBarProps {
  syncStatus: SyncStatus | null;
  modalOpen: boolean;
  onCloseModal: () => void;
  onOpenModal: () => void;
  onSyncCompleted?: () => void;
}

export function SyncBackupBar({
  syncStatus,
  modalOpen,
  onCloseModal,
  onOpenModal,
  onSyncCompleted,
}: SyncBackupBarProps) {
  const [queue, setQueue] = useState<SyncQueueItem[]>([]);
  const [backups, setBackups] = useState<BackupFileItem[]>([]);
  const [backupDir, setBackupDir] = useState("");
  const [serverUrlInput, setServerUrlInput] = useState(syncStatus?.serverUrl || "https://kevstore.web.id");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (syncStatus?.serverUrl) {
      setServerUrlInput(syncStatus.serverUrl);
    }
  }, [syncStatus?.serverUrl]);

  const loadModalData = async () => {
    if (!isDesktopApp()) return;
    try {
      const [q, b] = await Promise.all([storeClient.getSyncQueue(), storeClient.listBackups()]);
      setQueue(q);
      setBackups(b.data || []);
      setBackupDir(b.backupDir || "");
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal memuat info sync." });
    }
  };

  useEffect(() => {
    if (modalOpen) {
      void loadModalData();
    }
  }, [modalOpen, syncStatus?.pendingCount]);

  if (!isDesktopApp() || !syncStatus) return null;

  const isOffline = syncStatus.mode === "offline" || !syncStatus.serverOnline;
  const showBanner = isOffline || syncStatus.isSyncing || syncStatus.pendingCount > 0;

  const handleSyncNow = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await storeClient.syncNow();
      setFeedback({ type: "ok", text: "Sinkronisasi & backup lokal selesai." });
      onSyncCompleted?.();
      if (modalOpen) await loadModalData();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Server web masih belum bisa diakses." });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveServerUrl = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await storeClient.setServerUrl(serverUrlInput);
      setFeedback({ type: "ok", text: "URL server disimpan dan koneksi diperiksa." });
      onSyncCompleted?.();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "URL tidak valid." });
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async (format: "sql" | "json" | "db") => {
    setFeedback(null);
    try {
      const res = await storeClient.exportBackup(format);
      if (res.status === "success") {
        setFeedback({ type: "ok", text: `Backup ${format.toUpperCase()} tersimpan: ${res.filePath}` });
      }
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal export backup." });
    }
  };

  const handleCreateBackupNow = async () => {
    setBusy(true);
    try {
      await storeClient.createBackupNow();
      await loadModalData();
      setFeedback({ type: "ok", text: "Snapshot backup lokal berhasil dibuat." });
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal membuat backup." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {showBanner && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-[#0b1f3a] px-4 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            {isOffline ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200">
                <WifiOff className="h-3.5 w-3.5" />
                Web sedang gangguan — Mode Offline Aktif ({syncStatus.localAkunCount} akun tersedia di backup PC)
              </span>
            ) : syncStatus.isSyncing ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-200">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                {syncStatus.syncProgress || "Menyinkronkan data dengan web..."}
              </span>
            ) : null}

            {syncStatus.pendingCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 font-semibold text-amber-200">
                <AlertTriangle className="h-3 w-3" />
                {syncStatus.pendingCount} perubahan menunggu dikirim ke web
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy || syncStatus.isSyncing}
              onClick={() => void handleSyncNow()}
              className="rounded-lg bg-blue-600 px-2.5 py-1 font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              Sync Sekarang
            </button>
            <button
              type="button"
              onClick={onOpenModal}
              className="rounded-lg border border-white/15 px-2.5 py-1 text-slate-200 hover:bg-white/10"
            >
              Detail
            </button>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[1060] grid place-items-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[18px] border border-white/10 bg-[#0b1739] p-6 text-white shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-lg font-bold">Sinkronisasi, Backup & Pengaturan Server</h3>
                <p className="text-xs text-slate-300">
                  {syncStatus.localAkunCount.toLocaleString("id-ID")} akun tersimpan di backup PC · Sync terakhir:{" "}
                  {syncStatus.lastSyncAt ? new Date(syncStatus.lastSyncAt).toLocaleString("id-ID") : "Belum pernah"}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseModal}
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {feedback && (
              <div
                className={cn(
                  "mb-4 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs",
                  feedback.type === "ok"
                    ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-100"
                    : "border-red-400/30 bg-red-500/15 text-red-100",
                )}
              >
                {feedback.type === "ok" ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                <span>{feedback.text}</span>
              </div>
            )}

            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#081225] p-4 text-xs">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-blue-400" />
                  <span>Status saat ini:</span>
                  <strong className={isOffline ? "text-amber-300" : "text-emerald-300"}>
                    {isOffline ? "Mode Offline (Backup Lokal)" : "Online · Terhubung ke Web"}
                  </strong>
                </div>
                <button
                  type="button"
                  disabled={busy || syncStatus.isSyncing}
                  onClick={() => void handleSyncNow()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                >
                  <RefreshCw className={cn("h-3.5 w-3.5", (busy || syncStatus.isSyncing) && "animate-spin")} />
                  {syncStatus.isSyncing ? "Menyinkronkan..." : "Sync Sekarang"}
                </button>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#081225] p-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  <Server className="h-4 w-4 text-blue-400" />
                  URL Server Web
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={serverUrlInput}
                    onChange={(e) => setServerUrlInput(e.target.value)}
                    placeholder="https://kevstore.web.id"
                    className="min-w-0 flex-1 rounded-xl border border-[#16366f] bg-[#060f20] px-3 py-2 text-sm text-white outline-none focus:border-blue-400"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSaveServerUrl()}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                  >
                    Simpan & Tes
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-400">
                  <button
                    type="button"
                    onClick={() => setServerUrlInput("https://kevstore.web.id")}
                    className="rounded-md border border-white/10 px-2 py-0.5 hover:bg-white/10"
                  >
                    https://kevstore.web.id
                  </button>
                  <button
                    type="button"
                    onClick={() => setServerUrlInput("http://localhost")}
                    className="rounded-md border border-white/10 px-2 py-0.5 hover:bg-white/10"
                  >
                    http://localhost (Laragon)
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#081225] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Download className="h-4 w-4 text-emerald-400" />
                    Export & Auto-Backup Lokal
                  </div>
                  <button
                    type="button"
                    onClick={() => void storeClient.openBackupFolder()}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Buka Folder
                  </button>
                </div>
                <p className="mb-3 text-xs text-slate-400">
                  Folder auto-backup: <span className="text-slate-200">{backupDir || "Documents/KevstoreBackup"}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleExport("sql")}
                    className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/25"
                  >
                    Export SQL (MySQL/phpMyAdmin)
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExport("json")}
                    className="rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs font-semibold hover:bg-white/[0.12]"
                  >
                    Export JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExport("db")}
                    className="rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs font-semibold hover:bg-white/[0.12]"
                  >
                    Export SQLite (.db)
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCreateBackupNow()}
                    className="rounded-xl border border-blue-400/30 bg-blue-500/15 px-3 py-2 text-xs font-semibold text-blue-100 hover:bg-blue-500/25"
                  >
                    Backup Sekarang
                  </button>
                </div>

                {backups.length > 0 && (
                  <div className="mt-3 max-h-28 space-y-1 overflow-y-auto rounded-lg border border-white/5 bg-[#050d1d] p-2 text-xs">
                    {backups.slice(0, 8).map((b) => (
                      <div key={b.path} className="flex items-center justify-between text-slate-300">
                        <span className="truncate">{b.name}</span>
                        <span className="shrink-0 text-slate-400">{(b.size / 1024).toFixed(1)} KB</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-white/10 bg-[#081225] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <HardDrive className="h-4 w-4 text-amber-300" />
                    Antrean Sinkronisasi ({queue.length})
                  </div>
                  {queue.some((q) => q.status === "error") && (
                    <button
                      type="button"
                      onClick={() => void storeClient.retrySyncQueue().then(loadModalData)}
                      className="rounded-lg border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-xs text-amber-100 hover:bg-amber-500/25"
                    >
                      Coba Ulang Yang Gagal
                    </button>
                  )}
                </div>
                {queue.length === 0 ? (
                  <p className="text-xs text-slate-400">Semua data sudah tersinkronisasi ke web.</p>
                ) : (
                  <div className="max-h-44 space-y-2 overflow-y-auto">
                    {queue.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#050d1d] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold">
                            [{item.entity}] {item.action}
                            <span
                              className={cn(
                                "ml-2 rounded px-1.5 py-0.5 text-[10px]",
                                item.status === "error"
                                  ? "bg-red-500/20 text-red-200"
                                  : "bg-blue-500/20 text-blue-200",
                              )}
                            >
                              {item.status}
                            </span>
                          </div>
                          {item.last_error && <div className="truncate text-red-300">{item.last_error}</div>}
                          <div className="text-[11px] text-slate-400">{item.created_at}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void storeClient.discardQueueItem(item.id).then(setQueue)}
                          title="Hapus dari antrean"
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-slate-400 hover:bg-red-500/20 hover:text-red-200"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
