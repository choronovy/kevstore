window.KevPages = window.KevPages || {};

window.KevPages.renderDashboard = function (root, ctx) {
  const { esc, normStatus, KATEGORI_LABELS, accountKey, accountLimit, zoomDurationLabel, renderNumberedPagination, buildDashboardCopyText, toast } = window.Kev;
  const accounts = ctx.accounts || [];
  const dashboard = ctx.dashboard;
  const st = ctx.dashState;

  const problemSet = new Set(["deactived", "tidak_preimum", "lainnya", "ban", "verif"]);
  let aktif = 0;
  let bermasalah = 0;
  const unsold = { SPOTIFY: 0, "APPLE MUSIC": 0, GEMINI: 0, ZOOM: 0, ADOBE: 0 };

  for (const acc of accounts) {
    const s = normStatus(acc.status);
    if (s === "aktif") aktif += 1;
    if (problemSet.has(s)) bermasalah += 1;
    let prod = String(acc.nama_akun || "").trim().toUpperCase();
    if (/^ZOOM(?:\s|$)/.test(prod)) prod = "ZOOM";
    if (prod in unsold && acc.kategori === "belum_terjual" && s === "aktif") {
      unsold[prod] += 1;
    }
  }
  const total = accounts.length;
  const denom = Math.max(1, total);
  const aktifPct = Math.round((aktif / denom) * 100);
  const bermasalahPct = Math.round((bermasalah / denom) * 100);

  const kw = st.search.trim().toLowerCase();
  const availableRows = accounts.filter((acc) => {
    if (acc.kategori !== "belum_terjual") return false;
    if (["deactived", "tidak_preimum", "lainnya", "ban", "verif"].includes(normStatus(acc.status))) return false;
    const prod = String(acc.nama_akun || "").trim().toUpperCase();
    if (st.product) {
      if (st.product === "ZOOM" ? !prod.startsWith("ZOOM") : prod !== st.product) return false;
    }
    if (Number(acc.max_user || 0) >= accountLimit(acc.nama_akun, acc.kategori)) return false;
    if (!kw) return true;
    return [acc.nama_akun, acc.username, acc.password, acc.note].filter(Boolean).join(" ").toLowerCase().includes(kw);
  });

  const totalPages = st.perPage === -1 ? 1 : Math.max(1, Math.ceil(availableRows.length / st.perPage));
  st.page = Math.min(Math.max(1, st.page), totalPages);
  const visibleRows = st.perPage === -1 ? availableRows : availableRows.slice((st.page - 1) * st.perPage, st.page * st.perPage);

  // Build notification accordion groups
  const notifGroups = [];
  if (dashboard && dashboard.notifications) {
    const n = dashboard.notifications;
    if (n.expired_accounts && n.expired_accounts.length) {
      notifGroups.push({
        id: "expired",
        title: "Akun Expired",
        desc: `${n.expired_accounts.length} akun expired`,
        severity: "danger",
        meta: "expired",
        accounts: n.expired_accounts,
      });
    }
    if (n.almost_expired && n.almost_expired.length) {
      notifGroups.push({
        id: "almost",
        title: "Expired Hari Ini",
        desc: `${n.almost_expired.length} akun jatuh tempo hari ini`,
        severity: "warning",
        meta: "expired",
        accounts: n.almost_expired,
      });
    }
    const problemMap = {};
    for (const acc of n.status_problem || []) {
      const key = normStatus(acc.status) || "lainnya";
      if (!problemMap[key]) problemMap[key] = [];
      problemMap[key].push(acc);
    }
    const titles = {
      verif: "Verif",
      deactived: "Akun Bermasalah",
      tidak_preimum: "Tidak Premium",
      ban: "Ban",
      lainnya: "Lainnya",
    };
    for (const key of ["verif", "deactived", "tidak_preimum", "ban", "lainnya"]) {
      const list = problemMap[key];
      if (!list || !list.length) continue;
      notifGroups.push({
        id: `status-${key}`,
        title: titles[key],
        desc: `${list.length} akun perlu dicek`,
        severity: key === "deactived" || key === "ban" ? "danger" : "warning",
        meta: "status",
        accounts: list,
      });
    }
  }

  root.innerHTML = `
    <div class="pagetitle">
      <h1>Dashboard</h1>
      <nav><ol class="breadcrumb"><li class="breadcrumb-item"><a href="javascript:void(0)">Admin</a></li><li class="breadcrumb-item active">Dashboard</li></ol></nav>
    </div>

    <section class="section dashboard">
      <div class="admin-dashboard-grid">
        <div class="dashboard-main-grid">
          <!-- 3 Summary Cards -->
          <a class="metric-link metric-summary" data-dash-go="accounts" data-status="">
            <div class="card info-card sales-card metric-card">
              <div class="card-body">
                <h5 class="card-title">Total Seluruh Akun <span>| Total</span></h5>
                <div class="d-flex align-items-center gap-3">
                  <div class="card-icon d-flex align-items-center justify-content-center"><i class="bi bi-box"></i></div>
                  <div class="metric-copy">
                    <h6>${total}</h6>
                    <span class="text-warning fw-bold">100%</span> <span class="text-muted">Semua akun</span>
                  </div>
                </div>
              </div>
            </div>
          </a>

          <a class="metric-link metric-summary" data-dash-go="accounts" data-status="aktif">
            <div class="card info-card revenue-card metric-card">
              <div class="card-body">
                <h5 class="card-title">Akun Aktif <span>| Total</span></h5>
                <div class="d-flex align-items-center gap-3">
                  <div class="card-icon d-flex align-items-center justify-content-center"><i class="bi bi-check-circle"></i></div>
                  <div class="metric-copy">
                    <h6>${aktif}</h6>
                    <span class="text-success fw-bold">${aktifPct}%</span> <span class="text-muted">Status aktif</span>
                  </div>
                </div>
              </div>
            </div>
          </a>

          <a class="metric-link metric-summary" data-dash-go="deactived" data-status="">
            <div class="card info-card customers-card metric-card">
              <div class="card-body">
                <h5 class="card-title">Akun Bermasalah <span>| Total</span></h5>
                <div class="d-flex align-items-center gap-3">
                  <div class="card-icon d-flex align-items-center justify-content-center"><i class="bi bi-exclamation-triangle"></i></div>
                  <div class="metric-copy">
                    <h6>${bermasalah}</h6>
                    <span class="text-danger fw-bold">${bermasalahPct}%</span> <span class="text-muted">Perlu dicek</span>
                  </div>
                </div>
              </div>
            </div>
          </a>

          <!-- 5 Product Cards -->
          ${[
            { key: "SPOTIFY", label: "Spotify", cls: "product-card-spotify", icon: "bi-spotify" },
            { key: "APPLE MUSIC", label: "Apple Music", cls: "product-card-apple-music", icon: "bi-music-note-beamed" },
            { key: "GEMINI", label: "Gemini", cls: "product-card-gemini", icon: "bi-stars" },
            { key: "ZOOM", label: "Zoom", cls: "product-card-zoom", icon: "bi-camera-video" },
            { key: "ADOBE", label: "Adobe", cls: "product-card-adobe", icon: "bi-brush" },
          ]
            .map(
              (p) => `
            <a class="metric-link metric-product" data-dash-prod="${p.key}">
              <div class="card info-card metric-card ${p.cls} ${st.product === p.key ? "border-light" : ""}">
                <div class="card-body">
                  <h5 class="card-title">${p.label} <span>| Produk</span></h5>
                  <div class="d-flex align-items-center gap-3">
                    <div class="card-icon d-flex align-items-center justify-content-center"><i class="bi ${p.icon}"></i></div>
                    <div class="metric-copy">
                      <h6>${unsold[p.key] ?? 0}</h6>
                      <span class="text-warning fw-bold d-block">Belum terjual</span>
                      <span class="text-muted" style="font-size:11px;">Klik untuk lihat</span>
                    </div>
                  </div>
                </div>
              </div>
            </a>`,
            )
            .join("")}

          <!-- Akun Tersedia Table Card -->
          <div class="card dashboard-table-card">
            <div class="card-body p-4">
              <h5 class="card-title mb-3">Akun Tersedia <span>| Batas sesuai jenis akun</span></h5>

              <div class="mb-3">
                <label class="form-label fw-bold text-white small" for="dashProductSelect">Jenis akun</label>
                <select id="dashProductSelect" class="form-select">
                  <option value="">Semua jenis akun</option>
                  <option value="SPOTIFY" ${st.product === "SPOTIFY" ? "selected" : ""}>Spotify</option>
                  <option value="APPLE MUSIC" ${st.product === "APPLE MUSIC" ? "selected" : ""}>Apple Music</option>
                  <option value="GEMINI" ${st.product === "GEMINI" ? "selected" : ""}>Gemini</option>
                  <option value="ZOOM" ${st.product === "ZOOM" ? "selected" : ""}>Zoom</option>
                  <option value="ADOBE" ${st.product === "ADOBE" ? "selected" : ""}>Adobe</option>
                </select>
              </div>

              <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <label class="d-flex align-items-center gap-2 small text-light mb-0">
                  <select id="dashPerPageSelect" class="form-select form-select-sm" style="width: auto;">
                    ${[5, 10, 15, 25, 50, -1]
                      .map((n) => `<option value="${n}" ${st.perPage === n ? "selected" : ""}>${n === -1 ? "All" : n}</option>`)
                      .join("")}
                  </select>
                  entries per page
                </label>
                <input type="search" id="dashSearchInput" class="form-control form-control-sm" style="width: 230px;" placeholder="Search..." value="${esc(st.search)}">
              </div>

              <div class="table-responsive">
                <table class="table table-borderless align-middle mb-0" id="tableAkun">
                  <thead>
                    <tr>
                      <th>Nama Akun</th>
                      <th>Username</th>
                      <th>Password</th>
                      <th>Max User</th>
                      <th>Kategori</th>
                      <th class="text-end">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${visibleRows
                      .map((acc) => {
                        const k = accountKey(acc);
                        const limit = accountLimit(acc.nama_akun, acc.kategori);
                        const maxU = Number(acc.max_user || 0);
                        const maxBadge = maxU >= limit ? "bg-border-danger" : "bg-border-success";
                        const katCls = ["private", "done"].includes(String(acc.kategori || "").toLowerCase()) ? "badge-private" : "badge-sharing";
                        const durLbl = zoomDurationLabel(acc);
                        return `
                        <tr>
                          <td>
                            <div class="fw-bold text-white">${esc(/^ZOOM(?:\s|$)/i.test(acc.nama_akun) ? "ZOOM" : acc.nama_akun)}</div>
                            ${durLbl ? `<div class="text-info" style="font-size:11px;">${esc(durLbl)}</div>` : ""}
                          </td>
                          <td class="text-break">${esc(acc.username)}</td>
                          <td><span class="password-text">${esc(acc.password)}</span></td>
                          <td><span class="${maxBadge}">${maxU} / ${limit}</span></td>
                          <td><span class="${katCls}">${esc(KATEGORI_LABELS[acc.kategori] || acc.kategori)}</span></td>
                          <td class="text-end">
                            <div class="d-inline-flex gap-1">
                              <button type="button" class="btn-detail dash-copy-btn" data-key="${esc(k)}" title="Salin &amp; +1 Max User" ${maxU >= limit ? "disabled" : ""}>
                                <i class="bi bi-clipboard"></i>
                              </button>
                              <button type="button" class="btn-edit dash-edit-btn" data-key="${esc(k)}" title="Edit akun">
                                <i class="bi bi-pencil-square"></i>
                              </button>
                            </div>
                          </td>
                        </tr>`;
                      })
                      .join("")}
                    ${visibleRows.length === 0 ? `<tr><td colspan="6" class="text-center py-4 text-secondary">Tidak ada akun tersedia.</td></tr>` : ""}
                  </tbody>
                </table>
              </div>
              <div id="dashPagination"></div>
            </div>
          </div>
        </div>

        <!-- Notifikasi Terbaru Right Panel -->
        <aside class="card dashboard-notifications">
          <div class="card-body p-4">
            <h5 class="card-title mb-3">Notifikasi Terbaru</h5>
            <div class="dashboard-notif-list">
              ${notifGroups
                .map((g) => {
                  const isOpen = st.openNotifId === g.id;
                  return `
                  <div class="notif-group">
                    <button type="button" class="notif-card notif-${g.severity}" data-notif-toggle="${g.id}" aria-expanded="${isOpen}">
                      <div class="notif-icon"><i class="bi ${g.severity === "danger" ? "bi-exclamation-triangle" : "bi-bell"}"></i></div>
                      <div class="text-truncate">
                        <div class="notif-title text-truncate">${esc(g.title)}</div>
                        <div class="notif-desc text-truncate">${esc(g.desc)}</div>
                      </div>
                      <span class="notif-count">${g.accounts.length}</span>
                      <i class="bi bi-chevron-down" style="color:#94a3b8; transition:.2s; ${isOpen ? "transform:rotate(180deg);" : ""}"></i>
                    </button>
                    ${
                      isOpen
                        ? `<div class="notif-account-list">
                            ${g.accounts
                              .slice(0, 30)
                              .map(
                                (acc) => `
                              <div class="notif-account-item">
                                <div class="min-w-0">
                                  <div class="notif-account-name">${esc(acc.nama_akun)}</div>
                                  <div class="notif-account-meta">${esc(acc.username)} · ${esc(g.meta === "status" ? acc.status : acc.expired_password || "-")}</div>
                                </div>
                                <button type="button" class="btn btn-sm btn-notif-edit notif-edit-btn" data-key="${esc(accountKey(acc))}">Edit</button>
                              </div>`,
                              )
                              .join("")}
                          </div>`
                        : ""
                    }
                  </div>`;
                })
                .join("")}
              ${
                notifGroups.length === 0
                  ? `<div class="text-center py-5 text-secondary"><i class="bi bi-shield-check fs-2 text-success d-block mb-2"></i>Tidak ada notifikasi. Semua akun normal.</div>`
                  : ""
              }
            </div>
          </div>
        </aside>
      </div>
    </section>
  `;

  renderNumberedPagination(document.getElementById("dashPagination"), st.page, totalPages, availableRows.length, st.perPage === -1 ? availableRows.length || 1 : st.perPage, (nextPage) => {
    st.page = nextPage;
    window.KevPages.renderDashboard(root, ctx);
  });

  root.querySelectorAll("[data-dash-go]").forEach((el) => {
    el.addEventListener("click", () => {
      const targetView = el.getAttribute("data-dash-go");
      const status = el.getAttribute("data-status") || "";
      ctx.akunState.status = status;
      ctx.navigate(targetView, "");
    });
  });

  root.querySelectorAll("[data-dash-prod]").forEach((el) => {
    el.addEventListener("click", () => {
      const prod = el.getAttribute("data-dash-prod");
      st.product = st.product === prod ? "" : prod;
      st.page = 1;
      window.KevPages.renderDashboard(root, ctx);
    });
  });

  const prodSel = document.getElementById("dashProductSelect");
  if (prodSel) {
    prodSel.addEventListener("change", () => {
      st.product = prodSel.value;
      st.page = 1;
      window.KevPages.renderDashboard(root, ctx);
    });
  }

  const perPageSel = document.getElementById("dashPerPageSelect");
  if (perPageSel) {
    perPageSel.addEventListener("change", () => {
      st.perPage = Number(perPageSel.value);
      st.page = 1;
      window.KevPages.renderDashboard(root, ctx);
    });
  }

  const searchInp = document.getElementById("dashSearchInput");
  if (searchInp) {
    searchInp.addEventListener("input", () => {
      st.search = searchInp.value;
      st.page = 1;
      window.KevPages.renderDashboard(root, ctx);
      const nextInp = document.getElementById("dashSearchInput");
      if (nextInp) {
        nextInp.focus();
        nextInp.setSelectionRange(nextInp.value.length, nextInp.value.length);
      }
    });
  }

  root.querySelectorAll("[data-notif-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-notif-toggle");
      st.openNotifId = st.openNotifId === id ? null : id;
      window.KevPages.renderDashboard(root, ctx);
    });
  });

  root.querySelectorAll(".dash-copy-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const k = btn.getAttribute("data-key");
      const acc = accounts.find((a) => accountKey(a) === k);
      if (!acc) return;
      try {
        const text = buildDashboardCopyText(acc);
        await navigator.clipboard.writeText(text);
        const res = await window.Kev.invoke("store:tambahMaxUser", acc.id_akun ?? acc.local_id ?? acc.row_uid);
        toast(res?.message || "Data disalin & Max User +1.");
        await ctx.reloadAll();
      } catch (err) {
        toast(err.message || "Gagal menyalin data.", "danger");
      }
    });
  });

  root.querySelectorAll(".dash-edit-btn, .notif-edit-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const k = btn.getAttribute("data-key");
      const acc = accounts.find((a) => accountKey(a) === k);
      if (acc) ctx.openAccountSubPage("edit", acc);
    });
  });
};

window.KevPages.renderNotifications = function (root, ctx) {
  const { esc, normStatus, accountKey } = window.Kev;
  const dashboard = ctx.dashboard;
  const n = (dashboard && dashboard.notifications) || {};
  const groups = [];

  if (n.expired_accounts && n.expired_accounts.length) {
    groups.push({ title: "Password Sudah Expired", severity: "danger", items: n.expired_accounts });
  }
  if (n.almost_expired && n.almost_expired.length) {
    groups.push({ title: "Expired Hari Ini", severity: "warning", items: n.almost_expired });
  }
  if (n.status_problem && n.status_problem.length) {
    groups.push({ title: "Status Akun Bermasalah", severity: "danger", items: n.status_problem });
  }

  root.innerHTML = `
    <div class="pagetitle">
      <h1>Notifikasi Sistem</h1>
      <nav><ol class="breadcrumb"><li class="breadcrumb-item"><a href="javascript:void(0)" data-go-home>Admin</a></li><li class="breadcrumb-item active">Notifikasi</li></ol></nav>
    </div>

    <section class="section">
      ${groups
        .map((g) =>
          g.items
            .map(
              (acc) => `
          <div class="notif-card notif-${g.severity} mb-3" style="grid-template-columns: 52px 1fr auto;">
            <div class="notif-icon" style="width:52px;height:52px;"><i class="bi bi-exclamation-triangle"></i></div>
            <div>
              <div class="notif-title">${esc(g.title)}</div>
              <div class="notif-desc">Akun <strong>${esc(acc.nama_akun)}</strong> (${esc(acc.username)}) perlu dicek. Status: ${esc(normStatus(acc.status))}${acc.expired_password ? ` · Expired: ${esc(acc.expired_password)}` : ""}</div>
            </div>
            <button type="button" class="btn btn-sm btn-warning fw-bold notif-page-edit" data-key="${esc(accountKey(acc))}">Edit Akun</button>
          </div>`,
            )
            .join(""),
        )
        .join("")}
      ${
        groups.length === 0
          ? `<div class="card"><div class="card-body text-center py-5 text-secondary"><i class="bi bi-shield-check fs-1 text-success d-block mb-2"></i>Tidak ada notifikasi. Semua akun normal.</div></div>`
          : ""
      }
    </section>
  `;

  root.querySelector("[data-go-home]")?.addEventListener("click", () => ctx.navigate("dashboard"));
  root.querySelectorAll(".notif-page-edit").forEach((btn) => {
    btn.addEventListener("click", () => {
      const k = btn.getAttribute("data-key");
      const acc = (ctx.accounts || []).find((a) => accountKey(a) === k);
      if (acc) ctx.openAccountSubPage("edit", acc);
    });
  });
};
