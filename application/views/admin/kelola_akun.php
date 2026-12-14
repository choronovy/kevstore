<style>
  .btn-hapus {
    background: rgba(239, 68, 68, .10);
    color: #f87171 !important;
    border: 1px solid rgba(239, 68, 68, .35);
    width: 34px;
    height: 34px;
    border-radius: 10px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    text-decoration: none;
    transition: .2s;
  }

  .btn-hapus:hover {
    background: #ef4444;
    color: #fff !important;
  }

  #tableAkun .bg-border-success {
    background-color: rgba(34, 197, 94, .12) !important;
    color: #4ade80 !important;
    border: 1px solid #22c55e !important;
    padding: 4px 10px !important;
    border-radius: 8px !important;
    font-size: 11px !important;
    font-weight: 600 !important;
    display: inline-block !important;
  }

  #tableAkun .bg-border-danger {
    background-color: rgba(239, 68, 68, .12) !important;
    color: #f87171 !important;
    border: 1px solid #ef4444 !important;
    padding: 4px 10px !important;
    border-radius: 8px !important;
    font-size: 11px !important;
    font-weight: 600 !important;
    display: inline-block !important;
  }

  #tableAkun .badge-private {
    background-color: rgba(59, 130, 246, .12) !important;
    color: #60a5fa !important;
    border: 1px solid #3b82f6 !important;
    padding: 4px 10px !important;
    border-radius: 8px !important;
    font-size: 11px !important;
    font-weight: 600 !important;
    display: inline-block !important;
  }

  #tableAkun .badge-sharing {
    background-color: rgba(234, 179, 8, .12) !important;
    color: #facc15 !important;
    border: 1px solid #eab308 !important;
    padding: 4px 10px !important;
    border-radius: 8px !important;
    font-size: 11px !important;
    font-weight: 600 !important;
    display: inline-block !important;
  }

  .btn-tambah {
    background: linear-gradient(135deg, #2563eb, #3b82f6);
    border: none;
    color: #fff !important;
    padding: 10px 16px;
    border-radius: 12px;
    font-size: 14px;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    transition: .2s;
  }

  .btn-tambah:disabled {
    opacity: .55;
    cursor: not-allowed;
  }

  .bulk-check {
    width: 18px;
    height: 18px;
    appearance: none;
    -webkit-appearance: none;
    background: #081225;
    border: 1px solid #16366f;
    border-radius: 5px;
    cursor: pointer;
    display: inline-grid;
    place-content: center;
    transition: .15s;
    vertical-align: middle;
  }

  .bulk-check::after {
    content: "";
    width: 5px;
    height: 9px;
    border: solid #fff;
    border-width: 0 2px 2px 0;
    opacity: 0;
    transform: rotate(45deg) scale(.8);
    transition: .15s;
  }

  .bulk-check:checked {
    background: #2563eb;
    border-color: #60a5fa;
  }

  .bulk-check:checked::after {
    opacity: 1;
    transform: rotate(45deg) scale(1);
  }

  .bulk-check:indeterminate {
    background: #2563eb;
    border-color: #60a5fa;
  }

  .bulk-check:indeterminate::after {
    width: 9px;
    height: 2px;
    border: 0;
    background: #fff;
    opacity: 1;
    transform: none;
  }

  #tableAkun th:first-child,
  #tableAkun td:first-child {
    width: 44px;
    text-align: center;
  }

  #tableAkun {
    table-layout: fixed;
    min-width: 980px;
  }

  #tableAkun th:nth-child(2),
  #tableAkun td:nth-child(2) {
    width: 96px;
  }

  #tableAkun th:nth-child(3),
  #tableAkun td:nth-child(3) {
    width: 280px;
    max-width: 280px;
  }

  #tableAkun th:nth-child(4),
  #tableAkun td:nth-child(4) {
    width: 150px;
  }

  #tableAkun th:nth-child(5),
  #tableAkun td:nth-child(5),
  #tableAkun th:nth-child(6),
  #tableAkun td:nth-child(6) {
    width: 125px;
  }

  #tableAkun th:nth-child(7),
  #tableAkun td:nth-child(7) {
    width: 130px;
  }

  #tableAkun th:nth-child(8),
  #tableAkun td:nth-child(8) {
    width: 150px;
  }

  .username-cell {
    max-width: 280px;
    white-space: normal;
    overflow-wrap: anywhere;
    word-break: break-word;
    line-height: 1.35;
  }

  .bulk-edit-row {
    background: rgba(15, 23, 42, .55);
    border: 1px solid rgba(148, 163, 184, .22);
    border-radius: 14px;
    padding: 18px;
    margin-bottom: 16px;
  }

  .bulk-edit-row-title {
    color: #fff;
    font-weight: 700;
    margin-bottom: 14px;
  }

  #bulkEditModal .modal-dialog {
    max-height: calc(100vh - 32px);
  }

  #bulkEditModal .modal-content {
    max-height: calc(100vh - 32px);
    overflow: hidden;
  }

  #bulkEditModal .modal-body {
    overflow-y: auto;
    max-height: calc(100vh - 210px);
    scrollbar-width: none;
    -ms-overflow-style: none;
  }

  #bulkEditModal .modal-body::-webkit-scrollbar {
    width: 0;
    height: 0;
    display: none;
  }

  .btn-edit {
    background: rgba(234, 179, 8, .10);
    color: #facc15 !important;
    border: 1px solid rgba(234, 179, 8, .35);
    width: 34px;
    height: 34px;
    border-radius: 10px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .btn-detail {
    background: rgba(59, 130, 246, .10);
    color: #60a5fa !important;
    border: 1px solid rgba(59, 130, 246, .35);
    width: 34px;
    height: 34px;
    border-radius: 10px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    text-decoration: none;
  }

  .kelola-date-filter {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: 12px;
    margin: 14px 0 16px;
  }

  .kelola-date-filter .form-label {
    color: #ffffff;
    font-size: 13px;
    font-weight: 700;
    margin-bottom: 6px;
  }

  .kelola-date-filter .form-control {
    min-width: 180px;
    background: #081225 !important;
    color: #ffffff !important;
    border: 1px solid #16366f !important;
    border-radius: 7px !important;
  }

  .kelola-filter-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    min-height: 30px;
    padding: 4px 10px !important;
    border-radius: 8px !important;
    background: rgba(15, 23, 42, .35) !important;
    font-size: 12px !important;
    font-weight: 700 !important;
    line-height: 1.2;
    text-decoration: none !important;
    white-space: nowrap;
  }

  .kelola-filter-blue {
    color: #60a5fa !important;
    border: 1.5px solid #3b82f6 !important;
  }

  .kelola-filter-muted {
    color: #cbd5e1 !important;
    border: 1.5px solid #64748b !important;
  }

  .kelola-filter-btn:hover {
    background: rgba(30, 41, 59, .85) !important;
  }

  .password-text {
    color: #67e8f9;
    font-weight: 600;
  }

  .kelola-layout-row > .col-xxl-3 { display: none; }
  .kelola-metric-grid { display:grid; grid-template-columns:repeat(15,minmax(0,1fr)); gap:16px; margin-bottom:20px; }
  .kelola-metric-link { text-decoration:none!important; min-width:0; }
  .kelola-metric-link.summary { grid-column:span 5; }
  .kelola-metric-link.product { grid-column:span 3; }
  .kelola-metric-card { height:156px; min-height:156px; margin:0!important; transition:.2s; }
  .kelola-metric-card:hover { transform:translateY(-3px); border-color:rgba(96,165,250,.38)!important; }
  .kelola-metric-card .card-body { height:100%; display:grid; grid-template-rows:max-content max-content; align-content:center; gap:16px; padding:18px 20px!important; }
  .kelola-metric-title { margin:0!important; color:#fff; font-size:14px; line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .kelola-metric-title span { color:#94a3b8!important; font-size:12px; font-weight:500; }
  .kelola-metric-content { display:grid!important; grid-template-columns:56px minmax(0,1fr); gap:12px; align-items:center!important; }
  .kelola-metric-icon { position:relative; width:56px; height:56px; display:grid; place-items:center; border-radius:16px; font-size:28px; }
  .kelola-metric-copy { min-width:0; }
  .kelola-metric-copy h6 { color:#fff!important; font-size:26px!important; line-height:1; margin:0 0 5px!important; font-weight:800; }
  .kelola-metric-copy span { font-size:11px; line-height:1.35; }
  .kelola-metric-copy .metric-note { color:#94a3b8!important; margin-left:7px; }
  .kelola-metric-link.product .kelola-metric-copy span { display:block; }
  .kelola-metric-link.product .kelola-metric-copy .metric-note { margin:2px 0 0; }
  .kelola-metric-total .kelola-metric-icon { color:#6366f1; background:rgba(99,102,241,.14); }
  .kelola-metric-active .kelola-metric-icon { color:#22c55e; background:rgba(34,197,94,.14); }
  .kelola-metric-problem .kelola-metric-icon { color:#f97316; background:rgba(249,115,22,.14); }
  .kelola-product-spotify { border-color:rgba(34,197,94,.42)!important; }
  .kelola-product-spotify .kelola-metric-icon { color:#4ade80; background:rgba(34,197,94,.14); }
  .kelola-product-leonardo { border-color:rgba(239,68,68,.42)!important; }
  .kelola-product-leonardo .kelola-metric-icon { color:#f87171; background:rgba(239,68,68,.14); }
  .kelola-product-gemini { border-color:rgba(234,179,8,.44)!important; }
  .kelola-product-gemini .kelola-metric-icon { color:#facc15; background:rgba(234,179,8,.14); }
  .kelola-product-zoom { border-color:rgba(59,130,246,.44)!important; }
  .kelola-product-zoom .kelola-metric-icon { color:#60a5fa; background:rgba(59,130,246,.14); }
  .kelola-product-adobe { border-color:rgba(168,85,247,.44)!important; }
  .kelola-product-adobe .kelola-metric-icon { color:#c084fc; background:rgba(168,85,247,.14); }
  @media (max-width:1199px) {
    .kelola-metric-grid { grid-template-columns:repeat(6,minmax(0,1fr)); }
    .kelola-metric-link.summary,.kelola-metric-link.product { grid-column:span 2; }
  }
  @media (max-width:767px) {
    .kelola-metric-link.summary,.kelola-metric-link.product { grid-column:span 3; }
  }
  @media (max-width:575px) {
    .kelola-metric-grid { grid-template-columns:1fr; }
    .kelola-metric-link.summary,.kelola-metric-link.product { grid-column:1/-1; }
  }

  .modal-content {
    background: #0f172a !important;
    color: white !important;
    border: 1px solid rgba(255, 255, 255, .08) !important;
  }

  .modal input,
  .modal textarea,
  .modal select {
    background: #1e293b !important;
    color: #fff !important;
    border: 1px solid #334155 !important;
  }

  .modal label {
    margin-bottom: 6px;
  }

  /* =========================
   FIX BACKDROP MODAL
========================= */

  /* backdrop modal jangan terlalu hitam */
  .modal-backdrop.show {
    opacity: 0.45 !important;
    background: #000 !important;
  }

  /* modal content */
  .modal-content {
    background: #0b1739 !important;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 18px;
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.4);
  }

  /* header modal */
  .modal-header {
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    padding: 18px 24px;
  }

  /* footer modal */
  .modal-footer {
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    padding: 18px 24px;
  }

  /* body modal */
  .modal-body {
    padding: 24px;
  }

  /* title */
  .modal-title {
    color: #fff;
    font-weight: 700;
  }

  /* text */
  .modal-content label,
  .modal-content p,
  .modal-content span {
    color: #dbe7ff !important;
  }

  /* input */
  .modal-content .form-control,
  .modal-content .form-select,
  .modal-content textarea {
    background: #081225 !important;
    border: 1px solid #16366f !important;
    color: #fff !important;
    border-radius: 12px;
    min-height: 48px;
  }

  /* focus */
  .modal-content .form-control:focus,
  .modal-content .form-select:focus,
  .modal-content textarea:focus {
    border-color: #3b82f6 !important;
    box-shadow: 0 0 0 0.2rem rgba(59, 130, 246, .25) !important;
  }

  /* placeholder */
  .modal-content .form-control::placeholder {
    color: #8aa3d1;
  }

  /* tombol */
  .modal-content .btn-warning {
    background: #facc15;
    border: none;
    color: #111;
    font-weight: 600;
  }

  .modal-content .btn-secondary {
    background: #1e293b;
    border: none;
  }

  /* =========================
   ALERT / NOTIF
========================= */

  /* notif hanya di body */
  .main .alert {
    width: 100%;
    border-radius: 14px;
    margin-bottom: 20px;
    position: relative;
    z-index: 1;
  }

  /* jangan full layar */
  .alert-success,
  .alert-danger,
  .alert-warning,
  .alert-info {
    max-width: 100%;
    overflow: hidden;
  }

  /* style notif modern */
  .alert-success {
    background: rgba(16, 185, 129, 0.15);
    border: 1px solid rgba(16, 185, 129, 0.35);
    color: #34d399;
  }

  .alert-danger {
    background: rgba(239, 68, 68, 0.15);
    border: 1px solid rgba(239, 68, 68, 0.35);
    color: #f87171;
  }

  .alert-warning {
    background: rgba(245, 158, 11, 0.15);
    border: 1px solid rgba(245, 158, 11, 0.35);
    color: #fbbf24;
  }

  .alert-info {
    background: rgba(59, 130, 246, 0.15);
    border: 1px solid rgba(59, 130, 246, 0.35);
    color: #60a5fa;
  }

  /* =========================
   FIX SIDEBAR TERTEMBUS
========================= */

  .sidebar {
    z-index: 1000 !important;
  }

  .main {
    position: relative;
    z-index: 1;
  }

  /* modal di atas body saja */
  .modal {
    z-index: 1055 !important;
  }

  .modal-backdrop {
    z-index: 1050 !important;
  }

  .info-card {
    background: #0b2147;
    border-radius: 18px;
    border: 1px solid rgba(255, 255, 255, .05);
  }

  .stat-card-link {
    color: inherit;
    display: block;
    text-decoration: none;
  }

  .stat-card-link:hover {
    color: inherit;
  }

  .stat-card-link .info-card {
    cursor: pointer;
    transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease;
  }

  .stat-card-link:hover .info-card {
    border-color: rgba(59, 130, 246, .45);
    box-shadow: 0 16px 30px rgba(2, 8, 23, .22);
    transform: translateY(-2px);
  }

  .info-card .card-title {
    color: #fff;
    font-size: 15px;
    font-weight: 600;
  }

  .info-card .card-title span {
    color: #8aa3d1;
    font-size: 13px;
  }

  .info-card h6 {
    color: #fff;
    font-size: 28px;
    font-weight: 700;
    margin-bottom: 0;
  }

  .card-icon {
    width: 64px;
    height: 64px;
    background: rgba(59, 130, 246, .12);
    color: #60a5fa;
    font-size: 28px;
  }

  .kelola-akun-controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin: 0 0 14px;
    flex-wrap: wrap;
  }

  .kelola-akun-card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 12px;
    flex-wrap: wrap;
  }

  .kelola-akun-card-actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-left: auto;
  }

  .kelola-akun-controls label {
    color: #dbe7ff;
    font-size: 14px;
    margin: 0;
  }

  .kelola-akun-controls select,
  .kelola-akun-controls input {
    background: #081225;
    border: 1px solid #16366f;
    color: #fff;
    border-radius: 8px;
    min-height: 34px;
    font-size: 13px;
  }

  .kelola-akun-controls select {
    padding: 4px 28px 4px 9px;
    margin: 0 5px;
  }

  .kelola-akun-controls input {
    width: 220px;
    max-width: 100%;
    padding: 6px 10px;
  }

  .kelola-akun-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-top: 14px;
    flex-wrap: wrap;
    color: #dbe7ff;
    font-size: 14px;
  }

  .kelola-akun-pagination {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .kelola-akun-pagination button {
    background: #081225;
    border: 1px solid #16366f;
    color: #dbe7ff;
    border-radius: 9px;
    min-width: 38px;
    height: 36px;
    padding: 0 12px;
  }

  .kelola-akun-pagination button.active {
    background: #2563eb;
    border-color: #3b82f6;
    color: #fff;
  }

  .kelola-akun-pagination button:disabled {
    opacity: .5;
    cursor: not-allowed;
  }
</style>



<main id="main" class="main">
  <?php
  if (!function_exists('kevstore_effective_akun_status')) {
    function kevstore_effective_akun_status($status, $note = '')
    {
      return strtolower(str_replace([' ', '-'], '_', trim((string) $status)));
    }
  }

  $is_password_exp_page = (($page_title ?? '') === 'Ganti Password Exp');
  $bulk_product = strtoupper(trim((string) ($selected_product ?? $this->input->get('product'))));
  $bulk_product = in_array($bulk_product, ['SPOTIFY', 'LEONARDO', 'GEMINI', 'ZOOM', 'ADOBE'], true) ? $bulk_product : '';
  $selected_zoom_duration = $selected_zoom_duration ?? null;
  ?>
  <!-- kelola-akun-table-fix-v3-manual-controls -->

  <div class="pagetitle">
    <h1><?= htmlspecialchars($page_title ?? 'Kelola Akun', ENT_QUOTES, 'UTF-8') ?></h1>
  </div>

  <section class="section dashboard">

    <div class="row kelola-layout-row">
      <?php
      $total_akun = count($akun);

      $total_verif = 0;
      $total_aktif = 0;
      $total_deactived = 0;
      $total_tidak_preimum = 0;
      $total_lainnya = 0;
      $total_ban = 0;
      $total_belum_terjual = 0;

      foreach ($akun as $a) {
        $status_akun = kevstore_effective_akun_status($a->status ?? '', $a->note ?? '');

        if ($status_akun == 'verif') {
          $total_verif++;
        }

        if ($status_akun == 'aktif') {
          $total_aktif++;
        }

        if ($status_akun == 'deactived') {
          $total_deactived++;
        }
        if ($status_akun == 'tidak_preimum') {
          $total_tidak_preimum++;
        }
        if ($status_akun == 'lainnya') {
          $total_lainnya++;
        }
        if ($status_akun == 'ban') {
          $total_ban++;
        }
        if ($a->kategori == 'belum_terjual') {
          $total_belum_terjual++;
        }
      }

      $persen_verif = $total_akun > 0 ? round(($total_verif / $total_akun) * 100) : 0;
      $persen_aktif = $total_akun > 0 ? round(($total_aktif / $total_akun) * 100) : 0;
      $persen_deactived = $total_akun > 0 ? round(($total_deactived / $total_akun) * 100) : 0;
      $persen_tidak_preimum = $total_akun > 0 ? round(($total_tidak_preimum / $total_akun) * 100) : 0;
      $persen_lainnya = $total_akun > 0 ? round(($total_lainnya / $total_akun) * 100) : 0;
      $persen_ban = $total_akun > 0 ? round(($total_ban / $total_akun) * 100) : 0;
      $persen_belum_terjual = $total_akun > 0 ? round(($total_belum_terjual / $total_akun) * 100) : 0;

      $all_summary_accounts = $stat_akun ?? $akun;
      $selected_summary_product = strtoupper(trim((string) ($selected_product ?? '')));
      $summary_accounts = [];

      foreach ($all_summary_accounts as $summary_account) {
        $account_product = strtoupper(trim((string) ($summary_account->nama_akun ?? '')));
        if (preg_match('/^ZOOM(?:\s|$)/', $account_product)) $account_product = 'ZOOM';
        if (preg_match('/^LEONARDO(?:\s|$)/', $account_product)) $account_product = 'LEONARDO';

        if ($selected_summary_product !== '' && $account_product !== $selected_summary_product) {
          continue;
        }

        if ($selected_summary_product === 'ZOOM' && !empty($selected_zoom_duration)) {
          $account_zoom_duration = (string) ($summary_account->durasi_zoom ?? '');
          $stored_account_name = strtoupper(trim((string) ($summary_account->nama_akun ?? '')));
          if ($account_zoom_duration === '' && $stored_account_name === 'ZOOM 14 HARI') $account_zoom_duration = '14_hari';
          if ($account_zoom_duration === '' && $stored_account_name === 'ZOOM 1 BULAN') $account_zoom_duration = '1_bulan';
          if ($account_zoom_duration !== $selected_zoom_duration) continue;
        }

        if ($selected_summary_product === 'LEONARDO' && !empty($selected_zoom_duration)) {
          $account_leo_variasi = (string) ($summary_account->durasi_zoom ?? '');
          $stored_account_name = strtoupper(trim((string) ($summary_account->nama_akun ?? '')));
          if ($account_leo_variasi === '' && $stored_account_name === 'LEONARDO SEEDANCE') $account_leo_variasi = 'seedance';
          if ($account_leo_variasi === '' && $stored_account_name === 'LEONARDO 8500 KREDIT') $account_leo_variasi = '8500_kredit';
          if ($account_leo_variasi !== $selected_zoom_duration) continue;
        }

        $summary_accounts[] = $summary_account;
      }

      $summary = ['total' => count($summary_accounts), 'aktif' => 0, 'bermasalah' => 0];
      $summary_products = array_fill_keys(['SPOTIFY', 'LEONARDO', 'GEMINI', 'ZOOM', 'ADOBE'], 0);
      foreach ($summary_accounts as $summary_account) {
        $summary_status = kevstore_effective_akun_status($summary_account->status ?? '', $summary_account->note ?? '');
        if ($summary_status === 'aktif') $summary['aktif']++;
        if (in_array($summary_status, ['deactived', 'tidak_preimum', 'lainnya', 'ban', 'verif'], true)) $summary['bermasalah']++;
      }

      foreach ($all_summary_accounts as $summary_account) {
        $summary_status = kevstore_effective_akun_status($summary_account->status ?? '', $summary_account->note ?? '');
        $summary_product = strtoupper(trim((string) ($summary_account->nama_akun ?? '')));
        if (preg_match('/^ZOOM(?:\s|$)/', $summary_product)) $summary_product = 'ZOOM';
        if (preg_match('/^LEONARDO(?:\s|$)/', $summary_product)) $summary_product = 'LEONARDO';
        if (
          isset($summary_products[$summary_product])
          && ($summary_account->kategori ?? '') === 'belum_terjual'
          && $summary_status === 'aktif'
        ) {
          $summary_products[$summary_product]++;
        }
      }
      $summary_total = max(1, (int) $summary['total']);
      $summary_scope_name = $selected_summary_product !== ''
        ? ucfirst(strtolower($selected_summary_product))
        : '';
      if ($selected_summary_product === 'ZOOM' && !empty($selected_zoom_duration)) {
        $summary_scope_name .= $selected_zoom_duration === '14_hari' ? ' 14 Hari' : ' 1 Bulan';
      }
      if ($selected_summary_product === 'LEONARDO' && !empty($selected_zoom_duration)) {
        $summary_scope_name .= $selected_zoom_duration === 'seedance' ? ' Seedance' : ' 8500 Kredit';
      }
      $summary_scope_params = [];
      if ($selected_summary_product !== '') $summary_scope_params['product'] = $selected_summary_product;
      if (in_array($selected_summary_product, ['ZOOM', 'LEONARDO'], true) && !empty($selected_zoom_duration)) {
        $summary_scope_params['durasi_zoom'] = $selected_zoom_duration;
      }
      $summary_total_url = base_url('admin/kelola_akun' . (!empty($summary_scope_params) ? '?' . http_build_query($summary_scope_params) : ''));
      $summary_active_params = array_merge($summary_scope_params, ['search_akun' => 'aktif']);
      $summary_active_url = base_url('admin/kelola_akun?' . http_build_query($summary_active_params));
      $summary_cards = [
        [$summary_scope_name !== '' ? 'Total Akun ' . $summary_scope_name : 'Total Seluruh Akun', $summary['total'], 'bi-box', 'summary', 'kelola-metric-total', $summary_total_url, '100%', $summary_scope_name !== '' ? 'Semua akun ' . $summary_scope_name : 'Semua akun', 'text-warning'],
        ['Akun Aktif', $summary['aktif'], 'bi-check-circle', 'summary', 'kelola-metric-active', $summary_active_url, round(($summary['aktif'] / $summary_total) * 100) . '%', 'Status aktif', 'text-success'],
        ['Akun Bermasalah', $summary['bermasalah'], 'bi-exclamation-octagon', 'summary', 'kelola-metric-problem', base_url('admin/akun_bermasalah'), round(($summary['bermasalah'] / $summary_total) * 100) . '%', 'Perlu dicek', 'text-danger'],
        ['Spotify', $summary_products['SPOTIFY'], 'bi-music-note-beamed', 'product', 'kelola-product-spotify', base_url('admin/kelola_akun?product=SPOTIFY&search_akun=belum_terjual'), 'Belum terjual', 'Klik untuk lihat', 'text-warning'],
        ['Leonardo', $summary_products['LEONARDO'], 'bi-palette', 'product', 'kelola-product-leonardo', base_url('admin/kelola_akun?product=LEONARDO&search_akun=belum_terjual'), 'Belum terjual', 'Klik untuk lihat', 'text-warning'],
        ['Gemini', $summary_products['GEMINI'], 'bi-stars', 'product', 'kelola-product-gemini', base_url('admin/kelola_akun?product=GEMINI&search_akun=belum_terjual'), 'Belum terjual', 'Klik untuk lihat', 'text-warning'],
        ['Zoom', $summary_products['ZOOM'], 'bi-camera-video', 'product', 'kelola-product-zoom', base_url('admin/kelola_akun?product=ZOOM&search_akun=belum_terjual'), 'Belum terjual', 'Klik untuk lihat', 'text-warning'],
        ['Adobe', $summary_products['ADOBE'], 'bi-brush', 'product', 'kelola-product-adobe', base_url('admin/kelola_akun?product=ADOBE&search_akun=belum_terjual'), 'Belum terjual', 'Klik untuk lihat', 'text-warning'],
      ];
      ?>

      <div class="col-12">
        <div class="kelola-metric-grid">
          <?php foreach ($summary_cards as $summary_card): ?>
            <a class="kelola-metric-link <?= $summary_card[3] ?>" href="<?= htmlspecialchars($summary_card[5], ENT_QUOTES, 'UTF-8') ?>">
              <div class="card kelola-metric-card <?= $summary_card[4] ?>"><div class="card-body">
                <h5 class="kelola-metric-title">
                  <?= htmlspecialchars($summary_card[0], ENT_QUOTES, 'UTF-8') ?>
                  <span>| <?= $summary_card[3] === 'summary' ? 'Total' : 'Produk' ?></span>
                </h5>
                <div class="kelola-metric-content">
                  <div class="kelola-metric-icon"><i class="bi <?= $summary_card[2] ?>"></i></div>
                  <div class="kelola-metric-copy">
                    <h6><?= (int) $summary_card[1] ?></h6>
                    <span class="<?= $summary_card[8] ?> fw-bold"><?= htmlspecialchars($summary_card[6], ENT_QUOTES, 'UTF-8') ?></span>
                    <span class="metric-note"><?= htmlspecialchars($summary_card[7], ENT_QUOTES, 'UTF-8') ?></span>
                  </div>
                </div>
              </div></div>
            </a>
          <?php endforeach; ?>
        </div>
      </div>

      <!-- TOTAL SEMUA AKUN -->
      <div class="col-xxl-3 col-md-6">
        <a href="<?= base_url('admin/kelola_akun') ?>" class="stat-card-link">

          <div class="card info-card sales-card">

            <div class="card-body">

              <h5 class="card-title">
                Total Akun <span>| Semua</span>
              </h5>

              <div class="d-flex align-items-center">

                <div class="card-icon rounded-circle d-flex align-items-center justify-content-center">

                  <i class="bi bi-people-fill"></i>

                </div>

                <div class="ps-3">

                  <h6><?= $total_akun ?></h6>

                  <span class="text-primary small pt-1 fw-bold">
                    100%
                  </span>

                </div>

              </div>

            </div>

          </div>
        </a>

      </div>

      <!-- TOTAL VERIF -->
      <div class="col-xxl-3 col-md-6">

        <div class="card info-card sales-card">

          <div class="card-body">

            <h5 class="card-title">
              Verif <span>| Total</span>
            </h5>

            <div class="d-flex align-items-center">

              <div class="card-icon rounded-circle d-flex align-items-center justify-content-center">

                <i class="bi bi-shield-check"></i>

              </div>

              <div class="ps-3">

                <h6><?= $total_verif ?></h6>

                <span class="text-danger small pt-1 fw-bold">
                  <?= $persen_verif ?>%
                </span>

              </div>

            </div>

          </div>

        </div>

      </div>

      <!-- TOTAL AKTIF -->
      <div class="col-xxl-3 col-md-6">

        <div class="card info-card revenue-card">

          <div class="card-body">

            <h5 class="card-title">
              Aktif <span>| Total</span>
            </h5>

            <div class="d-flex align-items-center">

              <div class="card-icon rounded-circle d-flex align-items-center justify-content-center">

                <i class="bi bi-check-circle"></i>

              </div>

              <div class="ps-3">

                <h6><?= $total_aktif ?></h6>

                <span class="text-success small pt-1 fw-bold">
                  <?= $persen_aktif ?>%
                </span>

              </div>

            </div>

          </div>

        </div>

      </div>

      <!-- TOTAL DEACTIVED -->
      <div class="col-xxl-3 col-md-6">
        <a href="<?= base_url('admin/deactived') ?>" class="stat-card-link">

          <div class="card info-card customers-card">

            <div class="card-body">

              <h5 class="card-title">
                Akun Bermasalah <span>| Total</span>
              </h5>

              <div class="d-flex align-items-center">

                <div class="card-icon rounded-circle d-flex align-items-center justify-content-center">

                  <i class="bi bi-x-circle"></i>

                </div>

                <div class="ps-3">

                  <h6><?= $total_deactived ?></h6>

                  <span class="text-danger small pt-1 fw-bold">
                    <?= $persen_deactived ?>%
                  </span>

                </div>

              </div>

            </div>

          </div>
        </a>

      </div><!-- TOTAL BELUM TERJUAL -->
      <div class="col-xxl-3 col-md-6">
        <a href="<?= base_url('admin/deactived') ?>" class="stat-card-link">

          <div class="card info-card customers-card">

            <div class="card-body">

              <h5 class="card-title">
                Tidak Premium <span>| Total</span>
              </h5>

              <div class="d-flex align-items-center">

                <div class="card-icon rounded-circle d-flex align-items-center justify-content-center">

                  <i class="bi bi-x-octagon"></i>

                </div>

                <div class="ps-3">

                  <h6><?= $total_tidak_preimum ?></h6>

                  <span class="text-danger small pt-1 fw-bold">
                    <?= $persen_tidak_preimum ?>%
                  </span>

                </div>

              </div>

            </div>

          </div>
        </a>

      </div>
      <div class="col-xxl-3 col-md-6">
        <a href="<?= base_url('admin/deactived') ?>" class="stat-card-link">

          <div class="card info-card customers-card">

            <div class="card-body">

              <h5 class="card-title">
                Lainnya <span>| Total</span>
              </h5>

              <div class="d-flex align-items-center">

                <div class="card-icon rounded-circle d-flex align-items-center justify-content-center">

                  <i class="bi bi-envelope-x"></i>

                </div>

                <div class="ps-3">

                  <h6><?= $total_lainnya ?></h6>

                  <span class="text-danger small pt-1 fw-bold">
                    <?= $persen_lainnya ?>%
                  </span>

                </div>

              </div>

            </div>

          </div>
        </a>

      </div>
      <div class="col-xxl-3 col-md-6">
        <a href="<?= base_url('admin/deactived') ?>" class="stat-card-link">

          <div class="card info-card customers-card">

            <div class="card-body">

              <h5 class="card-title">
                Ban <span>| Total</span>
              </h5>

              <div class="d-flex align-items-center">

                <div class="card-icon rounded-circle d-flex align-items-center justify-content-center">

                  <i class="bi bi-slash-circle"></i>

                </div>

                <div class="ps-3">

                  <h6><?= $total_ban ?></h6>

                  <span class="text-danger small pt-1 fw-bold">
                    <?= $persen_ban ?>%
                  </span>

                </div>

              </div>

            </div>

          </div>
        </a>

      </div>
      <!-- TOTAL BELUM TERJUAL -->
      <div class="col-xxl-3 col-md-6">
        <a href="<?= base_url('admin') ?>" class="stat-card-link">

          <div class="card info-card customers-card">

            <div class="card-body">

              <h5 class="card-title">
                Belum Terjual <span>| Total</span>
              </h5>

              <div class="d-flex align-items-center">

                <div class="card-icon rounded-circle d-flex align-items-center justify-content-center">

                  <i class="bi bi-bag-x"></i>

                </div>

                <div class="ps-3">

                  <h6><?= $total_belum_terjual ?></h6>

                  <span class="text-warning small pt-1 fw-bold">
                    <?= $persen_belum_terjual ?>%
                  </span>

                </div>

              </div>

            </div>

          </div>
        </a>

      </div>
      <div class="col-12">

        <div class="card recent-sales overflow-auto">

          <div class="card-body">

            <div class="kelola-akun-card-head">

              <h5 class="card-title mb-0">
                <?= htmlspecialchars($table_title ?? 'Data Seluruh Akun', ENT_QUOTES, 'UTF-8') ?>
              </h5>

              <div class="kelola-akun-card-actions">
                <form id="bulkEditSelectForm" action="<?= base_url('admin/bulk_edit_akun') ?>" method="GET"></form>

                <a
                  href="<?= base_url('admin/bulk_tambah_akun?product=' . rawurlencode($bulk_product) . ($selected_zoom_duration ? '&durasi_zoom=' . rawurlencode($selected_zoom_duration) : '')) ?>"
                  class="btn-tambah text-decoration-none">

                  <i class="bi bi-list-plus"></i>
                  Bulk Tambah

                </a>

                <button
                  type="submit"
                  class="btn-tambah"
                  id="bulkEditButton"
                  form="bulkEditSelectForm">

                  <i class="bi bi-pencil-square"></i>
                  Bulk Edit <span id="bulkSelectedCount">(0)</span>

                </button>

                <button
                  type="button"
                  class="btn-tambah"
                  id="bulkDeleteButton"
                  disabled>

                  <i class="bi bi-trash-fill"></i>
                  Hapus Terpilih <span id="bulkDeleteSelectedCount">(0)</span>

                </button>

                <a
                  href="<?= base_url('admin/tambah_akun') ?>"
                  class="btn-tambah text-decoration-none">

                  <i class="bi bi-plus-lg"></i>
                  Tambah Akun

                </a>
              </div>

            </div>

            <form class="kelola-date-filter" method="get" action="<?= base_url('admin/kelola_akun') ?>">
              <div>
                <label class="form-label" for="kelola_product">Jenis akun</label>
                <select class="form-control" id="kelola_product" name="product" onchange="this.form.submit()">
                  <option value="">Semua jenis akun</option>
                  <?php foreach (['LEONARDO', 'SPOTIFY', 'GEMINI', 'ZOOM', 'ADOBE'] as $filter_product): ?>
                    <option value="<?= $filter_product ?>" <?= ($selected_product ?? '') === $filter_product ? 'selected' : '' ?>><?= ucfirst(strtolower($filter_product)) ?></option>
                  <?php endforeach; ?>
                </select>
              </div>
              <?php if (($selected_product ?? '') === 'ZOOM'): ?>
                <div>
                  <label class="form-label" for="kelola_zoom_duration">Variasi Zoom</label>
                  <select class="form-control" id="kelola_zoom_duration" name="durasi_zoom" onchange="this.form.submit()">
                    <option value="">Semua variasi</option>
                    <option value="14_hari" <?= $selected_zoom_duration === '14_hari' ? 'selected' : '' ?>>14 Hari</option>
                    <option value="1_bulan" <?= $selected_zoom_duration === '1_bulan' ? 'selected' : '' ?>>1 Bulan</option>
                  </select>
                </div>
              <?php endif; ?>
              <?php if (($selected_product ?? '') === 'LEONARDO'): ?>
                <div>
                  <label class="form-label" for="kelola_leonardo_variasi">Variasi Leonardo</label>
                  <select class="form-control" id="kelola_leonardo_variasi" name="durasi_zoom" onchange="this.form.submit()">
                    <option value="">Semua variasi</option>
                    <option value="seedance" <?= $selected_zoom_duration === 'seedance' ? 'selected' : '' ?>>Seedance</option>
                    <option value="8500_kredit" <?= $selected_zoom_duration === '8500_kredit' ? 'selected' : '' ?>>8500 Kredit</option>
                  </select>
                </div>
              <?php endif; ?>
              <div>
                <label class="form-label" for="kelola_tanggal_mulai">Dari tanggal</label>
                <input type="date" class="form-control" id="kelola_tanggal_mulai" name="tanggal_mulai" value="<?= htmlspecialchars($tanggal_mulai ?? '', ENT_QUOTES, 'UTF-8') ?>" onchange="this.form.submit()">
              </div>

              <div>
                <label class="form-label" for="kelola_tanggal_selesai">Sampai tanggal</label>
                <input type="date" class="form-control" id="kelola_tanggal_selesai" name="tanggal_selesai" value="<?= htmlspecialchars($tanggal_selesai ?? '', ENT_QUOTES, 'UTF-8') ?>" onchange="this.form.submit()">
              </div>

              <button type="submit" class="btn btn-sm kelola-filter-btn kelola-filter-blue">
                <i class="bi bi-funnel"></i> Terapkan
              </button>

              <a href="<?= base_url('admin/kelola_akun') ?>" class="btn btn-sm kelola-filter-btn kelola-filter-muted">
                <i class="bi bi-arrow-counterclockwise"></i> Reset
              </a>
            </form>

            <div class="datatable-top kelola-manual-table-top">
              <div class="datatable-dropdown">
                <label>
                  <select class="datatable-selector" id="kelolaEntriesPerPage" aria-label="Pilih jumlah data per halaman">
                    <option value="5">5</option>
                    <option value="10" selected>10</option>
                    <option value="15">15</option>
                    <option value="25">25</option>
                    <option value="50">50</option>
                    <option value="-1">All</option>
                  </select>
                  entries per page
                </label>
              </div>

              <div class="datatable-search">
                <input class="datatable-input" id="kelolaTableSearch" type="search" placeholder="Search..." aria-label="Search" autocomplete="off">
              </div>
            </div>

            <div class="table-responsive">

              <table
                class="table table-borderless align-middle"
                id="tableAkun">

                
                <thead>
                  <tr>
                    <th>
                      <input type="checkbox" class="bulk-check" id="bulkCheckAll">
                    </th>
                    <th>Nama</th>
                    <th>Username</th>
                    <th>Password</th>
                    <th>Kategori</th>
                    <th>Status</th>
                    <th>Expired</th>
                    <th>Aksi</th>
                  </tr>
                </thead>

                <tbody>

                  <?php foreach ($akun as $a): ?>
                    <?php
                    $search_text = implode(' ', [
                      $a->id_akun ?? '',
                      $a->nama_akun ?? '',
                      $a->durasi_zoom ?? '',
                      $a->username ?? '',
                      $a->password ?? '',
                      $a->kategori ?? '',
                      str_replace('_', ' ', $a->kategori ?? ''),
                      $a->status ?? '',
                      $a->website ?? '',
                      $a->max_user ?? '',
                      $a->expired_password ?? '',
                      !empty($a->expired_password) ? date('d-m-Y', strtotime($a->expired_password)) : '',
                      $a->note ?? ''
                    ]);
                    ?>

                    <tr id="akun-row-<?= $a->id_akun ?>"
                      data-search="<?= htmlspecialchars($search_text, ENT_QUOTES, 'UTF-8') ?>">

                      <td>
                        <input type="checkbox"
                          class="bulk-check bulk-akun-check"
                          name="ids[]"
                          form="bulkEditSelectForm"
                          value="<?= $a->id_akun ?>">
                      </td>

                      <td>
                        <?php
                          $row_account_name = strtoupper(trim((string) ($a->nama_akun ?? '')));
                          $row_is_zoom = preg_match('/^ZOOM(?:\s|$)/', $row_account_name) === 1;
                          $row_is_leonardo = preg_match('/^LEONARDO(?:\s|$)/', $row_account_name) === 1;
                          $row_zoom_duration = (string) ($a->durasi_zoom ?? '');
                          if ($row_zoom_duration === '' && $row_account_name === 'ZOOM 14 HARI') $row_zoom_duration = '14_hari';
                          if ($row_zoom_duration === '' && $row_account_name === 'ZOOM 1 BULAN') $row_zoom_duration = '1_bulan';
                          if ($row_zoom_duration === '' && $row_account_name === 'LEONARDO SEEDANCE') $row_zoom_duration = 'seedance';
                          if ($row_zoom_duration === '' && $row_account_name === 'LEONARDO 8500 KREDIT') $row_zoom_duration = '8500_kredit';
                          $row_display_name = $row_is_zoom ? 'ZOOM' : ($row_is_leonardo ? 'LEONARDO' : ($a->nama_akun ?? ''));
                        ?>
                        <strong>
                          <?= htmlspecialchars($row_display_name, ENT_QUOTES, 'UTF-8') ?>
                        </strong>
                        <?php if ($row_is_zoom && in_array($row_zoom_duration, ['14_hari', '1_bulan'], true)): ?>
                          <small class="d-block text-info mt-1"><?= $row_zoom_duration === '14_hari' ? '14 Hari' : '1 Bulan' ?></small>
                        <?php endif; ?>
                        <?php if ($row_is_leonardo && in_array($row_zoom_duration, ['seedance', '8500_kredit'], true)): ?>
                          <small class="d-block text-info mt-1"><?= $row_zoom_duration === 'seedance' ? 'Seedance' : '8500 Kredit' ?></small>
                        <?php endif; ?>
                      </td>

                      <td class="username-cell" title="<?= htmlspecialchars($a->username ?? '', ENT_QUOTES, 'UTF-8') ?>">
                        <?= htmlspecialchars($a->username ?? '', ENT_QUOTES, 'UTF-8') ?>
                      </td>

                      <td>
                        <span class="password-text">
                          <?= $a->password ?>
                        </span>
                      </td>

                      <td>

                        <?php if ($a->kategori == 'private'): ?>

                          <span class="badge-private">
                            Private
                          </span>

                        <?php elseif ($a->kategori == 'sharing'): ?>

                          <span class="badge-sharing">
                            Sharing
                          </span>

                        <?php elseif ($a->kategori == 'belum_terjual'): ?>

                          <span class="badge-sharing">
                            Belum Terjual
                          </span>

                        <?php elseif ($a->kategori == 'done'): ?>

                          <span class="badge-private">
                            Done
                          </span>

                        <?php elseif (in_array($a->kategori, ['1bulan', '2bulan', '3bulan', '4bulan', '1tahun'], true)): ?>

                          <?php
                            $kategori_durasi_labels = [
                              '1bulan' => '1 Bulan',
                              '2bulan' => '2 Bulan',
                              '3bulan' => '3 Bulan',
                              '4bulan' => '4 Bulan',
                              '1tahun' => '1 Tahun',
                            ];
                          ?>
                          <span class="badge-sharing">
                            <?= $kategori_durasi_labels[$a->kategori] ?>
                          </span>

                        <?php endif; ?>

                      </td>

                      <td>
                        <?php $status_akun = kevstore_effective_akun_status($a->status ?? '', $a->note ?? ''); ?>

                        <?php if ($status_akun == 'aktif'): ?>

                          <span class="bg-border-success">
                            Aktif
                          </span>

                        <?php elseif ($status_akun == 'verif'): ?>

                          <span class="bg-border-danger">
                            Verif
                          </span>

                        <?php elseif ($status_akun == 'deactived'): ?>

                          <span class="bg-border-danger">
                            Akun Bermasalah
                          </span>

                        <?php elseif ($status_akun == 'terjual'): ?>

                          <span class="bg-border-success"
                            style="background:rgba(99,102,241,.15);color:#a5b4fc;border:1px solid #6366f1;">
                            Terjual
                          </span>

                        <?php elseif ($status_akun == 'ban'): ?>

                          <span class="bg-border-danger">
                            Ban
                          </span>

                        <?php elseif ($status_akun == 'tidak_preimum'): ?>

                          <span class="bg-border-danger">
                            Tidak Premium
                          </span>

                        <?php elseif ($status_akun == 'lainnya'): ?>

                          <span class="bg-border-danger">
                            Lainnya
                          </span>

                        <?php endif; ?>

                      </td>

                      <td>
                        <?= !empty($a->expired_password) ? date('d-m-Y', strtotime($a->expired_password)) : '-' ?>
                      </td>

                      <td class="d-flex gap-2">

                        <a href="<?= base_url('admin/detail_akun/' . $a->id_akun) ?>"
                          class="btn-detail">

                          <i class="bi bi-eye-fill"></i>

                        </a>

                        <?php if ($is_password_exp_page): ?>
                          <button
                            type="button"
                            class="btn-edit"
                            data-edit-akun="<?= $a->id_akun ?>">

                            <i class="bi bi-pencil-square"></i>

                          </button>
                        <?php else: ?>
                          <a
                            href="<?= base_url('admin/edit_akun/' . $a->id_akun) . '?return_to=' . rawurlencode('admin/kelola_akun' . (!empty($_SERVER['QUERY_STRING']) ? '?' . $_SERVER['QUERY_STRING'] : '')) ?>"
                            class="btn-edit">

                            <i class="bi bi-pencil-square"></i>

                          </a>
                        <?php endif; ?>

                        <a href="<?= base_url('admin/hapus_akun/' . $a->id_akun) ?>"
                          class="btn-hapus"
                          data-delete-akun>

                          <i class="bi bi-trash-fill"></i>

                        </a>

                      </td>

                    </tr>

                  <?php endforeach; ?>

                </tbody>

              </table>

            </div>

            <div class="datatable-bottom kelola-manual-table-bottom">
              <div class="datatable-info" id="kelolaTableInfo">Menampilkan 0 sampai 0 dari 0 entries</div>
              <nav class="datatable-pagination" id="kelolaTablePagination" aria-label="Table pagination"></nav>
            </div>
          </div>

        </div>

      </div>

    </div>

  </section>

</main>

<?php if ($is_password_exp_page): ?>
  <div class="modal fade" id="editModal" tabindex="-1">
    <div class="modal-dialog modal-lg modal-dialog-centered">
      <div class="modal-content">
        <form id="formEditAkun" class="form-edit-akun" method="POST">
          <div class="modal-header">
            <h5 class="modal-title">Update Akun</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <input type="hidden" name="nama_akun">
            <input type="hidden" name="kategori">
            <input type="hidden" name="status">
            <input type="hidden" name="website">
            <input type="hidden" name="max_user">
            <input type="hidden" name="expired_password" value="">

            <label class="form-label mb-1">Username</label>
            <input class="form-control mb-2" name="username">

            <label class="form-label mb-1">Password</label>
            <input class="form-control mb-2" name="password">

            <label class="form-label mb-1">Note</label>
            <textarea class="form-control mb-2" name="note" rows="3" placeholder="Catatan"></textarea>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Batal</button>
            <button type="submit" class="btn btn-primary">Update</button>
          </div>
        </form>
      </div>
    </div>
  </div>
<?php endif; ?>

<div class="modal fade" id="bulkEditModal" tabindex="-1">
  <div class="modal-dialog modal-xl modal-dialog-centered">
    <div class="modal-content">
      <form id="formBulkEditAkun" action="<?= base_url('admin/bulk_edit_akun') ?>" method="POST">
        <div class="modal-header">
          <h5 class="modal-title">Bulk Edit Akun</h5>
          <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body">
          <div id="bulkEditContainer"></div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan Perubahan</button>
        </div>
      </form>
    </div>
  </div>
</div>

<script type="application/json" id="bulkAkunData">
  <?= json_encode($akun, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>
</script>

<script>
  const kelolaTableState = { page: 1 };
  const isPasswordExpPage = <?= $is_password_exp_page ? 'true' : 'false' ?>;
  const editAkunActionBase = '<?= base_url('admin/edit_akun/') ?>';
  const bulkDeleteAction = '<?= base_url('admin/bulk_hapus_akun') ?>';

  function getKelolaTableRows() {
    return Array.from(document.querySelectorAll('#tableAkun tbody tr'));
  }

  function getKelolaFilteredRows() {
    const search = document.getElementById('kelolaTableSearch');
    const keyword = search ? search.value.trim().toLowerCase() : '';

    return getKelolaTableRows().filter(function(row) {
      const haystack = (row.dataset.search || row.innerText || '').toLowerCase();
      return haystack.includes(keyword);
    });
  }

  function renderKelolaPagination(totalPages) {
    const pagination = document.getElementById('kelolaTablePagination');

    if (!pagination) return;

    pagination.innerHTML = '';

    if (totalPages <= 1) return;

    const list = document.createElement('ul');
    list.className = 'datatable-pagination-list';

    function addButton(label, page, disabled, active) {
      const item = document.createElement('li');
      if (disabled) item.classList.add('datatable-disabled');
      if (active) item.classList.add('datatable-active');

      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.disabled = disabled;
      button.addEventListener('click', function() {
        if (disabled) return;
        kelolaTableState.page = page;
        renderKelolaManualTable(false);
      });

      item.appendChild(button);
      list.appendChild(item);
    }

    addButton('<', Math.max(1, kelolaTableState.page - 1), kelolaTableState.page === 1, false);

    const maxButtons = 6;
    const startPage = totalPages <= maxButtons
      ? 1
      : Math.max(1, Math.min(kelolaTableState.page - 2, totalPages - maxButtons + 1));
    const endPage = Math.min(totalPages, startPage + maxButtons - 1);

    for (let page = startPage; page <= endPage; page++) {
      addButton(String(page), page, false, page === kelolaTableState.page);
    }

    addButton('>', Math.min(totalPages, kelolaTableState.page + 1), kelolaTableState.page === totalPages, false);
    pagination.appendChild(list);
  }

  function renderKelolaManualTable(resetPage = false) {
    const selector = document.getElementById('kelolaEntriesPerPage');
    const info = document.getElementById('kelolaTableInfo');
    const allRows = getKelolaTableRows();
    const filteredRows = getKelolaFilteredRows();
    const perPage = selector ? parseInt(selector.value, 10) : 10;

    if (resetPage) kelolaTableState.page = 1;

    const totalRows = filteredRows.length;
    const totalPages = perPage === -1 ? 1 : Math.max(1, Math.ceil(totalRows / perPage));
    kelolaTableState.page = Math.min(Math.max(kelolaTableState.page, 1), totalPages);

    const startIndex = perPage === -1 ? 0 : (kelolaTableState.page - 1) * perPage;
    const endIndex = perPage === -1 ? totalRows : Math.min(startIndex + perPage, totalRows);
    const visibleRows = new Set(filteredRows.slice(startIndex, endIndex));

    allRows.forEach(function(row) {
      row.style.display = visibleRows.has(row) ? '' : 'none';
    });

    if (info) {
      info.textContent = totalRows
        ? `Menampilkan ${startIndex + 1} sampai ${endIndex} dari ${totalRows} entries`
        : 'Menampilkan 0 sampai 0 dari 0 entries';
    }

    renderKelolaPagination(totalPages);

    if (typeof updateBulkSelectionUi === 'function') {
      updateBulkSelectionUi();
    }
  }

  function initKelolaNiceTable() {
    const table = document.getElementById('tableAkun');
    const selector = document.getElementById('kelolaEntriesPerPage');
    const search = document.getElementById('kelolaTableSearch');

    if (!table || !selector || !search) {
      return false;
    }

    if (table.dataset.kelolaManualReady !== '1') {
      table.dataset.kelolaManualReady = '1';
      selector.addEventListener('change', function() {
        renderKelolaManualTable(true);
      });
      search.addEventListener('input', function() {
        renderKelolaManualTable(true);
      });
    }

    renderKelolaManualTable(true);
    return true;
  }

  window.kelolaAkunRenderTable = renderKelolaManualTable;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      setTimeout(initKelolaNiceTable, 0);
    });
  } else {
    setTimeout(initKelolaNiceTable, 0);
  }

  window.addEventListener('load', initKelolaNiceTable);
  const selectedBulkAkun = new Set();
  let akunBulkData = readBulkAkunData(document);

  function readBulkAkunData(sourceDocument) {
    const dataScript = sourceDocument.querySelector('#bulkAkunData');

    if (!dataScript) return [];

    try {
      return JSON.parse(dataScript.textContent);
    } catch (error) {
      return [];
    }
  }

  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function normalizeStatusValue(value) {
    return String(value === null || value === undefined ? '' : value)
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, '_');
  }

  function selectedOption(value, expected) {
    return normalizeStatusValue(value) === expected ? 'selected' : '';
  }

  function fieldValue(value) {
    return value === null || value === undefined ? '' : value;
  }

  function fillEditAkunModal(id) {
    const account = akunBulkData.find(function(item) {
      return String(item.id_akun) === String(id);
    });
    const modalEl = document.getElementById('editModal');
    const form = document.getElementById('formEditAkun');

    if (!account || !modalEl || !form) {
      showCrudMessage('Data akun tidak ditemukan');
      return;
    }

    form.action = editAkunActionBase + encodeURIComponent(account.id_akun);
    form.elements.nama_akun.value = fieldValue(account.nama_akun);
    form.elements.kategori.value = 'belum_terjual';
    form.elements.status.value = 'aktif';
    form.elements.website.value = fieldValue(account.website);
    form.elements.max_user.value = '0';
    form.elements.expired_password.value = '';
    form.elements.username.value = fieldValue(account.username);
    form.elements.password.value = fieldValue(account.password);
    form.elements.note.value = fieldValue(account.note);

    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }

  function getVisibleBulkChecks() {
    return Array.from(document.querySelectorAll('.bulk-akun-check')).filter(function(check) {
      const row = check.closest('tr');
      return row && row.style.display !== 'none';
    });
  }

  function updateBulkSelectionUi() {
    document.querySelectorAll('.bulk-akun-check:checked').forEach(function(check) {
      selectedBulkAkun.add(check.value);
    });

    const selectedCount = selectedBulkAkun.size;
    const bulkButton = document.getElementById('bulkEditButton');
    const bulkCount = document.getElementById('bulkSelectedCount');
    const bulkDeleteButton = document.getElementById('bulkDeleteButton');
    const bulkDeleteCount = document.getElementById('bulkDeleteSelectedCount');
    const checkAll = document.getElementById('bulkCheckAll');
    const rowChecks = getVisibleBulkChecks();

    rowChecks.forEach(function(check) {
      check.checked = selectedBulkAkun.has(check.value);
    });

    if (bulkButton) bulkButton.disabled = false;
    if (bulkCount) bulkCount.textContent = `(${selectedCount})`;
    if (bulkDeleteButton) bulkDeleteButton.disabled = selectedCount === 0;
    if (bulkDeleteCount) bulkDeleteCount.textContent = `(${selectedCount})`;

    if (checkAll) {
      const checkedRows = rowChecks.filter(function(check) { return check.checked; }).length;
      checkAll.checked = rowChecks.length > 0 && checkedRows === rowChecks.length;
      checkAll.indeterminate = checkedRows > 0 && checkedRows < rowChecks.length;
    }
  }

  function showCrudMessage(message) {
    alert(message);
  }

  function deleteSelectedAccounts() {
    const ids = Array.from(selectedBulkAkun);
    if (!ids.length) {
      showCrudMessage('Pilih akun yang ingin dihapus');
      return;
    }

    if (!confirm(`Yakin ingin menghapus ${ids.length} akun yang dipilih?`)) return;

    const button = document.getElementById('bulkDeleteButton');
    const formData = new FormData();
    ids.forEach(function(id) { formData.append('ids[]', id); });
    if (button) button.disabled = true;

    fetch(bulkDeleteAction, {
      method: 'POST',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      body: formData
    })
      .then(parseJsonResponse)
      .then(function(result) {
        if (result.status !== 'success') throw new Error(result.message || 'Akun terpilih gagal dihapus');
        showCrudMessage(result.message);
        return refreshKelolaAkunTable(true);
      })
      .catch(function(error) {
        showCrudMessage(error.message || 'Akun terpilih gagal dihapus');
        updateBulkSelectionUi();
      });
  }

  function buildBulkEditRow(account) {
    const id = account.id_akun;

    if (isPasswordExpPage) {
      return `
        <div class="bulk-edit-row">
          <div class="bulk-edit-row-title">${escapeHtml(account.nama_akun || 'Akun')} #${escapeHtml(id)}</div>
          <input type="hidden" name="akun[${id}][nama_akun]" value="${escapeHtml(account.nama_akun)}">
          <input type="hidden" name="akun[${id}][durasi_zoom]" value="${escapeHtml(account.durasi_zoom)}">
          <input type="hidden" name="akun[${id}][kategori]" value="belum_terjual">
          <input type="hidden" name="akun[${id}][status]" value="aktif">
          <input type="hidden" name="akun[${id}][website]" value="${escapeHtml(account.website)}">
          <input type="hidden" name="akun[${id}][max_user]" value="0">
          <input type="hidden" name="akun[${id}][expired_password]" value="">
          <div class="row">
            <div class="col-md-6 mb-3">
              <label>Username</label>
              <input type="text" name="akun[${id}][username]" class="form-control" value="${escapeHtml(account.username)}">
            </div>
            <div class="col-md-6 mb-3">
              <label>Password</label>
              <input type="text" name="akun[${id}][password]" class="form-control" value="${escapeHtml(account.password)}">
            </div>
            <div class="col-md-12 mb-3">
              <label>Note</label>
              <textarea name="akun[${id}][note]" rows="3" class="form-control">${escapeHtml(account.note)}</textarea>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="bulk-edit-row">
        <div class="bulk-edit-row-title">${escapeHtml(account.nama_akun || 'Akun')} #${escapeHtml(id)}</div>
        <div class="row">
          <div class="col-md-6 mb-3">
            <label>Nama Akun</label>
            <input type="text" name="akun[${id}][nama_akun]" class="form-control bulk-product-name" value="${escapeHtml(account.nama_akun)}">
          </div>
          <div class="col-md-6 mb-3 zoom-duration-field" ${String(account.nama_akun || '').trim().toUpperCase().startsWith('ZOOM') ? '' : 'hidden'}>
            <label>Variasi Zoom</label>
            <select name="akun[${id}][durasi_zoom]" class="form-select zoom-duration-select">
              <option value="">Pilih variasi</option>
              <option value="14_hari" ${selectedOption(account.durasi_zoom, '14_hari')}>14 Hari</option>
              <option value="1_bulan" ${selectedOption(account.durasi_zoom, '1_bulan')}>1 Bulan</option>
            </select>
          </div>
          <div class="col-md-6 mb-3">
            <label>Kategori</label>
            <select name="akun[${id}][kategori]" class="form-select">
              <option value="private" ${selectedOption(account.kategori, 'private')}>Private</option>
              <option value="sharing" ${selectedOption(account.kategori, 'sharing')}>Sharing</option>
              <option value="belum_terjual" ${selectedOption(account.kategori, 'belum_terjual')}>Belum Terjual</option>
              <option value="done" ${selectedOption(account.kategori, 'done')}>Done</option>
              <option value="1bulan" ${selectedOption(account.kategori, '1bulan')}>1 Bulan</option>
              <option value="2bulan" ${selectedOption(account.kategori, '2bulan')}>2 Bulan</option>
              <option value="3bulan" ${selectedOption(account.kategori, '3bulan')}>3 Bulan</option>
              <option value="4bulan" ${selectedOption(account.kategori, '4bulan')}>4 Bulan</option>
              <option value="1tahun" ${selectedOption(account.kategori, '1tahun')}>1 Tahun</option>
            </select>
          </div>
          <div class="col-md-6 mb-3">
            <label>Status</label>
            <select name="akun[${id}][status]" class="form-select">
              <option value="aktif" ${selectedOption(account.status, 'aktif')}>Aktif</option>
              <option value="verif" ${selectedOption(account.status, 'verif')}>Verif</option>
              <option value="deactived" ${selectedOption(account.status, 'deactived')}>Akun Bermasalah</option>
              <option value="ban" ${selectedOption(account.status, 'ban')}>Ban</option>
              <option value="tidak_preimum" ${selectedOption(account.status, 'tidak_preimum')}>Tidak Premium</option>
              <option value="lainnya" ${selectedOption(account.status, 'lainnya')}>Lainnya</option>
              <option value="terjual" ${selectedOption(account.status, 'terjual')}>Terjual</option>
            </select>
          </div>
          <div class="col-md-6 mb-3">
            <label>Username</label>
            <input type="text" name="akun[${id}][username]" class="form-control" value="${escapeHtml(account.username)}">
          </div>
          <div class="col-md-6 mb-3">
            <label>Password</label>
            <input type="text" name="akun[${id}][password]" class="form-control" value="${escapeHtml(account.password)}">
          </div>
          <div class="col-md-6 mb-3">
            <label>${String(account.nama_akun || '').trim().toUpperCase() === 'ADOBE' ? 'Akses' : 'Website'}</label>
            <input type="text" name="akun[${id}][website]" class="form-control" value="${escapeHtml(account.website)}">
          </div>
          <div class="col-md-6 mb-3">
            <label>Password Akses</label>
            <input type="text" name="akun[${id}][password_akses]" class="form-control" value="${escapeHtml(account.password_akses)}">
          </div>
          <div class="col-md-6 mb-3">
            <label>Max User</label>
            <input type="number" name="akun[${id}][max_user]" class="form-control" value="${escapeHtml(account.max_user)}">
          </div>
          <div class="col-md-6 mb-3">
            <label>Expired Password</label>
            <input type="date" name="akun[${id}][expired_password]" class="form-control" value="${escapeHtml(account.expired_password)}">
          </div>
          <div class="col-md-12 mb-3">
            <label>Note</label>
            <textarea name="akun[${id}][note]" rows="3" class="form-control">${escapeHtml(account.note)}</textarea>
          </div>
        </div>
      </div>
    `;
  }

  function openBulkEditModal() {
    const selectedAccounts = akunBulkData.filter(function(account) {
      return selectedBulkAkun.has(String(account.id_akun));
    });
    const container = document.getElementById('bulkEditContainer');
    const modalEl = document.getElementById('bulkEditModal');

    if (!selectedAccounts.length || !container || !modalEl) {
      showCrudMessage('Pilih akun yang ingin diedit');
      return;
    }

    container.innerHTML = selectedAccounts.map(buildBulkEditRow).join('');
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }

  document.addEventListener('change', function(e) {
    if (e.target.classList.contains('bulk-product-name')) {
      const row = e.target.closest('.bulk-edit-row');
      const field = row ? row.querySelector('.zoom-duration-field') : null;
      const select = field ? field.querySelector('.zoom-duration-select') : null;
      const isZoom = e.target.value.trim().toUpperCase().startsWith('ZOOM');
      if (field) field.hidden = !isZoom;
      if (select) {
        select.required = isZoom;
        if (!isZoom) select.value = '';
      }
      return;
    }

    const rowCheck = e.target.closest('.bulk-akun-check');

    if (rowCheck) {
      if (rowCheck.checked) {
        selectedBulkAkun.add(rowCheck.value);
      } else {
        selectedBulkAkun.delete(rowCheck.value);
      }
      updateBulkSelectionUi();
      return;
    }

    if (e.target.id === 'bulkCheckAll') {
      getVisibleBulkChecks().forEach(function(check) {
        if (e.target.checked) {
          selectedBulkAkun.add(check.value);
        } else {
          selectedBulkAkun.delete(check.value);
        }
      });
      updateBulkSelectionUi();
    }
  });

  function parseJsonResponse(response) {
    return response.text().then(function(text) {
      try {
        return JSON.parse(text);
      } catch (error) {
        return {
          status: response.ok ? 'success' : 'error',
          message: response.ok ? 'Berhasil diproses' : 'Gagal memproses request'
        };
      }
    });
  }

  function closeModalFromElement(element) {
    const modalEl = element ? element.closest('.modal') : null;

    if (!modalEl || !window.bootstrap) return;

    const modal = bootstrap.Modal.getInstance(modalEl) || bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.hide();
  }

  function syncKelolaSummaryCards(doc) {
    const currentMetricGrid = document.querySelector('.kelola-metric-grid');
    const latestMetricGrid = doc.querySelector('.kelola-metric-grid');
    if (currentMetricGrid && latestMetricGrid) {
      currentMetricGrid.innerHTML = latestMetricGrid.innerHTML;
    }

    const currentInfoCards = document.querySelectorAll('.section.dashboard .info-card');
    const latestInfoCards = doc.querySelectorAll('.section.dashboard .info-card');
    if (currentInfoCards.length && currentInfoCards.length === latestInfoCards.length) {
      currentInfoCards.forEach(function(card, idx) {
        card.innerHTML = latestInfoCards[idx].innerHTML;
      });
    }
  }

  function refreshKelolaAkunTable(resetPage = false, preserveSelection = false, preloadedDoc = null) {
    const fetchPromise = preloadedDoc ? Promise.resolve(null) : fetch(window.location.href, {
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      },
      cache: 'no-store'
    })
    return fetchPromise.then(function(response) {
        return response ? response.text() : null;
      })
      .then(function(html) {
        const doc = preloadedDoc || new DOMParser().parseFromString(html, 'text/html');
        syncKelolaSummaryCards(doc);
        const table = document.getElementById('tableAkun');
        const currentBody = document.querySelector('#tableAkun tbody');
        const latestBody = doc.querySelector('#tableAkun tbody');
        const currentData = document.querySelector('#bulkAkunData');
        const latestData = doc.querySelector('#bulkAkunData');

        if (currentBody && latestBody) {
          currentBody.innerHTML = latestBody.innerHTML;
        }

        if (currentData && latestData) {
          currentData.textContent = latestData.textContent;
          akunBulkData = readBulkAkunData(document);
        }

        document.querySelectorAll('.modal[id^="editModal"]').forEach(function(modal) {
          modal.remove();
        });

        doc.querySelectorAll('.modal[id^="editModal"]').forEach(function(modal) {
          document.body.appendChild(modal.cloneNode(true));
        });

        if (preserveSelection) {
          const validIds = new Set(akunBulkData.map(function(item) { return String(item.id_akun); }));
          Array.from(selectedBulkAkun).forEach(function(id) {
            if (!validIds.has(String(id))) selectedBulkAkun.delete(id);
          });
        } else {
          selectedBulkAkun.clear();
        }

        if (typeof window.kelolaAkunRenderTable === 'function') {
          window.kelolaAkunRenderTable(resetPage);
        }

        updateBulkSelectionUi();
      });
  }

  window.kevstoreRealtimeSync = function(doc) {
    return refreshKelolaAkunTable(false, true, doc);
  };

  function submitAjaxForm(form) {
    const button = form.querySelector('[type="submit"]');

    if (button) button.disabled = true;

    return fetch(form.action, {
      method: 'POST',
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: new FormData(form)
    })
      .then(parseJsonResponse)
      .then(function(result) {
        if (result.status !== 'success') {
          throw new Error(result.message || 'Request gagal diproses');
        }

        closeModalFromElement(form);
        form.reset();
        showCrudMessage(result.message || 'Data berhasil disimpan');
        return refreshKelolaAkunTable();
      })
      .catch(function(error) {
        showCrudMessage(error.message || 'Request gagal diproses');
      })
      .finally(function() {
        if (button) button.disabled = false;
      });
  }

  document.addEventListener('submit', function(e) {
    const form = e.target;

    if (
      form.matches('#bulkEditSelectForm') ||
      form.matches('#formTambahAkun') ||
      form.matches('#formBulkEditAkun') ||
      form.matches('.form-edit-akun')
    ) {
      e.preventDefault();
      if (form.matches('#bulkEditSelectForm')) {
        openBulkEditModal();
        return;
      }
      submitAjaxForm(form);
    }
  });

  document.addEventListener('click', function(e) {
    const bulkDeleteButton = e.target.closest('#bulkDeleteButton');
    if (bulkDeleteButton) {
      deleteSelectedAccounts();
      return;
    }

    const tambahButton = e.target.closest('[data-bs-target="#tambahModal"]');

    if (tambahButton && window.bootstrap) {
      const modalEl = document.getElementById('tambahModal');
      if (modalEl) bootstrap.Modal.getOrCreateInstance(modalEl).show();
      return;
    }

    const editButton = e.target.closest('[data-bs-target^="#editModal"]');

    if (editButton && window.bootstrap) {
      const modalEl = document.querySelector(editButton.getAttribute('data-bs-target'));
      if (modalEl) bootstrap.Modal.getOrCreateInstance(modalEl).show();
      return;
    }

    const deleteButton = e.target.closest('[data-delete-akun]');

    if (!deleteButton) return;

    e.preventDefault();

    if (!confirm('Yakin ingin menghapus akun ini?')) {
      return;
    }

    fetch(deleteButton.href, {
      method: 'POST',
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      }
    })
      .then(parseJsonResponse)
      .then(function(result) {
        if (result.status !== 'success') {
          throw new Error(result.message || 'Akun gagal dihapus');
        }

        showCrudMessage(result.message || 'Akun berhasil dihapus');
        return refreshKelolaAkunTable();
      })
      .catch(function(error) {
        showCrudMessage(error.message || 'Akun gagal dihapus');
      });
  });

  setTimeout(updateBulkSelectionUi, 0);
</script>
