window.KevPages = window.KevPages || {};

window.KevPages.renderPenjualan = function (root, ctx) {
  const { esc, normStatus, zoomDurationValue } = window.Kev;
  const accounts = ctx.accounts || [];
  const period = ctx.salesPeriod || "harian";

  const now = new Date();
  const dailyStart = new Date(now);
  dailyStart.setHours(4, 0, 0, 0);
  if (now < dailyStart) dailyStart.setDate(dailyStart.getDate() - 1);
  const weeklyStart = new Date(now);
  const day = weeklyStart.getDay();
  const diffToMon = (day + 6) % 7;
  weeklyStart.setDate(weeklyStart.getDate() - diffToMon);
  weeklyStart.setHours(4, 0, 0, 0);
  if (now < weeklyStart) weeklyStart.setDate(weeklyStart.getDate() - 7);
  const periodStart = period === "harian" ? dailyStart : period === "mingguan" ? weeklyStart : null;

  const products = ["SPOTIFY", "APPLE MUSIC", "GEMINI", "ZOOM", "ADOBE"];
  const sales = { SPOTIFY: 0, "APPLE MUSIC": 0, GEMINI: 0, ZOOM: 0, ADOBE: 0 };
  const allSales = { SPOTIFY: 0, "APPLE MUSIC": 0, GEMINI: 0, ZOOM: 0, ADOBE: 0 };
  const stock = { SPOTIFY: 0, "APPLE MUSIC": 0, GEMINI: 0, ZOOM: 0, ADOBE: 0 };
  const zoomStock = { "1_bulan": 0, "14_hari": 0 };

  for (const acc of accounts) {
    let prod = String(acc.nama_akun || "").trim().toUpperCase();
    if (/^ZOOM(?:\s|$)/.test(prod)) prod = "ZOOM";
    if (!(prod in sales)) continue;
    const st = normStatus(acc.status);
    const cat = String(acc.kategori || "").trim().toLowerCase();
    if (st === "terjual") {
      const amount = prod === "GEMINI" ? 4 : 1;
      allSales[prod] += amount;
      const editedAt = acc.last_edited_at ? new Date(String(acc.last_edited_at).replace(" ", "T")) : null;
      if (!periodStart || (editedAt && !Number.isNaN(editedAt.getTime()) && editedAt >= periodStart && editedAt <= now)) {
        sales[prod] += amount;
      }
    }
    if (cat === "belum_terjual" && st === "aktif") {
      stock[prod] += 1;
      if (prod === "ZOOM") {
        const zd = zoomDurationValue(acc);
        if (zd in zoomStock) zoomStock[zd] += 1;
      }
    }
  }

  const periodLabels = {
    harian: "Hari Ini (mulai 04.00 WIB)",
    mingguan: "Minggu Ini (Senin 04.00 WIB)",
    semua: "Semua Waktu",
  };
  const periodTotal = Object.values(sales).reduce((a, b) => a + b, 0);
  const allTotal = Object.values(allSales).reduce((a, b) => a + b, 0);

  root.innerHTML = `
    <div class="pagetitle">
      <h1>Akun Penjualan</h1>
      <nav><ol class="breadcrumb"><li class="breadcrumb-item"><a href="javascript:void(0)" data-go-home>Admin</a></li><li class="breadcrumb-item active">Akun Penjualan</li></ol></nav>
    </div>

    <section class="section">
      <div class="d-flex flex-wrap align-items-end justify-content-between gap-3 mb-3">
        <div>
          <label class="form-label fw-bold text-light small" for="salesPeriodSel">Periode Penjualan</label>
          <select id="salesPeriodSel" class="form-select" style="min-width:240px;">
            <option value="harian" ${period === "harian" ? "selected" : ""}>Per Hari</option>
            <option value="mingguan" ${period === "mingguan" ? "selected" : ""}>Per Minggu</option>
            <option value="semua" ${period === "semua" ? "selected" : ""}>Semua Waktu</option>
          </select>
        </div>
        <div class="small text-secondary">${esc(periodLabels[period])}</div>
      </div>

      <div class="row g-2 mb-4">
        ${[
          { lbl: "Spotify Terjual", val: sales.SPOTIFY, bg: "#0e2e26", bd: "#22c55e" },
          { lbl: "Apple Music Terjual", val: sales["APPLE MUSIC"], bg: "#26122c", bd: "#ec4899" },
          { lbl: "Gemini Terjual", val: sales.GEMINI, bg: "#19283a", bd: "#eab308" },
          { lbl: "Zoom Terjual", val: sales.ZOOM, bg: "#10294a", bd: "#3b82f6" },
          { lbl: "Adobe Terjual", val: sales.ADOBE, bg: "#182344", bd: "#a855f7" },
          { lbl: `Total ${periodLabels[period]}`, val: periodTotal, bg: "rgba(15,35,75,.65)", bd: "rgba(96,165,250,.45)" },
          { lbl: "Total Penjualan Semuanya", val: allTotal, bg: "rgba(15,35,75,.65)", bd: "rgba(34,197,94,.45)" },
        ]
          .map(
            (c) => `
          <div class="col-6 col-md-4 col-xl">
            <div class="p-3 rounded-3 h-100" style="background:${c.bg};border:1px solid ${c.bd};">
              <div class="text-secondary" style="font-size:11px;">${esc(c.lbl)}</div>
              <div class="fs-4 fw-bold text-white mt-1">${c.val}</div>
            </div>
          </div>`,
          )
          .join("")}
      </div>

      <div class="row g-4">
        <div class="col-lg-8">
          <div class="card h-100"><div class="card-body p-4">
            <h5 class="card-title">Grafik Penjualan — ${esc(periodLabels[period])}</h5>
            <div id="bsSalesChart" style="min-height:350px;"></div>
          </div></div>
        </div>
        <div class="col-lg-4">
          <div class="card h-100"><div class="card-body p-4">
            <h5 class="card-title">Notifikasi Stok</h5>
            ${products
              .map((prod) => {
                const amount = stock[prod];
                let cls = amount === 0 ? "danger" : amount < 5 ? "warning" : "success";
                let icon = amount === 0 ? "bi-exclamation-octagon-fill" : amount < 5 ? "bi-exclamation-triangle-fill" : "bi-check-circle-fill";
                let msg = amount === 0 ? "Stok habis, butuh restok." : amount < 5 ? `Stok tersisa ${amount}, segera tambah stok.` : `Stok aman, tersedia ${amount} akun.`;
                if (prod === "ZOOM") {
                  const needs = [];
                  let hasZero = false;
                  for (const [k, l] of [
                    ["1_bulan", "1 Bulan"],
                    ["14_hari", "14 Hari"],
                  ]) {
                    if (zoomStock[k] < 5) needs.push(`${l} (${zoomStock[k]})`);
                    if (zoomStock[k] === 0) hasZero = true;
                  }
                  if (needs.length) {
                    cls = hasZero ? "danger" : "warning";
                    icon = hasZero ? "bi-exclamation-octagon-fill" : "bi-exclamation-triangle-fill";
                    msg = `Butuh stok variasi: ${needs.join(", ")}.`;
                  } else {
                    cls = "success";
                    icon = "bi-check-circle-fill";
                    msg = "Semua variasi Zoom memiliki stok aman.";
                  }
                }
                const colors = {
                  success: { bg: "rgba(34,197,94,.08)", bd: "rgba(34,197,94,.35)", tx: "#4ade80" },
                  warning: { bg: "rgba(245,158,11,.08)", bd: "rgba(245,158,11,.35)", tx: "#fbbf24" },
                  danger: { bg: "rgba(239,68,68,.09)", bd: "rgba(239,68,68,.4)", tx: "#f87171" },
                }[cls];
                return `
                <div class="d-flex gap-3 p-3 rounded-3 mb-2" style="background:${colors.bg};border:1px solid ${colors.bd};">
                  <i class="bi ${icon} fs-5" style="color:${colors.tx};"></i>
                  <div class="small">
                    <div class="fw-bold text-white">${esc(prod.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()))}</div>
                    <div class="text-secondary">${esc(msg)}</div>
                    ${
                      prod === "ZOOM"
                        ? `<div class="mt-2 pt-2 border-top border-secondary border-opacity-25 text-light" style="font-size:11.5px;">
                            <div>Stok 1 Bulan: <b>${zoomStock["1_bulan"]}</b></div>
                            <div>Stok 14 Hari: <b>${zoomStock["14_hari"]}</b></div>
                          </div>`
                        : ""
                    }
                  </div>
                </div>`;
              })
              .join("")}
          </div></div>
        </div>
      </div>
    </section>
  `;

  root.querySelector("[data-go-home]")?.addEventListener("click", () => ctx.navigate("dashboard"));
  document.getElementById("salesPeriodSel")?.addEventListener("change", (e) => {
    ctx.salesPeriod = e.target.value;
    window.KevPages.renderPenjualan(root, ctx);
  });

  if (typeof window.ApexCharts !== "undefined") {
    const chartEl = document.getElementById("bsSalesChart");
    if (chartEl) {
      if (ctx.salesChart) {
        try {
          ctx.salesChart.destroy();
        } catch {}
      }
      ctx.salesChart = new window.ApexCharts(chartEl, {
        series: [{ name: "Akun Terjual", data: products.map((p) => sales[p]) }],
        chart: { type: "line", height: 340, toolbar: { show: false }, background: "transparent" },
        stroke: { curve: "smooth", width: 4 },
        markers: { size: 6, strokeWidth: 3, hover: { size: 8 } },
        colors: ["#60a5fa"],
        dataLabels: { enabled: false },
        xaxis: {
          categories: ["Spotify", "Apple Music", "Gemini", "Zoom", "Adobe"],
          labels: { style: { colors: "#8fa5cf" } },
        },
        yaxis: {
          min: 0,
          forceNiceScale: true,
          labels: { style: { colors: "#8fa5cf" }, formatter: (v) => Math.round(v) },
        },
        grid: { borderColor: "rgba(148,163,184,.12)" },
        tooltip: { theme: "dark" },
      });
      ctx.salesChart.render();
    }
  }
};

window.KevPages.renderBin = function (root, ctx) {
  const { esc, renderNumberedPagination, toast } = window.Kev;
  const st = ctx.binState;
  const binList = ctx.binList || [];
  const q = st.search.trim().toLowerCase();
  const filtered = binList.filter((item) => {
    if (st.product) {
      const p = String(item.nama_akun || "").toUpperCase();
      if (st.product === "ZOOM" ? !p.startsWith("ZOOM") : p !== st.product) return false;
    }
    if (!q) return true;
    return `${item.nama_akun} ${item.username || ""}`.toLowerCase().includes(q);
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / st.perPage));
  st.page = Math.min(st.page, totalPages);
  const visible = filtered.slice((st.page - 1) * st.perPage, st.page * st.perPage);

  root.innerHTML = `
    <div class="pagetitle"><h1>Bin</h1><nav><ol class="breadcrumb"><li class="breadcrumb-item"><a href="javascript:void(0)" data-go-home>Admin</a></li><li class="breadcrumb-item active">Bin</li></ol></nav></div>
    <div class="d-flex gap-3 align-items-start p-3 rounded-3 mb-3 small" style="background:rgba(59,130,246,.08);border:1px solid rgba(96,165,250,.25);color:#a9c6f5;">
      <i class="bi bi-info-circle text-info fs-5"></i>
      <div>Akun Spotify, Apple Music, dan Zoom yang berstatus terjual selama 7 hari dipindahkan ke sini. Data di Bin akan dihapus permanen setelah 7 hari jika tidak dipulihkan.</div>
    </div>

    <section class="section">
      <div class="card"><div class="card-body p-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h5 class="card-title mb-0">Data Akun di Bin</h5>
          <div class="d-flex flex-wrap gap-2">
            <select id="binProdSel" class="form-select form-select-sm" style="width:auto;">
              <option value="">Semua jenis akun</option>
              <option value="SPOTIFY" ${st.product === "SPOTIFY" ? "selected" : ""}>Spotify</option>
              <option value="APPLE MUSIC" ${st.product === "APPLE MUSIC" ? "selected" : ""}>Apple Music</option>
              <option value="ZOOM" ${st.product === "ZOOM" ? "selected" : ""}>Zoom</option>
            </select>
            <select id="binPerPageSel" class="form-select form-select-sm" style="width:auto;">
              ${[5, 10, 25].map((n) => `<option value="${n}" ${st.perPage === n ? "selected" : ""}>${n} per page</option>`).join("")}
            </select>
            <input type="search" id="binSearchInp" class="form-control form-control-sm" style="width:200px;" placeholder="Cari akun..." value="${esc(st.search)}">
          </div>
        </div>

        ${
          visible.length
            ? `<div class="table-responsive"><table class="table table-borderless align-middle mb-0">
                <thead><tr><th>Jenis Akun</th><th>Username</th><th>Terjual Sejak</th><th>Masuk Bin</th><th>Dihapus Otomatis</th><th>Aksi</th></tr></thead>
                <tbody>
                  ${visible
                    .map((item) => {
                      const leftDays = Math.max(1, Math.ceil(Math.max(0, new Date(item.purge_at).getTime() - Date.now()) / 86400000));
                      return `<tr>
                        <td><strong>${esc(item.nama_akun)}</strong></td>
                        <td>${esc(item.username || "-")}</td>
                        <td>${esc(item.sold_at || "-")}</td>
                        <td>${esc(item.binned_at)}</td>
                        <td><span class="badge" style="background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.3);color:#fbbf24;"><i class="bi bi-clock me-1"></i>${leftDays} hari lagi</span></td>
                        <td><button type="button" class="btn btn-sm btn-outline-success bin-restore-btn" data-id="${item.id}"><i class="bi bi-arrow-counterclockwise me-1"></i>Pulihkan</button></td>
                      </tr>`;
                    })
                    .join("")}
                </tbody>
              </table></div><div id="binPagination"></div>`
            : `<div class="text-center py-5 text-secondary"><i class="bi bi-trash3 fs-1 text-info d-block mb-2"></i>Bin masih kosong.</div>`
        }
      </div></div>
    </section>
  `;

  root.querySelector("[data-go-home]")?.addEventListener("click", () => ctx.navigate("dashboard"));
  if (visible.length) {
    renderNumberedPagination(document.getElementById("binPagination"), st.page, totalPages, filtered.length, st.perPage, (p) => {
      st.page = p;
      window.KevPages.renderBin(root, ctx);
    });
  }
  document.getElementById("binProdSel")?.addEventListener("change", (e) => {
    st.product = e.target.value;
    st.page = 1;
    window.KevPages.renderBin(root, ctx);
  });
  document.getElementById("binPerPageSel")?.addEventListener("change", (e) => {
    st.perPage = Number(e.target.value);
    st.page = 1;
    window.KevPages.renderBin(root, ctx);
  });
  document.getElementById("binSearchInp")?.addEventListener("input", (e) => {
    st.search = e.target.value;
    st.page = 1;
    window.KevPages.renderBin(root, ctx);
  });
  root.querySelectorAll(".bin-restore-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Pulihkan akun ini dari Bin?")) return;
      try {
        const res = await window.Kev.invoke("store:restoreBin", Number(btn.getAttribute("data-id")));
        toast(res?.message || "Akun dipulihkan.");
        await ctx.reloadAll();
      } catch (err) {
        toast(err.message || "Gagal memulihkan.", "danger");
      }
    });
  });
};

window.KevPages.renderJenisAkun = function (root, ctx) {
  const { esc, toast } = window.Kev;
  const list = ctx.jenisList || [];

  root.innerHTML = `
    <div class="pagetitle">
      <h1>Tambahkan Jenis Akun</h1>
      <nav><ol class="breadcrumb"><li class="breadcrumb-item"><a href="javascript:void(0)" data-go-home>Admin</a></li><li class="breadcrumb-item active">Jenis Akun</li></ol></nav>
    </div>

    <section class="section">
      <div class="row g-4">
        <div class="col-lg-5">
          <div class="card"><div class="card-body p-4">
            <h5 class="card-title mb-3">Jenis Akun Baru</h5>
            <form id="jenisAkunForm">
              <div class="mb-3"><label class="form-label fw-semibold">Nama Jenis Akun</label><input type="text" id="jaNama" class="form-control" placeholder="Contoh: Canva" required></div>
              <div class="mb-3"><label class="form-label fw-semibold">Slug (opsional)</label><input type="text" id="jaSlug" class="form-control" placeholder="Otomatis: canva"></div>
              <div class="mb-3"><label class="form-label fw-semibold">Website Resmi (opsional)</label><input type="url" id="jaWebsite" class="form-control" placeholder="https://contoh.com"></div>
              <div class="mb-4">
                <label class="form-label fw-semibold">Status</label>
                <select id="jaStatus" class="form-select"><option value="aktif">Aktif</option><option value="nonaktif">Nonaktif</option></select>
              </div>
              <button class="btn btn-primary w-100" type="submit"><i class="bi bi-plus-circle me-1"></i> Tambahkan Jenis Akun</button>
            </form>
          </div></div>
        </div>

        <div class="col-lg-7">
          <div class="card"><div class="card-body p-4">
            <h5 class="card-title mb-3">Daftar Jenis Akun</h5>
            <div class="table-responsive">
              <table class="table table-borderless align-middle mb-0">
                <thead><tr><th>Nama</th><th>Slug</th><th>Status</th><th>Website</th><th class="text-center">Aksi</th></tr></thead>
                <tbody>
                  ${list
                    .map(
                      (j) => `
                    <tr>
                      <td class="fw-semibold text-white">${esc(j.nama_akun)}</td>
                      <td>${esc(j.slug)}</td>
                      <td><span class="${j.status === "aktif" ? "bg-border-success" : "badge bg-secondary"}">${esc(j.status)}</span></td>
                      <td>${j.website_resmi ? `<a href="${esc(j.website_resmi)}" target="_blank" rel="noreferrer">Buka</a>` : "-"}</td>
                      <td class="text-center">
                        <button type="button" class="btn-hapus ja-del-btn" data-id="${esc(j.id_jenis_akun ?? j.local_id ?? j.row_uid)}" data-name="${esc(j.nama_akun)}" title="Hapus"><i class="bi bi-trash3"></i></button>
                      </td>
                    </tr>`,
                    )
                    .join("")}
                  ${list.length === 0 ? `<tr><td colspan="5" class="text-center py-4 text-secondary">Belum ada data jenis akun.</td></tr>` : ""}
                </tbody>
              </table>
            </div>
          </div></div>
        </div>
      </div>
    </section>
  `;

  root.querySelector("[data-go-home]")?.addEventListener("click", () => ctx.navigate("dashboard"));
  document.getElementById("jenisAkunForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await window.Kev.invoke("store:createJenisAkun", {
        nama_akun: document.getElementById("jaNama").value,
        slug: document.getElementById("jaSlug").value,
        website_resmi: document.getElementById("jaWebsite").value || null,
        status: document.getElementById("jaStatus").value,
      });
      toast(res?.message || "Jenis akun ditambahkan.");
      await ctx.reloadAll();
    } catch (err) {
      toast(err.message || "Gagal menambah jenis akun.", "danger");
    }
  });
  root.querySelectorAll(".ja-del-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const nm = btn.getAttribute("data-name");
      if (!confirm(`Hapus jenis akun ${nm}? Data akun tidak ikut terhapus.`)) return;
      try {
        const res = await window.Kev.invoke("store:deleteJenisAkun", btn.getAttribute("data-id"));
        toast(res?.message || "Jenis akun dihapus.");
        await ctx.reloadAll();
      } catch (err) {
        toast(err.message || "Gagal menghapus jenis akun.", "danger");
      }
    });
  });
};

window.KevPages.renderAktivitas = function (root, ctx) {
  const { esc, adminBadgeClass, toast } = window.Kev;
  const st = ctx.actState;
  const activities = ctx.activities || [];
  const q = st.search.trim().toLowerCase();

  const filtered = activities.filter((a) => {
    const day = String(a.created_at || "").slice(0, 10);
    if (st.dateFrom && day && day < st.dateFrom) return false;
    if (st.dateTo && day && day > st.dateTo) return false;
    if (!q) return true;
    return `${a.action} ${a.nama_akun || a.akun_nama_snapshot || ""} ${a.akun_username || a.akun_username_snapshot || ""} ${a.akun_username_before || ""} ${a.akun_username_after || ""} ${a.changed_by_name || a.changed_by || ""}`
      .toLowerCase()
      .includes(q);
  });

  root.innerHTML = `
    <div class="pagetitle">
      <h1>Detail Akun</h1>
      <nav><ol class="breadcrumb"><li class="breadcrumb-item"><a href="javascript:void(0)" data-go-home>Home</a></li><li class="breadcrumb-item active">log aktivitas</li></ol></nav>
    </div>

    <section class="section">
      <div class="card"><div class="card-body p-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h5 class="card-title mb-0">Aktivitas Sistem</h5>
          <input type="search" id="actSearchInp" class="form-control form-control-sm" style="width:240px;" placeholder="Search..." value="${esc(st.search)}">
        </div>

        <div class="kelola-date-filter">
          <div><label>Dari tanggal</label><input type="date" id="actDateFrom" class="form-control form-control-sm" value="${esc(st.dateFrom)}"></div>
          <div><label>Sampai tanggal</label><input type="date" id="actDateTo" class="form-control form-control-sm" value="${esc(st.dateTo)}"></div>
          <button type="button" class="btn btn-sm btn-outline-primary kelola-filter-btn" id="actApplyBtn"><i class="bi bi-funnel"></i> Terapkan</button>
          <button type="button" class="btn btn-sm btn-outline-secondary kelola-filter-btn" id="actResetBtn"><i class="bi bi-arrow-counterclockwise"></i> Reset</button>
        </div>

        <div class="table-responsive">
          <table class="table table-borderless align-middle mb-0">
            <thead>
              <tr><th>Akun</th><th>Username</th><th>Perubahan Email</th><th>Action</th><th>By</th><th>Waktu</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              ${filtered
                .map((act) => {
                  const isEdit = /edit/i.test(String(act.action || ""));
                  const emailBefore = act.akun_username_before || (isEdit ? act.akun_username_snapshot : "") || "";
                  const emailAfter = act.akun_username_after || act.akun_username || "";
                  const by = act.changed_by_name || act.changed_by || "-";
                  return `<tr>
                    <td>${esc(act.nama_akun || act.akun_nama_snapshot || "Unknown")}</td>
                    <td class="text-break">${esc(act.akun_username || act.akun_username_snapshot || "-")}</td>
                    <td style="min-width:210px;">
                      ${
                        isEdit
                          ? `<div><span class="text-secondary fw-bold me-2" style="font-size:11px;">Sebelum</span><span class="text-break">${esc(emailBefore || "-")}</span></div>
                             <div><span class="text-secondary fw-bold me-2" style="font-size:11px;">Sesudah</span><span class="text-break">${esc(emailAfter || "-")}</span></div>`
                          : "-"
                      }
                    </td>
                    <td class="fw-semibold text-white">${esc(act.action)}</td>
                    <td><span class="badge border ${adminBadgeClass(by)}" style="min-width:84px;">${esc(by)}</span></td>
                    <td class="text-nowrap">${esc(act.created_at)}</td>
                    <td>
                      <div class="d-inline-flex gap-1">
                        <button type="button" class="btn btn-sm btn-outline-primary act-detail-btn" data-id="${act.id}"><i class="bi bi-eye me-1"></i> Detail</button>
                        <button type="button" class="btn btn-sm btn-outline-danger act-del-btn" data-id="${act.id}"><i class="bi bi-trash3 me-1"></i> Hapus</button>
                      </div>
                    </td>
                  </tr>`;
                })
                .join("")}
              ${filtered.length === 0 ? `<tr><td colspan="7" class="text-center py-5 text-secondary">Belum ada log aktivitas tersimpan.</td></tr>` : ""}
            </tbody>
          </table>
        </div>
      </div></div>
    </section>
  `;

  root.querySelector("[data-go-home]")?.addEventListener("click", () => ctx.navigate("dashboard"));
  document.getElementById("actDateFrom")?.addEventListener("change", (e) => {
    st.dateFrom = e.target.value;
    window.KevPages.renderAktivitas(root, ctx);
  });
  document.getElementById("actDateTo")?.addEventListener("change", (e) => {
    st.dateTo = e.target.value;
    window.KevPages.renderAktivitas(root, ctx);
  });
  document.getElementById("actApplyBtn")?.addEventListener("click", () => ctx.reloadAll());
  document.getElementById("actResetBtn")?.addEventListener("click", () => {
    st.dateFrom = "";
    st.dateTo = "";
    st.search = "";
    window.KevPages.renderAktivitas(root, ctx);
  });
  const sInp = document.getElementById("actSearchInp");
  sInp?.addEventListener("input", () => {
    st.search = sInp.value;
    window.KevPages.renderAktivitas(root, ctx);
    const nextInp = document.getElementById("actSearchInp");
    if (nextInp) {
      nextInp.focus();
      nextInp.setSelectionRange(nextInp.value.length, nextInp.value.length);
    }
  });
  root.querySelectorAll(".act-detail-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.getAttribute("data-id"));
      const found = activities.find((a) => Number(a.id) === id);
      if (found) window.KevPages.renderDetailActivity(root, ctx, found);
    });
  });
  root.querySelectorAll(".act-del-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Apakah Anda yakin ingin menghapus log aktivitas ini?")) return;
      const id = Number(btn.getAttribute("data-id"));
      try {
        const res = await window.Kev.invoke("store:deleteActivity", id);
        ctx.activities = activities.filter((a) => Number(a.id) !== id);
        toast(res?.message || "Log aktivitas dihapus.");
        window.KevPages.renderAktivitas(root, ctx);
      } catch (err) {
        toast(err.message || "Gagal menghapus log aktivitas.", "danger");
      }
    });
  });
};

window.KevPages.renderDetailActivity = function (root, ctx, act) {
  const { esc, formatShortDate, formatDateTimeWib } = window.Kev;
  const parseSnap = (raw) => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  };
  const fmt = (v) => (v === null || v === undefined || v === "" ? "-" : String(v));
  const actionStr = String(act.action || "");
  const isHapus = /hapus/i.test(actionStr);
  const isEdit = /edit/i.test(actionStr);
  const linkedAcc = act.akun_id ? (ctx.accounts || []).find((a) => Number(a.id_akun) === Number(act.akun_id)) : null;
  const beforeData = parseSnap(act.akun_before_snapshot);
  const afterData = parseSnap(act.akun_after_snapshot) || linkedAcc || null;

  const fieldDefs = [
    ["nama_akun", "Nama Akun"],
    ["durasi_zoom", "Variasi Zoom"],
    ["kategori", "Kategori"],
    ["status", "Status"],
    ["username", "Username"],
    ["password", "Password"],
    ["two_fa", "2FA"],
    ["website", "Website / Akses"],
    ["password_akses", "Password Akses"],
    ["note", "Note"],
    ["max_user", "Max User"],
    ["expired_password", "Expired Password"],
  ];
  const changes = [];
  if (beforeData || afterData) {
    for (const [k, label] of fieldDefs) {
      let bv = beforeData ? beforeData[k] : undefined;
      let av = afterData ? afterData[k] : undefined;
      if (k === "username") {
        if (!bv && act.akun_username_before) bv = act.akun_username_before;
        if (!av && (act.akun_username_after || act.akun_username)) av = act.akun_username_after || act.akun_username;
      }
      if (bv === undefined && av === undefined) continue;
      changes.push({ label, before: bv, after: av, changed: beforeData !== null && afterData !== null && fmt(bv) !== fmt(av) });
    }
  } else if (act.akun_username_before || act.akun_username_after || act.akun_username_snapshot) {
    const b = act.akun_username_before || act.akun_username_snapshot || "";
    const a = act.akun_username_after || act.akun_username || "";
    if (b || a) changes.push({ label: "Username", before: b, after: a, changed: fmt(b) !== fmt(a) });
  }

  let bodyHtml = `<div class="alert alert-info">Detail perubahan belum tersedia untuk log ini.</div>`;
  if (isHapus && beforeData) {
    const prodU = String(beforeData.nama_akun || "").toUpperCase();
    bodyHtml = `
      <div class="row g-4">
        <div class="col-lg-8"><div class="card"><div class="card-body p-4">
          <div class="d-flex align-items-center gap-3 mb-4">
            <div class="card-icon d-flex align-items-center justify-content-center" style="width:60px;height:60px;border-radius:18px!important;background:rgba(239,68,68,.15);color:#f87171;"><i class="bi bi-person-x-fill fs-4"></i></div>
            <div><h4 class="text-white fw-bold mb-1">${esc(beforeData.nama_akun || "-")}</h4><span class="bg-border-danger"><i class="bi bi-trash3-fill me-1"></i>Telah Dihapus</span></div>
          </div>
          ${[
            ["Username", beforeData.username],
            ["Password", beforeData.password],
            ...(prodU === "GEMINI" && beforeData.two_fa ? [["2FA", beforeData.two_fa]] : []),
            ...(prodU === "ADOBE" ? [["Password Akses", beforeData.password_akses]] : []),
            [prodU === "ADOBE" ? "Akses" : "Website", beforeData.website],
            ["Note", beforeData.note || "Tidak ada note"],
          ]
            .map(([lbl, val]) => `<div class="mb-2"><label class="form-label small text-secondary">${esc(lbl)}</label><div class="p-2 px-3 rounded-3 text-white text-break" style="background:#081223;border:1px solid rgba(255,255,255,.06);">${esc(fmt(val))}</div></div>`)
            .join("")}
        </div></div></div>
        <div class="col-lg-4"><div class="card"><div class="card-body p-4">
          <h5 class="card-title mb-3"><i class="bi bi-info-circle-fill text-info me-2"></i>Informasi Tambahan</h5>
          ${[
            ["Kategori", beforeData.kategori],
            ["Status", beforeData.status],
            ["Max User", beforeData.max_user ?? 0],
            ["Expired Password", formatShortDate(beforeData.expired_password)],
            ["Created By", beforeData.created_by],
            ["Last Edited By", beforeData.last_edited_by],
            ["Last Edited At", formatDateTimeWib(beforeData.last_edited_at)],
          ]
            .map(([lbl, val]) => `<div class="mb-2"><label class="form-label small text-secondary">${esc(lbl)}</label><div class="p-2 px-3 rounded-3 text-white" style="background:#081223;border:1px solid rgba(255,255,255,.06);">${esc(fmt(val))}</div></div>`)
            .join("")}
        </div></div></div>
      </div>`;
  } else if (isEdit && changes.length) {
    bodyHtml = `
      <div class="card"><div class="card-body p-4">
        <h5 class="card-title mb-3"><i class="bi bi-arrow-left-right text-info me-2"></i>Detail Perubahan</h5>
        ${changes
          .map(
            (c) => `
          <div class="rounded-3 mb-3 overflow-hidden" style="border:1px solid ${c.changed ? "rgba(251,191,36,.35)" : "rgba(148,163,184,.14)"};opacity:${c.changed ? "1" : ".68"};background:rgba(15,23,42,.35);">
            <div class="px-3 py-2 fw-bold small" style="background:${c.changed ? "rgba(251,191,36,.12)" : "rgba(59,130,246,.1)"};color:${c.changed ? "#fbbf24" : "#60a5fa"};">
              ${esc(c.label)} ${c.changed ? `<span class="badge bg-warning text-dark ms-2">Diubah</span>` : ""}
            </div>
            <div class="row g-0">
              <div class="col-md-6 p-3 border-end border-secondary border-opacity-25">
                <div class="small fw-bold text-danger mb-1"><i class="bi bi-x-circle-fill me-1"></i>Sebelumnya</div>
                <div class="small text-white text-break" style="white-space:pre-wrap;">${esc(fmt(c.before))}</div>
              </div>
              <div class="col-md-6 p-3">
                <div class="small fw-bold text-success mb-1"><i class="bi bi-check-circle-fill me-1"></i>Sesudahnya</div>
                <div class="small text-white text-break" style="white-space:pre-wrap;">${esc(fmt(c.after))}</div>
              </div>
            </div>
          </div>`,
          )
          .join("")}
      </div></div>`;
  } else if (changes.length) {
    bodyHtml = `
      <div class="card"><div class="card-body p-4">
        <h5 class="card-title mb-3">Detail Perubahan</h5>
        <div class="table-responsive"><table class="table table-borderless">
          <thead><tr><th>Field</th><th>Sebelumnya</th><th>Sekarang</th></tr></thead>
          <tbody>${changes.map((c) => `<tr><td class="fw-semibold">${esc(c.label)}</td><td>${esc(fmt(c.before))}</td><td>${esc(fmt(c.after))}</td></tr>`).join("")}</tbody>
        </table></div>
      </div></div>`;
  }

  root.innerHTML = `
    <div class="pagetitle">
      <h1>Detail Aktivitas</h1>
      <nav><ol class="breadcrumb"><li class="breadcrumb-item"><a href="javascript:void(0)" data-back>Home</a></li><li class="breadcrumb-item"><a href="javascript:void(0)" data-back>Log Aktivitas</a></li><li class="breadcrumb-item active">Detail</li></ol></nav>
    </div>
    <section class="section">
      <div class="card mb-4"><div class="card-body p-4">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <h5 class="card-title mb-0">${isHapus ? "Data Akun Yang Dihapus" : isEdit ? "Perubahan Akun" : "Detail Aktivitas"}</h5>
          <button type="button" class="btn btn-primary rounded-3" data-back><i class="bi bi-arrow-left me-1"></i> Kembali</button>
        </div>
        <div class="row g-3">
          ${[
            ["Akun", act.nama_akun || act.akun_nama_snapshot || "-"],
            ["Action", act.action || "-"],
            ["By", act.changed_by_name || act.changed_by || "-"],
            ["Waktu", act.created_at || "-"],
          ]
            .map(([lbl, val]) => `<div class="col-sm-6 col-lg-3"><div class="p-3 rounded-3" style="border:1px solid rgba(148,163,184,.22);background:rgba(15,23,42,.35);"><div class="small fw-bold text-secondary mb-1">${esc(lbl)}</div><div class="fw-semibold text-white text-break">${esc(val)}</div></div></div>`)
            .join("")}
        </div>
      </div></div>
      ${bodyHtml}
    </section>
  `;
  root.querySelectorAll("[data-back]").forEach((b) => b.addEventListener("click", () => window.KevPages.renderAktivitas(root, ctx)));
};

window.KevPages.renderKepegawaian = function (root, ctx) {
  const { esc, toast } = window.Kev;
  const kep = ctx.kepegawaian || { pegawai: [], absensi: [] };
  const bulan = ctx.bulan;
  const [yStr, mStr] = bulan.split("-");
  const daysCount = new Date(Number(yStr), Number(mStr), 0).getDate();
  const days = Array.from({ length: daysCount }, (_, i) => i + 1);
  const absMap = new Map();
  for (const ab of kep.absensi || []) {
    absMap.set(`${ab.id_user}|${ab.tanggal}`, ab.status);
  }

  root.innerHTML = `
    <div class="pagetitle">
      <h1>Data Kepegawaian</h1>
      <nav><ol class="breadcrumb"><li class="breadcrumb-item"><a href="javascript:void(0)" data-go-home>Admin</a></li><li class="breadcrumb-item active">Kepegawaian</li></ol></nav>
    </div>

    <section class="section">
      <div class="card mb-4"><div class="card-body p-4">
        <div class="d-flex flex-wrap align-items-end gap-3">
          <div><label class="form-label fw-bold text-info small">Pilih Bulan</label><input type="month" id="kepBulanInp" class="form-control" value="${esc(bulan)}"></div>
          <button type="button" class="btn btn-primary" id="kepShowBtn"><i class="bi bi-funnel me-1"></i> Tampilkan</button>
          <button type="button" class="btn btn-success" id="kepExportBtn"><i class="bi bi-file-earmark-spreadsheet me-1"></i> Export Excel</button>
        </div>
      </div></div>

      <div class="card"><div class="card-body p-4">
        <div class="d-flex justify-content-between align-items-center mb-3">
          <h5 class="card-title mb-0">Absensi Bulan ${esc(bulan)}</h5>
          <div class="d-flex gap-2 small">
            <span class="badge bg-success bg-opacity-25 text-success">H = Hadir</span>
            <span class="badge bg-warning bg-opacity-25 text-warning">I = Izin</span>
            <span class="badge bg-info bg-opacity-25 text-info">S = Sakit</span>
            <span class="badge bg-danger bg-opacity-25 text-danger">A = Alfa</span>
          </div>
        </div>
        <div class="table-responsive">
          <table class="table table-bordered align-middle mb-0" style="min-width:max-content;">
            <thead>
              <tr>
                <th style="min-width:210px;">Pegawai</th>
                ${days.map((d) => `<th class="text-center" style="min-width:60px;">${d}</th>`).join("")}
                <th class="text-center">Total Hadir</th>
              </tr>
            </thead>
            <tbody>
              ${(kep.pegawai || [])
                .map((peg) => {
                  let totalH = 0;
                  const cells = days
                    .map((d) => {
                      const tgl = `${bulan}-${String(d).padStart(2, "0")}`;
                      const cur = absMap.get(`${peg.id_user}|${tgl}`) || "H";
                      if (cur === "H") totalH += 1;
                      return `<td class="p-1 text-center">
                        <select class="form-select form-select-sm kep-att-sel" data-uid="${peg.id_user}" data-tgl="${tgl}" style="min-width:56px;">
                          <option value="H" ${cur === "H" ? "selected" : ""}>H</option>
                          <option value="I" ${cur === "I" ? "selected" : ""}>I</option>
                          <option value="S" ${cur === "S" ? "selected" : ""}>S</option>
                          <option value="A" ${cur === "A" ? "selected" : ""}>A</option>
                        </select>
                      </td>`;
                    })
                    .join("");
                  return `<tr>
                    <td><div class="fw-bold text-white">${esc(peg.nama_user)}</div><div class="small text-info">${esc(peg.username)}</div></td>
                    ${cells}
                    <td class="text-center fw-bold text-success">${totalH}</td>
                  </tr>`;
                })
                .join("")}
              ${(kep.pegawai || []).length === 0 ? `<tr><td colspan="${days.length + 2}" class="text-center py-4 text-secondary">Belum ada data pegawai.</td></tr>` : ""}
            </tbody>
          </table>
        </div>
      </div></div>
    </section>
  `;

  root.querySelector("[data-go-home]")?.addEventListener("click", () => ctx.navigate("dashboard"));
  document.getElementById("kepBulanInp")?.addEventListener("change", (e) => {
    ctx.bulan = e.target.value;
    ctx.reloadAll();
  });
  document.getElementById("kepShowBtn")?.addEventListener("click", () => ctx.reloadAll());
  document.getElementById("kepExportBtn")?.addEventListener("click", () => {
    const pegMap = new Map((kep.pegawai || []).map((p) => [p.id_user, p]));
    const lines = ["Pegawai,Username,Tanggal,Status"];
    for (const ab of kep.absensi || []) {
      const p = pegMap.get(ab.id_user);
      lines.push(`"${p?.nama_user || ""}","${p?.username || ""}","${ab.tanggal}","${ab.status}"`);
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `absensi-${bulan}.csv`;
    a.click();
  });
  root.querySelectorAll(".kep-att-sel").forEach((sel) => {
    sel.addEventListener("change", async () => {
      try {
        await window.Kev.invoke("store:saveAbsensi", {
          id_user: Number(sel.getAttribute("data-uid")),
          tanggal: sel.getAttribute("data-tgl"),
          status: sel.value,
        });
        toast("Absensi disimpan.");
        await ctx.reloadAll();
      } catch (err) {
        toast(err.message || "Gagal menyimpan absensi.", "danger");
      }
    });
  });
};

window.KevPages.renderProfile = function (root, ctx) {
  const { esc } = window.Kev;
  const user = ctx.user || {};
  const initial = String(user.username || user.nama_user || "A").slice(0, 1).toUpperCase();

  root.innerHTML = `
    <div class="pagetitle">
      <h1>Profile</h1>
      <nav><ol class="breadcrumb"><li class="breadcrumb-item"><a href="javascript:void(0)" data-go-home>Home</a></li><li class="breadcrumb-item active">Profile</li></ol></nav>
    </div>

    <section class="section">
      <div class="row g-4">
        <div class="col-lg-4">
          <div class="card overflow-hidden">
            <div class="p-4 text-center" style="background:linear-gradient(135deg,#0f172a,#1e3a8a);border-bottom:1px solid rgba(255,255,255,.06);">
              <div class="mx-auto d-grid fw-bold fs-2 text-white" style="width:88px;height:88px;border-radius:50%;place-items:center;background:linear-gradient(135deg,#2563eb,#60a5fa);box-shadow:0 10px 25px rgba(37,99,235,.35);">
                ${esc(initial)}
              </div>
              <div class="fs-5 fw-bold text-white mt-3">${esc(user.username || user.nama_user || "Admin")}</div>
              <div class="small text-info text-uppercase">${esc(user.tipe_user || "admin")}</div>
            </div>
            <div class="p-4">
              <div class="mb-3"><div class="small text-secondary">Username</div><div class="fw-semibold text-white">${esc(user.username || "-")}</div></div>
              <div><div class="small text-secondary">Nama User</div><div class="fw-semibold text-white">${esc(user.nama_user || "-")}</div></div>
            </div>
          </div>
        </div>
        <div class="col-lg-8">
          <div class="card"><div class="card-body p-4">
            <h5 class="card-title text-info mb-3">Informasi Akun &amp; Aplikasi Desktop</h5>
            <div class="row g-3 small">
              <div class="col-md-6"><div class="p-3 rounded-3" style="background:#081223;border:1px solid rgba(255,255,255,.06);"><div class="text-secondary">Role / Tipe User</div><div class="fw-bold text-white mt-1 text-uppercase">${esc(user.tipe_user || "admin")}</div></div></div>
              <div class="col-md-6"><div class="p-3 rounded-3" style="background:#081223;border:1px solid rgba(255,255,255,.06);"><div class="text-secondary">No WhatsApp</div><div class="fw-bold text-white mt-1">${esc(user.no_wa || "-")}</div></div></div>
            </div>
          </div></div>
        </div>
      </div>
    </section>
  `;
  root.querySelector("[data-go-home]")?.addEventListener("click", () => ctx.navigate("dashboard"));
};
