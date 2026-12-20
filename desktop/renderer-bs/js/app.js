(() => {
  const { esc, normStatus, toast } = window.Kev;

  const state = {
    user: null,
    view: "dashboard",
    subPage: null, // null | { type: "detail" | "edit" | "create" | "bulk_create", acc?: any }
    syncStatus: null,
    dashboard: null,
    accounts: [],
    jenisList: [],
    binList: [],
    notes: [],
    activities: [],
    kepegawaian: null,
    bulan: new Date().toISOString().slice(0, 7),
    salesPeriod: "harian",
    salesChart: null,
    dashState: { product: "", search: "", perPage: 10, page: 1, openNotifId: null },
    akunState: {
      product: "",
      zoomDur: "",
      status: "",
      kategori: "",
      dateFrom: "",
      dateTo: "",
      search: "",
      perPage: 10,
      page: 1,
      selectedKeys: [],
    },
    binState: { product: "", search: "", perPage: 10, page: 1 },
    actState: { search: "", dateFrom: "", dateTo: "" },
    chatState: { conversations: [], prompts: [], promptsLoaded: false, activeConvId: null, messages: [], model: "gemini", draft: "", sending: false },
  };

  const loginRoot = document.getElementById("loginRoot");
  const shellRoot = document.getElementById("shellRoot");
  const pageRoot = document.getElementById("pageRoot");

  let isReloading = false;

  function canAutoRefreshView() {
    if (!state.user) return false;
    if (state.view === "chat") return false;
    if (state.subPage && ["create", "edit", "bulk_create"].includes(state.subPage.type)) return false;
    if (document.querySelector(".modal.show")) return false;
    const activeEl = document.activeElement;
    if (activeEl && pageRoot && pageRoot.contains(activeEl) && ["INPUT", "TEXTAREA", "SELECT"].includes(activeEl.tagName)) {
      return false;
    }
    return true;
  }

  function updateSyncStrip(s, { allowAutoRefresh = true } = {}) {
    if (!s) return;
    const prev = state.syncStatus;
    const prevLastSync = prev?.lastSyncAt || null;
    const wasSyncing = Boolean(prev?.isSyncing);

    state.syncStatus = s;
    const isOnline = s.mode === "online";
    const pCount = Number(s.pendingCount || 0);

    const topBtn = document.getElementById("topbarSyncStatusBtn");
    const topLbl = document.getElementById("topbarSyncLabel");
    if (topBtn && topLbl) {
      topBtn.style.background = isOnline ? "rgba(34,197,94,.14)" : "rgba(250,204,21,.15)";
      topBtn.style.color = isOnline ? "#4ade80" : "#facc15";
      topBtn.style.borderColor = isOnline ? "rgba(34,197,94,.35)" : "rgba(250,204,21,.35)";
      const base = isOnline ? `Live · ${s.localAkunCount || 0}` : `Offline · ${s.localAkunCount || 0}`;
      topLbl.textContent = s.isSyncing ? "Syncing..." : pCount > 0 ? `${base} (${pCount} Pending)` : base;
    }

    const srvInp = document.getElementById("serverUrlInput");
    if (srvInp && document.activeElement !== srvInp && s.serverUrl) {
      srvInp.value = s.serverUrl;
    }

    const syncCompleted = !s.isSyncing && s.lastSyncAt && (wasSyncing || s.lastSyncAt !== prevLastSync);
    if (allowAutoRefresh && syncCompleted && canAutoRefreshView()) {
      void ctx.reloadAll({ silent: true, skipSyncStatus: true });
    }
  }

  function updateSidebarHighlight() {
    const isAdmin = String(state.user?.tipe_user || "admin").toLowerCase() !== "user";
    document.querySelectorAll("[data-admin-only]").forEach((el) => {
      el.classList.toggle("d-none", !isAdmin);
    });

    document.querySelectorAll("#sidebar-nav .nav-link[data-nav-view]").forEach((link) => {
      const v = link.getAttribute("data-nav-view");
      link.classList.toggle("collapsed", v !== state.view);
    });

    const kelolaViews = ["accounts", "deactived"];
    const kelolaToggle = document.getElementById("kelolaSidebarToggle");
    const kelolaUl = document.getElementById("kelola-akun-nav");
    if (kelolaToggle && kelolaUl) {
      const isKelolaActive = kelolaViews.includes(state.view);
      kelolaToggle.classList.toggle("collapsed", !isKelolaActive);
      kelolaToggle.setAttribute("aria-expanded", String(isKelolaActive));
      kelolaUl.classList.toggle("show", isKelolaActive);
    }

    document.querySelectorAll("#kelola-akun-nav a[data-product]").forEach((a) => {
      const prod = a.getAttribute("data-product") || "";
      a.classList.toggle("active", state.view === "accounts" && state.akunState.product === prod);
    });
  }

  function updateTopbarNotifications() {
    const n = state.dashboard?.notifications || {};
    const exp = n.expired_accounts || [];
    const alm = n.almost_expired || [];
    const prob = n.status_problem || [];
    const total = exp.length + alm.length + prob.length;

    const badge = document.getElementById("topbarNotifCount");
    if (badge) {
      badge.textContent = String(total);
      badge.classList.toggle("d-none", total <= 0);
    }

    const menu = document.getElementById("topbarNotifMenu");
    if (!menu) return;
    const rows = [];
    for (const a of [...exp, ...alm].slice(0, 15)) {
      rows.push(`
        <li>
          <a href="javascript:void(0)" class="notification-item d-flex align-items-center gap-2 topbar-notif-item" data-id="${esc(a.id_akun)}">
            <i class="bi bi-key-fill text-warning"></i>
            <div>
              <h4 class="mb-0">${esc(a.nama_akun)}</h4>
              <p class="mb-0">${esc(a.username)} (${esc(a.expired_password || "-")})</p>
            </div>
          </a>
        </li>
        <li><hr class="dropdown-divider"></li>
      `);
    }
    for (const a of prob.slice(0, 15)) {
      rows.push(`
        <li>
          <a href="javascript:void(0)" class="notification-item d-flex align-items-center gap-2 topbar-notif-item" data-id="${esc(a.id_akun)}">
            <i class="bi bi-exclamation-triangle text-danger"></i>
            <div>
              <h4 class="mb-0">Status Bermasalah</h4>
              <p class="mb-0">${esc(a.nama_akun)} (${esc(normStatus(a.status))})</p>
            </div>
          </a>
        </li>
        <li><hr class="dropdown-divider"></li>
      `);
    }

    menu.innerHTML = `
      <li class="dropdown-header">Notifikasi Sistem (${total})</li>
      <li><hr class="dropdown-divider"></li>
      ${rows.length ? rows.join("") : `<li><div class="px-3 py-3 text-center small text-secondary">Tidak ada notifikasi. Semua akun normal.</div></li>`}
    `;

    menu.querySelectorAll(".topbar-notif-item").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.getAttribute("data-id");
        const found = state.accounts.find((a) => String(a.id_akun) === String(id));
        if (found) ctx.openAccountSubPage("edit", found);
      });
    });
  }

  const ctx = {
    get user() { return state.user; },
    get view() { return state.view; },
    get dashboard() { return state.dashboard; },
    get accounts() { return state.accounts; },
    get jenisList() { return state.jenisList; },
    get binList() { return state.binList; },
    get notes() { return state.notes; },
    get activities() { return state.activities; },
    set activities(val) { state.activities = val; },
    get kepegawaian() { return state.kepegawaian; },
    get bulan() { return state.bulan; },
    set bulan(v) { state.bulan = v; },
    get salesPeriod() { return state.salesPeriod; },
    set salesPeriod(v) { state.salesPeriod = v; },
    get salesChart() { return state.salesChart; },
    set salesChart(c) { state.salesChart = c; },
    dashState: state.dashState,
    akunState: state.akunState,
    binState: state.binState,
    actState: state.actState,
    chatState: state.chatState,
    navigate(viewId, product) {
      state.view = viewId;
      state.subPage = null;
      if (product !== undefined) {
        state.akunState.product = product;
        state.akunState.zoomDur = "";
        state.akunState.page = 1;
      }
      updateSidebarHighlight();
      void ctx.reloadAll();
    },
    openAccountSubPage(type, acc) {
      state.subPage = { type, acc };
      renderCurrentPage();
    },
    closeAccountSubPage() {
      state.subPage = null;
      renderCurrentPage();
    },
    async reloadAll({ silent = false, skipSyncStatus = false } = {}) {
      if (isReloading) return;
      isReloading = true;
      try {
        const [dashRes, akunRes, jenisRes] = await Promise.all([
          window.Kev.invoke("store:dashboard"),
          window.Kev.invoke("store:listAkun"),
          window.Kev.invoke("store:listJenisAkun").catch(() => ({ data: [] })),
        ]);
        state.dashboard = dashRes;
        state.accounts = akunRes.data || [];
        state.jenisList = jenisRes.data || [];

        if (state.view === "bin") {
          state.binList = (await window.Kev.invoke("store:listBin").catch(() => ({ data: [] }))).data || [];
        } else if (state.view === "activities") {
          state.activities = (await window.Kev.invoke("store:listActivity").catch(() => ({ data: [] }))).data || [];
        } else if (state.view === "employees") {
          state.kepegawaian = await window.Kev.invoke("store:getKepegawaian", state.bulan).catch(() => null);
        }
        updateTopbarNotifications();
        if (!skipSyncStatus) {
          const syncRes = await window.Kev.invoke("sync:status").catch(() => null);
          if (syncRes?.data) updateSyncStrip(syncRes.data, { allowAutoRefresh: false });
        }
      } catch (err) {
        if (!silent) toast(err.message || "Gagal memuat data.", "danger");
      } finally {
        isReloading = false;
      }
      renderCurrentPage();
    },
  };

  function renderCurrentPage() {
    if (!pageRoot) return;
    if (state.subPage) {
      if (state.subPage.type === "detail") return window.KevPages.renderDetailAkunPage(pageRoot, ctx, state.subPage.acc);
      if (state.subPage.type === "edit") return window.KevPages.renderFormAkunPage(pageRoot, ctx, state.subPage.acc);
      if (state.subPage.type === "create") return window.KevPages.renderFormAkunPage(pageRoot, ctx, null);
      if (state.subPage.type === "bulk_create") return window.KevPages.renderBulkTambahPage(pageRoot, ctx);
    }

    switch (state.view) {
      case "dashboard":
        return window.KevPages.renderDashboard(pageRoot, ctx);
      case "accounts":
      case "deactived":
      case "expired":
        return window.KevPages.renderKelolaAkun(pageRoot, ctx);
      case "penjualan":
        return window.KevPages.renderPenjualan(pageRoot, ctx);
      case "bin":
        return window.KevPages.renderBin(pageRoot, ctx);
      case "jenis_akun":
        return window.KevPages.renderJenisAkun(pageRoot, ctx);
      case "notifications":
        return window.KevPages.renderNotifications(pageRoot, ctx);
      case "activities":
        return window.KevPages.renderAktivitas(pageRoot, ctx);
      case "employees":
        return window.KevPages.renderKepegawaian(pageRoot, ctx);
      case "profile":
        return window.KevPages.renderProfile(pageRoot, ctx);
      case "chat":
        return void window.KevPages.renderChatAI(pageRoot, ctx);
      default:
        return window.KevPages.renderDashboard(pageRoot, ctx);
    }
  }

  function showLoginScreen() {
    shellRoot.classList.add("d-none");
    loginRoot.classList.remove("d-none");
    loginRoot.innerHTML = `
      <main class="ks-login-shell">
        <section class="ks-login-brand">
          <div class="d-flex justify-content-between align-items-center">
            <div class="d-flex align-items-center gap-3">
              <div class="p-2 rounded-3" style="background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);">
                <img src="assets/img/logo.png" alt="KevStore" style="width:30px;height:30px;object-fit:contain;">
              </div>
              <div>
                <div class="fs-4 fw-bold text-white lh-1">KevStore</div>
                <div class="small text-secondary mt-1">Desktop Offline-First &amp; Backup</div>
              </div>
            </div>
            <span class="badge rounded-pill px-3 py-2" style="background:rgba(7,26,53,.65);border:1px solid rgba(157,184,255,.24);color:#dbe6ff;">
              <i class="bi bi-hdd-network me-1 text-info"></i> Backup Siap
            </span>
          </div>

          <div class="my-auto py-5" style="max-width:540px;">
            <div class="text-info fw-bold small text-uppercase mb-2">Dashboard Operasional</div>
            <h1 class="fw-bold text-white display-5">Kelola akun digital dengan ritme yang lebih rapi.</h1>
            <p class="text-light opacity-75 mt-3">Masuk untuk memantau stok, akun expired, aktivitas admin, dan sinkronisasi otomatis backup PC ke web.</p>
            <div class="row g-2 mt-4">
              <div class="col-4"><div class="p-3 rounded-3" style="background:rgba(3,16,33,.5);border:1px solid rgba(255,255,255,.12);"><strong class="fs-5 text-white d-block">24/7</strong><small class="text-secondary">Monitoring akun</small></div></div>
              <div class="col-4"><div class="p-3 rounded-3" style="background:rgba(3,16,33,.5);border:1px solid rgba(255,255,255,.12);"><strong class="fs-5 text-white d-block">SQLite</strong><small class="text-secondary">Backup offline PC</small></div></div>
              <div class="col-4"><div class="p-3 rounded-3" style="background:rgba(3,16,33,.5);border:1px solid rgba(255,255,255,.12);"><strong class="fs-5 text-white d-block">Sync</strong><small class="text-secondary">Auto update web</small></div></div>
            </div>
          </div>
          <div class="small text-secondary">Kevstore Desktop · Bootstrap 5 UI</div>
        </section>

        <section class="ks-login-form-side">
          <div class="ks-login-panel">
            <div class="small fw-bold text-info text-uppercase mb-2"><i class="bi bi-shield-lock me-1"></i> Secure Login</div>
            <h2 class="fs-4 fw-bold text-white mb-1">Selamat datang kembali</h2>
            <p class="small text-secondary mb-4">Gunakan akun admin atau user yang terdaftar untuk masuk.</p>

            <div id="loginErrorAlert" class="alert alert-danger d-none py-2 small" style="margin-top:0;"></div>

            <form id="desktopLoginForm" class="row g-3">
              <div class="col-12">
                <label class="form-label small fw-bold text-light">Username</label>
                <div class="input-group">
                  <span class="input-group-text bg-transparent border-end-0 text-info"><i class="bi bi-person"></i></span>
                  <input type="text" id="loginUsername" class="form-control border-start-0" placeholder="Masukkan username" required>
                </div>
              </div>
              <div class="col-12">
                <label class="form-label small fw-bold text-light">Password</label>
                <div class="input-group">
                  <span class="input-group-text bg-transparent border-end-0 text-info"><i class="bi bi-key"></i></span>
                  <input type="password" id="loginPassword" class="form-control border-start-0" placeholder="Masukkan password" required>
                </div>
              </div>
              <div class="col-12 mt-4">
                <button type="submit" class="btn btn-primary w-100 py-2 fw-bold" id="loginSubmitBtn">
                  Masuk Dashboard <i class="bi bi-arrow-right ms-1"></i>
                </button>
              </div>
            </form>
          </div>
        </section>
      </main>
    `;

    document.getElementById("desktopLoginForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const errBox = document.getElementById("loginErrorAlert");
      const btn = document.getElementById("loginSubmitBtn");
      errBox.classList.add("d-none");
      btn.disabled = true;
      try {
        const res = await window.Kev.invoke("auth:login", {
          username: document.getElementById("loginUsername").value,
          password: document.getElementById("loginPassword").value,
        });
        state.user = res.user;
        showShell();
      } catch (err) {
        errBox.textContent = err.message || "Login gagal.";
        errBox.classList.remove("d-none");
      } finally {
        btn.disabled = false;
      }
    });
  }

  async function refreshBackupModalContent() {
    const [bRes, qRes, autoRes] = await Promise.all([
      window.Kev.invoke("backup:list").catch(() => ({ backupDir: "-", data: [] })),
      window.Kev.invoke("sync:queue").catch(() => ({ data: [] })),
      window.Kev.invoke("settings:getAutoStart").catch(() => ({ autoStart: false })),
    ]);

    const autoChk = document.getElementById("autoStartToggle");
    if (autoChk) autoChk.checked = Boolean(autoRes?.autoStart);

    document.getElementById("backupDirLabel").textContent = `Folder backup: ${bRes.backupDir || "-"}`;
    const qList = qRes.data || [];
    document.getElementById("queueModalCount").textContent = String(qList.length);

    const qContainer = document.getElementById("queueListContainer");
    qContainer.innerHTML = qList.length
      ? qList
          .map(
            (q) => `
          <div class="d-flex justify-content-between align-items-center p-2 rounded-3 mb-1" style="background:rgba(8,18,37,.7);border:1px solid rgba(255,255,255,.07);">
            <div>
              <span class="badge ${q.status === "error" ? "bg-danger" : "bg-warning text-dark"} me-1">${esc(q.status)}</span>
              <strong class="text-white">${esc(q.entity)} · ${esc(q.action)}</strong>
              ${q.last_error ? `<div class="text-danger small">${esc(q.last_error)}</div>` : ""}
            </div>
            <button type="button" class="btn btn-sm btn-outline-danger queue-discard-btn" data-id="${q.id}" title="Hapus dari antrian"><i class="bi bi-x-lg"></i></button>
          </div>`,
          )
          .join("")
      : `<div class="text-secondary">Antrian sync kosong. Semua perubahan sudah tersinkron.</div>`;

    qContainer.querySelectorAll(".queue-discard-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await window.Kev.invoke("sync:discardQueueItem", Number(btn.getAttribute("data-id")));
        await refreshBackupModalContent();
      });
    });

    const files = bRes.data || [];
    const fContainer = document.getElementById("backupFilesContainer");
    fContainer.innerHTML = files.length
      ? files
          .slice(0, 12)
          .map(
            (f) => `<div class="d-flex justify-content-between py-1 border-bottom border-secondary border-opacity-25"><span>${esc(f.name)}</span><span class="text-info">${Math.round((f.size || 0) / 1024)} KB</span></div>`,
          )
          .join("")
      : `<div class="text-secondary">Belum ada file backup harian.</div>`;
  }

  function showShell() {
    loginRoot.classList.add("d-none");
    shellRoot.classList.remove("d-none");
    document.getElementById("topbarUserName").textContent = state.user?.nama_user || state.user?.username || "Admin";
    document.getElementById("topbarUserFullName").textContent = state.user?.nama_user || state.user?.username || "Admin";
    document.getElementById("topbarUserRole").textContent = state.user?.tipe_user || "admin";
    updateSidebarHighlight();
    void ctx.reloadAll();
    window.Kev.invoke("sync:check").catch(() => null);
  }

  // Wire shell static controls once
  document.getElementById("toggleSidebarBtn")?.addEventListener("click", () => {
    document.body.classList.toggle("toggle-sidebar");
  });
  document.getElementById("brandHomeBtn")?.addEventListener("click", () => ctx.navigate("dashboard", ""));
  document.getElementById("globalSearchForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = document.getElementById("globalSearchInput").value.trim();
    state.akunState.search = q;
    ctx.navigate("accounts");
  });
  document.querySelectorAll("[data-nav-view]").forEach((el) => {
    el.addEventListener("click", () => {
      const v = el.getAttribute("data-nav-view");
      const p = el.hasAttribute("data-product") ? el.getAttribute("data-product") : undefined;
      ctx.navigate(v, p);
    });
  });

  const doLogout = async () => {
    await window.Kev.invoke("auth:logout").catch(() => null);
    state.user = null;
    showLoginScreen();
  };
  document.getElementById("topbarLogoutBtn")?.addEventListener("click", doLogout);
  document.getElementById("sidebarLogoutBtn")?.addEventListener("click", doLogout);

  const openBackupModal = async () => {
    const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById("backupSyncModal"));
    await refreshBackupModalContent();
    modal.show();
  };
  document.getElementById("openBackupModalBtn")?.addEventListener("click", openBackupModal);
  document.getElementById("openBackupModalFromMenu")?.addEventListener("click", openBackupModal);
  document.getElementById("topbarSyncStatusBtn")?.addEventListener("click", openBackupModal);

  const doSyncNow = async () => {
    try {
      const res = await window.Kev.invoke("sync:now");
      toast(`Sync selesai (${res?.pulled?.akunCount ?? 0} akun disinkron).`);
      await ctx.reloadAll();
      await refreshBackupModalContent();
    } catch (err) {
      toast(err.message || "Gagal sync dengan server web.", "danger");
    }
  };
  document.getElementById("syncNowBtn")?.addEventListener("click", doSyncNow);
  document.getElementById("modalSyncNowBtn")?.addEventListener("click", doSyncNow);
  document.getElementById("modalRetryQueueBtn")?.addEventListener("click", async () => {
    await window.Kev.invoke("sync:retryQueue");
    await doSyncNow();
  });
  document.getElementById("saveServerUrlBtn")?.addEventListener("click", async () => {
    const url = document.getElementById("serverUrlInput").value.trim();
    if (!url) return;
    try {
      await window.Kev.invoke("settings:setServerUrl", url);
      toast("URL server disimpan & diperiksa.");
      await ctx.reloadAll();
    } catch (err) {
      toast(err.message || "Gagal menyimpan URL server.", "danger");
    }
  });
  document.getElementById("modalBackupNowBtn")?.addEventListener("click", async () => {
    await window.Kev.invoke("backup:createNow");
    toast("Backup lokal harian berhasil dibuat.");
    await refreshBackupModalContent();
  });
  document.getElementById("autoStartToggle")?.addEventListener("change", async (e) => {
    try {
      const res = await window.Kev.invoke("settings:setAutoStart", e.target.checked);
      toast(res?.autoStart ? "Auto-start saat Windows nyala diaktifkan." : "Auto-start saat Windows nyala dimatikan.");
    } catch (err) {
      toast(err.message || "Gagal mengubah pengaturan auto-start.", "danger");
    }
  });
  document.getElementById("modalExportExcelBtn")?.addEventListener("click", async () => {
    try {
      const res = await window.Kev.invoke("store:exportAkunExcel", { scopeLabel: "semua", sheetName: "Semua Akun" });
      if (res && res.status === "success") {
        toast(res.message || "Data akun berhasil diekspor ke Excel.");
      }
    } catch (err) {
      toast(err.message || "Gagal export Excel.", "danger");
    }
  });
  document.getElementById("modalExportSqlBtn")?.addEventListener("click", () => window.Kev.invoke("backup:export", "sql"));
  document.getElementById("modalExportJsonBtn")?.addEventListener("click", () => window.Kev.invoke("backup:export", "json"));
  document.getElementById("modalExportDbBtn")?.addEventListener("click", () => window.Kev.invoke("backup:export", "db"));
  document.getElementById("modalOpenBackupFolderBtn")?.addEventListener("click", () => window.Kev.invoke("backup:openFolder"));

  if (window.kevstoreDesktop && typeof window.kevstoreDesktop.onSyncStatus === "function") {
    window.kevstoreDesktop.onSyncStatus((status) => updateSyncStrip(status));
  }

  // Bootstrap startup check
  (async () => {
    try {
      const me = await window.Kev.invoke("auth:me");
      if (me && me.user) {
        state.user = me.user;
        showShell();
        return;
      }
    } catch {
      // ignore unauthenticated
    }
    showLoginScreen();
  })();
})();
