window.Kev = (() => {
  const invoke = async (channel, ...args) => {
    if (!window.kevstoreDesktop || typeof window.kevstoreDesktop.invoke !== "function") {
      throw new Error("Desktop IPC bridge tidak tersedia.");
    }
    const res = await window.kevstoreDesktop.invoke(channel, ...args);
    if (res && res.status === "error") {
      const err = new Error(res.message || "Permintaan gagal");
      err.status = res.errorStatus || 500;
      throw err;
    }
    return res;
  };

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function normStatus(s) {
    return String(s || "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
  }

  const KATEGORI_LABELS = {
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

  const STATUS_LABELS = {
    aktif: "Aktif",
    terjual: "Terjual",
    verif: "Verif",
    deactived: "Akun Bermasalah",
    ban: "Ban",
    tidak_preimum: "Tidak Premium",
    lainnya: "Lainnya",
  };

  function accountKey(acc) {
    return String(acc.id_akun ?? acc.local_id ?? acc.row_uid ?? acc.username ?? "");
  }

  function accountLimit(namaAkun, kategori) {
    const p = String(namaAkun || "").trim().toUpperCase();
    if (p === "ADOBE") return 2;
    if (["SPOTIFY", "APPLE MUSIC", "GEMINI"].includes(p) || /^ZOOM(?:\s|$)/.test(p)) return 1;
    return String(kategori || "").toLowerCase() === "private" ? 1 : 4;
  }

  function zoomDurationValue(acc) {
    const name = String(acc.nama_akun || "").trim().toUpperCase();
    if (!/^ZOOM(?:\s|$)/.test(name)) return "";
    return acc.durasi_zoom || (name === "ZOOM 14 HARI" ? "14_hari" : name === "ZOOM 1 BULAN" ? "1_bulan" : "");
  }

  function zoomDurationLabel(acc) {
    const dur = zoomDurationValue(acc);
    if (dur === "14_hari") return "14 Hari";
    if (dur === "1_bulan") return "1 Bulan";
    return "";
  }

  function formatExpiredDmy(val) {
    if (!val) return "-";
    return String(val).replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3-$2-$1");
  }

  function formatShortDate(dateStr) {
    if (!dateStr) return "-";
    const s = String(dateStr);
    const d = new Date(s.includes("T") ? s : `${s}T00:00:00`);
    if (Number.isNaN(d.getTime())) return s;
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }

  function formatDateTimeWib(dtStr) {
    if (!dtStr) return "-";
    const s = String(dtStr);
    const d = new Date(s.replace(" ", "T"));
    if (Number.isNaN(d.getTime())) return s;
    const datePart = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    const timePart = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
    return `${datePart} ${timePart} WIB`;
  }

  function toast(message, type = "success") {
    const area = document.getElementById("toastArea");
    if (!area) return;
    const cls = type === "danger" || type === "error" ? "alert-danger" : "alert-success";
    const title = type === "danger" || type === "error" ? "Error!" : "Sukses!";
    const el = document.createElement("div");
    el.className = `alert ${cls} alert-dismissible fade show shadow`;
    el.style.marginTop = "0";
    el.innerHTML = `<div><strong>${title}</strong> ${esc(message)}</div><button type="button" class="btn-close" data-bs-dismiss="alert"></button>`;
    area.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  function renderNumberedPagination(container, currentPage, totalPages, totalItems, perPage, onPage) {
    if (!container) return;
    const startIdx = totalItems === 0 ? 0 : (currentPage - 1) * perPage + 1;
    const endIdx = totalItems === 0 ? 0 : Math.min(currentPage * perPage, totalItems);
    const maxButtons = 5;
    let startPage = Math.max(1, currentPage - 2);
    const endPage = Math.min(totalPages, startPage + maxButtons - 1);
    if (endPage - startPage + 1 < maxButtons) {
      startPage = Math.max(1, endPage - maxButtons + 1);
    }
    const pages = [];
    for (let p = startPage; p <= endPage; p += 1) pages.push(p);

    container.innerHTML = `
      <div class="dashboard-table-bottom">
        <div class="datatable-info">Menampilkan ${startIdx} sampai ${endIdx} dari ${totalItems} entri</div>
        <nav class="datatable-pagination">
          <ul class="datatable-pagination-list">
            <li class="datatable-pagination-list-item ${currentPage <= 1 ? "datatable-disabled" : ""}">
              <button type="button" data-pg="prev" ${currentPage <= 1 ? "disabled" : ""}>&lsaquo;</button>
            </li>
            ${pages
              .map(
                (p) =>
                  `<li class="datatable-pagination-list-item ${p === currentPage ? "datatable-active" : ""}">
                    <button type="button" data-pg="${p}">${p}</button>
                  </li>`,
              )
              .join("")}
            <li class="datatable-pagination-list-item ${currentPage >= totalPages ? "datatable-disabled" : ""}">
              <button type="button" data-pg="next" ${currentPage >= totalPages ? "disabled" : ""}>&rsaquo;</button>
            </li>
          </ul>
        </nav>
      </div>
    `;
    container.querySelectorAll("[data-pg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-pg");
        if (val === "prev") onPage(Math.max(1, currentPage - 1));
        else if (val === "next") onPage(Math.min(totalPages, currentPage + 1));
        else onPage(Number(val));
      });
    });
  }

  function adminBadgeClass(name) {
    const n = String(name || "").trim().toLowerCase().replace(/\s+/g, " ");
    if (n === "admin utama") return "border-primary text-info";
    if (["admin 1", "admin1", "admin_1"].includes(n)) return "border-success text-success";
    if (["admin 2", "admin2", "admin_2"].includes(n)) return "border-warning text-warning";
    if (["admin 3", "admin3", "admin_3"].includes(n)) return "border-danger text-danger";
    return "border-secondary text-light";
  }

  function buildDashboardCopyText(acc) {
    const rawName = String(acc.nama_akun || "").trim().toUpperCase();
    const product = /^ZOOM(?:\s|$)/.test(rawName) ? "ZOOM" : rawName;
    const twoFa = String(acc.two_fa || "").trim();
    const uname = acc.username || "";
    const pass = acc.password || "";
    if (product === "GEMINI" && twoFa === "") {
      throw new Error("Data 2FA Gemini masih kosong. Isi 2FA terlebih dahulu.");
    }
    if (product === "GEMINI") return twoFa;
    if (product === "SPOTIFY") {
      return `Username : ${uname}\nPassword : ${pass}\nDi ketik ulang ka jangan di salin\n❗️Dilarang ganti username & email\n❗️Melanggar peraturan diatas nogaransi\n❗️Disarankan 1-2 device saja loginya\n❗️Garansi 25 hari selama durasi\n❗️Tidak boleh mengganti nama/foto profile selama berlangganan (rawan terdeteksi sistem)\n\nTIPS:\nsebelum login disarankan Clear Data dulu untuk pengguna android dan Install ulang app spotify untuk pengguna iOS, agar terhindari dari incorrect password padahal sudah benar`;
    }
    if (product === "APPLE MUSIC") return `Username : ${uname}\nPassword : ${pass}`;
    if (product === "ZOOM") {
      return `Mohon dibaca\nUsername : ${uname}\nPassword : ${pass}\nBuka zoom.com.\nPilih Sign In with Email.\nWAJIB: Ketik ulang email dan password secara manual. Jangan menggunakan copy-paste.\nJika muncul permintaan verifikasi, silakan klik Skip saja.`;
    }
    if (product === "ADOBE") {
      return `Mohon untuk dibaca\nUsername : ${uname}\nPassword : ${pass}\n1. Buka Adobe.com.\n2. Pilih Sign In.\n3. Masukkan email yang telah diberikan, lalu klik Continue.\n4. Masukkan password akun.\n5. WAJIB: Ketik ulang email dan password secara manual. Jangan menggunakan copy-paste.`;
    }
    return `Username: ${uname}\nPassword: ${pass}`;
  }

  return {
    invoke,
    esc,
    normStatus,
    KATEGORI_LABELS,
    STATUS_LABELS,
    accountKey,
    accountLimit,
    zoomDurationValue,
    zoomDurationLabel,
    formatExpiredDmy,
    formatShortDate,
    formatDateTimeWib,
    toast,
    renderNumberedPagination,
    adminBadgeClass,
    buildDashboardCopyText,
  };
})();
