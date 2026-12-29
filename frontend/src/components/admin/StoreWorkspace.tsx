import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Box,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clipboard,
  Clock,
  Download,
  Edit3,
  Eye,
  Filter,
  Info,
  KeyRound,
  Layers,
  Music,
  Palette,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import {
  accountKey,
  jenisAkunKey,
  noteKey,
  storeClient,
  type ActivityLogItem,
  type BinAkunItem,
  type DashboardPayload,
  type JenisAkunItem,
  type KepegawaianPayload,
  type NoteItem,
  type StoreAccount,
} from "@/lib/desktop-bridge";
import { cn } from "@/lib/utils";
import {
  AccountDetailPage,
  AccountFormPage,
  BulkCreatePage,
  BulkEditModal,
} from "./AccountModals";
import { ActivityDetailPage } from "./ActivityDetailPage";

export type AdminViewId =
  | "dashboard"
  | "accounts"
  | "penjualan"
  | "deactived"
  | "expired"
  | "keep"
  | "jenis_akun"
  | "bin"
  | "notifications"
  | "activities"
  | "employees"
  | "profile";

interface StoreWorkspaceProps {
  view: AdminViewId;
  refreshSignal?: number;
  productFilterFromNav?: string;
  globalSearch?: string;
  currentUser?: { name?: string; email?: string; role?: string } | null;
  onNavigate?: (view: AdminViewId, product?: string) => void;
}

const KATEGORI_LABELS: Record<string, string> = {
  private: "Private",
  sharing: "Sharing",
  belum_terjual: "Belum Terjual",
  done: "Done",
  "1bulan": "1 Bulan",
  "2bulan": "2 Bulan",
  "3bulan": "3 Bulan",
  "4bulan": "4 Bulan",
  "1tahun": "1 Tahun",
};

const STATUS_LABELS: Record<string, string> = {
  aktif: "Aktif",
  terjual: "Terjual",
  verif: "Verif",
  deactived: "Akun Bermasalah",
  ban: "Ban",
  tidak_preimum: "Tidak Premium",
  lainnya: "Lainnya",
};

function normStatus(s?: string | null) {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function statusBadgeClass(status: string) {
  const s = normStatus(status);
  if (s === "aktif" || s === "terjual") return "border-[#22c55e] bg-[#22c55e]/15 text-[#4ade80]";
  return "border-[#ef4444] bg-[#ef4444]/15 text-[#f87171]";
}

function kategoriBadgeClass(kategori: string) {
  const k = (kategori || "").toLowerCase();
  if (k === "private" || k === "done") {
    return "border-[#3b82f6] bg-[#3b82f6]/15 text-[#60a5fa]";
  }
  return "border-[#eab308] bg-[#eab308]/15 text-[#facc15]";
}

function SpotifyIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21Zm4.82 15.14a.65.65 0 0 1-.9.22c-2.46-1.5-5.56-1.84-9.21-1a.65.65 0 0 1-.29-1.27c3.99-.91 7.42-.52 10.18 1.16a.65.65 0 0 1 .22.89Zm1.29-2.86a.82.82 0 0 1-1.12.27c-2.82-1.73-7.12-2.23-10.45-1.22a.82.82 0 1 1-.48-1.56c3.8-1.15 8.53-.59 11.78 1.4a.82.82 0 0 1 .27 1.11Zm.11-2.98c-3.38-2.01-8.95-2.19-12.18-1.21a.98.98 0 0 1-.57-1.88c3.71-1.13 9.86-.91 13.75 1.4a.98.98 0 0 1-1 1.69Z" />
    </svg>
  );
}

function accountLimit(namaAkun: string, kategori: string) {
  const p = (namaAkun || "").trim().toUpperCase();
  if (p === "ADOBE") return 2;
  if (["SPOTIFY", "APPLE MUSIC", "GEMINI"].includes(p) || /^ZOOM(?:\s|$)/.test(p)) return 1;
  return (kategori || "").toLowerCase() === "private" ? 1 : 4;
}

function zoomDurationValue(acc: StoreAccount) {
  const name = (acc.nama_akun || "").trim().toUpperCase();
  if (!/^ZOOM(?:\s|$)/.test(name)) return "";
  return acc.durasi_zoom || (name === "ZOOM 14 HARI" ? "14_hari" : name === "ZOOM 1 BULAN" ? "1_bulan" : "");
}

function zoomDurationLabel(acc: StoreAccount) {
  const dur = zoomDurationValue(acc);
  if (dur === "14_hari") return "14 Hari";
  if (dur === "1_bulan") return "1 Bulan";
  return "";
}

function adminBadgeStyle(name?: string | null) {
  const n = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (n === "admin utama") return "border-[#3b82f6] text-[#60a5fa]";
  if (["admin 1", "admin1", "admin_1"].includes(n)) return "border-[#22c55e] text-[#4ade80]";
  if (["admin 2", "admin2", "admin_2"].includes(n)) return "border-[#facc15] text-[#facc15]";
  if (["admin 3", "admin3", "admin_3"].includes(n)) return "border-[#ef4444] text-[#f87171]";
  return "border-[#475569] text-[#cbd5e1]";
}

function daysInMonth(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  if (!y || !m) return 30;
  return new Date(y, m, 0).getDate();
}

export function StoreWorkspace({
  view,
  refreshSignal = 0,
  productFilterFromNav = "",
  globalSearch = "",
  currentUser = null,
  onNavigate,
}: StoreWorkspaceProps) {
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [accounts, setAccounts] = useState<StoreAccount[]>([]);
  const [jenisList, setJenisList] = useState<JenisAkunItem[]>([]);
  const [binList, setBinList] = useState<BinAkunItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [activities, setActivities] = useState<ActivityLogItem[]>([]);
  const [kepegawaian, setKepegawaian] = useState<KepegawaianPayload | null>(null);
  const [bulan, setBulan] = useState(() => new Date().toISOString().slice(0, 7));

  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Dashboard table state
  const [dashProduct, setDashProduct] = useState("");
  const [dashSearch, setDashSearch] = useState("");
  const [dashPerPage, setDashPerPage] = useState(10);
  const [dashPage, setDashPage] = useState(1);
  const [openNotifGroup, setOpenNotifGroup] = useState<string>("expired");

  // Kelola akun filters & pagination
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterKategori, setFilterKategori] = useState("");
  const [filterProduk, setFilterProduk] = useState(productFilterFromNav);
  const [filterZoomDur, setFilterZoomDur] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [selectedKeys, setSelectedKeys] = useState<Array<string | number>>([]);
  const [copiedId, setCopiedId] = useState<string | number | null>(null);

  // Penjualan state
  const [salesPeriod, setSalesPeriod] = useState<"harian" | "mingguan" | "semua">("harian");

  // Bin state
  const [binProduct, setBinProduct] = useState("");
  const [binSearch, setBinSearch] = useState("");
  const [binPerPage, setBinPerPage] = useState(10);
  const [binPage, setBinPage] = useState(1);

  // Activity filter
  const [actSearch, setActSearch] = useState("");
  const [actDateFrom, setActDateFrom] = useState("");
  const [actDateTo, setActDateTo] = useState("");

  // Subpages (Detail / Tambah / Edit / Bulk Tambah / Detail Aktivitas full-page views matching web) & Bulk Edit Modal
  const [subPage, setSubPage] = useState<
    | null
    | { type: "detail"; account: StoreAccount }
    | { type: "edit"; account: StoreAccount }
    | { type: "create" }
    | { type: "bulk_create" }
    | { type: "activity_detail"; activity: ActivityLogItem }
  >(null);
  const [bulkEditOpen, setBulkEditOpen] = useState(false);

  // Notes form
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);

  // Jenis akun form
  const [jenisName, setJenisName] = useState("");
  const [jenisSlug, setJenisSlug] = useState("");
  const [jenisWebsite, setJenisWebsite] = useState("");
  const [jenisStatus, setJenisStatus] = useState<"aktif" | "nonaktif">("aktif");

  useEffect(() => {
    setFilterProduk(productFilterFromNav);
    setFilterZoomDur("");
    setPage(1);
    setSubPage(null);
  }, [view, productFilterFromNav]);

  useEffect(() => {
    if (globalSearch !== undefined && globalSearch !== "") {
      setSearch(globalSearch);
      setPage(1);
    }
  }, [globalSearch]);

  const notify = (text: string, type: "ok" | "err" = "ok") => {
    setBanner({ type, text });
    window.setTimeout(() => {
      setBanner((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, akuns, jenis] = await Promise.all([
        storeClient.dashboard(),
        storeClient.listAkun(),
        storeClient.listJenisAkun().catch(() => []),
      ]);
      setDashboard(dash);
      setAccounts(akuns);
      setJenisList(jenis);

      if (view === "bin") {
        setBinList(await storeClient.listBin().catch(() => []));
      } else if (view === "keep") {
        setNotes(await storeClient.listNotes().catch(() => []));
      } else if (view === "activities") {
        setActivities(await storeClient.listActivity().catch(() => []));
      } else if (view === "employees") {
        setKepegawaian(await storeClient.getKepegawaian(bulan).catch(() => null));
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : "Gagal memuat data.", "err");
    } finally {
      setLoading(false);
    }
  }, [view, bulan]);

  useEffect(() => {
    void loadAll();
  }, [loadAll, refreshSignal]);

  const dashboardCopyAndSell = async (acc: StoreAccount) => {
    const rawName = (acc.nama_akun || "").trim().toUpperCase();
    const product = /^ZOOM(?:\s|$)/.test(rawName) ? "ZOOM" : rawName;
    const twoFa = String(acc.two_fa || "").trim();
    const uname = acc.username || "";
    const pass = acc.password || "";

    if (product === "GEMINI" && twoFa === "") {
      notify("Data 2FA Gemini masih kosong. Isi 2FA terlebih dahulu.", "err");
      return;
    }

    const copyText =
      product === "GEMINI"
        ? twoFa
        : product === "SPOTIFY"
          ? `Username : ${uname}\nPassword : ${pass}\nDi ketik ulang ka jangan di salin\n❗️Dilarang ganti username & email\n❗️Melanggar peraturan diatas nogaransi\n❗️Disarankan 1-2 device saja loginya\n❗️Garansi 25 hari selama durasi\n❗️Tidak boleh mengganti nama/foto profile selama berlangganan (rawan terdeteksi sistem)\n\nTIPS:\nsebelum login disarankan Clear Data dulu untuk pengguna android dan Install ulang app spotify untuk pengguna iOS, agar terhindari dari incorrect password padahal sudah benar`
          : product === "APPLE MUSIC"
          ? `Username : ${uname}\nPassword : ${pass}`
          : product === "ZOOM"
            ? `Mohon dibaca\nUsername : ${uname}\nPassword : ${pass}\nBuka zoom.com.\nPilih Sign In with Email.\nWAJIB: Ketik ulang email dan password secara manual. Jangan menggunakan copy-paste.\nJika muncul permintaan verifikasi, silakan klik Skip saja.`
            : product === "ADOBE"
              ? `Mohon untuk dibaca\nUsername : ${uname}\nPassword : ${pass}\n1. Buka Adobe.com.\n2. Pilih Sign In.\n3. Masukkan email yang telah diberikan, lalu klik Continue.\n4. Masukkan password akun.\n5. WAJIB: Ketik ulang email dan password secara manual. Jangan menggunakan copy-paste.`
              : `Username: ${uname}\nPassword: ${pass}`;

    await navigator.clipboard.writeText(copyText);
    const key = accountKey(acc);
    setCopiedId(key);
    window.setTimeout(() => setCopiedId(null), 1500);

    try {
      const res = await storeClient.tambahMaxUser(key);
      const isSold = normStatus(res?.data?.status) === "terjual";
      notify(
        isSold
          ? product === "GEMINI"
            ? "2FA Gemini berhasil disalin dan akun menjadi terjual"
            : "Data berhasil disalin dan akun menjadi terjual"
          : "Data berhasil disalin",
      );
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Data disalin, gagal update max user", "err");
    }
  };

  const handleDeleteAccount = async (acc: StoreAccount) => {
    if (!window.confirm(`Hapus akun ${acc.username}?`)) return;
    try {
      const res = await storeClient.deleteAkun(accountKey(acc));
      notify(res?.message || "Akun dihapus");
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Gagal menghapus akun", "err");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedKeys.length === 0) return;
    if (!window.confirm(`Hapus ${selectedKeys.length} akun terpilih?`)) return;
    try {
      const res = await storeClient.bulkDeleteAkun(selectedKeys);
      setSelectedKeys([]);
      notify(res?.message || "Akun terpilih dihapus");
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Bulk hapus gagal", "err");
    }
  };

  // Summary metrics matching dashboard.php & kelola_akun.php
  const metrics = useMemo(() => {
    const products = ["SPOTIFY", "APPLE MUSIC", "GEMINI", "ZOOM", "ADOBE"] as const;
    const problemSet = new Set(["deactived", "tidak_preimum", "lainnya", "ban", "verif"]);
    let aktif = 0;
    let bermasalah = 0;
    let verif = 0;
    let deactived = 0;
    let tidakPreimum = 0;
    let lainnya = 0;
    let ban = 0;
    let belumTerjual = 0;

    const unsold: Record<string, number> = {
      SPOTIFY: 0,
      "APPLE MUSIC": 0,
      GEMINI: 0,
      ZOOM: 0,
      ADOBE: 0,
    };

    const scopedAccounts = filterProduk
      ? accounts.filter((a) => {
          const p = (a.nama_akun || "").trim().toUpperCase();
          return filterProduk === "ZOOM" ? p.startsWith("ZOOM") : p === filterProduk;
        })
      : accounts;

    for (const acc of scopedAccounts) {
      const st = normStatus(acc.status);
      if (st === "aktif") aktif++;
      if (st === "verif") verif++;
      if (st === "deactived") deactived++;
      if (st === "tidak_preimum") tidakPreimum++;
      if (st === "lainnya") lainnya++;
      if (st === "ban") ban++;
      if (problemSet.has(st)) bermasalah++;
      if (acc.kategori === "belum_terjual") belumTerjual++;
    }

    for (const acc of accounts) {
      const st = normStatus(acc.status);
      let prod = (acc.nama_akun || "").trim().toUpperCase();
      if (/^ZOOM(?:\s|$)/.test(prod)) prod = "ZOOM";
      if (prod in unsold && acc.kategori === "belum_terjual" && st === "aktif") {
        unsold[prod]++;
      }
    }

    const total = scopedAccounts.length;
    const denom = Math.max(1, total);
    return {
      total,
      aktif,
      bermasalah,
      verif,
      deactived,
      tidakPreimum,
      lainnya,
      ban,
      belumTerjual,
      aktifPct: Math.round((aktif / denom) * 100),
      bermasalahPct: Math.round((bermasalah / denom) * 100),
      verifPct: Math.round((verif / denom) * 100),
      deactivedPct: Math.round((deactived / denom) * 100),
      tidakPreimumPct: Math.round((tidakPreimum / denom) * 100),
      lainnyaPct: Math.round((lainnya / denom) * 100),
      banPct: Math.round((ban / denom) * 100),
      belumTerjualPct: Math.round((belumTerjual / denom) * 100),
      unsold,
      products,
    };
  }, [accounts, filterProduk]);

  // Dashboard "Akun Tersedia" table rows (matching dashboard.php)
  const dashAvailableRows = useMemo(() => {
    const kw = dashSearch.trim().toLowerCase();
    return accounts
      .filter((acc) => {
        const st = normStatus(acc.status);
        if (st !== "aktif") return false;
        const rawProd = (acc.nama_akun || "").trim().toUpperCase();
        const isZoom = /^ZOOM(?:\s|$)/.test(rawProd);
        const prod = isZoom ? "ZOOM" : rawProd;

        if (dashProduct) {
          if (prod !== dashProduct) return false;
        } else if (!["SPOTIFY", "APPLE MUSIC", "GEMINI", "ZOOM", "ADOBE"].includes(prod)) {
          return false;
        }

        if (kw) {
          const dur = zoomDurationLabel(acc);
          const hay = [rawProd, prod, dur, acc.username, acc.password, acc.kategori, acc.max_user]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(kw)) return false;
        }
        return true;
      })
      .sort((a, b) => Number(a.id_akun || 0) - Number(b.id_akun || 0));
  }, [accounts, dashProduct, dashSearch]);

  const dashTotalPages = dashPerPage === -1 ? 1 : Math.max(1, Math.ceil(dashAvailableRows.length / dashPerPage));
  const dashSafePage = Math.min(dashPage, dashTotalPages);
  const dashVisibleRows = useMemo(() => {
    if (dashPerPage === -1) return dashAvailableRows;
    const start = (dashSafePage - 1) * dashPerPage;
    return dashAvailableRows.slice(start, start + dashPerPage);
  }, [dashAvailableRows, dashPerPage, dashSafePage]);

  // Notifikasi groups matching dashboard.php & notifications.php
  const notifGroups = useMemo(() => {
    if (!dashboard) return [];
    const groups: Array<{
      id: string;
      title: string;
      description: string;
      severity: "danger" | "warning";
      meta: "expired" | "status";
      accounts: StoreAccount[];
    }> = [];

    if (dashboard.notifications.expired_accounts.length > 0) {
      groups.push({
        id: "expired",
        title: "Akun Expired",
        description: `${dashboard.notifications.expired_accounts.length} akun expired`,
        severity: "danger",
        meta: "expired",
        accounts: dashboard.notifications.expired_accounts,
      });
    }
    if (dashboard.notifications.almost_expired.length > 0) {
      groups.push({
        id: "expired-today",
        title: "Expired Hari Ini",
        description: `${dashboard.notifications.almost_expired.length} akun jatuh tempo hari ini`,
        severity: "warning",
        meta: "expired",
        accounts: dashboard.notifications.almost_expired,
      });
    }

    const problemMap: Record<string, StoreAccount[]> = {};
    for (const acc of dashboard.notifications.status_problem) {
      const key = normStatus(acc.status) || "lainnya";
      if (!problemMap[key]) problemMap[key] = [];
      problemMap[key].push(acc);
    }

    const titles: Record<string, string> = {
      verif: "Verif",
      deactived: "Akun Bermasalah",
      tidak_preimum: "Tidak Premium",
      ban: "Ban",
      lainnya: "Lainnya",
    };

    for (const key of ["verif", "deactived", "tidak_preimum", "ban", "lainnya"]) {
      const list = problemMap[key];
      if (!list || list.length === 0) continue;
      groups.push({
        id: `status-${key}`,
        title: titles[key],
        description: `${list.length} akun perlu dicek`,
        severity: key === "deactived" || key === "ban" ? "danger" : "warning",
        meta: "status",
        accounts: list,
      });
    }

    return groups;
  }, [dashboard]);

  // Kelola Akun filtered & paginated rows
  const filteredAccounts = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (view === "deactived") {
        if (!["deactived", "tidak_preimum", "lainnya", "ban", "verif"].includes(normStatus(acc.status))) return false;
      }
      if (view === "expired") {
        const today = new Date().toISOString().slice(0, 10);
        if (!acc.expired_password || acc.expired_password > today) return false;
      }

      if (filterStatus && normStatus(acc.status) !== normStatus(filterStatus)) return false;
      if (filterKategori && (acc.kategori || "").toLowerCase() !== filterKategori.toLowerCase()) return false;
      if (filterProduk) {
        const prod = (acc.nama_akun || "").toUpperCase();
        if (filterProduk === "ZOOM" ? !prod.startsWith("ZOOM") : prod !== filterProduk) return false;
      }
      if (filterProduk === "ZOOM" && filterZoomDur) {
        if (zoomDurationValue(acc) !== filterZoomDur) return false;
      }
      if (dateFrom && acc.expired_password && acc.expired_password < dateFrom) return false;
      if (dateTo && acc.expired_password && acc.expired_password > dateTo) return false;
      if ((dateFrom || dateTo) && !acc.expired_password) return false;

      if (kw) {
        const hay = [
          acc.nama_akun,
          acc.username,
          acc.password,
          acc.kategori,
          acc.status,
          acc.note,
          acc.website,
          acc.two_fa,
          acc.expired_password,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [accounts, view, search, filterStatus, filterKategori, filterProduk, filterZoomDur, dateFrom, dateTo]);

  const totalPages = perPage === -1 ? 1 : Math.max(1, Math.ceil(filteredAccounts.length / perPage));
  const safePage = Math.min(page, totalPages);
  const visibleAccounts = useMemo(() => {
    if (perPage === -1) return filteredAccounts;
    const start = (safePage - 1) * perPage;
    return filteredAccounts.slice(start, start + perPage);
  }, [filteredAccounts, perPage, safePage]);

  const selectedAccounts = useMemo(
    () => accounts.filter((acc) => selectedKeys.includes(accountKey(acc))),
    [accounts, selectedKeys],
  );

  // Penjualan calculations matching akun_penjualan.php
  const salesData = useMemo(() => {
    const products = ["SPOTIFY", "APPLE MUSIC", "GEMINI", "ZOOM", "ADOBE"] as const;
    const now = new Date();
    const dailyStart = new Date(now);
    dailyStart.setHours(4, 0, 0, 0);
    if (now < dailyStart) dailyStart.setDate(dailyStart.getDate() - 1);

    const weeklyStart = new Date(dailyStart);
    const day = weeklyStart.getDay(); // 0=Sun,1=Mon
    const diffToMon = day === 0 ? 6 : day - 1;
    weeklyStart.setDate(weeklyStart.getDate() - diffToMon);

    const periodStart = salesPeriod === "harian" ? dailyStart : salesPeriod === "mingguan" ? weeklyStart : null;

    const sales: Record<string, number> = { SPOTIFY: 0, "APPLE MUSIC": 0, GEMINI: 0, ZOOM: 0, ADOBE: 0 };
    const allSales: Record<string, number> = { SPOTIFY: 0, "APPLE MUSIC": 0, GEMINI: 0, ZOOM: 0, ADOBE: 0 };
    const stock: Record<string, number> = { SPOTIFY: 0, "APPLE MUSIC": 0, GEMINI: 0, ZOOM: 0, ADOBE: 0 };
    const zoomStock = { "1_bulan": 0, "14_hari": 0 };

    for (const acc of accounts) {
      const rawProduct = (acc.nama_akun || "").trim().toUpperCase();
      const product = /^ZOOM(?:\s|$)/.test(rawProduct) ? "ZOOM" : rawProduct;
      if (!(product in sales)) continue;

      const st = normStatus(acc.status);
      const kat = (acc.kategori || "").trim().toLowerCase();

      if (st === "terjual") {
        const saleAmount = product === "GEMINI" ? 4 : 1;
        allSales[product] += saleAmount;

        const editedAt = acc.last_edited_at ? new Date(acc.last_edited_at.replace(" ", "T")) : null;
        if (periodStart === null || (editedAt && !Number.isNaN(editedAt.getTime()) && editedAt >= periodStart && editedAt <= now)) {
          sales[product] += saleAmount;
        }
      }

      if (kat === "belum_terjual" && st === "aktif") {
        stock[product]++;
        if (product === "ZOOM") {
          const zd = zoomDurationValue(acc);
          if (zd === "1_bulan" || zd === "14_hari") {
            zoomStock[zd]++;
          }
        }
      }
    }

    const periodTotal = Object.values(sales).reduce((a, b) => a + b, 0);
    const allTotal = Object.values(allSales).reduce((a, b) => a + b, 0);

    return { products, sales, allSales, stock, zoomStock, periodTotal, allTotal };
  }, [accounts, salesPeriod]);

  // Bin filtered
  const filteredBin = useMemo(() => {
    const q = binSearch.trim().toLowerCase();
    return binList.filter((item) => {
      const prod = (item.nama_akun || "").toUpperCase();
      if (binProduct) {
        if (binProduct === "ZOOM" ? !prod.startsWith("ZOOM") : prod !== binProduct) return false;
      }
      if (q && !`${item.nama_akun} ${item.username || ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [binList, binProduct, binSearch]);

  const binTotalPages = Math.max(1, Math.ceil(filteredBin.length / binPerPage));
  const binSafePage = Math.min(binPage, binTotalPages);
  const visibleBin = filteredBin.slice((binSafePage - 1) * binPerPage, binSafePage * binPerPage);

  // Filtered activity
  const filteredActivities = useMemo(() => {
    const q = actSearch.trim().toLowerCase();
    return activities.filter((a) => {
      const createdDay = String(a.created_at || "").slice(0, 10);
      if (actDateFrom && createdDay && createdDay < actDateFrom) return false;
      if (actDateTo && createdDay && createdDay > actDateTo) return false;
      if (!q) return true;
      return `${a.action} ${a.nama_akun || a.akun_nama_snapshot || ""} ${a.akun_username || a.akun_username_snapshot || ""} ${a.akun_username_before || ""} ${a.akun_username_after || ""} ${a.changed_by_name || a.changed_by || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [activities, actSearch, actDateFrom, actDateTo]);

  const handleDeleteActivity = async (act: ActivityLogItem) => {
    if (!window.confirm("Apakah Anda yakin ingin menghapus log aktivitas ini?")) return;
    try {
      const res = await storeClient.deleteActivity(act.id);
      notify(res?.message || "Log aktivitas berhasil dihapus.");
      setActivities((prev) => prev.filter((item) => item.id !== act.id));
    } catch (err) {
      notify(err instanceof Error ? err.message : "Gagal menghapus log aktivitas.", "err");
    }
  };

  const toggleSelect = (key: string | number) => {
    setSelectedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const toggleSelectAll = () => {
    const keys = visibleAccounts.map(accountKey);
    const allSelected = keys.length > 0 && keys.every((k) => selectedKeys.includes(k));
    setSelectedKeys(allSelected ? [] : keys);
  };

  const pageTitleMap: Record<AdminViewId, string> = {
    dashboard: "Dashboard",
    accounts: filterProduk ? `Kelola Akun ${filterProduk}` : "Kelola Akun",
    penjualan: "Akun Penjualan",
    deactived: "Akun Bermasalah",
    expired: "Ganti Password Exp",
    keep: "Keep / Catatan",
    jenis_akun: "Tambahkan Jenis Akun",
    bin: "Bin",
    notifications: "Notifikasi Sistem",
    activities: "Detail Akun",
    employees: "Data Kepegawaian",
    profile: "Profile",
  };

  const renderMetricCards = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <button
          type="button"
          onClick={() => {
            setFilterStatus("");
            onNavigate?.("accounts", "");
          }}
          className="rounded-[22px] border border-white/[0.06] bg-gradient-to-b from-[#0f172a] to-[#0a1223] p-5 text-left shadow-xl shadow-black/35 transition hover:-translate-y-0.5 hover:border-blue-400/40"
        >
          <div className="text-sm font-semibold text-white">
            {filterProduk ? `Total Akun ${filterProduk}` : "Total Seluruh Akun"}{" "}
            <span className="text-xs font-medium text-slate-400">| Total</span>
          </div>
          <div className="mt-4 flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-indigo-500/15 text-indigo-400">
              <Box className="h-7 w-7" />
            </div>
            <div>
              <div className="text-3xl font-extrabold leading-none text-white">{metrics.total}</div>
              <div className="mt-1.5 text-xs">
                <span className="font-bold text-amber-400">100%</span>{" "}
                <span className="text-slate-400">Semua akun</span>
              </div>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilterStatus("aktif");
            onNavigate?.("accounts", filterProduk);
          }}
          className="rounded-[22px] border border-white/[0.06] bg-gradient-to-b from-[#0f172a] to-[#0a1223] p-5 text-left shadow-xl shadow-black/35 transition hover:-translate-y-0.5 hover:border-blue-400/40"
        >
          <div className="text-sm font-semibold text-white">
            Akun Aktif <span className="text-xs font-medium text-slate-400">| Total</span>
          </div>
          <div className="mt-4 flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <div className="text-3xl font-extrabold leading-none text-white">{metrics.aktif}</div>
              <div className="mt-1.5 text-xs">
                <span className="font-bold text-emerald-400">{metrics.aktifPct}%</span>{" "}
                <span className="text-slate-400">Status aktif</span>
              </div>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.("deactived")}
          className="rounded-[22px] border border-white/[0.06] bg-gradient-to-b from-[#0f172a] to-[#0a1223] p-5 text-left shadow-xl shadow-black/35 transition hover:-translate-y-0.5 hover:border-blue-400/40"
        >
          <div className="text-sm font-semibold text-white">
            Akun Bermasalah <span className="text-xs font-medium text-slate-400">| Total</span>
          </div>
          <div className="mt-4 flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-orange-500/15 text-orange-400">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <div>
              <div className="text-3xl font-extrabold leading-none text-white">{metrics.bermasalah}</div>
              <div className="mt-1.5 text-xs">
                <span className="font-bold text-red-400">{metrics.bermasalahPct}%</span>{" "}
                <span className="text-slate-400">Perlu dicek</span>
              </div>
            </div>
          </div>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          {
            key: "SPOTIFY",
            label: "Spotify",
            border: "border-[#22c55e] bg-[#0e2e26] bg-[linear-gradient(135deg,rgba(34,197,94,0.14),transparent_58%)]",
            iconBg: "bg-[#0e2e26] text-[#4ade80] border-[#4ade80]/38",
            Icon: SpotifyIcon,
          },
          {
            key: "APPLE MUSIC",
            label: "Apple Music",
            border: "border-[#ec4899] bg-[#0b1f3a] bg-[linear-gradient(135deg,rgba(236,72,153,0.14),transparent_58%)]",
            iconBg: "bg-[#481d3d] text-[#f472b6] border-[#f472b6]/40",
            Icon: Music,
          },
          {
            key: "GEMINI",
            label: "Gemini",
            border: "border-[#eab308] bg-[#0b1f3a] bg-[linear-gradient(135deg,rgba(234,179,8,0.13),transparent_58%)]",
            iconBg: "bg-[#403a20] text-[#fde047] border-[#fde047]/35",
            Icon: Sparkles,
          },
          {
            key: "ZOOM",
            label: "Zoom",
            border: "border-[#3b82f6] bg-[#0b1f3a] bg-[linear-gradient(135deg,rgba(59,130,246,0.14),transparent_58%)]",
            iconBg: "bg-[#173b69] text-[#60a5fa] border-[#60a5fa]/40",
            Icon: Camera,
          },
          {
            key: "ADOBE",
            label: "Adobe",
            border: "border-[#a855f7] bg-[#0b1f3a] bg-[linear-gradient(135deg,rgba(168,85,247,0.14),transparent_58%)]",
            iconBg: "bg-[#38245d] text-[#d8b4fe] border-[#d8b4fe]/38",
            Icon: Palette,
          },
        ].map(({ key, label, border, iconBg, Icon }) => {
          const isSelected = view === "dashboard" ? dashProduct === key : filterProduk === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                if (view === "dashboard") {
                  setDashProduct((curr) => (curr === key ? "" : key));
                  setDashPage(1);
                } else {
                  setFilterKategori("belum_terjual");
                  onNavigate?.("accounts", key);
                }
              }}
              className={cn(
                "rounded-[22px] border p-4 text-left shadow-lg transition hover:-translate-y-0.5 hover:brightness-110",
                border,
                isSelected && "ring-2 ring-white/40",
              )}
            >
              <div className="text-sm font-semibold text-white">
                {label} <span className="text-xs font-medium text-slate-400">| Produk</span>
              </div>
              <div className="mt-4 flex items-center gap-3">
                <div className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-2xl border", iconBg)}>
                  <Icon className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <div className="text-2xl font-extrabold leading-none text-white">{metrics.unsold[key] ?? 0}</div>
                  <div className="mt-1 text-[11px] font-bold text-amber-400">Belum terjual</div>
                  <div className="text-[11px] text-slate-400">Klik untuk lihat</div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  if (subPage) {
    return (
      <div className="space-y-5 text-white">
        {banner && (
          <div
            className={cn(
              "rounded-[14px] border px-4 py-3 text-xs font-medium",
              banner.type === "ok"
                ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                : "border-red-400/35 bg-red-500/15 text-red-300",
            )}
          >
            {banner.text}
          </div>
        )}
        {subPage.type === "detail" && (
          <AccountDetailPage
            account={subPage.account}
            onBack={() => setSubPage(null)}
          />
        )}
        {(subPage.type === "edit" || subPage.type === "create") && (
          <AccountFormPage
            initial={subPage.type === "edit" ? subPage.account : null}
            jenisList={jenisList}
            onCancel={() => setSubPage(null)}
            onSaved={(msg) => {
              setSubPage(null);
              notify(msg);
              void loadAll();
            }}
          />
        )}
        {subPage.type === "bulk_create" && (
          <BulkCreatePage
            jenisList={jenisList}
            initialProduct={filterProduk || "APPLE MUSIC"}
            onCancel={() => setSubPage(null)}
            onSaved={(msg) => {
              setSubPage(null);
              notify(msg);
              void loadAll();
            }}
          />
        )}
        {subPage.type === "activity_detail" && (
          <ActivityDetailPage
            activity={subPage.activity}
            account={
              subPage.activity.akun_id
                ? accounts.find((a) => Number(a.id_akun) === Number(subPage.activity.akun_id)) ?? null
                : null
            }
            onBack={() => setSubPage(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5 text-white">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">{pageTitleMap[view]}</h1>
        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
          <button type="button" onClick={() => onNavigate?.("dashboard")} className="hover:text-white">
            Admin
          </button>
          <span>/</span>
          <span className="text-slate-200">{pageTitleMap[view]}</span>
        </div>
      </div>

      {banner && (
        <div
          className={cn(
            "rounded-[14px] border px-4 py-3 text-xs font-medium",
            banner.type === "ok"
              ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
              : "border-red-400/35 bg-red-500/15 text-red-300",
          )}
        >
          {banner.text}
        </div>
      )}

      {/* ======================== DASHBOARD ======================== */}
      {view === "dashboard" && (
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_305px]">
          <div className="space-y-4">
            {renderMetricCards()}

            <div className="rounded-[22px] border border-white/[0.06] bg-gradient-to-b from-[#0f172a] to-[#0a1223] p-5 shadow-xl shadow-black/35">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">
                  Akun Tersedia <span className="text-xs font-normal text-slate-400">| Batas sesuai jenis akun</span>
                </h2>
              </div>

              <div className="mb-4">
                <label className="mb-1.5 block text-xs font-bold text-white">Jenis akun</label>
                <select
                  value={dashProduct}
                  onChange={(e) => {
                    setDashProduct(e.target.value);
                    setDashPage(1);
                  }}
                  className="w-full rounded-lg border border-[#16366f] bg-[#081225] px-3 py-2 text-xs text-white outline-none focus:border-blue-400"
                >
                  <option value="">Semua jenis akun</option>
                  <option value="SPOTIFY">Spotify</option>
                  <option value="APPLE MUSIC">Apple Music</option>
                  <option value="GEMINI">Gemini</option>
                  <option value="ZOOM">Zoom</option>
                  <option value="ADOBE">Adobe</option>
                </select>
              </div>

              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-slate-200">
                  <select
                    value={dashPerPage}
                    onChange={(e) => {
                      setDashPerPage(Number(e.target.value));
                      setDashPage(1);
                    }}
                    className="rounded-lg border border-[#16366f] bg-[#081225] px-2.5 py-1.5 text-xs text-white outline-none"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={15}>15</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={-1}>All</option>
                  </select>
                  entries per page
                </label>

                <input
                  type="search"
                  value={dashSearch}
                  onChange={(e) => {
                    setDashSearch(e.target.value);
                    setDashPage(1);
                  }}
                  placeholder="Search..."
                  className="w-56 rounded-lg border border-[#16366f] bg-[#081225] px-3 py-1.5 text-xs text-white outline-none placeholder:text-slate-500 focus:border-blue-400"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/[0.03] text-slate-300">
                    <tr>
                      <th className="px-3 py-3 font-semibold">Nama Akun</th>
                      <th className="px-3 py-3 font-semibold">Username</th>
                      <th className="px-3 py-3 font-semibold">Password</th>
                      <th className="px-3 py-3 font-semibold">Max User</th>
                      <th className="px-3 py-3 font-semibold">Kategori</th>
                      <th className="px-3 py-3 text-right font-semibold">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {dashVisibleRows.map((acc) => {
                      const k = accountKey(acc);
                      const limit = accountLimit(acc.nama_akun, acc.kategori);
                      const maxU = Number(acc.max_user ?? 0);
                      const zoomDur = zoomDurationLabel(acc);
                      return (
                        <tr key={k} className="hover:bg-blue-500/[0.06]">
                          <td className="px-3 py-3 font-bold text-white">
                            <div>{/^ZOOM(?:\s|$)/i.test(acc.nama_akun) ? "ZOOM" : acc.nama_akun}</div>
                            {zoomDur && <div className="mt-0.5 text-[11px] font-normal text-cyan-300">{zoomDur}</div>}
                          </td>
                          <td className="break-all px-3 py-3 text-slate-200">{acc.username}</td>
                          <td className="break-all px-3 py-3">
                            <code className="font-mono font-semibold text-[#67e8f9]">{acc.password}</code>
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={cn(
                                "inline-block rounded-lg border px-2.5 py-1 text-[11px] font-semibold",
                                maxU >= limit
                                  ? "border-[#ef4444] bg-[#ef4444]/15 text-[#f87171]"
                                  : "border-[#22c55e] bg-[#22c55e]/15 text-[#4ade80]",
                              )}
                            >
                              {maxU} / {limit}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <span className={cn("inline-block rounded-lg border px-2.5 py-1 text-[11px] font-semibold", kategoriBadgeClass(acc.kategori))}>
                              {KATEGORI_LABELS[acc.kategori] || acc.kategori}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={maxU >= limit}
                                onClick={() => void dashboardCopyAndSell(acc)}
                                title={acc.nama_akun.toUpperCase() === "GEMINI" ? "Salin 2FA" : "Salin data login"}
                                className="grid h-[34px] w-[34px] place-items-center rounded-[10px] border border-[#3b82f6]/35 bg-transparent text-[#60a5fa] transition hover:bg-[#3b82f6]/15 disabled:opacity-40"
                              >
                                {copiedId === k ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Clipboard className="h-3.5 w-3.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => setSubPage({ type: "edit", account: acc })}
                                title="Edit akun"
                                className="grid h-[34px] w-[34px] place-items-center rounded-[10px] border border-[#facc15]/35 bg-transparent text-[#facc15] transition hover:bg-[#facc15]/15"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {dashVisibleRows.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                          {loading ? "Menarik data akun..." : "Tidak ada akun tersedia."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
                <div>
                  Menampilkan {dashAvailableRows.length === 0 ? 0 : (dashSafePage - 1) * (dashPerPage === -1 ? dashAvailableRows.length : dashPerPage) + 1}{" "}
                  sampai {dashPerPage === -1 ? dashAvailableRows.length : Math.min(dashSafePage * dashPerPage, dashAvailableRows.length)} dari{" "}
                  {dashAvailableRows.length} entries
                </div>
                <WebPagination
                  page={dashSafePage}
                  totalPages={dashTotalPages}
                  onPageChange={(p) => setDashPage(p)}
                />
              </div>
            </div>
          </div>

          <aside className="rounded-[22px] border border-white/[0.06] bg-gradient-to-b from-[#0f172a] to-[#0a1223] p-5 shadow-xl shadow-black/35 xl:max-h-[calc(100vh-110px)] xl:overflow-y-auto">
            <h2 className="mb-4 text-base font-semibold text-white">Notifikasi Terbaru</h2>
            <div className="space-y-3">
              {notifGroups.map((group) => {
                const isOpen = openNotifGroup === group.id;
                return (
                  <div
                    key={group.id}
                    className={cn(
                      "overflow-hidden rounded-2xl border border-white/[0.07] border-l-4 bg-[#0b1f3a] shadow-md",
                      group.severity === "danger" ? "border-l-[#ef4444]" : "border-l-[#facc15]",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenNotifGroup((curr) => (curr === group.id ? "" : group.id))}
                      className="flex w-full items-center gap-3 p-3.5 text-left transition hover:bg-[#102947]"
                    >
                      <div
                        className={cn(
                          "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                          group.severity === "danger" ? "bg-red-500/15 text-red-400" : "bg-yellow-400/15 text-yellow-300",
                        )}
                      >
                        {group.severity === "danger" ? <AlertTriangle className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-white">{group.title}</div>
                        <div className="text-[11px] text-slate-400">{group.description}</div>
                      </div>
                      <span
                        className={cn(
                          "grid h-6 min-w-[24px] place-items-center rounded-full px-1.5 text-[11px] font-bold",
                          group.severity === "danger" ? "bg-[#ef4444] text-white" : "bg-[#facc15] text-[#123a72]",
                        )}
                      >
                        {group.accounts.length}
                      </span>
                      <ChevronDown className={cn("h-4 w-4 text-slate-400 transition", isOpen && "rotate-180")} />
                    </button>

                    {isOpen && (
                      <div className="max-h-64 space-y-1 overflow-y-auto border-t border-white/10 bg-[#081223] px-3 py-2">
                        {group.accounts.slice(0, 25).map((acc) => (
                          <div
                            key={accountKey(acc)}
                            className="flex items-center justify-between gap-2 border-b border-white/[0.06] py-2 last:border-b-0"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold text-white">{acc.nama_akun}</div>
                              <div className="truncate text-[11px] text-[#8fa5cf]">
                                {acc.username} · {group.meta === "status" ? acc.status : acc.expired_password || "-"}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSubPage({ type: "edit", account: acc })}
                              className="shrink-0 rounded-lg bg-[#facc15] px-2.5 py-1 text-[11px] font-bold text-[#123a72] hover:bg-yellow-300"
                            >
                              Edit
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {notifGroups.length === 0 && (
                <div className="py-10 text-center text-xs text-slate-400">
                  <ShieldCheck className="mx-auto mb-2 h-8 w-8 text-emerald-400" />
                  Tidak ada notifikasi. Semua akun normal.
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* ======================== KELOLA AKUN / DEACTIVED / EXPIRED ======================== */}
      {["accounts", "deactived", "expired"].includes(view) && (
        <div className="space-y-5">
          {view === "accounts" && renderMetricCards()}

          <div className="rounded-[22px] border border-white/[0.06] bg-gradient-to-b from-[#0f172a] to-[#0a1223] p-5 shadow-xl shadow-black/35">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-white">
                {view === "accounts" ? "Data Seluruh Akun" : pageTitleMap[view]}
              </h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSubPage({ type: "bulk_create" })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#3b82f6] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110"
                >
                  <Layers className="h-3.5 w-3.5" /> Bulk Tambah
                </button>
                <button
                  type="button"
                  disabled={selectedKeys.length === 0}
                  onClick={() => setBulkEditOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#3b82f6] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-45"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Bulk Edit ({selectedKeys.length})
                </button>
                <button
                  type="button"
                  disabled={selectedKeys.length === 0}
                  onClick={() => void handleBulkDelete()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#3b82f6] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-45"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Hapus Terpilih ({selectedKeys.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSubPage({ type: "create" })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#3b82f6] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah Akun
                </button>
              </div>
            </div>

            <div className="mb-4 flex flex-wrap items-end gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-white">Jenis akun</label>
                <select
                  value={filterProduk}
                  onChange={(e) => {
                    setFilterProduk(e.target.value);
                    setFilterZoomDur("");
                    setPage(1);
                  }}
                  className="min-w-[160px] rounded-lg border border-[#16366f] bg-[#081225] px-3 py-2 text-xs text-white"
                >
                  <option value="">Semua jenis akun</option>
                  {["SPOTIFY", "APPLE MUSIC", "GEMINI", "ZOOM", "ADOBE", ...jenisList.map((j) => j.nama_akun.toUpperCase())]
                    .filter((v, i, arr) => arr.indexOf(v) === i && !["LEONARDO", "GROK"].includes(v))
                    .map((p) => (
                      <option key={p} value={p}>
                        {p.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase())}
                      </option>
                    ))}
                </select>
              </div>

              {filterProduk === "ZOOM" && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-white">Variasi Zoom</label>
                  <select
                    value={filterZoomDur}
                    onChange={(e) => {
                      setFilterZoomDur(e.target.value);
                      setPage(1);
                    }}
                    className="rounded-lg border border-[#16366f] bg-[#081225] px-3 py-2 text-xs text-white"
                  >
                    <option value="">Semua variasi</option>
                    <option value="14_hari">14 Hari</option>
                    <option value="1_bulan">1 Bulan</option>
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-bold text-white">Dari tanggal</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border border-[#16366f] bg-[#081225] px-3 py-1.5 text-xs text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-white">Sampai tanggal</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border border-[#16366f] bg-[#081225] px-3 py-1.5 text-xs text-white"
                />
              </div>

              <button
                type="button"
                onClick={() => setPage(1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-600/20 px-3 py-2 text-xs font-semibold text-blue-200 hover:bg-blue-600/35"
              >
                <Filter className="h-3.5 w-3.5" /> Terapkan
              </button>

              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setFilterProduk("");
                  setFilterZoomDur("");
                  setFilterKategori("");
                  setFilterStatus("");
                  setDateFrom("");
                  setDateTo("");
                  setPage(1);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#334155] bg-[#1e293b] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-[#334155]"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-200">
                <select
                  value={perPage}
                  onChange={(e) => {
                    setPerPage(Number(e.target.value));
                    setPage(1);
                  }}
                  className="rounded-lg border border-[#16366f] bg-[#081225] px-2.5 py-1.5 text-xs text-white"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={15}>15</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={-1}>All</option>
                </select>
                entries per page
              </label>

              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search..."
                className="w-56 rounded-lg border border-[#16366f] bg-[#081225] px-3 py-1.5 text-xs text-white outline-none placeholder:text-slate-500 focus:border-blue-400"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/[0.03] text-slate-300">
                  <tr>
                    <th className="w-10 p-3 text-center">
                      <input
                        type="checkbox"
                        checked={visibleAccounts.length > 0 && visibleAccounts.every((a) => selectedKeys.includes(accountKey(a)))}
                        onChange={toggleSelectAll}
                      />
                    </th>
                    <th className="p-3">Nama</th>
                    <th className="p-3">Username</th>
                    <th className="p-3">Password</th>
                    <th className="p-3">Kategori</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Expired</th>
                    <th className="p-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {visibleAccounts.map((acc) => {
                    const k = accountKey(acc);
                    return (
                      <tr key={k} className="hover:bg-blue-500/[0.06]">
                        <td className="p-3 text-center">
                          <input type="checkbox" checked={selectedKeys.includes(k)} onChange={() => toggleSelect(k)} />
                        </td>
                        <td className="p-3 font-bold text-white">
                          <div>{/^ZOOM(?:\s|$)/i.test(acc.nama_akun) ? "ZOOM" : acc.nama_akun}</div>
                          {zoomDurationLabel(acc) && (
                            <div className="text-[11px] font-normal text-cyan-300">{zoomDurationLabel(acc)}</div>
                          )}
                          {acc.is_dirty === 1 && (
                            <span className="mt-0.5 inline-block rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-200">
                              Pending Sync
                            </span>
                          )}
                        </td>
                        <td className="max-w-[260px] break-all p-3 text-slate-200">{acc.username}</td>
                        <td className="max-w-[180px] break-all p-3">
                          <code className="font-mono font-semibold text-[#67e8f9]">{acc.password}</code>
                        </td>
                        <td className="p-3">
                          <span className={cn("inline-block rounded-lg border px-2.5 py-1 text-[11px] font-semibold", kategoriBadgeClass(acc.kategori))}>
                            {KATEGORI_LABELS[acc.kategori] || acc.kategori}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className={cn("inline-block rounded-lg border px-2.5 py-1 text-[11px] font-semibold", statusBadgeClass(acc.status))}>
                            {STATUS_LABELS[normStatus(acc.status)] || acc.status}
                          </span>
                        </td>
                        <td className="p-3 text-slate-300">
                          {acc.expired_password
                            ? acc.expired_password.replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3-$2-$1")
                            : "-"}
                        </td>
                        <td className="p-3">
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              title="Detail"
                              onClick={() => setSubPage({ type: "detail", account: acc })}
                              className="grid h-[34px] w-[34px] place-items-center rounded-[10px] border border-[#3b82f6]/35 bg-transparent text-[#60a5fa] transition hover:bg-[#3b82f6]/15"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Edit"
                              onClick={() => setSubPage({ type: "edit", account: acc })}
                              className="grid h-[34px] w-[34px] place-items-center rounded-[10px] border border-[#facc15]/35 bg-transparent text-[#facc15] transition hover:bg-[#facc15]/15"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Hapus"
                              onClick={() => void handleDeleteAccount(acc)}
                              className="grid h-[34px] w-[34px] place-items-center rounded-[10px] border border-[#ef4444]/35 bg-transparent text-[#f87171] transition hover:bg-[#ef4444] hover:text-white"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {visibleAccounts.length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400">
                        {loading ? "Memuat data akun..." : "Tidak ada data akun."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
              <div>
                Menampilkan {filteredAccounts.length === 0 ? 0 : (safePage - 1) * (perPage === -1 ? filteredAccounts.length : perPage) + 1} sampai{" "}
                {perPage === -1 ? filteredAccounts.length : Math.min(safePage * perPage, filteredAccounts.length)} dari {filteredAccounts.length} entries
              </div>
              <WebPagination
                page={safePage}
                totalPages={totalPages}
                onPageChange={(p) => setPage(p)}
              />
            </div>
          </div>
        </div>
      )}

      {/* ======================== AKUN PENJUALAN (MATCHING akun_penjualan.php) ======================== */}
      {view === "penjualan" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#dbe7ff]">Periode Penjualan</label>
              <select
                value={salesPeriod}
                onChange={(e) => setSalesPeriod(e.target.value as "harian" | "mingguan" | "semua")}
                className="min-w-[240px] rounded-[10px] border border-[#16366f] bg-[#081225] px-3 py-2 text-xs text-white"
              >
                <option value="harian">Per Hari</option>
                <option value="mingguan">Per Minggu</option>
                <option value="semua">Semua Waktu</option>
              </select>
            </div>
            <div className="text-xs text-[#8fa5cf]">
              {salesPeriod === "harian"
                ? "Hari Ini (mulai 04.00 WIB)"
                : salesPeriod === "mingguan"
                  ? "Minggu Ini (Senin 04.00 WIB)"
                  : "Semua Waktu"}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-7">
            {[
              { label: "Spotify Terjual", val: salesData.sales["SPOTIFY"], cls: "border-[#22c55e] bg-[#0e2e26]" },
              { label: "Apple Music Terjual", val: salesData.sales["APPLE MUSIC"], cls: "border-[#ec4899] bg-[#26122c]" },
              { label: "Gemini Terjual", val: salesData.sales["GEMINI"], cls: "border-[#eab308] bg-[#19283a]" },
              { label: "Zoom Terjual", val: salesData.sales["ZOOM"], cls: "border-[#3b82f6] bg-[#10294a]" },
              { label: "Adobe Terjual", val: salesData.sales["ADOBE"], cls: "border-[#a855f7] bg-[#182344]" },
              {
                label:
                  salesPeriod === "harian"
                    ? "Total Hari Ini"
                    : salesPeriod === "mingguan"
                      ? "Total Minggu Ini"
                      : "Total Semua Waktu",
                val: salesData.periodTotal,
                cls: "border-blue-400/45 bg-[#0f234b]/60",
              },
              { label: "Total Penjualan Semuanya", val: salesData.allTotal, cls: "border-emerald-400/45 bg-[#0f234b]/60" },
            ].map((item) => (
              <div key={item.label} className={cn("rounded-xl border p-3.5 transition hover:-translate-y-0.5", item.cls)}>
                <div className="text-[11px] text-[#8fa5cf]">{item.label}</div>
                <div className="mt-1 text-2xl font-bold text-white">{item.val}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[2fr_1fr]">
            {/* Left: Smooth Line Chart matching ApexCharts in akun_penjualan.php */}
            <div className="rounded-[22px] border border-white/[0.06] bg-gradient-to-b from-[#0f172a] to-[#0a1223] p-5 shadow-xl">
              <h2 className="mb-4 text-sm font-semibold text-white">
                Grafik Penjualan —{" "}
                {salesPeriod === "harian" ? "Hari Ini (mulai 04.00 WIB)" : salesPeriod === "mingguan" ? "Minggu Ini" : "Semua Waktu"}
              </h2>
              <SalesLineChart
                labels={["Spotify", "Apple Music", "Gemini", "Zoom", "Adobe"]}
                values={[
                  salesData.sales["SPOTIFY"],
                  salesData.sales["APPLE MUSIC"],
                  salesData.sales["GEMINI"],
                  salesData.sales["ZOOM"],
                  salesData.sales["ADOBE"],
                ]}
              />
            </div>

            {/* Right: Notifikasi Stok matching akun_penjualan.php */}
            <div className="rounded-[22px] border border-white/[0.06] bg-gradient-to-b from-[#0f172a] to-[#0a1223] p-5 shadow-xl">
              <h2 className="mb-4 text-sm font-semibold text-white">Notifikasi Stok</h2>
              <div className="space-y-3">
                {salesData.products.map((product) => {
                  const amount = salesData.stock[product] ?? 0;
                  let state: "safe" | "warning" | "danger" = amount === 0 ? "danger" : amount < 5 ? "warning" : "safe";
                  let message =
                    amount === 0
                      ? "Stok habis, butuh restok."
                      : amount < 5
                        ? `Stok tersisa ${amount}, segera tambah stok.`
                        : `Stok aman, tersedia ${amount} akun.`;

                  if (product === "ZOOM") {
                    const needs: string[] = [];
                    let hasEmpty = false;
                    if (salesData.zoomStock["1_bulan"] < 5) needs.push(`1 Bulan (${salesData.zoomStock["1_bulan"]})`);
                    if (salesData.zoomStock["14_hari"] < 5) needs.push(`14 Hari (${salesData.zoomStock["14_hari"]})`);
                    if (salesData.zoomStock["1_bulan"] === 0 || salesData.zoomStock["14_hari"] === 0) hasEmpty = true;
                    if (needs.length > 0) {
                      state = hasEmpty ? "danger" : "warning";
                      message = `Butuh stok variasi: ${needs.join(", ")}.`;
                    } else {
                      state = "safe";
                      message = "Semua variasi Zoom memiliki stok aman.";
                    }
                  }

                  const cardCls =
                    state === "safe"
                      ? "border-emerald-500/35 bg-emerald-500/[0.08]"
                      : state === "warning"
                        ? "border-amber-500/35 bg-amber-500/[0.08]"
                        : "border-red-500/40 bg-red-500/[0.09]";
                  const iconCls =
                    state === "safe"
                      ? "border-emerald-400/25 bg-emerald-500/15 text-emerald-400"
                      : state === "warning"
                        ? "border-amber-400/30 bg-amber-500/15 text-amber-300"
                        : "border-red-400/30 bg-red-500/15 text-red-400";

                  return (
                    <div key={product} className={cn("flex items-start gap-3 rounded-[13px] border p-3.5", cardCls)}>
                      <div className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border", iconCls)}>
                        {state === "safe" ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : state === "warning" ? (
                          <AlertTriangle className="h-5 w-5" />
                        ) : (
                          <XCircle className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 text-xs">
                        <div className="font-bold text-white">{product}</div>
                        <div className="text-[#9db1d6]">{message}</div>
                        {product === "ZOOM" && (
                          <div className="mt-2 space-y-1 border-t border-slate-400/20 pt-2 text-[11px] text-[#c7d7f5]">
                            {[
                              { label: "1 Bulan", qty: salesData.zoomStock["1_bulan"] },
                              { label: "14 Hari", qty: salesData.zoomStock["14_hari"] },
                            ].map((zv) => (
                              <div key={zv.label}>
                                Stok {zv.label}: <b className="text-white">{zv.qty}</b>{" "}
                                <span
                                  className={cn(
                                    "ml-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                                    zv.qty === 0
                                      ? "bg-red-500/15 text-red-400"
                                      : zv.qty < 5
                                        ? "bg-amber-500/15 text-amber-300"
                                        : "bg-emerald-500/15 text-emerald-400",
                                  )}
                                >
                                  {zv.qty === 0 ? "Habis" : zv.qty < 5 ? "Butuh stok" : "Aman"}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================== BIN (MATCHING bin.php) ======================== */}
      {view === "bin" && (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-[13px] border border-blue-400/25 bg-blue-500/[0.08] px-4 py-3.5 text-xs text-[#a9c6f5]">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" />
            <div>
              Akun Spotify, Apple Music, dan Zoom yang berstatus terjual selama 7 hari dipindahkan ke sini. Data di Bin akan dihapus permanen setelah 7 hari jika tidak dipulihkan.
            </div>
          </div>

          <div className="rounded-[22px] border border-white/[0.06] bg-gradient-to-b from-[#0f172a] to-[#0a1223] p-5 shadow-xl">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-white">Data Akun di Bin</h2>
              <div className="flex flex-wrap gap-2">
                <select
                  value={binProduct}
                  onChange={(e) => {
                    setBinProduct(e.target.value);
                    setBinPage(1);
                  }}
                  className="rounded-[9px] border border-[#16366f] bg-[#081225] px-3 py-1.5 text-xs text-white"
                >
                  <option value="">Semua jenis akun</option>
                  <option value="SPOTIFY">Spotify</option>
                  <option value="APPLE MUSIC">Apple Music</option>
                  <option value="ZOOM">Zoom</option>
                </select>
                <select
                  value={binPerPage}
                  onChange={(e) => {
                    setBinPerPage(Number(e.target.value));
                    setBinPage(1);
                  }}
                  className="rounded-[9px] border border-[#16366f] bg-[#081225] px-3 py-1.5 text-xs text-white"
                >
                  <option value={5}>5 per page</option>
                  <option value={10}>10 per page</option>
                  <option value={25}>25 per page</option>
                </select>
                <input
                  type="search"
                  value={binSearch}
                  onChange={(e) => {
                    setBinSearch(e.target.value);
                    setBinPage(1);
                  }}
                  placeholder="Cari akun..."
                  className="min-w-[200px] rounded-[9px] border border-[#16366f] bg-[#081225] px-3 py-1.5 text-xs text-white outline-none"
                />
              </div>
            </div>

            {visibleBin.length > 0 ? (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/[0.03] text-slate-300">
                      <tr>
                        <th className="p-3">Jenis Akun</th>
                        <th className="p-3">Username</th>
                        <th className="p-3">Terjual Sejak</th>
                        <th className="p-3">Masuk Bin</th>
                        <th className="p-3">Dihapus Otomatis</th>
                        <th className="p-3">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {visibleBin.map((b) => {
                        const secsLeft = Math.max(0, (new Date(b.purge_at.replace(" ", "T")).getTime() - Date.now()) / 1000);
                        const daysLeft = Math.max(1, Math.ceil(secsLeft / 86400));
                        return (
                          <tr key={b.id} className="hover:bg-blue-500/[0.06]">
                            <td className="p-3 font-bold text-white">{b.nama_akun}</td>
                            <td className="p-3 text-slate-200">{b.username || "-"}</td>
                            <td className="p-3 text-slate-300">{b.sold_at || "-"}</td>
                            <td className="p-3 text-slate-300">{b.binned_at}</td>
                            <td className="p-3">
                              <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 font-bold text-amber-300">
                                <Clock className="h-3.5 w-3.5" />
                                {daysLeft} hari lagi
                              </span>
                            </td>
                            <td className="p-3">
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!window.confirm("Pulihkan akun ini dari Bin?")) return;
                                  try {
                                    const res = await storeClient.restoreBin(b.id);
                                    notify(res?.message || "Akun berhasil dipulihkan dari Bin.");
                                    await loadAll();
                                  } catch (err) {
                                    notify(err instanceof Error ? err.message : "Gagal memulihkan", "err");
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-1.5 font-semibold text-emerald-300 hover:bg-emerald-500/25"
                              >
                                <RotateCcw className="h-3.5 w-3.5" /> Pulihkan
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs text-[#8fa5cf]">
                  <span>
                    Menampilkan {(binSafePage - 1) * binPerPage + 1}-{Math.min(binSafePage * binPerPage, filteredBin.length)} dari {filteredBin.length} data
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={binSafePage <= 1}
                      onClick={() => setBinPage((p) => Math.max(1, p - 1))}
                      className="rounded-md border border-[#244783] bg-[#12234a] px-2.5 py-1 text-blue-100 disabled:opacity-40"
                    >
                      Sebelumnya
                    </button>
                    <button
                      type="button"
                      disabled={binSafePage >= binTotalPages}
                      onClick={() => setBinPage((p) => Math.min(binTotalPages, p + 1))}
                      className="rounded-md border border-[#244783] bg-[#12234a] px-2.5 py-1 text-blue-100 disabled:opacity-40"
                    >
                      Berikutnya
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-xs text-[#8fa5cf]">
                <Trash2 className="mx-auto mb-2 h-10 w-10 text-blue-400" />
                Bin masih kosong.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================== TAMBAHKAN JENIS AKUN (MATCHING jenis_akun.php) ======================== */}
      {view === "jenis_akun" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[5fr_7fr]">
          <div className="rounded-[18px] border border-white/[0.06] bg-[#0b2147] p-6 shadow-xl">
            <h2 className="mb-4 text-base font-bold text-white">Jenis Akun Baru</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await storeClient.createJenisAkun({
                    nama_akun: jenisName,
                    slug: jenisSlug,
                    website_resmi: jenisWebsite,
                    status: jenisStatus,
                  });
                  setJenisName("");
                  setJenisSlug("");
                  setJenisWebsite("");
                  setJenisStatus("aktif");
                  notify("Jenis akun berhasil ditambahkan.");
                  await loadAll();
                } catch (err) {
                  notify(err instanceof Error ? err.message : "Gagal menambah jenis akun", "err");
                }
              }}
              className="space-y-4 text-xs"
            >
              <label className="block">
                <span className="mb-1.5 block font-semibold text-[#dbe7ff]">Nama Jenis Akun</span>
                <input
                  required
                  value={jenisName}
                  onChange={(e) => setJenisName(e.target.value)}
                  placeholder="Contoh: Canva"
                  className="w-full rounded-xl border border-[#16366f] bg-[#081225] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-400"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block font-semibold text-[#dbe7ff]">Slug (opsional)</span>
                <input
                  value={jenisSlug}
                  onChange={(e) => setJenisSlug(e.target.value)}
                  placeholder="Otomatis: canva"
                  className="w-full rounded-xl border border-[#16366f] bg-[#081225] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-400"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block font-semibold text-[#dbe7ff]">Website Resmi (opsional)</span>
                <input
                  type="url"
                  value={jenisWebsite}
                  onChange={(e) => setJenisWebsite(e.target.value)}
                  placeholder="https://contoh.com"
                  className="w-full rounded-xl border border-[#16366f] bg-[#081225] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-400"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block font-semibold text-[#dbe7ff]">Status</span>
                <select
                  value={jenisStatus}
                  onChange={(e) => setJenisStatus(e.target.value as "aktif" | "nonaktif")}
                  className="w-full rounded-xl border border-[#16366f] bg-[#081225] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-400"
                >
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                </select>
              </label>
              <button type="submit" className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-500">
                + Tambahkan Jenis Akun
              </button>
            </form>
          </div>

          <div className="rounded-[18px] border border-white/[0.06] bg-[#0b2147] p-6 shadow-xl">
            <h2 className="mb-4 text-base font-bold text-white">Daftar Jenis Akun</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-[#dbe7ff]">
                <thead className="border-b border-slate-400/20 text-slate-300">
                  <tr>
                    <th className="p-3">Nama</th>
                    <th className="p-3">Slug</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Website</th>
                    <th className="p-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-400/15">
                  {jenisList.map((j) => (
                    <tr key={jenisAkunKey(j)}>
                      <td className="p-3 font-semibold text-white">{j.nama_akun}</td>
                      <td className="p-3">{j.slug}</td>
                      <td className="p-3">
                        <span
                          className={cn(
                            "inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                            j.status === "aktif"
                              ? "border-[#22c55e] bg-[#22c55e]/10 text-[#4ade80]"
                              : "border-[#64748b] bg-[#64748b]/10 text-slate-400",
                          )}
                        >
                          {j.status === "aktif" ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="p-3">
                        {j.website_resmi ? (
                          <a href={j.website_resmi} target="_blank" rel="noreferrer" className="text-blue-400 underline">
                            Buka
                          </a>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Hapus jenis akun ${j.nama_akun}?`)) return;
                            await storeClient.deleteJenisAkun(jenisAkunKey(j));
                            notify("Jenis akun dihapus.");
                            await loadAll();
                          }}
                          className="inline-grid h-8 w-8 place-items-center rounded-[9px] border border-red-500/55 bg-red-500/[0.08] text-red-400 hover:bg-red-600 hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {jenisList.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-400">
                        Belum ada data jenis akun.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================== NOTIFICATIONS (MATCHING notifications.php) ======================== */}
      {view === "notifications" && (
        <div className="space-y-3">
          {notifGroups.flatMap((group) =>
            group.accounts.map((acc) => {
              const isDanger = group.severity === "danger";
              return (
                <div
                  key={`${group.id}-${accountKey(acc)}`}
                  className={cn(
                    "flex flex-wrap items-center gap-4 rounded-[18px] border border-white/[0.05] border-l-[5px] bg-[#0b1f3a] p-5 shadow-lg transition hover:-translate-y-0.5",
                    isDanger ? "border-l-[#ef4444]" : "border-l-[#facc15]",
                  )}
                >
                  <div
                    className={cn(
                      "grid h-14 w-14 shrink-0 place-items-center rounded-2xl",
                      isDanger ? "bg-red-500/15 text-red-400" : "bg-yellow-400/15 text-yellow-300",
                    )}
                  >
                    {isDanger ? <AlertTriangle className="h-6 w-6" /> : <KeyRound className="h-6 w-6" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-bold text-white">{group.title}</div>
                    <div className="mt-0.5 text-xs text-slate-300">
                      Akun <b>{acc.nama_akun}</b> ({acc.username}) membutuhkan pengecekan.
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-blue-300">
                      <span className="rounded-lg bg-white/[0.04] px-2.5 py-1">Produk: {acc.nama_akun}</span>
                      <span className="rounded-lg bg-white/[0.04] px-2.5 py-1">Status: {acc.status}</span>
                      {acc.expired_password && (
                        <span className="rounded-lg bg-white/[0.04] px-2.5 py-1">Expired: {acc.expired_password}</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubPage({ type: "edit", account: acc })}
                    className="rounded-xl bg-[#facc15] px-4 py-2 text-xs font-bold text-[#0b1f3a] hover:bg-yellow-300"
                  >
                    Edit Akun
                  </button>
                </div>
              );
            }),
          )}
          {notifGroups.length === 0 && (
            <div className="rounded-[18px] border border-white/[0.05] bg-[#0b1f3a] p-10 text-center text-sm text-slate-300">
              Tidak ada notifikasi. Semua akun dalam kondisi normal.
            </div>
          )}
        </div>
      )}

      {/* ======================== ACTIVITIES (MATCHING aktivitas.php) ======================== */}
      {view === "activities" && (
        <div className="rounded-[22px] border border-white/[0.06] bg-gradient-to-b from-[#0f172a] to-[#0a1223] p-5 shadow-xl">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-white">Aktivitas Sistem</h2>
            <input
              type="search"
              value={actSearch}
              onChange={(e) => setActSearch(e.target.value)}
              placeholder="Search..."
              className="w-60 rounded-lg border border-[#16366f] bg-[#081225] px-3 py-1.5 text-xs text-white outline-none focus:border-blue-400"
            />
          </div>

          <div className="mb-5 flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-white">Dari tanggal</label>
              <input
                type="date"
                value={actDateFrom}
                onChange={(e) => setActDateFrom(e.target.value)}
                className="min-w-[180px] rounded-lg border border-[#16366f] bg-[#081225] px-3 py-1.5 text-xs text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-white">Sampai tanggal</label>
              <input
                type="date"
                value={actDateTo}
                onChange={(e) => setActDateTo(e.target.value)}
                className="min-w-[180px] rounded-lg border border-[#16366f] bg-[#081225] px-3 py-1.5 text-xs text-white"
              />
            </div>

            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border-[1.5px] border-[#3b82f6] bg-[#0f172a]/40 px-3 py-1 text-xs font-bold text-[#60a5fa] hover:bg-slate-800"
            >
              <Filter className="h-3.5 w-3.5" /> Terapkan
            </button>

            <button
              type="button"
              onClick={() => {
                setActDateFrom("");
                setActDateTo("");
                setActSearch("");
              }}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border-[1.5px] border-[#64748b] bg-[#0f172a]/40 px-3 py-1 text-xs font-bold text-[#cbd5e1] hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b-2 border-blue-500/30 bg-[#0f172a]/80 text-[11px] uppercase tracking-wider text-[#60a5fa]">
                <tr>
                  <th className="p-3">Akun</th>
                  <th className="p-3">Username</th>
                  <th className="p-3">Perubahan Email</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">By</th>
                  <th className="p-3">Waktu</th>
                  <th className="p-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08]">
                {filteredActivities.map((act) => {
                  const isEditAction = /edit/i.test(String(act.action || ""));
                  const emailBefore = act.akun_username_before || (isEditAction ? act.akun_username_snapshot : "") || "";
                  const emailAfter = act.akun_username_after || act.akun_username || "";
                  const changedBy = act.changed_by_name || act.changed_by || "-";

                  return (
                    <tr key={act.id} className="hover:bg-blue-500/[0.08]">
                      <td className="p-3 text-slate-200">{act.nama_akun || act.akun_nama_snapshot || "Unknown"}</td>
                      <td className="break-all p-3 text-slate-300">{act.akun_username || act.akun_username_snapshot || "-"}</td>
                      <td className="min-w-[220px] p-3 leading-relaxed">
                        {isEditAction ? (
                          <>
                            <div>
                              <span className="inline-block min-w-[64px] text-[11px] font-bold text-[#94a3b8]">Sebelum</span>
                              <span className="break-all text-slate-200">{emailBefore || "-"}</span>
                            </div>
                            <div>
                              <span className="inline-block min-w-[64px] text-[11px] font-bold text-[#94a3b8]">Sesudah</span>
                              <span className="break-all text-slate-200">{emailAfter || "-"}</span>
                            </div>
                          </>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="p-3 font-semibold text-white">{act.action}</td>
                      <td className="p-3">
                        <span className={cn("inline-flex min-w-[84px] items-center justify-center rounded-md border-[1.5px] bg-[#0f172a]/35 px-2.5 py-1 text-[11px] font-bold whitespace-nowrap", adminBadgeStyle(changedBy))}>
                          {changedBy}
                        </span>
                      </td>
                      <td className="whitespace-nowrap p-3 text-slate-400">{act.created_at}</td>
                      <td className="p-3">
                        <div className="flex flex-nowrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSubPage({ type: "activity_detail", activity: act })}
                            className="inline-flex min-h-[30px] items-center gap-1.5 whitespace-nowrap rounded-lg border-[1.5px] border-[#3b82f6] bg-[#0f172a]/35 px-2.5 py-1 text-xs font-bold text-[#60a5fa] hover:bg-slate-800/85"
                          >
                            <Eye className="h-3.5 w-3.5" /> Detail
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteActivity(act)}
                            className="inline-flex min-h-[30px] items-center gap-1.5 whitespace-nowrap rounded-lg border-[1.5px] border-[#ef4444] bg-[#0f172a]/35 px-2.5 py-1 text-xs font-bold text-[#f87171] hover:bg-slate-800/85"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredActivities.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      Belum ada log aktivitas tersimpan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================== KEPEGAWAIAN (MATCHING kepegawaian.php) ======================== */}
      {view === "employees" && (
        <div className="space-y-5">
          <div className="rounded-[20px] border border-white/[0.06] bg-[#0b2147] p-5 shadow-lg">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[220px]">
                <label className="mb-1.5 block text-xs font-bold text-[#9db8ff]">Pilih Bulan</label>
                <input
                  type="month"
                  value={bulan}
                  onChange={(e) => setBulan(e.target.value)}
                  className="w-full rounded-[14px] border border-[#1b4b91] bg-[#071632] px-4 py-2.5 text-sm font-semibold text-white outline-none focus:border-[#4c8dff]"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadAll()}
                className="inline-flex h-[46px] items-center gap-2 rounded-[14px] bg-gradient-to-r from-[#2563eb] to-[#3b82f6] px-5 text-xs font-semibold text-white"
              >
                <Filter className="h-4 w-4" /> Tampilkan
              </button>
              <button
                type="button"
                onClick={() => {
                  const rows = [["Pegawai", "Username", "Tanggal", "Status"]];
                  const pegMap = new Map((kepegawaian?.pegawai || []).map((p) => [p.id_user, p]));
                  for (const ab of kepegawaian?.absensi || []) {
                    const p = pegMap.get(ab.id_user);
                    rows.push([p?.nama_user || "", p?.username || "", ab.tanggal, ab.status]);
                  }
                  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
                  const blob = new Blob([csv], { type: "text/csv" });
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(blob);
                  a.download = `kepegawaian-${bulan}.csv`;
                  a.click();
                }}
                className="inline-flex h-[46px] items-center gap-2 rounded-[14px] border border-emerald-500/35 bg-emerald-500/[0.14] px-5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
              >
                <Download className="h-4 w-4" /> Export CSV
              </button>
            </div>
          </div>

          <div className="rounded-[20px] border border-white/[0.06] bg-[#0b2147] p-5 shadow-lg">
            <h2 className="mb-4 text-base font-bold text-white">
              Tabel Absensi Bulan {bulan} <span className="text-xs font-normal text-[#8fb3ff]">(Klik dropdown per tanggal)</span>
            </h2>

            {(kepegawaian?.pegawai || []).length > 0 ? (
              <div className="overflow-x-auto rounded-[18px]">
                <table className="w-full min-w-max border-collapse text-xs text-white">
                  <thead>
                    <tr className="bg-[#102a57] text-[#cfe1ff]">
                      <th className="sticky left-0 z-10 border border-[#17376f] bg-[#102a57] p-3 text-left">Pegawai</th>
                      <th className="border border-[#17376f] p-2 text-center">M</th>
                      <th className="border border-[#17376f] p-2 text-center">I</th>
                      <th className="border border-[#17376f] p-2 text-center">S</th>
                      <th className="border border-[#17376f] p-2 text-center">A</th>
                      {Array.from({ length: daysInMonth(bulan) }, (_, idx) => {
                        const d = String(idx + 1).padStart(2, "0");
                        return (
                          <th key={d} className="min-w-[64px] border border-[#17376f] p-2 text-center">
                            {d}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {(kepegawaian?.pegawai || []).map((p) => {
                      const empAbs = (kepegawaian?.absensi || []).filter((a) => Number(a.id_user) === Number(p.id_user));
                      const counts = {
                        masuk: empAbs.filter((a) => a.status === "masuk").length,
                        izin: empAbs.filter((a) => a.status === "izin").length,
                        sakit: empAbs.filter((a) => a.status === "sakit").length,
                        alpha: empAbs.filter((a) => a.status === "alpha").length,
                      };
                      return (
                        <tr key={p.id_user}>
                          <td className="sticky left-0 z-10 min-w-[210px] border border-[#17376f] bg-[#0b2147] p-3">
                            <div className="flex items-center gap-2 font-bold text-white">
                              <Users className="h-4 w-4 text-blue-400" />
                              {p.nama_user || p.username}
                            </div>
                            <div className="text-[11px] text-[#8fb3ff]">@{p.username}</div>
                          </td>
                          <td className="border border-[#17376f] p-1.5 text-center font-bold text-emerald-300">{counts.masuk}</td>
                          <td className="border border-[#17376f] p-1.5 text-center font-bold text-yellow-300">{counts.izin}</td>
                          <td className="border border-[#17376f] p-1.5 text-center font-bold text-cyan-300">{counts.sakit}</td>
                          <td className="border border-[#17376f] p-1.5 text-center font-bold text-red-300">{counts.alpha}</td>
                          {Array.from({ length: daysInMonth(bulan) }, (_, idx) => {
                            const dayNum = String(idx + 1).padStart(2, "0");
                            const tgl = `${bulan}-${dayNum}`;
                            const rec = empAbs.find((a) => a.tanggal === tgl);
                            return (
                              <td key={tgl} className="border border-[#17376f] p-1 text-center">
                                <select
                                  value={rec?.status || ""}
                                  onChange={async (e) => {
                                    const val = e.target.value;
                                    if (!val) return;
                                    await storeClient.saveAbsensi({ id_user: p.id_user, tanggal: tgl, status: val });
                                    notify(`Absensi ${p.nama_user || p.username} (${tgl}): ${val}`);
                                    await loadAll();
                                  }}
                                  className="w-[62px] rounded-lg border border-[#29529a] bg-[#081a38] px-1 py-1 text-center text-[11px] font-bold text-white outline-none"
                                >
                                  <option value="">-</option>
                                  <option value="masuk">M</option>
                                  <option value="izin">I</option>
                                  <option value="sakit">S</option>
                                  <option value="alpha">A</option>
                                  <option value="libur">L</option>
                                </select>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-10 text-center text-xs text-slate-400">Belum ada data pegawai.</div>
            )}
          </div>
        </div>
      )}

      {/* ======================== KEEP / NOTES ======================== */}
      {view === "keep" && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                if (editingNote) {
                  await storeClient.updateNote(noteKey(editingNote), { title: noteTitle, content: noteContent });
                  setEditingNote(null);
                  notify("Catatan diperbarui");
                } else {
                  await storeClient.createNote({ title: noteTitle, content: noteContent });
                  notify("Catatan ditambahkan");
                }
                setNoteTitle("");
                setNoteContent("");
                await loadAll();
              } catch (err) {
                notify(err instanceof Error ? err.message : "Gagal menyimpan catatan", "err");
              }
            }}
            className="space-y-3 rounded-[22px] border border-white/[0.06] bg-[#0b2147] p-5"
          >
            <input
              required
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Judul catatan..."
              className="w-full rounded-xl border border-[#16366f] bg-[#081225] px-3 py-2 text-sm text-white outline-none focus:border-blue-400"
            />
            <textarea
              rows={3}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Isi catatan..."
              className="w-full rounded-xl border border-[#16366f] bg-[#081225] px-3 py-2 text-sm text-white outline-none focus:border-blue-400"
            />
            <div className="flex justify-end gap-2">
              {editingNote && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingNote(null);
                    setNoteTitle("");
                    setNoteContent("");
                  }}
                  className="rounded-xl border border-white/15 px-4 py-2 text-xs hover:bg-white/10"
                >
                  Batal Edit
                </button>
              )}
              <button type="submit" className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-500">
                {editingNote ? "Update Catatan" : "Simpan Catatan"}
              </button>
            </div>
          </form>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {notes.map((n) => (
              <div key={noteKey(n)} className="flex flex-col justify-between rounded-[20px] border border-white/[0.06] bg-[#0f172a] p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-semibold text-white">{n.title}</h4>
                    {n.is_dirty === 1 && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-200">Offline</span>
                    )}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-xs text-slate-300">{n.content || "-"}</p>
                </div>
                <div className="mt-4 flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNote(n);
                      setNoteTitle(n.title);
                      setNoteContent(n.content);
                    }}
                    className="rounded-lg border border-blue-400/25 px-2.5 py-1 text-xs text-blue-200 hover:bg-blue-500/20"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await storeClient.deleteNote(noteKey(n));
                      notify("Catatan dihapus");
                      await loadAll();
                    }}
                    className="rounded-lg border border-red-400/25 px-2.5 py-1 text-xs text-red-200 hover:bg-red-500/20"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
            {notes.length === 0 && <p className="text-xs text-slate-400">Belum ada catatan.</p>}
          </div>
        </div>
      )}

      {/* ======================== PROFILE (MATCHING profile.php) ======================== */}
      {view === "profile" && (
        <div className="rounded-[22px] border border-white/[0.06] bg-[#0f172a] p-6 shadow-xl">
          <h2 className="mb-4 text-base font-semibold text-[#60a5fa]">Profile Pengguna</h2>
          <div className="grid gap-4 sm:grid-cols-3 text-xs">
            <div className="rounded-xl border border-white/10 bg-[#081225] p-4">
              <div className="text-slate-400">Nama Lengkap</div>
              <div className="mt-1 text-sm font-semibold text-white">{currentUser?.name || "Admin"}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#081225] p-4">
              <div className="text-slate-400">Username</div>
              <div className="mt-1 text-sm font-semibold text-white">{currentUser?.email || "-"}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#081225] p-4">
              <div className="text-slate-400">Role / Hak Akses</div>
              <div className="mt-1 text-sm font-semibold uppercase text-blue-300">{currentUser?.role || "admin"}</div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Edit Modal (Kelola Akun) */}
      <BulkEditModal
        open={bulkEditOpen}
        selectedAccounts={selectedAccounts}
        isPasswordExpPage={view === "expired"}
        onClose={() => setBulkEditOpen(false)}
        onSaved={(msg) => {
          setSelectedKeys([]);
          notify(msg);
          void loadAll();
        }}
      />
    </div>
  );
}

function WebPagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;

  const maxButtons = 6;
  const startPage =
    totalPages <= maxButtons ? 1 : Math.max(1, Math.min(page - 2, totalPages - maxButtons + 1));
  const endPage = Math.min(totalPages, startPage + maxButtons - 1);
  const numbers: number[] = [];
  for (let n = startPage; n <= endPage; n++) {
    numbers.push(n);
  }

  return (
    <nav className="flex items-center gap-0.5" aria-label="Pagination">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(Math.max(1, page - 1))}
        className="h-[34px] min-w-[34px] px-2.5 text-xs text-white transition hover:bg-white/10 disabled:cursor-default disabled:text-[#71809c] disabled:hover:bg-transparent"
      >
        &lt;
      </button>
      {numbers.map((num) => {
        const active = num === page;
        return (
          <button
            key={num}
            type="button"
            onClick={() => onPageChange(num)}
            className={cn(
              "h-[34px] min-w-[34px] px-2.5 text-xs transition",
              active ? "bg-[#d9dee5] font-semibold text-[#334155]" : "text-white hover:bg-white/10",
            )}
          >
            {num}
          </button>
        );
      })}
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        className="h-[34px] min-w-[34px] px-2.5 text-xs text-white transition hover:bg-white/10 disabled:cursor-default disabled:text-[#71809c] disabled:hover:bg-transparent"
      >
        &gt;
      </button>
    </nav>
  );
}

function SalesLineChart({ labels, values }: { labels: string[]; values: number[] }) {
  const width = 620;
  const height = 280;
  const padX = 54;
  const padY = 30;
  const maxVal = Math.max(4, ...values);
  const stepX = (width - padX * 2) / Math.max(1, labels.length - 1);

  const pts = values.map((v, i) => ({
    x: padX + i * stepX,
    y: height - padY - (v / maxVal) * (height - padY * 2),
    v,
    label: labels[i],
  }));

  const pathD = pts
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = pts[i - 1];
      const cx = (prev.x + p.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
    })
    .join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-[320px] w-full">
      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
        const y = height - padY - t * (height - padY * 2);
        const tick = Math.round(t * maxVal);
        return (
          <g key={t}>
            <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="rgba(148,163,184,0.12)" />
            <text x={padX - 12} y={y + 4} textAnchor="end" fill="#8fa5cf" fontSize="11">
              {tick}
            </text>
          </g>
        );
      })}
      <path d={pathD} fill="none" stroke="#60a5fa" strokeWidth="4" strokeLinecap="round" />
      {pts.map((p) => (
        <g key={p.label}>
          <circle cx={p.x} cy={p.y} r="6" fill="#0f172a" stroke="#60a5fa" strokeWidth="3" />
          <text x={p.x} y={p.y - 12} textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="700">
            {p.v}
          </text>
          <text x={p.x} y={height - 8} textAnchor="middle" fill="#8fa5cf" fontSize="12">
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  );
}
