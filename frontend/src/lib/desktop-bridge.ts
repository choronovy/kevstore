import { normalizeBulkProduct, parseBulkAccountRows, resolveStatusFromNote } from "@/lib/bulk-parser";

export interface SyncStatus {
  mode: "online" | "offline";
  serverOnline: boolean;
  serverUrl: string;
  pendingCount: number;
  localAkunCount: number;
  lastSyncAt: string | null;
  lastBackupAt: string | null;
  lastError: string | null;
  isSyncing: boolean;
  syncProgress?: string | null;
}

export interface SyncQueueItem {
  id: number;
  entity: string;
  action: string;
  local_id?: string | null;
  server_id?: number | null;
  payload_json: string;
  status: "pending" | "error";
  attempts: number;
  last_error?: string | null;
  created_at: string;
}

export interface StoreAccount {
  row_uid?: number;
  id_akun?: number | null;
  local_id?: string | null;
  nama_akun: string;
  durasi_zoom?: string | null;
  jenis_akun_id?: number | null;
  kategori: string;
  status: string;
  username: string;
  password: string;
  two_fa?: string | null;
  website?: string | null;
  password_akses?: string | null;
  note?: string | null;
  max_user: number;
  expired_password?: string | null;
  created_by?: string | null;
  last_edited_by?: string | null;
  last_edited_at?: string | null;
  is_dirty?: number;
}

export interface DashboardPayload {
  status?: string;
  mode?: "online" | "offline";
  stats: {
    total_akun: number;
    verif: number;
    aktif: number;
    deactived: number;
    tidak_preimum: number;
    lainnya: number;
    ban: number;
    terjual: number;
    belum_terjual: number;
    available: number;
  };
  available_accounts: StoreAccount[];
  notifications: {
    expiring_accounts: StoreAccount[];
    expired_accounts: StoreAccount[];
    almost_expired: StoreAccount[];
    status_problem: StoreAccount[];
    notif_count: number;
  };
}

export interface JenisAkunItem {
  row_uid?: number;
  id_jenis_akun?: number | null;
  local_id?: string | null;
  nama_akun: string;
  slug: string;
  website_resmi?: string | null;
  status: string;
  created_at?: string | null;
}

export interface BinAkunItem {
  id: number;
  original_id?: number | null;
  nama_akun: string;
  username?: string | null;
  account_data: string;
  sold_at?: string | null;
  binned_at: string;
  purge_at: string;
}

export interface NoteItem {
  row_uid?: number;
  id?: number | null;
  local_id?: string | null;
  title: string;
  content: string;
  is_dirty?: number;
}

export interface ActivityLogItem {
  id: number;
  akun_id?: number | null;
  nama_akun?: string | null;
  akun_nama_snapshot?: string | null;
  akun_username?: string | null;
  akun_username_snapshot?: string | null;
  akun_username_before?: string | null;
  akun_username_after?: string | null;
  akun_before_snapshot?: string | null;
  akun_after_snapshot?: string | null;
  action: string;
  changed_by?: string | null;
  changed_by_name?: string | null;
  created_at: string;
}

export interface PegawaiItem {
  id_user: number;
  username: string;
  nama_user?: string | null;
  tipe_user?: string | null;
  no_wa?: string | null;
}

export interface AbsensiItem {
  id?: number;
  id_user: number;
  tanggal: string;
  status: string;
}

export interface KepegawaianPayload {
  bulan: string;
  pegawai: PegawaiItem[];
  absensi: AbsensiItem[];
}

export interface BackupFileItem {
  name: string;
  path: string;
  size: number;
  modified_at: string;
}

interface DesktopBridge {
  isDesktop: boolean;
  invoke: (channel: string, ...args: unknown[]) => Promise<any>;
  onSyncStatus: (callback: (status: SyncStatus) => void) => () => void;
}

declare global {
  interface Window {
    kevstoreDesktop?: DesktopBridge;
  }
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/";

export function isDesktopApp(): boolean {
  return Boolean(typeof window !== "undefined" && window.kevstoreDesktop?.isDesktop);
}

function normalizeWebPath(path: string) {
  const clean = path.replace(/^\/+/, "");
  if (clean === "api/auth/me") return "api/me";
  if (clean === "api/auth/login") return "api/login";
  if (clean === "api/auth/logout") return "api/logout";
  return clean;
}

function webUrl(path: string) {
  const clean = normalizeWebPath(path);
  if (API_BASE_URL === "/" || API_BASE_URL === "") return `/${clean}`;
  return new URL(clean, API_BASE_URL).toString();
}

async function webFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(webUrl(path), {
    credentials: "include",
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Request gagal (${res.status})`);
  }
  return data;
}

export async function desktopInvoke<T = any>(channel: string, ...args: unknown[]): Promise<T> {
  if (!window.kevstoreDesktop) {
    throw new Error("Desktop bridge tidak tersedia");
  }
  const result = await window.kevstoreDesktop.invoke(channel, ...args);
  if (result && typeof result === "object" && result.status === "error" && !("authenticated" in result)) {
    throw new Error(result.message || "Operasi gagal.");
  }
  return result as T;
}

export const storeClient = {
  onSyncStatus(cb: (status: SyncStatus) => void): () => void {
    if (!isDesktopApp() || !window.kevstoreDesktop) return () => undefined;
    return window.kevstoreDesktop.onSyncStatus(cb);
  },

  async getSyncStatus(): Promise<SyncStatus | null> {
    if (!isDesktopApp()) return null;
    const res = await desktopInvoke<{ data: SyncStatus }>("sync:status");
    return res.data;
  },

  async syncNow() {
    return desktopInvoke("sync:now");
  },

  async checkHealth() {
    return desktopInvoke("sync:check");
  },

  async getSyncQueue(): Promise<SyncQueueItem[]> {
    const res = await desktopInvoke<{ data: SyncQueueItem[] }>("sync:queue");
    return res.data || [];
  },

  async retrySyncQueue() {
    return desktopInvoke("sync:retryQueue");
  },

  async discardQueueItem(id: number) {
    const res = await desktopInvoke<{ data: SyncQueueItem[] }>("sync:discardQueueItem", id);
    return res.data || [];
  },

  async setServerUrl(url: string) {
    return desktopInvoke("settings:setServerUrl", url);
  },

  async listBackups(): Promise<{ backupDir: string; data: BackupFileItem[] }> {
    return desktopInvoke("backup:list");
  },

  async createBackupNow() {
    return desktopInvoke("backup:createNow");
  },

  async openBackupFolder() {
    return desktopInvoke("backup:openFolder");
  },

  async exportBackup(format: "sql" | "json" | "db") {
    return desktopInvoke<{ status: string; filePath?: string; message?: string }>("backup:export", format);
  },

  async dashboard(): Promise<DashboardPayload> {
    if (isDesktopApp()) return desktopInvoke<DashboardPayload>("store:dashboard");
    return webFetch<DashboardPayload>("api/dashboard");
  },

  async listAkun(filters: { q?: string; status?: string; kategori?: string; produk?: string } = {}): Promise<StoreAccount[]> {
    if (isDesktopApp()) {
      const res = await desktopInvoke<{ data: StoreAccount[] }>("store:listAkun", filters);
      return res.data || [];
    }
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.status) params.set("status", filters.status);
    if (filters.kategori) params.set("kategori", filters.kategori);
    params.set("limit", "200");
    const res = await webFetch<{ data?: StoreAccount[] }>(`api/akun?${params.toString()}`);
    return res.data || [];
  },

  async createAkun(payload: Partial<StoreAccount>) {
    if (isDesktopApp()) return desktopInvoke("store:createAkun", payload);
    return webFetch("api/akun", { method: "POST", body: JSON.stringify(payload) });
  },

  async updateAkun(id: string | number, payload: Partial<StoreAccount>) {
    if (isDesktopApp()) return desktopInvoke("store:updateAkun", id, payload);
    return webFetch(`api/akun/${id}`, { method: "PUT", body: JSON.stringify(payload) });
  },

  async deleteAkun(id: string | number) {
    if (isDesktopApp()) return desktopInvoke("store:deleteAkun", id);
    return webFetch(`api/akun/${id}`, { method: "DELETE" });
  },

  async tambahMaxUser(id: string | number) {
    if (isDesktopApp()) return desktopInvoke("store:tambahMaxUser", id);
    return webFetch(`api/akun/${id}/tambah-max-user`, { method: "POST", body: JSON.stringify({}) });
  },

  async bulkCreateAkun(payload: { bulk_accounts?: string; accounts?: Partial<StoreAccount>[]; defaults?: Record<string, unknown> }) {
    if (isDesktopApp()) return desktopInvoke("store:bulkCreateAkun", payload);
    if (!payload.accounts && payload.bulk_accounts) {
      const defaults = payload.defaults || {};
      const product = normalizeBulkProduct(String(defaults.product || defaults.nama_akun || "APPLE MUSIC"));
      const parsed = parseBulkAccountRows(payload.bulk_accounts, product);
      const accounts = parsed.map((row) => ({
        username: row.username,
        password: row.password,
        two_fa: row.two_fa || null,
        website: row.website || String(defaults.website || ""),
        password_akses: row.password_akses || null,
        note: row.note || "",
        allow_empty_password: Boolean(row.allow_empty_password),
        nama_akun: String(defaults.nama_akun || product),
        durasi_zoom: (defaults.durasi_zoom as string | null | undefined) ?? null,
        kategori: String(defaults.kategori || "belum_terjual"),
        status: resolveStatusFromNote(String(defaults.status || "aktif"), row.note || "", true),
        max_user: Number(defaults.max_user ?? 0),
        expired_password: (defaults.expired_password as string | null | undefined) ?? null,
      }));
      return webFetch("api/akun/bulk", { method: "POST", body: JSON.stringify({ accounts }) });
    }
    return webFetch("api/akun/bulk", { method: "POST", body: JSON.stringify(payload) });
  },

  async bulkUpdateAkun(accounts: Array<Partial<StoreAccount>>) {
    if (isDesktopApp()) return desktopInvoke("store:bulkUpdateAkun", accounts);
    return webFetch("api/akun/bulk", { method: "PATCH", body: JSON.stringify({ accounts }) });
  },

  async bulkDeleteAkun(ids: Array<string | number>) {
    if (isDesktopApp()) return desktopInvoke("store:bulkDeleteAkun", ids);
    return webFetch("api/akun/bulk-delete", { method: "POST", body: JSON.stringify({ ids }) });
  },

  async listJenisAkun(): Promise<JenisAkunItem[]> {
    if (isDesktopApp()) {
      const res = await desktopInvoke<{ data: JenisAkunItem[] }>("store:listJenisAkun");
      return res.data || [];
    }
    const res = await webFetch<{ data?: JenisAkunItem[] }>("api/jenis-akun");
    return res.data || [];
  },

  async createJenisAkun(payload: Partial<JenisAkunItem>) {
    if (isDesktopApp()) return desktopInvoke("store:createJenisAkun", payload);
    return webFetch("api/jenis-akun", { method: "POST", body: JSON.stringify(payload) });
  },

  async deleteJenisAkun(id: string | number) {
    if (isDesktopApp()) return desktopInvoke("store:deleteJenisAkun", id);
    return webFetch(`api/jenis-akun/${id}`, { method: "DELETE" });
  },

  async listBin(): Promise<BinAkunItem[]> {
    if (isDesktopApp()) {
      const res = await desktopInvoke<{ data: BinAkunItem[] }>("store:listBin");
      return res.data || [];
    }
    const res = await webFetch<{ data?: BinAkunItem[] }>("api/bin");
    return res.data || [];
  },

  async restoreBin(id: number) {
    if (isDesktopApp()) return desktopInvoke("store:restoreBin", id);
    return webFetch(`api/bin/${id}/pulihkan`, { method: "POST", body: JSON.stringify({}) });
  },

  async listNotes(): Promise<NoteItem[]> {
    if (isDesktopApp()) {
      const res = await desktopInvoke<{ data: NoteItem[] }>("store:listNotes");
      return res.data || [];
    }
    const res = await webFetch<{ data?: NoteItem[] }>("api/notes");
    return res.data || [];
  },

  async createNote(payload: { title: string; content: string }) {
    if (isDesktopApp()) return desktopInvoke("store:createNote", payload);
    return webFetch("api/notes", { method: "POST", body: JSON.stringify(payload) });
  },

  async updateNote(id: string | number, payload: { title: string; content: string }) {
    if (isDesktopApp()) return desktopInvoke("store:updateNote", id, payload);
    return webFetch(`api/notes/${id}`, { method: "PUT", body: JSON.stringify(payload) });
  },

  async deleteNote(id: string | number) {
    if (isDesktopApp()) return desktopInvoke("store:deleteNote", id);
    return webFetch(`api/notes/${id}`, { method: "DELETE" });
  },

  async listActivity(): Promise<ActivityLogItem[]> {
    if (isDesktopApp()) {
      const res = await desktopInvoke<{ data: ActivityLogItem[] }>("store:listActivity");
      return res.data || [];
    }
    const res = await webFetch<{ data?: ActivityLogItem[] }>("api/activity");
    return res.data || [];
  },

  async deleteActivity(id: number) {
    if (isDesktopApp()) return desktopInvoke("store:deleteActivity", id);
    return webFetch(`api/activity/${id}`, { method: "DELETE" });
  },

  async getKepegawaian(bulan?: string): Promise<KepegawaianPayload> {
    if (isDesktopApp()) return desktopInvoke<KepegawaianPayload>("store:getKepegawaian", bulan);
    const query = bulan ? `?bulan=${encodeURIComponent(bulan)}` : "";
    return webFetch<KepegawaianPayload>(`api/kepegawaian${query}`);
  },

  async saveAbsensi(payload: { id_user: number; tanggal: string; status: string }) {
    if (isDesktopApp()) return desktopInvoke("store:saveAbsensi", payload);
    return webFetch("api/kepegawaian", { method: "POST", body: JSON.stringify(payload) });
  },
};

export function accountKey(account: StoreAccount): string | number {
  return account.id_akun ?? account.local_id ?? account.row_uid ?? account.username;
}

export function noteKey(note: NoteItem): string | number {
  return note.id ?? note.local_id ?? note.row_uid ?? note.title;
}

export function jenisAkunKey(item: JenisAkunItem): string | number {
  return item.id_jenis_akun ?? item.local_id ?? item.row_uid ?? item.slug;
}
