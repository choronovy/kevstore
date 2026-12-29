import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  Database,
  FileText,
  HardDrive,
  KeyRound,
  LayoutDashboard,
  LoaderIcon,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Tag,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import kevstoreLogo from "@/assets/kevstore-logo.png";
import { AnimatedAIChat } from "@/components/ui/animated-ai-chat";
import GlowHorizonFM from "@/components/ui/glow-horizon";
import { SyncBackupBar } from "@/components/admin/SyncBackupBar";
import { StoreWorkspace, type AdminViewId } from "@/components/admin/StoreWorkspace";
import { desktopInvoke, isDesktopApp, storeClient, type SyncStatus } from "@/lib/desktop-bridge";
import { cn } from "@/lib/utils";

export type ActiveView =
  | AdminViewId
  | "chat"
  | "prompts"
  | "projects"
  | "history"
  | "notifications"
  | "password"
  | "upgrade"
  | "personalization"
  | "profile"
  | "settings"
  | "help";

const ADMIN_VIEWS: AdminViewId[] = [
  "dashboard",
  "accounts",
  "penjualan",
  "deactived",
  "expired",
  "keep",
  "jenis_akun",
  "bin",
  "notifications",
  "activities",
  "employees",
  "profile",
];
type AiModelChoice = "gemini" | "groq" | "openrouter";
type ChatAttachment = File;
const SELECTED_CHAT_KEY = "zap:selectedConversationId";
const ACTIVE_VIEW_KEY = "zap:activeView";
const THEME_COLOR_KEY = "zap:themeColor";
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/";

type ThemeColorId = "purple" | "red" | "yellow" | "blue" | "green" | "orange" | "pink";

const THEME_COLORS: Array<{
  id: ThemeColorId;
  label: string;
  className: string;
  swatch: string;
}> = [
  { id: "purple", label: "Ungu", className: "theme-purple", swatch: "#8b5cf6" },
  { id: "red", label: "Merah", className: "theme-red", swatch: "#ef4444" },
  { id: "yellow", label: "Kuning", className: "theme-yellow", swatch: "#eab308" },
  { id: "blue", label: "Biru", className: "theme-blue", swatch: "#3b82f6" },
  { id: "green", label: "Hijau", className: "theme-green", swatch: "#22c55e" },
  { id: "orange", label: "Orange", className: "theme-orange", swatch: "#f97316" },
  { id: "pink", label: "Pink", className: "theme-pink", swatch: "#ec4899" },
];

function initialThemeColor(): ThemeColorId {
  const saved = window.localStorage.getItem(THEME_COLOR_KEY) as ThemeColorId | null;
  return saved && THEME_COLORS.some((theme) => theme.id === saved) ? saved : "purple";
}

function App() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeView, setActiveView] = useState<ActiveView>(() => {
    const saved = window.localStorage.getItem(ACTIVE_VIEW_KEY) as ActiveView | null;
    if (isDesktopApp()) {
      return saved ?? "dashboard";
    }
    return saved ?? "chat";
  });
  const [productFilterFromNav, setProductFilterFromNav] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");
  const [notifCount, setNotifCount] = useState(0);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [prompts, setPrompts] = useState<PromptTemplate[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [history, setHistory] = useState<CommandRun[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [themeColor, setThemeColor] = useState<ThemeColorId>(initialThemeColor);
  const [personalizationOpen, setPersonalizationOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const selectedTheme = THEME_COLORS.find((theme) => theme.id === themeColor) ?? THEME_COLORS[0];
  const isAdminView = ADMIN_VIEWS.includes(activeView as AdminViewId);

  useEffect(() => {
    if (!isDesktopApp()) return;
    void storeClient.getSyncStatus().then((status) => {
      if (status) setSyncStatus(status);
    });
    const unsubscribe = storeClient.onSyncStatus((status) => {
      setSyncStatus(status);
      setRefreshSignal((s) => s + 1);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    void storeClient
      .dashboard()
      .then((d) => setNotifCount(Number(d.notifications?.notif_count ?? 0)))
      .catch(() => undefined);
  }, [isLoggedIn, refreshSignal]);

  useEffect(() => {
    apiGet<MeResponse>("api/auth/me")
      .then((data) => {
        setIsLoggedIn(Boolean(data.authenticated));
        setUser(data.user);
        if (data.authenticated && isDesktopApp()) {
          void storeClient.checkHealth();
        }
      })
      .catch(() => {
        setIsLoggedIn(false);
        setUser(null);
      })
      .finally(() => setIsCheckingSession(false));
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    void loadSidebarData();
  }, [isLoggedIn]);

  useEffect(() => {
    if (!isLoggedIn) return;
    window.localStorage.setItem(ACTIVE_VIEW_KEY, activeView);
  }, [activeView, isLoggedIn]);

  useEffect(() => {
    if (!isLoggedIn) return;
    const handle = window.setTimeout(() => {
      void loadConversations(searchTerm);
    }, 250);
    return () => window.clearTimeout(handle);
  }, [searchTerm, isLoggedIn]);

  useEffect(() => {
    if (!selectedConversationId) {
      setMessages([]);
      return;
    }
    window.localStorage.setItem(SELECTED_CHAT_KEY, String(selectedConversationId));
    void loadMessages(selectedConversationId);
  }, [selectedConversationId]);

  const selectedConversation = useMemo(
    () => conversations.find((conversation) => Number(conversation.id) === selectedConversationId) ?? null,
    [conversations, selectedConversationId],
  );

  const loadSidebarData = async () => {
    await Promise.all([
      loadConversations(searchTerm).catch(() => undefined),
      apiGet<PromptsResponse>("api/chat/prompts").then((data) => setPrompts(data.prompts ?? [])).catch(() => setPrompts([])),
      apiGet<ProjectsResponse>("api/chat/projects").then((data) => setProjects(data.projects ?? [])).catch(() => setProjects([])),
      apiGet<HistoryResponse>("api/chat/history").then((data) => setHistory(data.history ?? [])).catch(() => setHistory([])),
    ]);
  };

  const loadConversations = async (search = "") => {
    const data = await apiGet<ConversationsResponse>(
      `api/chat/conversations${search ? `?search=${encodeURIComponent(search)}` : ""}`,
    );
    setConversations(data.conversations);
    setSelectedConversationId((current) => {
      if (current && data.conversations.some((item) => Number(item.id) === current)) return current;
      const saved = window.localStorage.getItem(SELECTED_CHAT_KEY);
      if (saved === "draft") return null;
      const savedId = saved ? Number(saved) : 0;
      if (savedId && data.conversations.some((item) => Number(item.id) === savedId)) return savedId;
      return null;
    });
  };

  const loadMessages = async (conversationId: number) => {
    setIsLoadingMessages(true);
    try {
      const data = await apiGet<MessagesResponse>(`api/chat/messages?conversation_id=${conversationId}`);
      setMessages(data.messages);
    } finally {
      setIsLoadingMessages(false);
    }
  };

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError("");
    setIsLoggingIn(true);

    try {
      const data = await apiPost<LoginResponse>("api/auth/login", { username, password });
      setUser(data.user);
      setIsLoggedIn(true);
      setActiveView(isDesktopApp() ? "dashboard" : "chat");
      setSelectedConversationId(null);
      setMessages([]);
      window.localStorage.setItem(SELECTED_CHAT_KEY, "draft");
      window.localStorage.setItem(ACTIVE_VIEW_KEY, isDesktopApp() ? "dashboard" : "chat");
      if (isDesktopApp()) {
        setRefreshSignal((s) => s + 1);
      }
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Login gagal.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await apiPost("api/auth/logout", {}).catch(() => undefined);
    setIsLoggedIn(false);
    setSidebarOpen(false);
    setUsername("");
    setPassword("");
    setUser(null);
    setConversations([]);
    setMessages([]);
    setSelectedConversationId(null);
    window.localStorage.removeItem(SELECTED_CHAT_KEY);
    window.localStorage.removeItem(ACTIVE_VIEW_KEY);
  };

  const handleNewChat = () => {
    if (selectedConversationId === null && messages.length === 0) {
      setActiveView("chat");
      setSidebarOpen(false);
      return;
    }

    window.localStorage.setItem(SELECTED_CHAT_KEY, "draft");
    setSelectedConversationId(null);
    setMessages([]);
    setActiveView("chat");
    setSidebarOpen(false);
  };

  const handleThemeChange = (color: ThemeColorId) => {
    setThemeColor(color);
    window.localStorage.setItem(THEME_COLOR_KEY, color);
  };

  const handleSelectConversation = (conversationId: number) => {
    window.localStorage.setItem(SELECTED_CHAT_KEY, String(conversationId));
    setSelectedConversationId(conversationId);
    setActiveView("chat");
    setSidebarOpen(false);
  };

  const handleDeleteConversation = async (conversationId: number) => {
    await apiPost("api/chat/delete", { conversation_id: conversationId });
    setConversations((current) => current.filter((item) => Number(item.id) !== conversationId));
    if (selectedConversationId === conversationId) {
      window.localStorage.setItem(SELECTED_CHAT_KEY, "draft");
      setSelectedConversationId(null);
      setMessages([]);
      setActiveView("chat");
    }
  };

  const handleSendMessage = async (content: string, aiModel: AiModelChoice = "gemini", attachment?: ChatAttachment | null) => {
    if (!attachment && isDeleteCurrentChatCommand(content)) {
      if (!selectedConversationId) {
        window.localStorage.setItem(SELECTED_CHAT_KEY, "draft");
        setMessages([]);
        setActiveView("chat");
        return;
      }

      setIsSending(true);
      try {
        await apiPost("api/chat/delete", { conversation_id: selectedConversationId });
        setConversations((current) => current.filter((item) => Number(item.id) !== selectedConversationId));
        window.localStorage.setItem(SELECTED_CHAT_KEY, "draft");
        setSelectedConversationId(null);
        setMessages([]);
        setActiveView("chat");
      } catch (error) {
        setMessages((current) => [
          ...current,
          {
            id: `temp-error-${Date.now()}`,
            conversation_id: selectedConversationId,
            user_id: null,
            role: "assistant",
            content: error instanceof Error ? error.message : "Riwayat chat gagal dihapus.",
            created_at: new Date().toISOString(),
          },
        ]);
      } finally {
        setIsSending(false);
      }
      return;
    }

    const tempUserMessage: ChatMessage = {
      id: `temp-user-${Date.now()}`,
      conversation_id: selectedConversationId ?? "new",
      user_id: user?.id ?? null,
      role: "user",
      content: attachment ? `${content || "Jelaskan foto ini."}\n\n[Foto: ${attachment.name}]` : content,
      created_at: new Date().toISOString(),
    };

    setMessages((current) => [...current, tempUserMessage]);

    const passwordExpiry = attachment ? null : passwordExpiryCommand(content);
    if (passwordExpiry) {
      setIsSending(true);
      try {
        const data = await apiGet<AccountsResponse>(`api/akun?q=${encodeURIComponent(passwordExpiry.date)}&limit=200&offset=0`);
        const accounts = (data.accounts ?? data.data ?? []).filter((account) => account.expired_password === passwordExpiry.date);
        setMessages((current) => [
          ...current,
          {
            id: `temp-password-exp-${Date.now()}`,
            conversation_id: selectedConversationId ?? "new",
            user_id: null,
            role: "assistant",
            content: formatPasswordExpiryResponse(passwordExpiry.date, passwordExpiry.label, accounts),
            metadata_json: accountDetailsMetadata(accounts),
            created_at: new Date().toISOString(),
          },
        ]);
      } catch (error) {
        setMessages((current) => [
          ...current,
          {
            id: `temp-error-${Date.now()}`,
            conversation_id: selectedConversationId ?? "new",
            user_id: null,
            role: "assistant",
            content: error instanceof Error ? error.message : "Data expired password gagal dimuat.",
            created_at: new Date().toISOString(),
          },
        ]);
      } finally {
        setIsSending(false);
      }
      return;
    }

    const statusFilter = attachment ? null : statusFilterFromMessage(content);
    if (statusFilter) {
      setIsSending(true);
      try {
        const data = await apiGet<AccountsResponse>(`api/akun?status=${encodeURIComponent(statusFilter.value)}&limit=100&offset=0`);
        const accounts = data.accounts ?? data.data ?? [];
        setMessages((current) => [
          ...current,
          {
            id: `temp-status-${Date.now()}`,
            conversation_id: selectedConversationId ?? "new",
            user_id: null,
            role: "assistant",
            content: formatStatusAccountsResponse(statusFilter.label, accounts),
            metadata_json: accountDetailsMetadata(accounts),
            created_at: new Date().toISOString(),
          },
        ]);
      } catch (error) {
        setMessages((current) => [
          ...current,
          {
            id: `temp-error-${Date.now()}`,
            conversation_id: selectedConversationId ?? "new",
            user_id: null,
            role: "assistant",
            content: error instanceof Error ? error.message : "Data akun gagal dimuat.",
            created_at: new Date().toISOString(),
          },
        ]);
      } finally {
        setIsSending(false);
      }
      return;
    }

    const availableCategory = attachment ? null : availableCategoryFromMessage(content);
    if (availableCategory) {
      setIsSending(true);
      try {
        const data = await apiGet<AccountsResponse>(
          `api/akun?kategori=${encodeURIComponent(availableCategory.value)}&status=aktif&limit=200&offset=0`,
        );
        const accounts = data.accounts ?? data.data ?? [];
        const fallbackData = await apiGet<AccountsResponse>("api/akun?kategori=belum_terjual&status=aktif&limit=1&offset=0");
        const fallbackAccounts = fallbackData.accounts ?? fallbackData.data ?? [];
        setMessages((current) => [
          ...current,
          {
            id: `temp-available-${Date.now()}`,
            conversation_id: selectedConversationId ?? "new",
            user_id: null,
            role: "assistant",
            content: formatAvailableAccountsResponse(availableCategory.label, availableCategory.capacity, accounts, fallbackAccounts[0]),
            metadata_json: accountDetailsMetadata(
              availableAccountDetails(availableCategory.capacity, accounts, fallbackAccounts[0]),
              availableAccountCopyText(availableCategory.capacity, accounts, fallbackAccounts[0]),
            ),
            created_at: new Date().toISOString(),
          },
        ]);
      } catch (error) {
        setMessages((current) => [
          ...current,
          {
            id: `temp-error-${Date.now()}`,
            conversation_id: selectedConversationId ?? "new",
            user_id: null,
            role: "assistant",
            content: error instanceof Error ? error.message : "Data akun tersedia gagal dimuat.",
            created_at: new Date().toISOString(),
          },
        ]);
      } finally {
        setIsSending(false);
      }
      return;
    }

    setIsSending(true);
    try {
      const [data] = await Promise.all([
        attachment
          ? apiPostForm<SendMessageResponse>("api/chat/send", {
              conversation_id: selectedConversationId,
              content,
              ai_model: aiModel,
              image: attachment,
            })
          : apiPost<SendMessageResponse>("api/chat/send", {
              conversation_id: selectedConversationId,
              content,
              ai_model: aiModel,
            }),
        delay(1000),
      ]);

      if (data.deleted_conversation) {
        const deletedId = Number(data.deleted_conversation_id ?? selectedConversationId ?? 0);
        setConversations((current) => current.filter((item) => Number(item.id) !== deletedId));
        window.localStorage.setItem(SELECTED_CHAT_KEY, "draft");
        setSelectedConversationId(null);
        setMessages([]);
        setActiveView("chat");
        return;
      }

      if (!data.conversation || !data.user_message || !data.assistant_message) {
        throw new Error(data.message || "Respons chat tidak lengkap.");
      }

      const conversation = data.conversation;
      const userMessage = data.user_message;
      const assistantMessage = data.assistant_message;

      setSelectedConversationId(Number(conversation.id));
      window.localStorage.setItem(SELECTED_CHAT_KEY, String(conversation.id));
      setMessages((current) => [
        ...current.filter((message) => message.id !== tempUserMessage.id),
        userMessage,
        assistantMessage,
      ]);
      setConversations((current) => {
        const withoutUpdated = current.filter((item) => Number(item.id) !== Number(conversation.id));
        return [conversation, ...withoutUpdated];
      });
      if (data.command_run_id) {
        const historyData = await apiGet<HistoryResponse>("api/chat/history");
        setHistory(historyData.history);
      }
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          id: `temp-error-${Date.now()}`,
          conversation_id: selectedConversationId ?? "new",
          user_id: null,
          role: "assistant",
          content: error instanceof Error ? error.message : "Maaf, balasan gagal dimuat dari server CI3.",
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <main
      className={cn(
        "relative min-h-screen overflow-x-hidden text-white",
        isAdminView || !isLoggedIn
          ? "bg-[#020817] bg-[radial-gradient(circle_at_top_left,#0b1d44_0%,#020817_40%)]"
          : cn("lab-bg bg-[#050507]", selectedTheme.className),
      )}
    >
      {!isAdminView && isLoggedIn && (
        <>
          <div className="fixed inset-0 z-0 overflow-hidden">
            <GlowHorizonFM variant="top" />
          </div>
          <div className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(circle_at_center,transparent_0%,transparent_68%,rgba(0,0,0,0.18)_100%)]" />
        </>
      )}

      <AnimatePresence mode="wait">
        {isCheckingSession ? (
          <motion.section key="checking" className="relative z-10 grid min-h-screen place-items-center px-5">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0f172a]/90 px-5 py-4 text-sm text-slate-300 shadow-xl">
              <LoaderIcon className="h-4 w-4 animate-spin text-blue-400" />
              Memeriksa sesi...
            </div>
          </motion.section>
        ) : !isLoggedIn ? (
          <LoginScreen
            username={username}
            password={password}
            isLoggingIn={isLoggingIn}
            loginError={loginError}
            onUsernameChange={setUsername}
            onPasswordChange={setPassword}
            onSubmit={handleLogin}
          />
        ) : (
          <motion.section
            key="workspace"
            className="relative z-10 min-h-screen"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          >
            {/* Topbar matching web topbar.php */}
            <header className="fixed left-0 right-0 top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-white/[0.06] bg-[#020817]/95 px-4 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (window.innerWidth < 768) {
                      setSidebarOpen((o) => !o);
                    } else {
                      setSidebarCollapsed((c) => !c);
                    }
                  }}
                  className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-[#081223] text-slate-200 transition hover:border-blue-400/40 hover:text-white"
                  aria-label="Toggle sidebar"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProductFilterFromNav("");
                    setActiveView("dashboard");
                  }}
                  className="flex items-center gap-2.5 text-left"
                >
                  <img src={kevstoreLogo} alt="Kevstore" className="h-8 w-8 rounded-lg object-contain" />
                  <span className="text-lg font-bold tracking-tight text-white">Kevstore</span>
                </button>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setProductFilterFromNav("");
                    setActiveView("accounts");
                  }}
                  className="ml-4 hidden items-center rounded-xl border border-[#1e3a5f] bg-[#081223] px-3 sm:flex"
                >
                  <input
                    value={globalSearch}
                    onChange={(e) => {
                      setGlobalSearch(e.target.value);
                      if (activeView !== "accounts") {
                        setProductFilterFromNav("");
                        setActiveView("accounts");
                      }
                    }}
                    placeholder="Cari akun..."
                    className="h-9 w-52 bg-transparent text-xs text-white outline-none placeholder:text-slate-500 lg:w-72"
                  />
                  <Search className="h-4 w-4 text-slate-400" />
                </form>
              </div>

              <div className="flex items-center gap-2">
                {syncStatus && (
                  <button
                    type="button"
                    onClick={() => void storeClient.syncNow().catch(() => undefined)}
                    title={syncStatus.lastSyncAt ? `Sync terakhir: ${new Date(syncStatus.lastSyncAt).toLocaleString("id-ID")}` : "Klik untuk sinkronkan"}
                    className={cn(
                      "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition sm:inline-flex",
                      syncStatus.mode === "offline" || !syncStatus.serverOnline
                        ? "border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                        : "border-emerald-400/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25",
                    )}
                  >
                    <span className="h-2 w-2 rounded-full bg-current" />
                    {syncStatus.isSyncing ? (
                      <span className="inline-flex items-center gap-1">
                        <RefreshCw className="h-3 w-3 animate-spin" /> Syncing
                      </span>
                    ) : syncStatus.mode === "offline" || !syncStatus.serverOnline ? (
                      "Offline"
                    ) : (
                      `Live · ${syncStatus.localAkunCount}`
                    )}
                  </button>
                )}

                {isDesktopApp() && (
                  <button
                    type="button"
                    onClick={() => setBackupModalOpen(true)}
                    title="Backup & Pengaturan Server"
                    className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-[#081223] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-blue-400/40 hover:text-white sm:inline-flex"
                  >
                    <HardDrive className="h-3.5 w-3.5 text-blue-400" />
                    <span>Backup</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActiveView("notifications")}
                  className="relative grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-[#081223] text-slate-200 transition hover:border-blue-400/40 hover:text-white"
                  title="Notifikasi Sistem"
                >
                  <Bell className="h-4 w-4" />
                  {notifCount > 0 && (
                    <span className="absolute -right-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-[#0d6efd] px-1 text-[10px] font-bold text-white">
                      {notifCount}
                    </span>
                  )}
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((v) => !v)}
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#081223] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-blue-400/40"
                  >
                    <User className="h-3.5 w-3.5 text-blue-400" />
                    <span className="hidden sm:inline">{user?.name || "Admin"}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  </button>

                  {profileMenuOpen && (
                    <div className="absolute right-0 top-11 z-50 w-52 overflow-hidden rounded-xl border border-white/10 bg-[#0b1f3a] p-1.5 text-xs shadow-2xl">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setActiveView("profile");
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-slate-200 hover:bg-white/10"
                      >
                        <User className="h-3.5 w-3.5 text-blue-400" /> Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setActiveView("keep");
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-slate-200 hover:bg-white/10"
                      >
                        <FileText className="h-3.5 w-3.5 text-amber-300" /> Keep / Catatan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setActiveView("deactived");
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-slate-200 hover:bg-white/10"
                      >
                        <Database className="h-3.5 w-3.5 text-red-400" /> Akun Bermasalah
                      </button>
                      {isDesktopApp() && (
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            setBackupModalOpen(true);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-slate-200 hover:bg-white/10"
                        >
                          <HardDrive className="h-3.5 w-3.5 text-emerald-400" /> Backup & Server
                        </button>
                      )}
                      <div className="my-1 h-px bg-white/10" />
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          void handleLogout();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-red-300 hover:bg-red-500/15"
                      >
                        <LogOut className="h-3.5 w-3.5" /> Logout
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </header>

            <Sidebar
              open={sidebarOpen}
              activeView={activeView}
              productFilterFromNav={productFilterFromNav}
              conversations={conversations}
              selectedConversationId={selectedConversationId}
              searchTerm={searchTerm}
              collapsed={sidebarCollapsed}
              onClose={() => setSidebarOpen(false)}
              onLogout={handleLogout}
              onNewChat={handleNewChat}
              onSearchChange={setSearchTerm}
              onSelectConversation={handleSelectConversation}
              onDeleteConversation={handleDeleteConversation}
              onOpenPersonalization={() => {
                setPersonalizationOpen(true);
                setSidebarOpen(false);
              }}
              onViewChange={(view, product = "") => {
                setProductFilterFromNav(product);
                setActiveView(view);
                setSidebarOpen(false);
              }}
            />

            <div className={cn("min-h-screen pt-16 transition-[padding] duration-300", sidebarCollapsed ? "md:pl-0" : "md:pl-64")}>
              {isAdminView ? (
                <div className="mx-auto max-w-[1440px] px-4 pb-10 pt-5 md:px-6">
                  <SyncBackupBar
                    syncStatus={syncStatus}
                    modalOpen={backupModalOpen}
                    onOpenModal={() => setBackupModalOpen(true)}
                    onCloseModal={() => setBackupModalOpen(false)}
                    onSyncCompleted={() => setRefreshSignal((s) => s + 1)}
                  />
                  <StoreWorkspace
                    view={activeView as AdminViewId}
                    refreshSignal={refreshSignal}
                    productFilterFromNav={productFilterFromNav}
                    globalSearch={globalSearch}
                    currentUser={user}
                    onNavigate={(target, product = "") => {
                      setProductFilterFromNav(product);
                      setActiveView(target);
                    }}
                  />
                </div>
              ) : (
                <div className="relative">
                  {isDesktopApp() && syncStatus && (
                    <div className="mx-auto max-w-5xl px-4 pt-5 md:px-8">
                      <SyncBackupBar
                        syncStatus={syncStatus}
                        modalOpen={backupModalOpen}
                        onOpenModal={() => setBackupModalOpen(true)}
                        onCloseModal={() => setBackupModalOpen(false)}
                        onSyncCompleted={() => setRefreshSignal((s) => s + 1)}
                      />
                    </div>
                  )}
                  <AnimatedAIChat
                    activeView={activeView}
                    conversation={selectedConversation}
                    messages={messages}
                    prompts={prompts}
                    projects={projects}
                    history={history}
                    isSending={isSending}
                    isLoadingMessages={isLoadingMessages}
                    sidebarCollapsed={sidebarCollapsed}
                    onSendMessage={handleSendMessage}
                    onUsePrompt={(prompt) => {
                      setActiveView("chat");
                      void handleSendMessage(`${prompt.command} `);
                    }}
                  />
                </div>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <PersonalizationModal
        open={personalizationOpen}
        themeColor={themeColor}
        onClose={() => setPersonalizationOpen(false)}
        onSelectTheme={handleThemeChange}
      />
    </main>
  );
}

function LoginScreen({
  username,
  password,
  isLoggingIn,
  loginError,
  onUsernameChange,
  onPasswordChange,
  onSubmit,
}: {
  username: string;
  password: string;
  isLoggingIn: boolean;
  loginError: string;
  onUsernameChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <motion.section
      key="login"
      className="relative z-10 grid min-h-screen place-items-center px-5 py-10"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -16, scale: 0.985 }}
      transition={{ duration: 0.35 }}
    >
      <div className="w-full max-w-md">
        <motion.div className="mb-6 text-center" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <img src={kevstoreLogo} alt="Kevstore" className="mx-auto mb-3 h-14 w-14 rounded-2xl object-contain" />
          <h1 className="text-3xl font-bold tracking-tight text-white">Kevstore Desktop</h1>
          <p className="mt-2 text-xs text-slate-400">
            Login untuk menyinkronkan data web & mengaktifkan backup offline di PC ini.
          </p>
        </motion.div>

        <motion.form
          onSubmit={onSubmit}
          className="relative overflow-hidden rounded-[22px] border border-white/10 bg-gradient-to-b from-[#0f172a] to-[#0a1223] p-6 shadow-2xl shadow-black/50"
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
        >
          <div className="space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">Username</span>
              <input
                value={username}
                onChange={(event) => onUsernameChange(event.target.value)}
                type="text"
                required
                placeholder="Masukkan username"
                autoComplete="username"
                className="h-11 w-full rounded-xl border border-[#1e3a5f] bg-[#081223] px-4 text-sm text-white outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">Password</span>
              <input
                value={password}
                onChange={(event) => onPasswordChange(event.target.value)}
                type="password"
                required
                placeholder="Masukkan password"
                autoComplete="current-password"
                className="h-11 w-full rounded-xl border border-[#1e3a5f] bg-[#081223] px-4 text-sm text-white outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
            {loginError && <div className="rounded-xl border border-red-400/25 bg-red-500/15 px-3 py-2 text-xs text-red-100">{loginError}</div>}
            <button
              type="submit"
              disabled={isLoggingIn}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#4f46e5] font-semibold text-white shadow-lg shadow-blue-600/30 transition hover:brightness-110 disabled:cursor-wait disabled:opacity-80"
            >
              {isLoggingIn ? <><LoaderIcon className="h-4 w-4 animate-spin" /><span>Masuk & Menyinkronkan...</span></> : <><span>Masuk ke Kevstore</span><ArrowRight className="h-4 w-4" /></>}
            </button>
          </div>
        </motion.form>
      </div>
    </motion.section>
  );
}

interface SidebarProps {
  open: boolean;
  activeView: ActiveView;
  productFilterFromNav: string;
  conversations: Conversation[];
  selectedConversationId: number | null;
  searchTerm: string;
  collapsed: boolean;
  onClose: () => void;
  onLogout: () => void;
  onNewChat: () => void;
  onSearchChange: (value: string) => void;
  onSelectConversation: (id: number) => void;
  onDeleteConversation: (id: number) => void;
  onOpenPersonalization: () => void;
  onViewChange: (view: ActiveView, product?: string) => void;
}

function Sidebar({
  open,
  activeView,
  productFilterFromNav,
  conversations,
  selectedConversationId,
  searchTerm,
  collapsed,
  onClose,
  onLogout,
  onNewChat,
  onSearchChange,
  onSelectConversation,
  onDeleteConversation,
  onOpenPersonalization,
  onViewChange,
}: SidebarProps) {
  const [kelolaOpen, setKelolaOpen] = useState(false);
  const navigateSidebar = (view: ActiveView, product = "") => {
    onViewChange(view, product);
  };

  useEffect(() => {
    if (activeView === "accounts" || activeView === "deactived") {
      setKelolaOpen(true);
    }
  }, [activeView]);

  const isKelolaGroupActive = activeView === "accounts" || activeView === "deactived";
  const isChatMode = activeView === "chat" || activeView === "prompts" || activeView === "projects" || activeView === "history";

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.button type="button" className="fixed inset-0 z-40 bg-black/55 backdrop-blur-sm md:hidden" aria-label="Close sidebar overlay" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
        )}
      </AnimatePresence>

      <aside className={cn("fixed bottom-0 left-0 top-16 z-40 flex w-64 flex-col border-r border-white/[0.06] bg-gradient-to-b from-[#030b1a] to-[#071225] p-3.5 text-white shadow-2xl shadow-black/40 transition-transform duration-300", open ? "translate-x-0" : "-translate-x-full", collapsed ? "md:-translate-x-full" : "md:translate-x-0")}>
        <div className="mb-3 flex items-center justify-between md:hidden">
          <div className="text-sm font-bold text-white">Menu Kevstore</div>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Close sidebar"><X className="h-4 w-4" /></button>
        </div>

        <nav className="no-scrollbar flex-1 space-y-1.5 overflow-y-auto pr-1">
          <SidebarItem active={activeView === "dashboard"} onClick={() => navigateSidebar("dashboard")} icon={<LayoutDashboard className="h-4 w-4" />} label="Dashboard" />
          <SidebarItem active={activeView === "penjualan"} onClick={() => navigateSidebar("penjualan")} icon={<ShoppingBag className="h-4 w-4" />} label="Akun Penjualan" />
          <SidebarItem active={activeView === "bin"} onClick={() => navigateSidebar("bin")} icon={<Trash2 className="h-4 w-4" />} label="Bin" />
          <SidebarItem active={isChatMode} onClick={() => navigateSidebar("chat")} icon={<MessageSquare className="h-4 w-4" />} label="Chat AI" />

          {/* Kelola Akun collapsible matching sidebar.php */}
          <div>
            <button
              type="button"
              onClick={() => setKelolaOpen((v) => !v)}
              className={cn(
                "flex h-10 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition",
                isKelolaGroupActive
                  ? "bg-[#0d6efd] text-white"
                  : "text-[#b6c8f3] hover:translate-x-0.5 hover:bg-blue-500/[0.12] hover:text-white",
              )}
            >
              <Database className={cn("h-4 w-4", isKelolaGroupActive ? "text-white" : "text-[#8fb3ff]")} />
              <span className="flex-1 text-left">Kelola Akun</span>
              <ChevronDown className={cn("h-4 w-4 transition-transform", kelolaOpen && "rotate-180")} />
            </button>

            {kelolaOpen && (
              <div className="mt-1 space-y-1 pl-4">
                {[
                  { label: "Kelola Semua Akun", prod: "" },
                  { label: "Spotify", prod: "SPOTIFY" },
                  { label: "Apple Music", prod: "APPLE MUSIC" },
                  { label: "Gemini", prod: "GEMINI" },
                  { label: "Zoom", prod: "ZOOM" },
                  { label: "Adobe", prod: "ADOBE" },
                ].map((sub) => {
                  const isSubActive = activeView === "accounts" && productFilterFromNav === sub.prod;
                  return (
                    <button
                      key={sub.label}
                      type="button"
                      onClick={() => navigateSidebar("accounts", sub.prod)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-xs transition",
                        isSubActive ? "font-semibold text-white" : "text-[#94a3b8] hover:text-white",
                      )}
                    >
                      <span className={cn("h-1.5 w-1.5 rounded-full border", isSubActive ? "border-blue-400 bg-blue-400" : "border-slate-500")} />
                      {sub.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <SidebarItem active={activeView === "jenis_akun"} onClick={() => navigateSidebar("jenis_akun")} icon={<Tag className="h-4 w-4" />} label="Tambahkan Jenis Akun" />
          <SidebarItem active={activeView === "profile"} onClick={() => navigateSidebar("profile")} icon={<User className="h-4 w-4" />} label="Profile" />
          <SidebarItem active={activeView === "notifications"} onClick={() => navigateSidebar("notifications")} icon={<Bell className="h-4 w-4" />} label="Notifikasi" />
          <SidebarItem active={activeView === "activities"} onClick={() => navigateSidebar("activities")} icon={<Activity className="h-4 w-4" />} label="Aktivitas" />
          <SidebarItem active={activeView === "employees"} onClick={() => navigateSidebar("employees")} icon={<Users className="h-4 w-4" />} label="Kepegawaian" />
          <SidebarItem active={activeView === "expired"} onClick={() => navigateSidebar("expired")} icon={<KeyRound className="h-4 w-4" />} label="Ganti Password Exp" />
          <SidebarItem active={false} onClick={() => void onLogout()} icon={<LogOut className="h-4 w-4" />} label="Logout" />

          {isChatMode && (
            <div className="mt-4 space-y-2 border-t border-white/10 pt-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Riwayat Chat AI</span>
                <button
                  type="button"
                  onClick={onOpenPersonalization}
                  className="text-[11px] text-blue-300 hover:underline"
                >
                  Tema
                </button>
              </div>
              <button
                type="button"
                onClick={onNewChat}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" /> New Chat AI
              </button>
              <label className="flex h-8 items-center gap-2 rounded-lg border border-white/10 bg-[#081223] px-2.5 text-xs text-slate-300">
                <Search className="h-3.5 w-3.5 text-slate-400" />
                <input value={searchTerm} onChange={(e) => onSearchChange(e.target.value)} placeholder="Cari chat..." className="min-w-0 flex-1 bg-transparent text-white outline-none placeholder:text-slate-500" />
              </label>
              <div className="max-h-44 space-y-1 overflow-y-auto">
                {conversations.length === 0 && <div className="px-2 py-1.5 text-xs text-slate-500">Belum ada chat.</div>}
                {conversations.map((chat) => (
                  <div key={chat.id} className={cn("group flex items-center gap-1 rounded-lg transition", Number(chat.id) === selectedConversationId ? "bg-blue-500/20" : "hover:bg-white/[0.05]")}>
                    <button
                      type="button"
                      onClick={() => onSelectConversation(Number(chat.id))}
                      className={cn(
                        "min-w-0 flex-1 truncate px-2.5 py-1.5 text-left text-xs transition",
                        Number(chat.id) === selectedConversationId ? "text-white" : "text-slate-300 hover:text-white",
                      )}
                    >
                      {chat.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteConversation(Number(chat.id))}
                      className="mr-1 grid h-6 w-6 shrink-0 place-items-center rounded text-slate-500 opacity-0 transition hover:bg-red-500/20 hover:text-red-200 group-hover:opacity-100"
                      aria-label={`Hapus ${chat.title}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </nav>
      </aside>
    </>
  );
}

function PersonalizationModal({
  open,
  themeColor,
  onClose,
  onSelectTheme,
}: {
  open: boolean;
  themeColor: ThemeColorId;
  onClose: () => void;
  onSelectTheme: (color: ThemeColorId) => void;
}) {
  const selectedIndex = Math.max(0, THEME_COLORS.findIndex((theme) => theme.id === themeColor));
  const selectedTheme = THEME_COLORS[selectedIndex] ?? THEME_COLORS[0];

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button
            type="button"
            className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm"
            aria-label="Tutup personalization"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="personalization-title"
            className="fixed left-1/2 top-1/2 z-[80] w-[min(92vw,30rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white/10 bg-[#0b0b10]/95 p-5 text-white shadow-2xl shadow-black/60 backdrop-blur-2xl"
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 18 }}
            transition={{ duration: 0.18 }}
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 id="personalization-title" className="text-lg font-semibold">Personalization</h2>
                <p className="mt-1 text-sm text-white/45">Pilih warna tema aplikasi.</p>
              </div>
              <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-lg text-white/55 transition hover:bg-white/10 hover:text-white" aria-label="Tutup">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-2">
              <div className="relative grid h-14 grid-cols-7 gap-1 overflow-hidden rounded-xl bg-black/30 p-1">
                <motion.div
                  className="absolute bottom-1 top-1 rounded-lg border border-white/15 bg-[var(--theme-400)] shadow-lg shadow-[var(--theme-shadow)]"
                  style={{ left: 4, width: `calc((100% - 8px) / ${THEME_COLORS.length})` }}
                  animate={{ x: `${selectedIndex * 100}%` }}
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />

                {THEME_COLORS.map((theme) => {
                  const selected = theme.id === themeColor;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => onSelectTheme(theme.id)}
                      aria-pressed={selected}
                      aria-label={`Pilih tema ${theme.label}`}
                      className="relative z-10 grid min-w-0 place-items-center rounded-lg border border-transparent bg-transparent p-0 shadow-none hover:border-transparent hover:bg-transparent hover:shadow-none"
                    >
                      <span className="grid h-8 w-8 place-items-center rounded-full border border-white/20" style={{ background: theme.swatch }}>
                        {selected && <Check className="h-4 w-4 text-white drop-shadow" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-between gap-3 px-1">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: selectedTheme.swatch }} />
                  <span className="truncate text-sm font-semibold text-white">{selectedTheme.label}</span>
                </div>
                <span className="text-xs text-white/40">Geser warna tema</span>
              </div>
            </div>
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
}

interface SidebarItemProps {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick?: () => void;
}

function SidebarItem({ icon, label, active, onClick }: SidebarItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-10 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition",
        active
          ? "bg-[#0d6efd] text-white shadow-[0_0_16px_rgba(13,110,253,0.35)]"
          : "text-[#b6c8f3] hover:translate-x-0.5 hover:bg-blue-500/[0.12] hover:text-white",
      )}
    >
      <span className={cn(active ? "text-white" : "text-[#8fb3ff]")}>{icon}</span>
      {label}
    </button>
  );
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: string;
  avatar_url?: string | null;
}

export interface Conversation {
  id: number | string;
  title: string;
  summary?: string | null;
  model: string;
  pinned: number | string;
  archived: number | string;
  last_message_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: number | string;
  conversation_id: number | string;
  user_id?: number | string | null;
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  metadata_json?: string | null;
  created_at: string;
}

export interface PromptTemplate {
  id: number | string;
  command: string;
  title: string;
  description?: string | null;
  prompt_body: string;
  icon?: string | null;
  is_public: number | string;
}

export interface Project {
  id: number | string;
  name: string;
  description?: string | null;
  color?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CommandRun {
  id: number | string;
  command: string;
  input_text?: string | null;
  status: string;
  error_message?: string | null;
  created_at: string;
  finished_at?: string | null;
}

interface MeResponse { authenticated: boolean; user: AuthUser | null; }
interface LoginResponse { message?: string; user: AuthUser | null; }
interface ConversationsResponse { conversations: Conversation[]; }
interface MessagesResponse { messages: ChatMessage[]; }
interface SendMessageResponse {
  message?: string;
  conversation?: Conversation | null;
  user_message?: ChatMessage | null;
  assistant_message?: ChatMessage | null;
  command_run_id?: number | null;
  deleted_conversation?: boolean;
  deleted_conversation_id?: number | string | null;
}
interface PromptsResponse { prompts: PromptTemplate[]; }
interface ProjectsResponse { projects: Project[]; }
interface HistoryResponse { history: CommandRun[]; }
interface AccountsResponse { accounts?: StoreAccountSummary[]; data?: StoreAccountSummary[]; }

interface StoreAccountSummary {
  id_akun?: number | string;
  nama_akun?: string | null;
  kategori?: string | null;
  status?: string | null;
  username?: string | null;
  password?: string | null;
  website?: string | null;
  max_user?: number | string | null;
  expired_password?: string | null;
  note?: string | null;
}

function delay(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function isDeleteCurrentChatCommand(content: string) {
  const normalized = content
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/g, "")
    .replace(/\s+/g, " ");

  return [
    "hapus riwayat chat ini",
    "hapus chat ini",
    "hapus chat ini history ini",
    "hapus percakapan ini",
    "hapus conversation ini",
    "delete chat ini",
    "delete this chat",
    "bersihkan chat ini",
  ].includes(normalized);
}

function passwordExpiryCommand(content: string): { date: string; label: "hari ini" | "besok" } | null {
  const normalized = content
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/g, "")
    .replace(/\s+/g, " ");

  const asksPassword = /\b(pw|password|pass|expired password|exp password)\b/.test(normalized);
  const asksChange = /\b(ubah|ganti|cek|lihat|tampilkan|berapa|data)\b/.test(normalized);

  if (!asksPassword || !asksChange) return null;

  if (/\b(besok|tomorrow)\b/.test(normalized)) {
    return { date: relativeDateString(1), label: "besok" };
  }

  if (/\b(hari ini|today|sekarang)\b/.test(normalized)) {
    return { date: relativeDateString(0), label: "hari ini" };
  }

  return null;
}

function relativeDateString(offsetDays: number) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function statusFilterFromMessage(content: string): { value: string; label: string } | null {
  const normalized = content
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/g, "")
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ");

  const statuses = [
    { value: "deactived", label: "Deactived", aliases: ["deactived", "deactivated"] },
    { value: "aktif", label: "Aktif", aliases: ["aktif", "active"] },
    { value: "verif", label: "Verif", aliases: ["verif", "verified", "terverifikasi"] },
    { value: "ban", label: "Ban", aliases: ["ban", "banned"] },
    { value: "disable_x", label: "Disable X", aliases: ["disable x", "disable_x", "disable-x"] },
    { value: "disable_email", label: "Disable Email", aliases: ["disable email", "disable_email", "disable-email"] },
    { value: "terjual", label: "Terjual", aliases: ["terjual", "sold"] },
  ];

  return statuses.find((status) => status.aliases.includes(normalized)) ?? null;
}

function formatPasswordExpiryResponse(date: string, label: "hari ini" | "besok", accounts: StoreAccountSummary[]) {
  if (accounts.length === 0) {
    return `Tidak ada akun yang expired password ${label} (${date}).`;
  }

  const lines = [`Akun yang perlu ubah password ${label} (${date}): ${accounts.length} akun`];
  lines.push("");
  accounts.slice(0, 30).forEach((account, index) => {
    lines.push(`${index + 1}. ${account.nama_akun || "Akun"} | ${account.username || "-"} | ${account.kategori || "-"} | ${account.status || "-"} | expired ${account.expired_password || "-"}`);
  });

  if (accounts.length > 30) {
    lines.push("");
    lines.push(`Menampilkan 30 dari ${accounts.length} data pertama.`);
  }

  return lines.join("\n");
}

function availableCategoryFromMessage(content: string): { value: "sharing" | "private"; label: string; capacity: number } | null {
  const normalized = content
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/g, "")
    .replace(/\s+/g, " ");

  const wantsAvailable = /\b(berikan|kasih|tampilkan|lihat|cari)\b/.test(normalized)
    && /\b(akun tersedia|tersedia|available)\b/.test(normalized);

  if (!wantsAvailable && normalized !== "sharing" && normalized !== "private") return null;
  if (/\bsharing\b/.test(normalized)) return { value: "sharing", label: "Sharing", capacity: 4 };
  if (/\bprivate\b/.test(normalized)) return { value: "private", label: "Private", capacity: 1 };
  return null;
}

function formatStatusAccountsResponse(label: string, accounts: StoreAccountSummary[]) {
  if (accounts.length === 0) {
    return `Tidak ada akun dengan status ${label}.`;
  }

  const lines = [`Akun dengan status ${label}: ${accounts.length} data`, ""];
  accounts.slice(0, 30).forEach((account, index) => {
    const username = account.username || "-";
    const name = account.nama_akun || "Akun";
    const password = account.password || "-";
    const website = account.website || "-";
    const kategori = account.kategori || "-";
    const status = account.status || "-";
    const maxUser = account.max_user ?? "0";
    const expired = account.expired_password || "-";
    const note = account.note ? ` - ${account.note}` : "";
    lines.push(`${index + 1}. ${name}`);
    lines.push(`   Username: ${username}`);
    lines.push(`   Password: ${password}`);
    lines.push(`   Website: ${website}`);
    lines.push(`   Kategori: ${kategori}`);
    lines.push(`   Status: ${status}`);
    lines.push(`   Max user: ${maxUser}`);
    lines.push(`   Expired password: ${expired}${note}`);
  });

  if (accounts.length > 30) {
    lines.push("");
    lines.push(`Menampilkan 30 dari ${accounts.length} data pertama.`);
  }

  return lines.join("\n");
}

function formatAvailableAccountsResponse(
  label: string,
  capacity: number,
  accounts: StoreAccountSummary[],
  fallbackAccount?: StoreAccountSummary,
) {
  const availableAccounts = accounts
    .filter((account) => Number(account.max_user ?? 0) < capacity)
    .sort((first, second) => Number(second.max_user ?? 0) - Number(first.max_user ?? 0));

  if (availableAccounts.length === 0) {
    if (!fallbackAccount) {
      return `Tidak ada akun ${label} yang tersedia, dan tidak ada akun kategori belum terjual yang bisa diberikan.`;
    }

    const username = fallbackAccount.username || "-";
    const name = fallbackAccount.nama_akun || "Akun";
    const password = fallbackAccount.password || "-";
    const website = fallbackAccount.website || "-";
    const status = fallbackAccount.status || "-";
    const maxUser = fallbackAccount.max_user ?? "0";
    const expired = fallbackAccount.expired_password || "-";
    const note = fallbackAccount.note || "-";
    return [
      `Tidak ada akun ${label} yang tersedia.`,
      "",
      "Saya berikan 1 akun kategori Belum Terjual:",
      `1. ${name}`,
      `   Username: ${username}`,
      `   Password: ${password}`,
      `   Website: ${website}`,
      "   Kategori: belum_terjual",
      `   Status: ${status}`,
      `   Max user: ${maxUser}`,
      `   Expired password: ${expired}`,
      `   Note: ${note}`,
    ].join("\n");
  }

  const lines = [`Akun ${label} tersedia: ${availableAccounts.length} data`, ""];
  availableAccounts.slice(0, 30).forEach((account, index) => {
    const username = account.username || "-";
    const name = account.nama_akun || "Akun";
    const password = account.password || "-";
    const website = account.website || "-";
    const kategori = account.kategori || label.toLowerCase();
    const status = account.status || "aktif";
    const maxUser = Number(account.max_user ?? 0);
    const slot = Math.max(0, capacity - maxUser);
    const expired = account.expired_password || "-";
    const note = account.note || "-";
    lines.push(`${index + 1}. ${name}`);
    lines.push(`   Username: ${username}`);
    lines.push(`   Password: ${password}`);
    lines.push(`   Website: ${website}`);
    lines.push(`   Kategori: ${kategori}`);
    lines.push(`   Status: ${status}`);
    lines.push(`   Max user: ${maxUser}/${capacity}`);
    lines.push(`   Sisa slot: ${slot}`);
    lines.push(`   Expired password: ${expired}`);
    lines.push(`   Note: ${note}`);
  });

  if (availableAccounts.length > 30) {
    lines.push("");
    lines.push(`Menampilkan 30 dari ${availableAccounts.length} data pertama.`);
  }

  return lines.join("\n");
}

function availableAccountDetails(capacity: number, accounts: StoreAccountSummary[], fallbackAccount?: StoreAccountSummary) {
  const availableAccounts = accounts
    .filter((account) => Number(account.max_user ?? 0) < capacity)
    .sort((first, second) => Number(second.max_user ?? 0) - Number(first.max_user ?? 0));

  return availableAccounts.length > 0 ? availableAccounts : fallbackAccount ? [fallbackAccount] : [];
}

function accountDetailsMetadata(accounts: StoreAccountSummary[], copyText?: string | null) {
  if (accounts.length === 0 && !copyText) return null;
  return JSON.stringify({
    account_details: accounts.slice(0, 30).map((account) => ({
      id_akun: account.id_akun ?? null,
      nama_akun: account.nama_akun ?? null,
      kategori: account.kategori ?? null,
      status: account.status ?? null,
      username: account.username ?? null,
      password: account.password ?? null,
      website: account.website ?? null,
      max_user: account.max_user ?? null,
      expired_password: account.expired_password ?? null,
      note: account.note ?? null,
    })),
    copy_text: copyText ?? null,
  });
}

function availableAccountCopyText(capacity: number, accounts: StoreAccountSummary[], fallbackAccount?: StoreAccountSummary) {
  const account = availableAccountDetails(capacity, accounts, fallbackAccount)[0];
  if (!account) return null;

  return [
    `Email: ${account.username || "-"}`,
    `Password: ${account.password || "-"}`,
    "berikut cara login ke Grok menggunakan email:",
    "1. Buka website atau aplikasi Grok.",
    "2. Klik tombol Login / Sign in.",
    "3. Pilih opsi Lanjut dengan Email atau Masuk dengan Email.",
    "4. Masukkan email yang kami berikan",
    "5. Jika diminta, masukkan password yang kami kasih",
    ".",
    "WAJIB KETIK ULANG JANGAN COPY PASTE.",
    "",
    "dilarang Otak-atik Profil dan Password akun",
    "dilarang Otak-atik billing payment",
    "dilarang Mengganti Email & Password & MENDISABLE email dan X",
    "MELANGGAR? DENDA 500K + GARANSI HANGUS + AKUN DI TARIK",
  ].join("\n");
}

async function apiGet<T>(path: string): Promise<T> {
  const apiPath = normalizeApiPath(path);
  if (isDesktopApp()) {
    if (apiPath === "api/me") {
      return adaptApiResponse<T>(await desktopInvoke("auth:me"));
    }
    return adaptApiResponse<T>(await desktopInvoke("api:get", apiPath));
  }
  const response = await fetch(apiUrl(path), { credentials: "include", headers: { Accept: "application/json" } });
  return handleJson<T>(response);
}

async function apiPost<T = { message?: string }>(path: string, body: unknown): Promise<T> {
  const apiPath = normalizeApiPath(path);
  const payload = apiPath === "api/login" && body && typeof body === "object"
    ? { username: (body as { username?: string }).username, password: (body as { password?: string }).password }
    : body;
  if (isDesktopApp()) {
    if (apiPath === "api/login") {
      return adaptApiResponse<T>(await desktopInvoke("auth:login", payload));
    }
    if (apiPath === "api/logout") {
      return adaptApiResponse<T>(await desktopInvoke("auth:logout"));
    }
    return adaptApiResponse<T>(await desktopInvoke("api:post", apiPath, payload));
  }
  const response = await fetch(apiUrl(path), {
    method: "POST",
    credentials: "include",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleJson<T>(response);
}

async function apiPostForm<T = { message?: string }>(path: string, body: Record<string, unknown>): Promise<T> {
  const apiPath = normalizeApiPath(path);
  if (isDesktopApp()) {
    const fields: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(body)) {
      if (value === undefined || value === null) continue;
      if (value instanceof File) {
        fields[key] = {
          name: value.name,
          type: value.type,
          buffer: await value.arrayBuffer(),
        };
      } else {
        fields[key] = String(value);
      }
    }
    return adaptApiResponse<T>(await desktopInvoke("api:postForm", apiPath, fields));
  }

  const formData = new FormData();
  Object.entries(body).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (value instanceof File) {
      formData.append(key, value);
      return;
    }
    formData.append(key, String(value));
  });

  const response = await fetch(apiUrl(path), {
    method: "POST",
    credentials: "include",
    headers: { Accept: "application/json" },
    body: formData,
  });
  return handleJson<T>(response);
}

async function handleJson<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Request gagal.");
  return adaptApiResponse<T>(data);
}

function apiUrl(path: string) {
  const apiPath = normalizeApiPath(path);
  if (API_BASE_URL === "/" || API_BASE_URL === "") return `/${apiPath}`;
  return new URL(apiPath, API_BASE_URL).toString();
}

function normalizeApiPath(path: string) {
  const clean = path.replace(/^\/+/, "");
  if (clean === "api/auth/me") return "api/me";
  if (clean === "api/auth/login") return "api/login";
  if (clean === "api/auth/logout") return "api/logout";
  return clean;
}

function adaptApiResponse<T>(data: any): T {
  if (data && typeof data === "object" && "status" in data) {
    if ("user" in data && !("authenticated" in data)) {
      const user = normalizeUser(data.user);
      return { ...data, authenticated: Boolean(user), user } as T;
    }
    if ("data" in data && !("accounts" in data) && Array.isArray(data.data)) {
      return { ...data, accounts: data.data } as T;
    }
  }
  return data as T;
}

function normalizeUser(user: any): AuthUser | null {
  if (!user) return null;
  return {
    id: Number(user.id ?? user.id_user ?? 0),
    name: String(user.name ?? user.nama_user ?? user.username ?? "User"),
    email: String(user.email ?? user.username ?? ""),
    role: String(user.role ?? user.tipe_user ?? "user"),
    avatar_url: user.avatar_url ?? null,
  };
}

export default App;
