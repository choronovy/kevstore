import { useEffect, useState } from "react";
import { ArrowLeft, Info, User, X } from "lucide-react";
import { accountKey, storeClient, type JenisAkunItem, type StoreAccount } from "@/lib/desktop-bridge";

const DEFAULT_PRODUCTS = ["SPOTIFY", "APPLE MUSIC", "GEMINI", "ZOOM", "ADOBE"];
const HIDDEN_PRODUCTS = new Set(["LEONARDO", "GROK"]);

const KATEGORI_ITEMS = [
  { value: "private", label: "Private" },
  { value: "sharing", label: "Sharing" },
  { value: "belum_terjual", label: "Belum Terjual" },
  { value: "done", label: "Done" },
  { value: "1bulan", label: "1 Bulan" },
  { value: "2bulan", label: "2 Bulan" },
  { value: "3bulan", label: "3 Bulan" },
  { value: "4bulan", label: "4 Bulan" },
  { value: "1tahun", label: "1 Tahun" },
];

const STATUS_ITEMS = [
  { value: "aktif", label: "Aktif" },
  { value: "verif", label: "Verif" },
  { value: "deactived", label: "Akun Bermasalah" },
  { value: "ban", label: "Ban" },
  { value: "tidak_preimum", label: "Tidak Premium" },
  { value: "lainnya", label: "Lainnya" },
  { value: "terjual", label: "Terjual" },
];

const FORM_INPUT_CLASS =
  "w-full rounded-[10px] border border-[#1e3a5f] bg-[#081223] px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-[#3b82f6] focus:ring-2 focus:ring-blue-500/20";

function formatShortDate(dateStr?: string | null) {
  if (!dateStr) return "-";
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function formatDateTimeWib(dtStr?: string | null) {
  if (!dtStr) return "-";
  const d = new Date(dtStr.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return dtStr;
  const datePart = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const timePart = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${datePart} ${timePart} WIB`;
}

export function AccountFormPage({
  initial,
  jenisList,
  onCancel,
  onSaved,
}: {
  initial: StoreAccount | null;
  jenisList: JenisAkunItem[];
  onCancel: () => void;
  onSaved: (message: string) => void;
}) {
  const [namaAkun, setNamaAkun] = useState("APPLE MUSIC");
  const [durasiZoom, setDurasiZoom] = useState("");
  const [kategori, setKategori] = useState("private");
  const [status, setStatus] = useState("aktif");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [twoFa, setTwoFa] = useState("");
  const [passwordAkses, setPasswordAkses] = useState("");
  const [website, setWebsite] = useState("");
  const [maxUser, setMaxUser] = useState(0);
  const [expiredPassword, setExpiredPassword] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    if (initial) {
      setNamaAkun(initial.nama_akun || "");
      setDurasiZoom(initial.durasi_zoom || "");
      setKategori(initial.kategori || "belum_terjual");
      setStatus(initial.status || "aktif");
      setUsername(initial.username || "");
      setPassword(initial.password || "");
      setTwoFa(initial.two_fa || "");
      setPasswordAkses(initial.password_akses || "");
      setWebsite(initial.website || "");
      setMaxUser(Number(initial.max_user ?? 0));
      setExpiredPassword(initial.expired_password || "");
      setNote(initial.note || "");
    } else {
      setNamaAkun("APPLE MUSIC");
      setDurasiZoom("");
      setKategori("private");
      setStatus("aktif");
      setUsername("");
      setPassword("");
      setTwoFa("");
      setPasswordAkses("");
      setWebsite("");
      setMaxUser(0);
      setExpiredPassword("");
      setNote("");
    }
  }, [initial]);

  const upperProd = namaAkun.trim().toUpperCase();
  const isZoom = upperProd.startsWith("ZOOM");
  const isAdobe = upperProd === "ADOBE";
  const isGeminiOrAdobe = upperProd === "GEMINI" || isAdobe;
  const productSuggestions = Array.from(
    new Set([...DEFAULT_PRODUCTS, ...jenisList.map((j) => j.nama_akun.toUpperCase())]),
  ).filter((p) => !HIDDEN_PRODUCTS.has(p));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload: Partial<StoreAccount> = {
        nama_akun: namaAkun,
        durasi_zoom: isZoom ? durasiZoom || "1_bulan" : null,
        kategori,
        status,
        username,
        password,
        two_fa: twoFa || null,
        password_akses: passwordAkses || null,
        website,
        max_user: Number(maxUser || 0),
        expired_password: expiredPassword || null,
        note,
      };
      const res = initial
        ? await storeClient.updateAkun(accountKey(initial), payload)
        : await storeClient.createAkun(payload);
      onSaved(res?.message || (initial ? "Akun diperbarui" : "Akun ditambahkan"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan akun.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 text-white">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">{initial ? "Edit Akun" : "Tambah Akun"}</h1>
      </div>

      <div className="rounded-[18px] border border-white/[0.08] bg-[#0b1f3a] p-6 shadow-xl">
        {error && (
          <div className="mb-4 rounded-xl border border-red-400/35 bg-red-500/15 px-4 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#cbd5e1]">Nama Akun</span>
              <input
                required
                list="kevstoreProductSuggestions"
                value={namaAkun}
                onChange={(e) => setNamaAkun(e.target.value)}
                className={FORM_INPUT_CLASS}
              />
              <datalist id="kevstoreProductSuggestions">
                {productSuggestions.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </label>

            {isZoom && (
              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-[#cbd5e1]">Variasi Zoom</span>
                <select
                  required={isZoom}
                  value={durasiZoom}
                  onChange={(e) => setDurasiZoom(e.target.value)}
                  className={FORM_INPUT_CLASS}
                >
                  <option value="">Pilih variasi</option>
                  <option value="14_hari">14 Hari</option>
                  <option value="1_bulan">1 Bulan</option>
                </select>
              </label>
            )}

            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#cbd5e1]">Kategori</span>
              <select value={kategori} onChange={(e) => setKategori(e.target.value)} className={FORM_INPUT_CLASS}>
                {KATEGORI_ITEMS.map((k) => (
                  <option key={k.value} value={k.value}>{k.label}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#cbd5e1]">Status</span>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className={FORM_INPUT_CLASS}>
                {STATUS_ITEMS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#cbd5e1]">Username</span>
              <input required value={username} onChange={(e) => setUsername(e.target.value)} className={FORM_INPUT_CLASS} />
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#cbd5e1]">Password</span>
              <input required value={password} onChange={(e) => setPassword(e.target.value)} className={FORM_INPUT_CLASS} />
            </label>

            {(isGeminiOrAdobe || twoFa !== "") && (
              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-[#cbd5e1]">2FA</span>
                <input value={twoFa} onChange={(e) => setTwoFa(e.target.value)} className={FORM_INPUT_CLASS} />
              </label>
            )}

            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#cbd5e1]">{isAdobe ? "Akses" : "Website"}</span>
              <input value={website} onChange={(e) => setWebsite(e.target.value)} className={FORM_INPUT_CLASS} />
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#cbd5e1]">Password Akses</span>
              <input value={passwordAkses} onChange={(e) => setPasswordAkses(e.target.value)} className={FORM_INPUT_CLASS} />
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#cbd5e1]">Max User</span>
              <input type="number" min={0} value={maxUser} onChange={(e) => setMaxUser(Number(e.target.value))} className={FORM_INPUT_CLASS} />
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#cbd5e1]">Expired Password</span>
              <input type="date" value={expiredPassword} onChange={(e) => setExpiredPassword(e.target.value)} className={FORM_INPUT_CLASS} />
            </label>

            <label className="block md:col-span-2">
              <span className="mb-2 block text-xs font-semibold text-[#cbd5e1]">Note</span>
              <textarea
                rows={4}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={FORM_INPUT_CLASS}
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg bg-[#64748b] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#475569]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0d6efd] px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : initial ? "Simpan Perubahan" : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function BulkCreatePage({
  jenisList,
  initialProduct = "APPLE MUSIC",
  onCancel,
  onSaved,
}: {
  jenisList: JenisAkunItem[];
  initialProduct?: string;
  onCancel: () => void;
  onSaved: (message: string) => void;
}) {
  const [namaAkun, setNamaAkun] = useState(initialProduct || "APPLE MUSIC");
  const [durasiZoom, setDurasiZoom] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const productOptions = Array.from(
    new Set([...DEFAULT_PRODUCTS, ...jenisList.map((j) => j.nama_akun.toUpperCase())]),
  ).filter((p) => !HIDDEN_PRODUCTS.has(p));
  const upperProd = namaAkun.trim().toUpperCase();
  const isZoom = upperProd === "ZOOM";
  const isGemini = upperProd === "GEMINI";
  const isAdobe = upperProd === "ADOBE";
  const usesEmailFormat = isGemini || isAdobe;

  const formatProductLabel = (p: string) =>
    p
      .toLowerCase()
      .replace(/\b\w/g, (ch) => ch.toUpperCase());

  const formatHelp = isAdobe
    ? "Format Adobe: password akun lalu email:password akses:token:uuid; baris pemisah - boleh digunakan. Daftar email, baris Syarat & Ketentuan, lalu Akses email juga didukung. Format pemisah | yang lama tetap didukung."
    : isGemini
      ? "Format Gemini: tempel daftar bernomor Email, Password, dan 2FA."
      : isZoom || upperProd === "APPLE MUSIC" || upperProd === "SPOTIFY"
        ? `Format ${upperProd === "SPOTIFY" ? "Spotify" : isZoom ? "Zoom" : "Apple Music"}: username|password, daftar bernomor (1. email | password), atau format Email & Password.`
        : "Format: username|password. Satu akun ditulis dalam satu baris.";

  const placeholderText = isAdobe
    ? "PasswordAkun123\nuser@hotmail.com:passwordAkses123:token:uuid\n\natau\n\nuser1@example.com\nuser2@example.com\n\nSyarat & Ketentuan\n- Akses email mail.example.com"
    : isGemini
      ? "1. Email: user1@gmail.com\n- Password: password123 2fa : https://totp.example/#/secret"
      : upperProd === "APPLE MUSIC" || upperProd === "SPOTIFY"
        ? "username1|password1\n1. arthurlubo59@orderbyaa.online | Termination$30\n\n3. Email: witarupa45@dusasla.com\n- Password: Masuk@123"
        : isZoom
          ? "username1|password1\n5. Email: vaziga@zovlyx.fun\n- Password: Masuk123"
          : "username1|password1\nusername2|password2";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await storeClient.bulkCreateAkun({
        bulk_accounts: bulkText,
        defaults: {
          product: upperProd,
          nama_akun: isZoom ? (durasiZoom === "14_hari" ? "ZOOM 14 HARI" : "ZOOM 1 BULAN") : upperProd,
          durasi_zoom: isZoom ? durasiZoom || "1_bulan" : null,
          kategori: "belum_terjual",
          status: "aktif",
          max_user: 0,
        },
      });
      setBulkText("");
      onSaved(res?.message || "Bulk tambah akun selesai.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk tambah gagal.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 text-white">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Bulk Tambah Akun</h1>
      </div>

      <div className="rounded-[18px] border border-white/[0.06] bg-[#0b2147] p-6 shadow-xl">
        <div className="mb-4">
          <h2 className="text-base font-bold text-white">Tambah Stok {namaAkun}</h2>
          <p className="mt-1 text-xs text-[#8fb3e8]">{formatHelp}</p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-400/35 bg-red-500/15 px-4 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#dbe7ff]">Jenis Akun</span>
            <select
              value={namaAkun}
              onChange={(e) => {
                setNamaAkun(e.target.value);
                if (e.target.value.trim().toUpperCase() !== "ZOOM") {
                  setDurasiZoom("");
                }
              }}
              className="w-full rounded-[12px] border border-[#16366f] bg-[#081225] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#60a5fa]"
            >
              {productOptions.map((p) => (
                <option key={p} value={p}>{formatProductLabel(p)}</option>
              ))}
            </select>
          </label>

          {isZoom && (
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#dbe7ff]">Variasi Zoom</span>
              <select
                required={isZoom}
                value={durasiZoom}
                onChange={(e) => setDurasiZoom(e.target.value)}
                className="w-full rounded-[12px] border border-[#16366f] bg-[#081225] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#60a5fa]"
              >
                <option value="">Pilih variasi</option>
                <option value="14_hari">14 Hari</option>
                <option value="1_bulan">1 Bulan</option>
              </select>
            </label>
          )}

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#dbe7ff]">Daftar Akun</span>
            <textarea
              required
              rows={9}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={placeholderText}
              className="min-h-[240px] w-full rounded-[12px] border border-[#16366f] bg-[#081225] p-3.5 font-mono text-xs leading-relaxed text-white outline-none placeholder:text-[#9cc3ff] focus:border-[#60a5fa]"
            />
          </label>

          <div className="rounded-[12px] border border-[#60a5fa]/20 bg-[#60a5fa]/[0.12] px-3.5 py-2.5 text-xs text-[#a9c7f5]">
            Default: <strong className="text-[#dbe7ff]">Nama Akun {upperProd}</strong>,{" "}
            <strong className="text-[#dbe7ff]">Kategori Belum Terjual</strong>,{" "}
            <strong className="text-[#dbe7ff]">Status Aktif</strong>, <strong className="text-[#dbe7ff]">Max User 0</strong>.
            {usesEmailFormat
              ? ` Kolom 2FA disimpan untuk ${isGemini ? "Gemini" : "Adobe"} dan boleh kosong.`
              : ""}
            {isZoom ? " Pilih variasi Zoom 14 Hari atau 1 Bulan." : ""}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg bg-[#64748b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#475569]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0d6efd] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : "Simpan Semua"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AccountDetailPage({
  account,
  onBack,
}: {
  account: StoreAccount;
  onBack: () => void;
}) {
  const upperProd = (account.nama_akun || "").trim().toUpperCase();
  const isZoom = /^ZOOM(?:\s|$)/.test(upperProd);
  const isGemini = upperProd === "GEMINI";
  const isAdobe = upperProd === "ADOBE";
  const zoomLabel =
    account.durasi_zoom === "14_hari" ? "14 Hari" : account.durasi_zoom === "1_bulan" ? "1 Bulan" : "-";

  const kategoriLabelMap: Record<string, string> = {
    private: "Private",
    sharing: "Sharing",
    belum_terjual: "Belum_terjual",
    done: "Done",
  };

  return (
    <div className="space-y-5 text-white">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Detail Akun</h1>
        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
          <button type="button" onClick={onBack} className="hover:text-white">
            Home
          </button>
          <span>/</span>
          <button type="button" onClick={onBack} className="hover:text-white">
            Kelola Akun
          </button>
          <span>/</span>
          <span className="text-slate-200">Detail</span>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[2fr_1fr]">
        {/* LEFT CARD matching detail_akun.php */}
        <div className="rounded-[22px] border border-white/[0.05] bg-gradient-to-b from-[#121f3d] to-[#0c1b3a] p-6 shadow-xl">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="grid h-[60px] w-[60px] shrink-0 place-items-center rounded-[18px] bg-[#22c55e]/15 text-[#4ade80] shadow-[0_0_25px_rgba(34,197,94,0.25)]">
                <User className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white">{account.nama_akun || "-"}</h2>
                <span className="mt-1 inline-block rounded-lg bg-[#0d6efd] px-3 py-1 text-xs font-semibold text-white">
                  {kategoriLabelMap[account.kategori] || account.kategori || "-"}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 rounded-[14px] bg-gradient-to-r from-[#2563eb] to-[#4f46e5] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_0_25px_rgba(59,130,246,0.35)] transition hover:brightness-110"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-2 block text-sm font-medium text-[#94a3b8]">Username</label>
              <div className="flex min-h-[52px] items-center break-all rounded-[14px] border border-white/[0.05] bg-[#081223] px-4 py-3 text-sm font-medium text-white">
                {account.username || "-"}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-[#94a3b8]">Password</label>
              <div className="flex min-h-[52px] items-center break-all rounded-[14px] border border-white/[0.05] bg-[#081223] px-4 py-3 text-sm font-medium text-white">
                {account.password || "-"}
              </div>
            </div>

            {isGemini && (
              <div>
                <label className="mb-2 block text-sm font-medium text-[#94a3b8]">2FA</label>
                <div className="flex min-h-[52px] items-center break-all rounded-[14px] border border-white/[0.05] bg-[#081223] px-4 py-3 text-sm font-medium text-white">
                  {account.two_fa || "-"}
                </div>
              </div>
            )}

            {isAdobe && (
              <div>
                <label className="mb-2 block text-sm font-medium text-[#94a3b8]">Password Akses</label>
                <div className="flex min-h-[52px] items-center break-all rounded-[14px] border border-white/[0.05] bg-[#081223] px-4 py-3 text-sm font-medium text-white">
                  {account.password_akses || "-"}
                </div>
              </div>
            )}

            <div>
              <label className="mb-2 block text-sm font-medium text-[#94a3b8]">{isAdobe ? "Akses" : "Website"}</label>
              <div className="flex min-h-[52px] items-center break-all rounded-[14px] border border-white/[0.05] bg-[#081223] px-4 py-3 text-sm font-medium text-white">
                {account.website || "-"}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-[#94a3b8]">Note</label>
              <div className="min-h-[150px] whitespace-pre-wrap break-words rounded-[14px] border border-white/[0.05] bg-[#081223] px-4 py-3.5 text-sm font-medium leading-7 text-white">
                {account.note || "Tidak ada note"}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT CARD: Informasi Tambahan matching detail_akun.php */}
        <div className="rounded-[22px] border border-white/[0.05] bg-gradient-to-b from-[#121f3d] to-[#0c1b3a] p-6 shadow-xl">
          <div className="mb-5 flex items-center gap-3">
            <div className="grid h-[56px] w-[56px] shrink-0 place-items-center rounded-[18px] bg-[#3b82f6]/15 text-[#60a5fa] shadow-[0_0_25px_rgba(59,130,246,0.25)]">
              <Info className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-white">Informasi Tambahan</h3>
          </div>

          <div className="space-y-3">
            {isZoom && (
              <div>
                <label className="mb-2 block text-sm font-medium text-[#94a3b8]">Variasi Zoom</label>
                <div className="flex min-h-[52px] items-center rounded-[14px] border border-white/[0.05] bg-[#081223] px-4 py-3 text-sm font-medium text-white">
                  {zoomLabel}
                </div>
              </div>
            )}

            <div>
              <label className="mb-2 block text-sm font-medium text-[#94a3b8]">Max User</label>
              <div className="flex min-h-[52px] items-center rounded-[14px] border border-white/[0.05] bg-[#081223] px-4 py-3 text-sm font-medium text-white">
                {account.max_user ?? 0}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-[#94a3b8]">Expired Password</label>
              <div className="flex min-h-[52px] items-center rounded-[14px] border border-white/[0.05] bg-[#081223] px-4 py-3 text-sm font-medium text-white">
                {formatShortDate(account.expired_password)}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-[#94a3b8]">Created By</label>
              <div className="flex min-h-[52px] items-center rounded-[14px] border border-white/[0.05] bg-[#081223] px-4 py-3 text-sm font-medium text-white">
                {account.created_by || "-"}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-[#94a3b8]">Last Edited By</label>
              <div className="flex min-h-[52px] items-center rounded-[14px] border border-white/[0.05] bg-[#081223] px-4 py-3 text-sm font-medium text-white">
                {account.last_edited_by || "-"}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-[#94a3b8]">Last Edited At</label>
              <div className="flex min-h-[52px] items-center rounded-[14px] border border-white/[0.05] bg-[#081223] px-4 py-3 text-sm font-medium text-white">
                {formatDateTimeWib(account.last_edited_at)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface BulkEditRowState {
  key: string;
  id_akun?: number | null;
  local_id?: string | null;
  row_uid?: number;
  display_id: string | number;
  nama_akun: string;
  durasi_zoom: string;
  kategori: string;
  status: string;
  username: string;
  password: string;
  website: string;
  password_akses: string;
  max_user: string;
  expired_password: string;
  note: string;
}

interface BulkEditModalProps {
  open: boolean;
  selectedAccounts: StoreAccount[];
  isPasswordExpPage?: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function BulkEditModal({
  open,
  selectedAccounts,
  isPasswordExpPage = false,
  onClose,
  onSaved,
}: BulkEditModalProps) {
  const [rows, setRows] = useState<BulkEditRowState[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setRows(
      selectedAccounts.map((acc) => {
        const expRaw = acc.expired_password ? String(acc.expired_password).slice(0, 10) : "";
        return {
          key: String(accountKey(acc)),
          id_akun: acc.id_akun ?? null,
          local_id: acc.local_id ?? null,
          row_uid: acc.row_uid,
          display_id: acc.id_akun || acc.local_id || acc.row_uid || "-",
          nama_akun: acc.nama_akun || "",
          durasi_zoom: acc.durasi_zoom || "",
          kategori: isPasswordExpPage ? "belum_terjual" : acc.kategori || "belum_terjual",
          status: isPasswordExpPage ? "aktif" : acc.status || "aktif",
          username: acc.username || "",
          password: acc.password || "",
          website: acc.website || "",
          password_akses: acc.password_akses || "",
          max_user: isPasswordExpPage ? "0" : String(acc.max_user ?? 0),
          expired_password: isPasswordExpPage ? "" : /^\d{4}-\d{2}-\d{2}$/.test(expRaw) ? expRaw : "",
          note: acc.note || "",
        };
      }),
    );
  }, [open, selectedAccounts, isPasswordExpPage]);

  if (!open) return null;

  const updateRow = (idx: number, patch: Partial<BulkEditRowState>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const updates: Array<Partial<StoreAccount>> = rows.map((r) => {
        const isZoom = r.nama_akun.trim().toUpperCase().startsWith("ZOOM");
        return {
          id_akun: r.id_akun,
          local_id: r.local_id,
          row_uid: r.row_uid,
          nama_akun: r.nama_akun.trim(),
          durasi_zoom: isZoom ? r.durasi_zoom || null : null,
          kategori: r.kategori,
          status: r.status,
          username: r.username,
          password: r.password,
          website: r.website,
          password_akses: r.password_akses || null,
          max_user: Number(r.max_user || 0),
          expired_password: r.expired_password || null,
          note: r.note,
        };
      });
      const res = await storeClient.bulkUpdateAkun(updates);
      onSaved(res?.message || "Bulk edit berhasil.");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk edit gagal.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1055] grid place-items-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="flex max-h-[calc(100vh-32px)] w-full max-w-5xl flex-col overflow-hidden rounded-[18px] border border-white/[0.08] bg-[#0b1739] text-white shadow-[0_12px_40px_rgba(0,0,0,0.5)]">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <h3 className="text-base font-bold text-white">Bulk Edit Akun</h3>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="max-h-[calc(100vh-210px)] flex-1 space-y-4 overflow-y-auto p-6">
            {error && (
              <div className="rounded-xl border border-red-400/35 bg-red-500/15 px-4 py-2.5 text-xs text-red-200">
                {error}
              </div>
            )}

            {rows.map((row, idx) => {
              const upperProd = row.nama_akun.trim().toUpperCase();
              const isZoom = upperProd.startsWith("ZOOM");
              const isAdobe = upperProd === "ADOBE";

              return (
                <div
                  key={row.key}
                  className="rounded-[14px] border border-white/[0.08] bg-[#081225]/55 p-5"
                >
                  <div className="mb-3.5 text-sm font-bold text-white">
                    {row.nama_akun || "Akun"} #{row.display_id}
                  </div>

                  {isPasswordExpPage ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <label className="block">
                        <span className="mb-1.5 block text-xs font-medium text-[#cbd5e1]">Username</span>
                        <input
                          value={row.username}
                          onChange={(e) => updateRow(idx, { username: e.target.value })}
                          className={FORM_INPUT_CLASS}
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block text-xs font-medium text-[#cbd5e1]">Password</span>
                        <input
                          value={row.password}
                          onChange={(e) => updateRow(idx, { password: e.target.value })}
                          className={FORM_INPUT_CLASS}
                        />
                      </label>
                      <label className="block md:col-span-2">
                        <span className="mb-1.5 block text-xs font-medium text-[#cbd5e1]">Note</span>
                        <textarea
                          rows={3}
                          value={row.note}
                          onChange={(e) => updateRow(idx, { note: e.target.value })}
                          className={FORM_INPUT_CLASS}
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <label className="block">
                        <span className="mb-1.5 block text-xs font-medium text-[#cbd5e1]">Nama Akun</span>
                        <input
                          value={row.nama_akun}
                          onChange={(e) => {
                            const val = e.target.value;
                            const nextIsZoom = val.trim().toUpperCase().startsWith("ZOOM");
                            updateRow(idx, {
                              nama_akun: val,
                              durasi_zoom: nextIsZoom ? row.durasi_zoom : "",
                            });
                          }}
                          className={FORM_INPUT_CLASS}
                        />
                      </label>

                      {isZoom && (
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-medium text-[#cbd5e1]">Variasi Zoom</span>
                          <select
                            required={isZoom}
                            value={row.durasi_zoom}
                            onChange={(e) => updateRow(idx, { durasi_zoom: e.target.value })}
                            className={FORM_INPUT_CLASS}
                          >
                            <option value="">Pilih variasi</option>
                            <option value="14_hari">14 Hari</option>
                            <option value="1_bulan">1 Bulan</option>
                          </select>
                        </label>
                      )}

                      <label className="block">
                        <span className="mb-1.5 block text-xs font-medium text-[#cbd5e1]">Kategori</span>
                        <select
                          value={row.kategori}
                          onChange={(e) => updateRow(idx, { kategori: e.target.value })}
                          className={FORM_INPUT_CLASS}
                        >
                          {KATEGORI_ITEMS.map((k) => (
                            <option key={k.value} value={k.value}>{k.label}</option>
                          ))}
                        </select>
                      </label>

                      <label className="block">
                        <span className="mb-1.5 block text-xs font-medium text-[#cbd5e1]">Status</span>
                        <select
                          value={row.status}
                          onChange={(e) => updateRow(idx, { status: e.target.value })}
                          className={FORM_INPUT_CLASS}
                        >
                          {STATUS_ITEMS.map((s) => (
                            <option key={s.value} value={s.value}>{s.label}</option>
                          ))}
                        </select>
                      </label>

                      <label className="block">
                        <span className="mb-1.5 block text-xs font-medium text-[#cbd5e1]">Username</span>
                        <input
                          value={row.username}
                          onChange={(e) => updateRow(idx, { username: e.target.value })}
                          className={FORM_INPUT_CLASS}
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1.5 block text-xs font-medium text-[#cbd5e1]">Password</span>
                        <input
                          value={row.password}
                          onChange={(e) => updateRow(idx, { password: e.target.value })}
                          className={FORM_INPUT_CLASS}
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1.5 block text-xs font-medium text-[#cbd5e1]">
                          {isAdobe ? "Akses" : "Website"}
                        </span>
                        <input
                          value={row.website}
                          onChange={(e) => updateRow(idx, { website: e.target.value })}
                          className={FORM_INPUT_CLASS}
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1.5 block text-xs font-medium text-[#cbd5e1]">Password Akses</span>
                        <input
                          value={row.password_akses}
                          onChange={(e) => updateRow(idx, { password_akses: e.target.value })}
                          className={FORM_INPUT_CLASS}
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1.5 block text-xs font-medium text-[#cbd5e1]">Max User</span>
                        <input
                          type="number"
                          min={0}
                          value={row.max_user}
                          onChange={(e) => updateRow(idx, { max_user: e.target.value })}
                          className={FORM_INPUT_CLASS}
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1.5 block text-xs font-medium text-[#cbd5e1]">Expired Password</span>
                        <input
                          type="date"
                          value={row.expired_password}
                          onChange={(e) => updateRow(idx, { expired_password: e.target.value })}
                          className={FORM_INPUT_CLASS}
                        />
                      </label>

                      <label className="block md:col-span-2">
                        <span className="mb-1.5 block text-xs font-medium text-[#cbd5e1]">Note</span>
                        <textarea
                          rows={3}
                          value={row.note}
                          onChange={(e) => updateRow(idx, { note: e.target.value })}
                          className={FORM_INPUT_CLASS}
                        />
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-white/[0.08] px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#64748b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#475569]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#2563eb] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
