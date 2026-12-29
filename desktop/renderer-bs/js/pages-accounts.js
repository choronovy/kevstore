window.KevPages = window.KevPages || {};

window.KevPages.renderKelolaAkun = function (root, ctx) {
  const {
    esc,
    normStatus,
    KATEGORI_LABELS,
    STATUS_LABELS,
    accountKey,
    zoomDurationValue,
    zoomDurationLabel,
    formatExpiredDmy,
    renderNumberedPagination,
    toast,
  } = window.Kev;

  const accounts = ctx.accounts || [];
  const jenisList = ctx.jenisList || [];
  const st = ctx.akunState;
  const view = ctx.view;

  // Scope metrics
  const scoped = st.product
    ? accounts.filter((a) => {
        const p = String(a.nama_akun || "").trim().toUpperCase();
        return st.product === "ZOOM" ? p.startsWith("ZOOM") : p === st.product;
      })
    : accounts;
  const problemSet = new Set(["deactived", "tidak_preimum", "lainnya", "ban", "verif"]);
  let aktif = 0;
  let bermasalah = 0;
  for (const acc of scoped) {
    const s = normStatus(acc.status);
    if (s === "aktif") aktif += 1;
    if (problemSet.has(s)) bermasalah += 1;
  }
  const total = scoped.length;
  const denom = Math.max(1, total);
  const unsold = { SPOTIFY: 0, "APPLE MUSIC": 0, GEMINI: 0, ZOOM: 0, ADOBE: 0 };
  for (const acc of accounts) {
    let prod = String(acc.nama_akun || "").trim().toUpperCase();
    if (/^ZOOM(?:\s|$)/.test(prod)) prod = "ZOOM";
    if (prod in unsold && acc.kategori === "belum_terjual" && normStatus(acc.status) === "aktif") {
      unsold[prod] += 1;
    }
  }

  const kw = st.search.trim().toLowerCase();
  const today = new Date().toISOString().slice(0, 10);
  const filtered = accounts.filter((acc) => {
    const s = normStatus(acc.status);
    if (view === "deactived" && !problemSet.has(s)) return false;
    if (view === "expired" && (!acc.expired_password || acc.expired_password > today)) return false;
    if (st.status && s !== normStatus(st.status)) return false;
    if (st.kategori && String(acc.kategori || "").toLowerCase() !== st.kategori.toLowerCase()) return false;
    if (st.product) {
      const p = String(acc.nama_akun || "").toUpperCase();
      if (st.product === "ZOOM" ? !p.startsWith("ZOOM") : p !== st.product) return false;
    }
    if (st.product === "ZOOM" && st.zoomDur && zoomDurationValue(acc) !== st.zoomDur) return false;
    if (st.dateFrom && (!acc.expired_password || acc.expired_password < st.dateFrom)) return false;
    if (st.dateTo && (!acc.expired_password || acc.expired_password > st.dateTo)) return false;
    if (!kw) return true;
    return [acc.nama_akun, acc.username, acc.password, acc.kategori, acc.status, acc.note, acc.website, acc.expired_password]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(kw);
  });

  const totalPages = st.perPage === -1 ? 1 : Math.max(1, Math.ceil(filtered.length / st.perPage));
  st.page = Math.min(Math.max(1, st.page), totalPages);
  const visibleRows = st.perPage === -1 ? filtered : filtered.slice((st.page - 1) * st.perPage, st.page * st.perPage);

  const productOptions = ["SPOTIFY", "APPLE MUSIC", "GEMINI", "ZOOM", "ADOBE", ...jenisList.map((j) => String(j.nama_akun || "").toUpperCase())]
    .filter((v, i, arr) => v && arr.indexOf(v) === i && !["LEONARDO", "GROK"].includes(v));

  const title = view === "deactived" ? "Akun Bermasalah" : view === "expired" ? "Ganti Password Exp" : st.product ? `Kelola Akun ${st.product}` : "Kelola Akun";

  root.innerHTML = `
    <div class="pagetitle">
      <h1>${esc(title)}</h1>
      <nav><ol class="breadcrumb"><li class="breadcrumb-item"><a href="javascript:void(0)" data-go-home>Admin</a></li><li class="breadcrumb-item active">${esc(title)}</li></ol></nav>
    </div>

    <section class="section dashboard">
      ${
        view === "accounts"
          ? `<div class="kelola-metric-grid">
              <a class="kelola-metric-link summary" data-card-status="">
                <div class="card kelola-metric-card kelola-metric-total">
                  <div class="card-body">
                    <h5 class="kelola-metric-title">${st.product ? `Total Akun ${esc(st.product)}` : "Total Seluruh Akun"} <span>| Total</span></h5>
                    <div class="kelola-metric-content">
                      <div class="kelola-metric-icon"><i class="bi bi-box"></i></div>
                      <div class="kelola-metric-copy"><h6>${total}</h6><span class="text-warning fw-bold">100%</span><span class="metric-note">Semua akun</span></div>
                    </div>
                  </div>
                </div>
              </a>
              <a class="kelola-metric-link summary" data-card-status="aktif">
                <div class="card kelola-metric-card kelola-metric-active">
                  <div class="card-body">
                    <h5 class="kelola-metric-title">Akun Aktif <span>| Total</span></h5>
                    <div class="kelola-metric-content">
                      <div class="kelola-metric-icon"><i class="bi bi-check-circle"></i></div>
                      <div class="kelola-metric-copy"><h6>${aktif}</h6><span class="text-success fw-bold">${Math.round((aktif / denom) * 100)}%</span><span class="metric-note">Status aktif</span></div>
                    </div>
                  </div>
                </div>
              </a>
              <a class="kelola-metric-link summary" data-card-go="deactived">
                <div class="card kelola-metric-card kelola-metric-problem">
                  <div class="card-body">
                    <h5 class="kelola-metric-title">Akun Bermasalah <span>| Total</span></h5>
                    <div class="kelola-metric-content">
                      <div class="kelola-metric-icon"><i class="bi bi-exclamation-octagon"></i></div>
                      <div class="kelola-metric-copy"><h6>${bermasalah}</h6><span class="text-danger fw-bold">${Math.round((bermasalah / denom) * 100)}%</span><span class="metric-note">Perlu dicek</span></div>
                    </div>
                  </div>
                </div>
              </a>

              ${[
                { key: "SPOTIFY", label: "Spotify", cls: "kelola-product-spotify", icon: "bi-spotify" },
                { key: "APPLE MUSIC", label: "Apple Music", cls: "kelola-product-apple-music", icon: "bi-music-note-beamed" },
                { key: "GEMINI", label: "Gemini", cls: "kelola-product-gemini", icon: "bi-stars" },
                { key: "ZOOM", label: "Zoom", cls: "kelola-product-zoom", icon: "bi-camera-video" },
                { key: "ADOBE", label: "Adobe", cls: "kelola-product-adobe", icon: "bi-brush" },
              ]
                .map(
                  (p) => `
                <a class="kelola-metric-link product" data-card-prod="${p.key}">
                  <div class="card kelola-metric-card ${p.cls} ${st.product === p.key ? "border-light" : ""}">
                    <div class="card-body">
                      <h5 class="kelola-metric-title">${p.label} <span>| Produk</span></h5>
                      <div class="kelola-metric-content">
                        <div class="kelola-metric-icon"><i class="bi ${p.icon}"></i></div>
                        <div class="kelola-metric-copy">
                          <h6>${unsold[p.key] ?? 0}</h6>
                          <span class="text-warning fw-bold">Belum terjual</span>
                          <span class="metric-note">Klik untuk lihat</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </a>`,
                )
                .join("")}
            </div>`
          : ""
      }

      <div class="card">
        <div class="card-body p-4">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
            <h5 class="card-title mb-0">${view === "accounts" ? "Data Seluruh Akun" : esc(title)}</h5>
            <div class="kelola-actions-bar">
              <button type="button" class="btn-export-excel" id="btnExportExcel">
                <i class="bi bi-file-earmark-excel"></i> ${st.selectedKeys.length > 0 ? `Export Excel (${st.selectedKeys.length})` : "Export Excel"}
              </button>
              <button type="button" class="btn-tambah" id="btnOpenBulkCreate">
                <i class="bi bi-layers"></i> Bulk Tambah
              </button>
              <button type="button" class="btn-tambah" id="btnOpenBulkEdit" ${st.selectedKeys.length === 0 ? "disabled" : ""}>
                <i class="bi bi-pencil-square"></i> Bulk Edit (${st.selectedKeys.length})
              </button>
              <button type="button" class="btn-tambah" id="btnBulkDelete" ${st.selectedKeys.length === 0 ? "disabled" : ""}>
                <i class="bi bi-trash3"></i> Hapus Terpilih (${st.selectedKeys.length})
              </button>
              <button type="button" class="btn-tambah" id="btnAddAkun">
                <i class="bi bi-plus-lg"></i> Tambah Akun
              </button>
            </div>
          </div>

          <div class="kelola-date-filter">
            <div>
              <label for="kelolaProductSel">Jenis akun</label>
              <select class="form-select form-select-sm" id="kelolaProductSel" style="min-width:170px;">
                <option value="">Semua jenis akun</option>
                ${productOptions
                  .map(
                    (p) =>
                      `<option value="${esc(p)}" ${st.product === p ? "selected" : ""}>${esc(
                        p.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase()),
                      )}</option>`,
                  )
                  .join("")}
              </select>
            </div>
            ${
              st.product === "ZOOM"
                ? `<div>
                    <label for="kelolaZoomDurSel">Variasi Zoom</label>
                    <select class="form-select form-select-sm" id="kelolaZoomDurSel">
                      <option value="">Semua variasi</option>
                      <option value="14_hari" ${st.zoomDur === "14_hari" ? "selected" : ""}>14 Hari</option>
                      <option value="1_bulan" ${st.zoomDur === "1_bulan" ? "selected" : ""}>1 Bulan</option>
                    </select>
                  </div>`
                : ""
            }
            <div>
              <label for="kelolaDateFrom">Dari tanggal</label>
              <input type="date" class="form-control form-control-sm" id="kelolaDateFrom" value="${esc(st.dateFrom)}">
            </div>
            <div>
              <label for="kelolaDateTo">Sampai tanggal</label>
              <input type="date" class="form-control form-control-sm" id="kelolaDateTo" value="${esc(st.dateTo)}">
            </div>
            <button type="button" class="btn btn-sm kelola-filter-btn kelola-filter-blue" id="kelolaApplyFilterBtn">
              <i class="bi bi-funnel"></i> Terapkan
            </button>
            <button type="button" class="btn btn-sm kelola-filter-btn kelola-filter-muted" id="kelolaResetFilterBtn">
              <i class="bi bi-arrow-counterclockwise"></i> Reset
            </button>
          </div>

          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <label class="d-flex align-items-center gap-2 small text-light mb-0">
              <select id="kelolaPerPage" class="form-select form-select-sm" style="width:auto;">
                ${[5, 10, 15, 25, 50, -1]
                  .map((n) => `<option value="${n}" ${st.perPage === n ? "selected" : ""}>${n === -1 ? "All" : n}</option>`)
                  .join("")}
              </select>
              entries per page
            </label>
            <input type="search" id="kelolaSearch" class="form-control form-control-sm" style="width:230px;" placeholder="Search..." value="${esc(st.search)}">
          </div>

          <div class="table-responsive">
            <table class="table table-borderless align-middle mb-0" id="tableAkun">
              <thead>
                <tr>
                  <th style="width:44px;" class="text-center">
                    <input type="checkbox" class="bulk-check" id="kelolaCheckAll" ${visibleRows.length > 0 && visibleRows.every((a) => st.selectedKeys.includes(accountKey(a))) ? "checked" : ""}>
                  </th>
                  <th>Nama</th>
                  <th>Username</th>
                  <th>Password</th>
                  <th>Kategori</th>
                  <th>Status</th>
                  <th>Expired</th>
                  <th class="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${visibleRows
                  .map((acc) => {
                    const k = accountKey(acc);
                    const ns = normStatus(acc.status);
                    const stCls = ns === "aktif" || ns === "terjual" ? "bg-border-success" : "bg-border-danger";
                    const stLbl = STATUS_LABELS[ns] || acc.status || "-";
                    const katCls = ["private", "done"].includes(String(acc.kategori || "").toLowerCase()) ? "badge-private" : "badge-sharing";
                    const durLbl = zoomDurationLabel(acc);
                    return `
                    <tr>
                      <td class="text-center">
                        <input type="checkbox" class="bulk-check kelola-row-check" data-key="${esc(k)}" ${st.selectedKeys.includes(k) ? "checked" : ""}>
                      </td>
                      <td>
                        <div class="fw-bold text-white">${esc(/^ZOOM(?:\s|$)/i.test(acc.nama_akun) ? "ZOOM" : acc.nama_akun)}</div>
                        ${durLbl ? `<div class="text-info" style="font-size:11px;">${esc(durLbl)}</div>` : ""}
                        ${acc.is_dirty === 1 ? `<span class="badge bg-warning text-dark mt-1" style="font-size:10px;">Pending Sync</span>` : ""}
                      </td>
                      <td class="text-break" style="max-width:260px;">${esc(acc.username)}</td>
                      <td class="text-break" style="max-width:180px;"><span class="password-text">${esc(acc.password)}</span></td>
                      <td><span class="${katCls}">${esc(KATEGORI_LABELS[acc.kategori] || acc.kategori)}</span></td>
                      <td><span class="${stCls}">${esc(stLbl)}</span></td>
                      <td class="text-nowrap">${esc(formatExpiredDmy(acc.expired_password))}</td>
                      <td class="text-end">
                        <div class="d-inline-flex gap-1">
                          <button type="button" class="btn-detail kelola-detail-btn" data-key="${esc(k)}" title="Detail"><i class="bi bi-eye"></i></button>
                          <button type="button" class="btn-edit kelola-edit-btn" data-key="${esc(k)}" title="Edit"><i class="bi bi-pencil-square"></i></button>
                          <button type="button" class="btn-hapus kelola-del-btn" data-key="${esc(k)}" title="Hapus"><i class="bi bi-trash3"></i></button>
                        </div>
                      </td>
                    </tr>`;
                  })
                  .join("")}
                ${visibleRows.length === 0 ? `<tr><td colspan="8" class="text-center py-5 text-secondary">Tidak ada data akun yang sesuai filter.</td></tr>` : ""}
              </tbody>
            </table>
          </div>
          <div id="kelolaPagination"></div>
        </div>
      </div>
    </section>
  `;

  renderNumberedPagination(document.getElementById("kelolaPagination"), st.page, totalPages, filtered.length, st.perPage === -1 ? filtered.length || 1 : st.perPage, (nextPage) => {
    st.page = nextPage;
    window.KevPages.renderKelolaAkun(root, ctx);
  });

  root.querySelector("[data-go-home]")?.addEventListener("click", () => ctx.navigate("dashboard"));
  root.querySelectorAll("[data-card-status]").forEach((el) => {
    el.addEventListener("click", () => {
      st.status = el.getAttribute("data-card-status") || "";
      st.page = 1;
      window.KevPages.renderKelolaAkun(root, ctx);
    });
  });
  root.querySelectorAll("[data-card-go]").forEach((el) => {
    el.addEventListener("click", () => ctx.navigate(el.getAttribute("data-card-go")));
  });
  root.querySelectorAll("[data-card-prod]").forEach((el) => {
    el.addEventListener("click", () => {
      st.product = el.getAttribute("data-card-prod") || "";
      st.kategori = "belum_terjual";
      st.status = "";
      st.zoomDur = "";
      st.page = 1;
      window.KevPages.renderKelolaAkun(root, ctx);
    });
  });

  document.getElementById("kelolaProductSel")?.addEventListener("change", (e) => {
    st.product = e.target.value;
    st.zoomDur = "";
    st.page = 1;
    window.KevPages.renderKelolaAkun(root, ctx);
  });
  document.getElementById("kelolaZoomDurSel")?.addEventListener("change", (e) => {
    st.zoomDur = e.target.value;
    st.page = 1;
    window.KevPages.renderKelolaAkun(root, ctx);
  });
  document.getElementById("kelolaDateFrom")?.addEventListener("change", (e) => {
    st.dateFrom = e.target.value;
    st.page = 1;
    window.KevPages.renderKelolaAkun(root, ctx);
  });
  document.getElementById("kelolaDateTo")?.addEventListener("change", (e) => {
    st.dateTo = e.target.value;
    st.page = 1;
    window.KevPages.renderKelolaAkun(root, ctx);
  });
  document.getElementById("kelolaApplyFilterBtn")?.addEventListener("click", () => {
    st.page = 1;
    window.KevPages.renderKelolaAkun(root, ctx);
  });
  document.getElementById("kelolaResetFilterBtn")?.addEventListener("click", () => {
    st.search = "";
    st.product = "";
    st.zoomDur = "";
    st.kategori = "";
    st.status = "";
    st.dateFrom = "";
    st.dateTo = "";
    st.page = 1;
    window.KevPages.renderKelolaAkun(root, ctx);
  });
  document.getElementById("kelolaPerPage")?.addEventListener("change", (e) => {
    st.perPage = Number(e.target.value);
    st.page = 1;
    window.KevPages.renderKelolaAkun(root, ctx);
  });
  const sInp = document.getElementById("kelolaSearch");
  sInp?.addEventListener("input", () => {
    st.search = sInp.value;
    st.page = 1;
    window.KevPages.renderKelolaAkun(root, ctx);
    const nextInp = document.getElementById("kelolaSearch");
    if (nextInp) {
      nextInp.focus();
      nextInp.setSelectionRange(nextInp.value.length, nextInp.value.length);
    }
  });

  document.getElementById("kelolaCheckAll")?.addEventListener("change", (e) => {
    const visibleKeys = visibleRows.map(accountKey);
    if (e.target.checked) {
      st.selectedKeys = Array.from(new Set([...st.selectedKeys, ...visibleKeys]));
    } else {
      st.selectedKeys = st.selectedKeys.filter((k) => !visibleKeys.includes(k));
    }
    window.KevPages.renderKelolaAkun(root, ctx);
  });

  root.querySelectorAll(".kelola-row-check").forEach((chk) => {
    chk.addEventListener("change", () => {
      const k = chk.getAttribute("data-key");
      if (chk.checked) {
        if (!st.selectedKeys.includes(k)) st.selectedKeys.push(k);
      } else {
        st.selectedKeys = st.selectedKeys.filter((x) => x !== k);
      }
      window.KevPages.renderKelolaAkun(root, ctx);
    });
  });

  document.getElementById("btnExportExcel")?.addEventListener("click", async () => {
    const selectedAccs = accounts.filter((a) => st.selectedKeys.includes(accountKey(a)));
    const targetRows = selectedAccs.length > 0 ? selectedAccs : filtered;
    if (!targetRows.length) {
      toast("Tidak ada data akun untuk diekspor.", "danger");
      return;
    }
    const scopeParts = [view === "deactived" ? "bermasalah" : view === "expired" ? "expired" : st.product || "semua"];
    if (st.status) scopeParts.push(st.status);
    if (st.kategori) scopeParts.push(st.kategori);
    try {
      const res = await window.Kev.invoke("store:exportAkunExcel", {
        rows: targetRows,
        scopeLabel: scopeParts.join("-"),
        sheetName: st.product ? `Akun ${st.product}` : "Data Akun",
      });
      if (res && res.status === "success") {
        toast(res.message || `${targetRows.length} akun berhasil diekspor ke Excel.`);
      }
    } catch (err) {
      toast(err.message || "Gagal mengekspor data akun ke Excel.", "danger");
    }
  });
  document.getElementById("btnOpenBulkCreate")?.addEventListener("click", () => ctx.openAccountSubPage("bulk_create", null));
  document.getElementById("btnAddAkun")?.addEventListener("click", () => ctx.openAccountSubPage("create", null));
  document.getElementById("btnOpenBulkEdit")?.addEventListener("click", () => {
    const selectedAccs = accounts.filter((a) => st.selectedKeys.includes(accountKey(a)));
    window.KevPages.openBulkEditModal(selectedAccs, view === "expired", async () => {
      st.selectedKeys = [];
      await ctx.reloadAll();
    });
  });
  document.getElementById("btnBulkDelete")?.addEventListener("click", async () => {
    const selectedAccs = accounts.filter((a) => st.selectedKeys.includes(accountKey(a)));
    if (!selectedAccs.length || !confirm(`Hapus ${selectedAccs.length} akun terpilih?`)) return;
    try {
      const ids = selectedAccs.map((a) => a.id_akun ?? a.local_id ?? a.row_uid);
      const res = await window.Kev.invoke("store:bulkDeleteAkun", ids);
      st.selectedKeys = [];
      toast(res?.message || "Akun terpilih dihapus.");
      await ctx.reloadAll();
    } catch (err) {
      toast(err.message || "Gagal menghapus massal.", "danger");
    }
  });

  root.querySelectorAll(".kelola-detail-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const k = btn.getAttribute("data-key");
      const acc = accounts.find((a) => accountKey(a) === k);
      if (acc) ctx.openAccountSubPage("detail", acc);
    });
  });
  root.querySelectorAll(".kelola-edit-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const k = btn.getAttribute("data-key");
      const acc = accounts.find((a) => accountKey(a) === k);
      if (acc) ctx.openAccountSubPage("edit", acc);
    });
  });
  root.querySelectorAll(".kelola-del-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const k = btn.getAttribute("data-key");
      const acc = accounts.find((a) => accountKey(a) === k);
      if (!acc || !confirm(`Hapus akun ${acc.username}?`)) return;
      try {
        const res = await window.Kev.invoke("store:deleteAkun", acc.id_akun ?? acc.local_id ?? acc.row_uid);
        toast(res?.message || "Akun dihapus.");
        await ctx.reloadAll();
      } catch (err) {
        toast(err.message || "Gagal menghapus akun.", "danger");
      }
    });
  });
};

window.KevPages.renderDetailAkunPage = function (root, ctx, acc) {
  const { esc, formatShortDate, formatDateTimeWib } = window.Kev;
  const upperProd = String(acc.nama_akun || "").trim().toUpperCase();
  const isZoom = /^ZOOM(?:\s|$)/.test(upperProd);
  const isGemini = upperProd === "GEMINI";
  const isAdobe = upperProd === "ADOBE";
  const zoomLabel = acc.durasi_zoom === "14_hari" ? "14 Hari" : acc.durasi_zoom === "1_bulan" ? "1 Bulan" : "-";
  const katLabels = { private: "Private", sharing: "Sharing", belum_terjual: "Belum_terjual", done: "Done" };

  root.innerHTML = `
    <div class="pagetitle">
      <h1>Detail Akun</h1>
      <nav><ol class="breadcrumb"><li class="breadcrumb-item"><a href="javascript:void(0)" data-back>Home</a></li><li class="breadcrumb-item"><a href="javascript:void(0)" data-back>Kelola Akun</a></li><li class="breadcrumb-item active">Detail</li></ol></nav>
    </div>

    <section class="section">
      <div class="row g-4">
        <div class="col-lg-8">
          <div class="card border-0 shadow-lg"><div class="card-body p-4">
            <div class="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
              <div class="d-flex align-items-center gap-3">
                <div class="card-icon d-flex align-items-center justify-content-center" style="width:60px;height:60px;border-radius:18px!important;background:rgba(34,197,94,.15);color:#4ade80;"><i class="bi bi-person-fill fs-4"></i></div>
                <div>
                  <h3 class="text-white fw-bold mb-1">${esc(acc.nama_akun || "-")}</h3>
                  <span class="badge bg-primary">${esc(katLabels[acc.kategori] || acc.kategori || "-")}</span>
                </div>
              </div>
              <button type="button" class="btn btn-primary rounded-3" data-back><i class="bi bi-arrow-left me-1"></i> Kembali</button>
            </div>

            <div class="mb-3"><label class="form-label text-secondary small">Username</label><div class="p-3 rounded-3 text-break text-white" style="background:#081223;border:1px solid rgba(255,255,255,.06);">${esc(acc.username || "-")}</div></div>
            <div class="mb-3"><label class="form-label text-secondary small">Password</label><div class="p-3 rounded-3 text-break text-white" style="background:#081223;border:1px solid rgba(255,255,255,.06);">${esc(acc.password || "-")}</div></div>
            ${isGemini ? `<div class="mb-3"><label class="form-label text-secondary small">2FA</label><div class="p-3 rounded-3 text-break text-white" style="background:#081223;border:1px solid rgba(255,255,255,.06);">${esc(acc.two_fa || "-")}</div></div>` : ""}
            ${isAdobe ? `<div class="mb-3"><label class="form-label text-secondary small">Password Akses</label><div class="p-3 rounded-3 text-break text-white" style="background:#081223;border:1px solid rgba(255,255,255,.06);">${esc(acc.password_akses || "-")}</div></div>` : ""}
            <div class="mb-3"><label class="form-label text-secondary small">${isAdobe ? "Akses" : "Website"}</label><div class="p-3 rounded-3 text-break text-white" style="background:#081223;border:1px solid rgba(255,255,255,.06);">${esc(acc.website || "-")}</div></div>
            <div><label class="form-label text-secondary small">Note</label><div class="p-3 rounded-3 text-white" style="min-height:110px;white-space:pre-wrap;background:#081223;border:1px solid rgba(255,255,255,.06);">${esc(acc.note || "Tidak ada note")}</div></div>
          </div></div>
        </div>

        <div class="col-lg-4">
          <div class="card border-0 shadow-lg"><div class="card-body p-4">
            <div class="d-flex align-items-center gap-2 mb-4">
              <div class="card-icon d-flex align-items-center justify-content-center" style="width:52px;height:52px;border-radius:16px!important;background:rgba(59,130,246,.15);color:#60a5fa;"><i class="bi bi-info-circle-fill fs-5"></i></div>
              <h5 class="text-white fw-bold mb-0">Informasi Tambahan</h5>
            </div>
            ${isZoom ? `<div class="mb-3"><label class="form-label text-secondary small">Variasi Zoom</label><div class="p-3 rounded-3 text-white" style="background:#081223;border:1px solid rgba(255,255,255,.06);">${esc(zoomLabel)}</div></div>` : ""}
            <div class="mb-3"><label class="form-label text-secondary small">Max User</label><div class="p-3 rounded-3 text-white" style="background:#081223;border:1px solid rgba(255,255,255,.06);">${esc(acc.max_user ?? 0)}</div></div>
            <div class="mb-3"><label class="form-label text-secondary small">Expired Password</label><div class="p-3 rounded-3 text-white" style="background:#081223;border:1px solid rgba(255,255,255,.06);">${esc(formatShortDate(acc.expired_password))}</div></div>
            <div class="mb-3"><label class="form-label text-secondary small">Created By</label><div class="p-3 rounded-3 text-white" style="background:#081223;border:1px solid rgba(255,255,255,.06);">${esc(acc.created_by || "-")}</div></div>
            <div class="mb-3"><label class="form-label text-secondary small">Last Edited By</label><div class="p-3 rounded-3 text-white" style="background:#081223;border:1px solid rgba(255,255,255,.06);">${esc(acc.last_edited_by || "-")}</div></div>
            <div><label class="form-label text-secondary small">Last Edited At</label><div class="p-3 rounded-3 text-white" style="background:#081223;border:1px solid rgba(255,255,255,.06);">${esc(formatDateTimeWib(acc.last_edited_at))}</div></div>
          </div></div>
        </div>
      </div>
    </section>
  `;
  root.querySelectorAll("[data-back]").forEach((b) => b.addEventListener("click", () => ctx.closeAccountSubPage()));
};

window.KevPages.renderFormAkunPage = function (root, ctx, initial) {
  const { esc, toast } = window.Kev;
  const isEdit = Boolean(initial);
  const prodInit = initial ? initial.nama_akun || "" : "APPLE MUSIC";
  const expInit = initial && initial.expired_password ? String(initial.expired_password).slice(0, 10) : "";

  root.innerHTML = `
    <div class="pagetitle"><h1>${isEdit ? "Edit Akun" : "Tambah Akun"}</h1></div>
    <section class="section">
      <div class="card"><div class="card-body p-4">
        <form id="akunPageForm">
          <div class="row">
            <div class="col-md-6 mb-3">
              <label class="form-label fw-semibold">Nama Akun</label>
              <input type="text" id="fpNamaAkun" class="form-control" list="fpProductList" value="${esc(prodInit)}" required>
              <datalist id="fpProductList"><option value="APPLE MUSIC"><option value="GEMINI"><option value="ZOOM"><option value="ADOBE"></datalist>
            </div>
            <div class="col-md-6 mb-3" id="fpZoomField" ${String(prodInit).toUpperCase().startsWith("ZOOM") ? "" : "hidden"}>
              <label class="form-label fw-semibold">Variasi Zoom</label>
              <select id="fpDurasiZoom" class="form-select">
                <option value="">Pilih variasi</option>
                <option value="14_hari" ${initial?.durasi_zoom === "14_hari" ? "selected" : ""}>14 Hari</option>
                <option value="1_bulan" ${initial?.durasi_zoom === "1_bulan" ? "selected" : ""}>1 Bulan</option>
              </select>
            </div>
            <div class="col-md-6 mb-3">
              <label class="form-label fw-semibold">Kategori</label>
              <select id="fpKategori" class="form-select">
                ${[
                  ["private", "Private"],
                  ["sharing", "Sharing"],
                  ["belum_terjual", "Belum Terjual"],
                  ["done", "Done"],
                  ["1bulan", "1 Bulan"],
                  ["2bulan", "2 Bulan"],
                  ["3bulan", "3 Bulan"],
                  ["4bulan", "4 Bulan"],
                  ["1tahun", "1 Tahun"],
                ]
                  .map(([v, l]) => `<option value="${v}" ${(initial?.kategori || "belum_terjual") === v ? "selected" : ""}>${l}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="col-md-6 mb-3">
              <label class="form-label fw-semibold">Status</label>
              <select id="fpStatus" class="form-select">
                ${[
                  ["aktif", "Aktif"],
                  ["verif", "Verif"],
                  ["deactived", "Akun Bermasalah"],
                  ["ban", "Ban"],
                  ["tidak_preimum", "Tidak Premium"],
                  ["lainnya", "Lainnya"],
                  ["terjual", "Terjual"],
                ]
                  .map(([v, l]) => `<option value="${v}" ${(initial?.status || "aktif") === v ? "selected" : ""}>${l}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="col-md-6 mb-3"><label class="form-label fw-semibold">Username</label><input type="text" id="fpUsername" class="form-control" value="${esc(initial?.username || "")}" required></div>
            <div class="col-md-6 mb-3"><label class="form-label fw-semibold">Password</label><input type="text" id="fpPassword" class="form-control" value="${esc(initial?.password || "")}"></div>
            <div class="col-md-6 mb-3" id="fpTwoFaWrap" ${["GEMINI", "ADOBE"].includes(String(prodInit).toUpperCase()) ? "" : "hidden"}>
              <label class="form-label fw-semibold">2FA</label><input type="text" id="fpTwoFa" class="form-control" value="${esc(initial?.two_fa || "")}">
            </div>
            <div class="col-md-6 mb-3"><label class="form-label fw-semibold" id="fpAccessLbl">${String(prodInit).toUpperCase() === "ADOBE" ? "Akses" : "Website"}</label><input type="text" id="fpWebsite" class="form-control" value="${esc(initial?.website || "")}"></div>
            <div class="col-md-6 mb-3"><label class="form-label fw-semibold">Password Akses</label><input type="text" id="fpPassAkses" class="form-control" value="${esc(initial?.password_akses || "")}"></div>
            <div class="col-md-6 mb-3"><label class="form-label fw-semibold">Max User</label><input type="number" id="fpMaxUser" class="form-control" value="${esc(initial?.max_user ?? 0)}"></div>
            <div class="col-md-6 mb-3"><label class="form-label fw-semibold">Expired Password</label><input type="date" id="fpExpired" class="form-control" value="${esc(/^\d{4}-\d{2}-\d{2}$/.test(expInit) ? expInit : "")}"></div>
            <div class="col-12 mb-3"><label class="form-label fw-semibold">Note</label><textarea id="fpNote" rows="3" class="form-control">${esc(initial?.note || "")}</textarea></div>
          </div>
          <div class="d-flex justify-content-end gap-2">
            <button type="button" class="btn btn-secondary" id="fpCancelBtn">Batal</button>
            <button type="submit" class="btn btn-primary">${isEdit ? "Simpan Perubahan" : "Simpan"}</button>
          </div>
        </form>
      </div></div>
    </section>
  `;

  const namaInp = document.getElementById("fpNamaAkun");
  const syncFields = () => {
    const u = namaInp.value.trim().toUpperCase();
    const isZ = u.startsWith("ZOOM");
    document.getElementById("fpZoomField").hidden = !isZ;
    document.getElementById("fpDurasiZoom").required = isZ;
    document.getElementById("fpTwoFaWrap").hidden = !(u === "GEMINI" || u === "ADOBE");
    document.getElementById("fpAccessLbl").textContent = u === "ADOBE" ? "Akses" : "Website";
  };
  namaInp.addEventListener("input", syncFields);
  document.getElementById("fpCancelBtn").addEventListener("click", () => ctx.closeAccountSubPage());

  document.getElementById("akunPageForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      nama_akun: namaInp.value.trim(),
      durasi_zoom: namaInp.value.trim().toUpperCase().startsWith("ZOOM") ? document.getElementById("fpDurasiZoom").value || "1_bulan" : null,
      kategori: document.getElementById("fpKategori").value,
      status: document.getElementById("fpStatus").value,
      username: document.getElementById("fpUsername").value,
      password: document.getElementById("fpPassword").value,
      two_fa: document.getElementById("fpTwoFa").value || null,
      website: document.getElementById("fpWebsite").value,
      password_akses: document.getElementById("fpPassAkses").value || null,
      max_user: Number(document.getElementById("fpMaxUser").value || 0),
      expired_password: document.getElementById("fpExpired").value || null,
      note: document.getElementById("fpNote").value,
    };
    try {
      if (isEdit) {
        const res = await window.Kev.invoke("store:updateAkun", initial.id_akun ?? initial.local_id ?? initial.row_uid, payload);
        toast(res?.message || "Akun diperbarui.");
      } else {
        const res = await window.Kev.invoke("store:createAkun", payload);
        toast(res?.message || "Akun ditambahkan.");
      }
      ctx.closeAccountSubPage();
      await ctx.reloadAll();
    } catch (err) {
      toast(err.message || "Gagal menyimpan akun.", "danger");
    }
  });
};

window.KevPages.renderBulkTambahPage = function (root, ctx) {
  const { esc, toast } = window.Kev;
  const initProd = ctx.akunState.product || "APPLE MUSIC";
  const jenisList = ctx.jenisList || [];
  const options = ["APPLE MUSIC", "GEMINI", "ZOOM", "ADOBE", ...jenisList.map((j) => String(j.nama_akun || "").toUpperCase())]
    .filter((v, i, arr) => v && arr.indexOf(v) === i && !["SPOTIFY", "LEONARDO", "GROK"].includes(v));

  root.innerHTML = `
    <div class="pagetitle"><h1>Bulk Tambah Akun</h1></div>
    <section class="section">
      <div class="card"><div class="card-body p-4">
        <div class="mb-4">
          <h5 class="card-title mb-1">Tambah Stok <span id="bulkProductTitle">${esc(initProd)}</span></h5>
          <div class="text-info small" id="bulkFormatHelp"></div>
        </div>
        <form id="bulkCreateForm">
          <div class="mb-3">
            <label class="form-label fw-semibold">Jenis Akun</label>
            <select class="form-select" id="bulkProductSel">
              ${options
                .map(
                  (p) =>
                    `<option value="${esc(p)}" ${initProd === p ? "selected" : ""}>${esc(
                      p.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
                    )}</option>`,
                )
                .join("")}
            </select>
          </div>
          <div class="mb-3" id="bulkZoomField" hidden>
            <label class="form-label fw-semibold">Variasi Zoom</label>
            <select class="form-select" id="bulkZoomDur">
              <option value="">Pilih variasi</option>
              <option value="14_hari">14 Hari</option>
              <option value="1_bulan">1 Bulan</option>
            </select>
          </div>
          <div class="mb-3">
            <label class="form-label fw-semibold">Daftar Akun</label>
            <textarea id="bulkAccountsText" rows="10" class="form-control font-monospace" style="min-height:240px;" required></textarea>
          </div>
          <div class="p-3 rounded-3 mb-4 small" id="bulkDefaultsBox" style="background:rgba(96,165,250,.12);border:1px solid rgba(96,165,250,.22);color:#a9c7f5;"></div>
          <div class="d-flex justify-content-end gap-2">
            <button type="button" class="btn btn-secondary" id="bulkCancelBtn">Batal</button>
            <button type="submit" class="btn btn-primary">Simpan Semua</button>
          </div>
        </form>
      </div></div>
    </section>
  `;

  const sel = document.getElementById("bulkProductSel");
  const zoomF = document.getElementById("bulkZoomField");
  const zoomDur = document.getElementById("bulkZoomDur");
  const ta = document.getElementById("bulkAccountsText");
  const help = document.getElementById("bulkFormatHelp");
  const title = document.getElementById("bulkProductTitle");
  const defs = document.getElementById("bulkDefaultsBox");

  const updateFormat = () => {
    const p = sel.value.trim().toUpperCase();
    const isG = p === "GEMINI";
    const isA = p === "ADOBE";
    const isZ = p === "ZOOM";
    zoomF.hidden = !isZ;
    zoomDur.required = isZ;
    if (!isZ) zoomDur.value = "";
    title.textContent = p;
    help.textContent = isA
      ? "Format Adobe: password akun lalu email:password akses:token:uuid; baris pemisah - boleh digunakan. Daftar email, baris Syarat & Ketentuan, lalu Akses email juga didukung. Format pemisah | yang lama tetap didukung."
      : isG
        ? "Format Gemini: tempel daftar bernomor Email, Password, dan 2FA."
        : isZ || p === "APPLE MUSIC" || p === "SPOTIFY"
          ? `Format ${p === "SPOTIFY" ? "Spotify" : isZ ? "Zoom" : "Apple Music"}: username|password, daftar bernomor (1. email | password), atau format Email & Password.`
          : "Format: username|password. Satu akun ditulis dalam satu baris.";
    ta.placeholder = isA
      ? "PasswordAkun123\nuser@hotmail.com:passwordAkses123:token:uuid\n\natau\n\nuser1@example.com\nuser2@example.com\n\nSyarat & Ketentuan\n- Akses email mail.example.com"
      : isG
        ? "1. Email: user1@gmail.com\n- Password: password123 2fa : https://totp.example/#/secret"
        : p === "APPLE MUSIC" || p === "SPOTIFY"
          ? "username1|password1\n1. arthurlubo59@orderbyaa.online | Termination$30\n\n3. Email: witarupa45@dusasla.com\n- Password: Masuk@123"
          : isZ
            ? "username1|password1\n5. Email: vaziga@zovlyx.fun\n- Password: Masuk123"
            : "username1|password1\nusername2|password2";
    defs.innerHTML =
      `Default: <strong class="text-white">Nama Akun ${esc(p)}</strong>, <strong class="text-white">Kategori Belum Terjual</strong>, <strong class="text-white">Status Aktif</strong>, <strong class="text-white">Max User 0</strong>.` +
      (isG || isA ? ` Kolom 2FA disimpan untuk ${isG ? "Gemini" : "Adobe"} dan boleh kosong.` : "") +
      (isZ ? " Pilih variasi Zoom 14 Hari atau 1 Bulan." : "");
  };
  sel.addEventListener("change", updateFormat);
  updateFormat();

  document.getElementById("bulkCancelBtn").addEventListener("click", () => ctx.closeAccountSubPage());
  document.getElementById("bulkCreateForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const p = sel.value.trim().toUpperCase();
    const isZ = p === "ZOOM";
    try {
      const res = await window.Kev.invoke("store:bulkCreateAkun", {
        bulk_accounts: ta.value,
        defaults: {
          product: p,
          nama_akun: isZ ? (zoomDur.value === "14_hari" ? "ZOOM 14 HARI" : "ZOOM 1 BULAN") : p,
          durasi_zoom: isZ ? zoomDur.value || "1_bulan" : null,
          kategori: "belum_terjual",
          status: "aktif",
          max_user: 0,
        },
      });
      toast(res?.message || "Bulk tambah akun selesai.");
      ctx.closeAccountSubPage();
      await ctx.reloadAll();
    } catch (err) {
      toast(err.message || "Bulk tambah gagal.", "danger");
    }
  });
};

window.KevPages.openBulkEditModal = function (selectedAccounts, isPasswordExpPage, onDone) {
  const { esc, toast } = window.Kev;
  const container = document.getElementById("bulkEditContainer");
  const form = document.getElementById("formBulkEditAkun");
  const modalEl = document.getElementById("bulkEditModal");
  if (!container || !form || !modalEl || !selectedAccounts.length) return;

  container.innerHTML = selectedAccounts
    .map((acc, idx) => {
      const idDisp = acc.id_akun || acc.local_id || acc.row_uid || idx + 1;
      const exp = acc.expired_password ? String(acc.expired_password).slice(0, 10) : "";
      if (isPasswordExpPage) {
        return `
        <div class="bulk-edit-row" data-idx="${idx}">
          <div class="bulk-edit-row-title">${esc(acc.nama_akun || "Akun")} #${esc(idDisp)}</div>
          <div class="row">
            <div class="col-md-6 mb-3"><label class="form-label">Username</label><input type="text" class="form-control be-username" value="${esc(acc.username || "")}"></div>
            <div class="col-md-6 mb-3"><label class="form-label">Password</label><input type="text" class="form-control be-password" value="${esc(acc.password || "")}"></div>
            <div class="col-12 mb-2"><label class="form-label">Note</label><textarea rows="3" class="form-control be-note">${esc(acc.note || "")}</textarea></div>
          </div>
        </div>`;
      }
      const isZoom = String(acc.nama_akun || "").trim().toUpperCase().startsWith("ZOOM");
      const isAdobe = String(acc.nama_akun || "").trim().toUpperCase() === "ADOBE";
      return `
        <div class="bulk-edit-row" data-idx="${idx}">
          <div class="bulk-edit-row-title">${esc(acc.nama_akun || "Akun")} #${esc(idDisp)}</div>
          <div class="row">
            <div class="col-md-6 mb-3"><label class="form-label">Nama Akun</label><input type="text" class="form-control be-nama" value="${esc(acc.nama_akun || "")}"></div>
            <div class="col-md-6 mb-3 be-zoom-wrap" ${isZoom ? "" : "hidden"}>
              <label class="form-label">Variasi Zoom</label>
              <select class="form-select be-zoom">
                <option value="">Pilih variasi</option>
                <option value="14_hari" ${acc.durasi_zoom === "14_hari" ? "selected" : ""}>14 Hari</option>
                <option value="1_bulan" ${acc.durasi_zoom === "1_bulan" ? "selected" : ""}>1 Bulan</option>
              </select>
            </div>
            <div class="col-md-6 mb-3">
              <label class="form-label">Kategori</label>
              <select class="form-select be-kategori">
                ${[
                  ["private", "Private"],
                  ["sharing", "Sharing"],
                  ["belum_terjual", "Belum Terjual"],
                  ["done", "Done"],
                  ["1bulan", "1 Bulan"],
                  ["2bulan", "2 Bulan"],
                  ["3bulan", "3 Bulan"],
                  ["4bulan", "4 Bulan"],
                  ["1tahun", "1 Tahun"],
                ]
                  .map(([v, l]) => `<option value="${v}" ${(acc.kategori || "belum_terjual") === v ? "selected" : ""}>${l}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="col-md-6 mb-3">
              <label class="form-label">Status</label>
              <select class="form-select be-status">
                ${[
                  ["aktif", "Aktif"],
                  ["verif", "Verif"],
                  ["deactived", "Akun Bermasalah"],
                  ["ban", "Ban"],
                  ["tidak_preimum", "Tidak Premium"],
                  ["lainnya", "Lainnya"],
                  ["terjual", "Terjual"],
                ]
                  .map(([v, l]) => `<option value="${v}" ${(acc.status || "aktif") === v ? "selected" : ""}>${l}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="col-md-6 mb-3"><label class="form-label">Username</label><input type="text" class="form-control be-username" value="${esc(acc.username || "")}"></div>
            <div class="col-md-6 mb-3"><label class="form-label">Password</label><input type="text" class="form-control be-password" value="${esc(acc.password || "")}"></div>
            <div class="col-md-6 mb-3"><label class="form-label be-access-lbl">${isAdobe ? "Akses" : "Website"}</label><input type="text" class="form-control be-website" value="${esc(acc.website || "")}"></div>
            <div class="col-md-6 mb-3"><label class="form-label">Password Akses</label><input type="text" class="form-control be-passakses" value="${esc(acc.password_akses || "")}"></div>
            <div class="col-md-6 mb-3"><label class="form-label">Max User</label><input type="number" class="form-control be-maxuser" value="${esc(acc.max_user ?? 0)}"></div>
            <div class="col-md-6 mb-3"><label class="form-label">Expired Password</label><input type="date" class="form-control be-expired" value="${esc(/^\d{4}-\d{2}-\d{2}$/.test(exp) ? exp : "")}"></div>
            <div class="col-12 mb-2"><label class="form-label">Note</label><textarea rows="3" class="form-control be-note">${esc(acc.note || "")}</textarea></div>
          </div>
        </div>`;
    })
    .join("");

  container.querySelectorAll(".be-nama").forEach((inp) => {
    inp.addEventListener("input", () => {
      const rowEl = inp.closest(".bulk-edit-row");
      const u = inp.value.trim().toUpperCase();
      rowEl.querySelector(".be-zoom-wrap").hidden = !u.startsWith("ZOOM");
      rowEl.querySelector(".be-access-lbl").textContent = u === "ADOBE" ? "Akses" : "Website";
    });
  });

  const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const rowEls = Array.from(container.querySelectorAll(".bulk-edit-row"));
    const updates = rowEls.map((rowEl, idx) => {
      const src = selectedAccounts[idx];
      if (isPasswordExpPage) {
        return {
          id_akun: src.id_akun ?? null,
          local_id: src.local_id ?? null,
          row_uid: src.row_uid,
          nama_akun: src.nama_akun,
          durasi_zoom: src.durasi_zoom ?? null,
          kategori: "belum_terjual",
          status: "aktif",
          website: src.website || "",
          max_user: 0,
          expired_password: null,
          username: rowEl.querySelector(".be-username").value,
          password: rowEl.querySelector(".be-password").value,
          note: rowEl.querySelector(".be-note").value,
        };
      }
      const nama = rowEl.querySelector(".be-nama").value.trim();
      const isZ = nama.toUpperCase().startsWith("ZOOM");
      return {
        id_akun: src.id_akun ?? null,
        local_id: src.local_id ?? null,
        row_uid: src.row_uid,
        nama_akun: nama,
        durasi_zoom: isZ ? rowEl.querySelector(".be-zoom").value || null : null,
        kategori: rowEl.querySelector(".be-kategori").value,
        status: rowEl.querySelector(".be-status").value,
        username: rowEl.querySelector(".be-username").value,
        password: rowEl.querySelector(".be-password").value,
        website: rowEl.querySelector(".be-website").value,
        password_akses: rowEl.querySelector(".be-passakses").value || null,
        max_user: Number(rowEl.querySelector(".be-maxuser").value || 0),
        expired_password: rowEl.querySelector(".be-expired").value || null,
        note: rowEl.querySelector(".be-note").value,
      };
    });
    try {
      const res = await window.Kev.invoke("store:bulkUpdateAkun", updates);
      modal.hide();
      toast(res?.message || "Bulk edit berhasil.");
      if (onDone) await onDone();
    } catch (err) {
      toast(err.message || "Bulk edit gagal.", "danger");
    }
  };
  modal.show();
};
