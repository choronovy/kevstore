import { ArrowLeft, ArrowLeftRight, CheckCircle2, Info, Pencil, Trash2, UserX, XCircle } from "lucide-react";
import type { ActivityLogItem, StoreAccount } from "@/lib/desktop-bridge";
import { cn } from "@/lib/utils";

function parseSnapshot(raw?: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function formatVal(val: unknown): string {
  if (val === null || val === undefined || val === "") return "-";
  return String(val);
}

function formatShortDate(dateStr?: unknown) {
  if (!dateStr) return "-";
  const s = String(dateStr);
  const d = new Date(s.includes("T") ? s : `${s}T00:00:00`);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function formatDateTimeWib(dtStr?: unknown) {
  if (!dtStr) return "-";
  const s = String(dtStr);
  const d = new Date(s.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return s;
  const datePart = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const timePart = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${datePart} ${timePart} WIB`;
}

/** Full-page Activity Detail view matching application/views/admin/detail_activity.php. */
export function ActivityDetailPage({
  activity,
  account,
  onBack,
}: {
  activity: ActivityLogItem;
  account?: StoreAccount | null;
  onBack: () => void;
}) {
  const actionStr = String(activity.action || "");
  const isHapus = /hapus/i.test(actionStr);
  const isEdit = /edit/i.test(actionStr);

  const beforeData = parseSnapshot(activity.akun_before_snapshot);
  const afterData = parseSnapshot(activity.akun_after_snapshot) || (account ? (account as unknown as Record<string, unknown>) : null);

  const fieldDefs: Array<{ key: string; label: string }> = [
    { key: "nama_akun", label: "Nama Akun" },
    { key: "durasi_zoom", label: "Variasi Zoom" },
    { key: "kategori", label: "Kategori" },
    { key: "status", label: "Status" },
    { key: "username", label: "Username" },
    { key: "password", label: "Password" },
    { key: "two_fa", label: "2FA" },
    { key: "website", label: "Website / Akses" },
    { key: "password_akses", label: "Password Akses" },
    { key: "note", label: "Note" },
    { key: "max_user", label: "Max User" },
    { key: "expired_password", label: "Expired Password" },
  ];

  const changes: Array<{ label: string; before: unknown; after: unknown; changed: boolean }> = [];
  if (beforeData || afterData) {
    for (const def of fieldDefs) {
      let beforeVal = beforeData ? beforeData[def.key] : undefined;
      let afterVal = afterData ? afterData[def.key] : undefined;
      if (def.key === "username") {
        if ((beforeVal === undefined || beforeVal === null || beforeVal === "") && activity.akun_username_before) {
          beforeVal = activity.akun_username_before;
        }
        if ((afterVal === undefined || afterVal === null || afterVal === "") && (activity.akun_username_after || activity.akun_username)) {
          afterVal = activity.akun_username_after || activity.akun_username;
        }
      }
      if (beforeVal === undefined && afterVal === undefined) continue;
      const bStr = formatVal(beforeVal);
      const aStr = formatVal(afterVal);
      changes.push({
        label: def.label,
        before: beforeVal,
        after: afterVal,
        changed: beforeData !== null && afterData !== null && bStr !== aStr,
      });
    }
  } else if (activity.akun_username_before || activity.akun_username_after || activity.akun_username_snapshot) {
    const b = activity.akun_username_before || activity.akun_username_snapshot || "";
    const a = activity.akun_username_after || activity.akun_username || "";
    if (b || a) {
      changes.push({
        label: "Username",
        before: b,
        after: a,
        changed: formatVal(b) !== formatVal(a),
      });
    }
  }

  const deletedProd = String(beforeData?.nama_akun || "").trim().toUpperCase();
  const isDeletedGemini = deletedProd === "GEMINI";
  const isDeletedAdobe = deletedProd === "ADOBE";
  const deletedDurasi = String(beforeData?.durasi_zoom || "");
  const deletedDurasiLabel = deletedDurasi === "14_hari" ? "14 Hari" : deletedDurasi === "1_bulan" ? "1 Bulan" : deletedDurasi;

  return (
    <div className="space-y-5 text-white">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Detail Aktivitas</h1>
        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
          <button type="button" onClick={onBack} className="hover:text-white">
            Home
          </button>
          <span>/</span>
          <button type="button" onClick={onBack} className="hover:text-white">
            Log Aktivitas
          </button>
          <span>/</span>
          <span className="text-slate-200">Detail</span>
        </div>
      </div>

      {/* META INFO CARD */}
      <div className="rounded-[22px] border border-white/[0.06] bg-gradient-to-b from-[#0f172a] to-[#0a1223] p-6 shadow-xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            {isHapus ? (
              <>
                <Trash2 className="h-4 w-4 text-red-400" /> Data Akun Yang Dihapus
              </>
            ) : isEdit ? (
              <>
                <Pencil className="h-4 w-4 text-amber-400" /> Perubahan Akun
              </>
            ) : (
              "Detail Aktivitas"
            )}
          </h2>

          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-[14px] bg-gradient-to-r from-[#2563eb] to-[#4f46e5] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_0_25px_rgba(59,130,246,0.35)] transition hover:brightness-110"
          >
            <ArrowLeft className="h-4 w-4" /> Kembali
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-400/25 bg-[#0f172a]/35 p-3">
            <span className="mb-1.5 block text-xs font-bold text-[#94a3b8]">Akun</span>
            <span className="break-words text-sm font-semibold text-white">
              {activity.nama_akun || activity.akun_nama_snapshot || "-"}
            </span>
          </div>
          <div className="rounded-lg border border-slate-400/25 bg-[#0f172a]/35 p-3">
            <span className="mb-1.5 block text-xs font-bold text-[#94a3b8]">Action</span>
            <span className="break-words text-sm font-semibold text-white">{activity.action || "-"}</span>
          </div>
          <div className="rounded-lg border border-slate-400/25 bg-[#0f172a]/35 p-3">
            <span className="mb-1.5 block text-xs font-bold text-[#94a3b8]">By</span>
            <span className="break-words text-sm font-semibold text-white">
              {activity.changed_by_name || activity.changed_by || "-"}
            </span>
          </div>
          <div className="rounded-lg border border-slate-400/25 bg-[#0f172a]/35 p-3">
            <span className="mb-1.5 block text-xs font-bold text-[#94a3b8]">Waktu</span>
            <span className="break-words text-sm font-semibold text-white">{activity.created_at || "-"}</span>
          </div>
        </div>
      </div>

      {/* BODY */}
      {isHapus && beforeData ? (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[2fr_1fr]">
          <div className="rounded-[22px] border border-white/[0.05] bg-gradient-to-b from-[#121f3d] to-[#0c1b3a] p-6 shadow-xl">
            <div className="mb-5 flex items-center gap-3.5">
              <div className="grid h-[60px] w-[60px] shrink-0 place-items-center rounded-[18px] bg-[#ef4444]/15 text-[#f87171] shadow-[0_0_25px_rgba(239,68,68,0.25)]">
                <UserX className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">{formatVal(beforeData.nama_akun)}</h3>
                <span className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-[#ef4444]/25 bg-[#ef4444]/15 px-3 py-1 text-xs font-bold text-[#f87171]">
                  <Trash2 className="h-3.5 w-3.5" /> Telah Dihapus
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#94a3b8]">Username</label>
                <div className="flex min-h-[38px] items-center break-all rounded-[10px] border border-white/[0.05] bg-[#081223] px-3 py-2 text-[13px] font-medium text-white">
                  {formatVal(beforeData.username)}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#94a3b8]">Password</label>
                <div className="flex min-h-[38px] items-center break-all rounded-[10px] border border-white/[0.05] bg-[#081223] px-3 py-2 text-[13px] font-medium text-white">
                  {formatVal(beforeData.password)}
                </div>
              </div>
              {isDeletedGemini && Boolean(beforeData.two_fa) && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#94a3b8]">2FA</label>
                  <div className="flex min-h-[38px] items-center break-all rounded-[10px] border border-white/[0.05] bg-[#081223] px-3 py-2 text-[13px] font-medium text-white">
                    {formatVal(beforeData.two_fa)}
                  </div>
                </div>
              )}
              {isDeletedAdobe && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#94a3b8]">Password Akses</label>
                  <div className="flex min-h-[38px] items-center break-all rounded-[10px] border border-white/[0.05] bg-[#081223] px-3 py-2 text-[13px] font-medium text-white">
                    {formatVal(beforeData.password_akses)}
                  </div>
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-[#94a3b8]">
                  {isDeletedAdobe ? "Akses" : "Website"}
                </label>
                <div className="flex min-h-[38px] items-center break-all rounded-[10px] border border-white/[0.05] bg-[#081223] px-3 py-2 text-[13px] font-medium text-white">
                  {formatVal(beforeData.website)}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#94a3b8]">Note</label>
                <div className="min-h-[60px] whitespace-pre-wrap break-words rounded-[10px] border border-white/[0.05] bg-[#081223] px-3 py-2 text-[13px] font-medium leading-relaxed text-white">
                  {beforeData.note ? String(beforeData.note) : "Tidak ada note"}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-[22px] border border-white/[0.05] bg-gradient-to-b from-[#121f3d] to-[#0c1b3a] p-6 shadow-xl">
            <div className="mb-4 flex items-center gap-3">
              <div className="grid h-[50px] w-[50px] shrink-0 place-items-center rounded-[16px] bg-[#3b82f6]/15 text-[#60a5fa] shadow-[0_0_25px_rgba(59,130,246,0.25)]">
                <Info className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-white">Informasi Tambahan</h3>
            </div>
            <div className="space-y-2.5">
              {Boolean(beforeData.durasi_zoom) && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#94a3b8]">Variasi</label>
                  <div className="flex min-h-[38px] items-center rounded-[10px] border border-white/[0.05] bg-[#081223] px-3 py-2 text-[13px] font-medium text-white">
                    {deletedDurasiLabel}
                  </div>
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-[#94a3b8]">Kategori</label>
                <div className="flex min-h-[38px] items-center rounded-[10px] border border-white/[0.05] bg-[#081223] px-3 py-2 text-[13px] font-medium capitalize text-white">
                  {formatVal(beforeData.kategori)}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#94a3b8]">Status</label>
                <div className="flex min-h-[38px] items-center rounded-[10px] border border-white/[0.05] bg-[#081223] px-3 py-2 text-[13px] font-medium capitalize text-white">
                  {formatVal(beforeData.status)}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#94a3b8]">Max User</label>
                <div className="flex min-h-[38px] items-center rounded-[10px] border border-white/[0.05] bg-[#081223] px-3 py-2 text-[13px] font-medium text-white">
                  {beforeData.max_user !== undefined && beforeData.max_user !== null ? String(beforeData.max_user) : "0"}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#94a3b8]">Expired Password</label>
                <div className="flex min-h-[38px] items-center rounded-[10px] border border-white/[0.05] bg-[#081223] px-3 py-2 text-[13px] font-medium text-white">
                  {formatShortDate(beforeData.expired_password)}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#94a3b8]">Created By</label>
                <div className="flex min-h-[38px] items-center rounded-[10px] border border-white/[0.05] bg-[#081223] px-3 py-2 text-[13px] font-medium text-white">
                  {formatVal(beforeData.created_by)}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#94a3b8]">Last Edited By</label>
                <div className="flex min-h-[38px] items-center rounded-[10px] border border-white/[0.05] bg-[#081223] px-3 py-2 text-[13px] font-medium text-white">
                  {formatVal(beforeData.last_edited_by)}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#94a3b8]">Last Edited At</label>
                <div className="flex min-h-[38px] items-center rounded-[10px] border border-white/[0.05] bg-[#081223] px-3 py-2 text-[13px] font-medium text-white">
                  {formatDateTimeWib(beforeData.last_edited_at)}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : isEdit && changes.length > 0 ? (
        <div className="rounded-[22px] border border-white/[0.06] bg-gradient-to-b from-[#0f172a] to-[#0a1223] p-6 shadow-xl">
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-white">
            <ArrowLeftRight className="h-4 w-4 text-cyan-400" /> Detail Perubahan
          </h3>
          <div className="space-y-4">
            {changes.map((c) => (
              <div
                key={c.label}
                className={cn(
                  "overflow-hidden rounded-[14px] border bg-[#0f172a]/35",
                  c.changed ? "border-amber-400/35" : "border-slate-400/15 opacity-65",
                )}
              >
                <div
                  className={cn(
                    "flex items-center border-b border-slate-400/10 px-4 py-2.5",
                    c.changed ? "bg-amber-400/10" : "bg-[#3b82f6]/10",
                  )}
                >
                  <span className={cn("text-[13px] font-bold", c.changed ? "text-amber-400" : "text-[#60a5fa]")}>
                    {c.label}
                  </span>
                  {c.changed && (
                    <span className="ml-2 inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-400/15 px-2 py-0.5 text-[11px] font-bold text-amber-400">
                      <Pencil className="h-2.5 w-2.5" /> Diubah
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2">
                  <div className="border-b border-slate-400/10 px-4 py-3.5 md:border-b-0 md:border-r">
                    <span className="mb-1.5 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-[#f87171]">
                      <XCircle className="h-3 w-3" /> Sebelumnya
                    </span>
                    <div className="whitespace-pre-wrap break-words text-xs font-medium text-white">
                      {formatVal(c.before)}
                    </div>
                  </div>
                  <div className="px-4 py-3.5">
                    <span className="mb-1.5 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-[#4ade80]">
                      <CheckCircle2 className="h-3 w-3" /> Sesudahnya
                    </span>
                    <div className="whitespace-pre-wrap break-words text-xs font-medium text-white">
                      {formatVal(c.after)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : changes.length > 0 ? (
        <div className="rounded-[22px] border border-white/[0.06] bg-gradient-to-b from-[#0f172a] to-[#0a1223] p-6 shadow-xl">
          <h3 className="mb-4 text-base font-bold text-white">Detail Perubahan</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-300">
                <tr>
                  <th className="p-3">Field</th>
                  <th className="p-3">Sebelumnya</th>
                  <th className="p-3">Sekarang</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {changes.map((c) => (
                  <tr key={c.label}>
                    <td className="p-3 font-semibold text-slate-200">{c.label}</td>
                    <td className="max-w-[360px] whitespace-pre-wrap break-words p-3 text-slate-300">{formatVal(c.before)}</td>
                    <td className="max-w-[360px] whitespace-pre-wrap break-words p-3 text-white">{formatVal(c.after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-[18px] border border-blue-400/25 bg-blue-500/10 p-5 text-xs text-blue-200">
          Detail perubahan belum tersedia untuk log ini.
        </div>
      )}
    </div>
  );
}
