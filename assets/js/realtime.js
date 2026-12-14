(function() {
  const cfg = window.KEVSTORE_REALTIME || {};
  if (!cfg.enabled) {
    return;
  }

  const state = {
    currentVersion: String(cfg.initialVersion || '0'),
    wsConnected: false,
    pollTimer: null,
    safetyPollTimer: null,
    syncInFlight: false,
    pendingSync: false,
    pendingScopes: new Set(),
    socket: null,
    lastLatencyMs: null,
    lastVersionCheckAt: 0
  };

  const syncChannel = typeof window.BroadcastChannel === 'function'
    ? new window.BroadcastChannel('kevstore_realtime')
    : null;

  function broadcastVersion(version, scopes) {
    if (!syncChannel || !version) return;
    try {
      syncChannel.postMessage({
        type: 'version',
        version: String(version),
        scopes: Array.isArray(scopes) ? scopes : []
      });
    } catch (_) {
      // Abaikan jika channel tidak tersedia
    }
  }

  function updateStatusBadge(mode, label, title) {
    const badge = document.getElementById('realtimeStatusBadge');
    if (!badge) return;

    badge.classList.remove('rt-ws', 'rt-poll', 'rt-offline');
    badge.classList.add(mode);

    const textEl = badge.querySelector('.rt-label');
    if (textEl) {
      textEl.textContent = label;
    }
    if (title) {
      badge.title = title;
    }
  }

  function isFilterControl(el) {
    if (!el || !el.matches) return false;
    return el.matches(
      '#kelolaTableSearch, #kelolaEntriesPerPage, #dashboardSearch, #dashboardPerPage, #dashboardProduct, #binSearch, #binProduct, #binPerPage, .datatable-input, .datatable-selector, #searchAkun, [data-realtime-allow-focus="1"]'
    );
  }

  function isInteractionBusy() {
    if (document.querySelector('.modal.show')) {
      return true;
    }

    const keepModal = document.getElementById('keepModal');
    if (keepModal) {
      const keepStyle = window.getComputedStyle(keepModal);
      if (keepModal.classList.contains('show') || (keepStyle.display && keepStyle.display !== 'none')) {
        return true;
      }
    }

    if (document.querySelector('#topbarNotifDropdown .dropdown-menu.show')) {
      return true;
    }

    const activeEl = document.activeElement;
    if (activeEl && activeEl.closest && activeEl.closest('#main')) {
      if (
        activeEl.matches(
          'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="hidden"]), textarea, select, [contenteditable="true"]'
        ) &&
        !isFilterControl(activeEl)
      ) {
        return true;
      }
    }

    return false;
  }

  function updateTopbarNotifications(doc) {
    const currentNotif = document.getElementById('topbarNotifDropdown');
    const latestNotif = doc.getElementById('topbarNotifDropdown');
    if (!currentNotif || !latestNotif) return;

    if (currentNotif.querySelector('.dropdown-menu.show')) {
      return;
    }

    currentNotif.innerHTML = latestNotif.innerHTML;
  }

  function isDedicatedFormPage(mainEl) {
    if (!mainEl) return false;
    return Boolean(
      mainEl.querySelector(
        '#formTambahAkun, form[action*="bulk_tambah_akun"], form[action*="edit_akun"], form[action*="bulk_edit_akun"], form[action*="update_password"], form[action*="update_profile"]'
      )
    );
  }

  function applyGenericMainUpdate(doc) {
    const currentMain = document.getElementById('main');
    const latestMain = doc.getElementById('main');
    if (!currentMain || !latestMain) return;

    // Jangan timpa halaman yang sedang dipakai mengisi form create/edit
    if (isDedicatedFormPage(currentMain)) {
      return;
    }

    // Halaman jenis_akun: perbarui kolom daftar tabel saja, form kiri tetap utuh
    const jenisTableCol = currentMain.querySelector('.col-lg-7');
    const latestJenisTableCol = latestMain.querySelector('.col-lg-7');
    if (currentMain.querySelector('.account-type-table') && jenisTableCol && latestJenisTableCol) {
      jenisTableCol.innerHTML = latestJenisTableCol.innerHTML;
      return;
    }

    // Halaman kepegawaian: perbarui hanya jika form absensi belum diubah user
    const absensiForm = currentMain.querySelector('form[action*="simpan_absensi"]');
    if (absensiForm) {
      if (absensiForm.dataset.dirty === '1') {
        return;
      }
      const latestSection = latestMain.querySelector('section.section');
      const currentSection = currentMain.querySelector('section.section');
      if (currentSection && latestSection) {
        currentSection.innerHTML = latestSection.innerHTML;
      }
      return;
    }

    // Halaman aktivitas (simple-datatables)
    const currentDataTable = currentMain.querySelector('table.datatable');
    const latestDataTable = latestMain.querySelector('table.datatable');
    if (currentDataTable && latestDataTable && window.KevstoreDataTables) {
      const currentBody = currentDataTable.querySelector('tbody');
      const latestBody = latestDataTable.querySelector('tbody');
      if (currentBody && latestBody) {
        const searchInput = currentMain.querySelector('.datatable-input');
        const currentQuery = searchInput ? searchInput.value : '';
        window.KevstoreDataTables.refresh(currentDataTable, function() {
          currentBody.innerHTML = latestBody.innerHTML;
        });
        const newSearchInput = currentMain.querySelector('.datatable-input');
        if (newSearchInput && currentQuery) {
          newSearchInput.value = currentQuery;
          newSearchInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
        return;
      }
    }

    // Halaman keep (notes)
    const currentKeepGrid = currentMain.querySelector('.keep-grid');
    const latestKeepGrid = latestMain.querySelector('.keep-grid');
    if (currentKeepGrid && latestKeepGrid) {
      currentKeepGrid.innerHTML = latestKeepGrid.innerHTML;
      return;
    }

    // Halaman user dashboard: pertahankan query searchAkun dan grup collapse notif yang terbuka
    const userSearchInput = currentMain.querySelector('#searchAkun');
    if (userSearchInput && currentMain.querySelector('#tableAkun')) {
      const query = userSearchInput.value;
      const openCollapseIds = Array.from(currentMain.querySelectorAll('.collapse.show'))
        .map(function(el) { return el.id; })
        .filter(Boolean);
      const currentSection = currentMain.querySelector('section.section');
      const latestSection = latestMain.querySelector('section.section');
      if (currentSection && latestSection) {
        currentSection.innerHTML = latestSection.innerHTML;
        openCollapseIds.forEach(function(id) {
          const target = currentMain.querySelector('#' + CSS.escape(id));
          if (target) target.classList.add('show');
        });
        const nextSearch = currentMain.querySelector('#searchAkun');
        if (nextSearch && query) {
          nextSearch.value = query;
          nextSearch.dispatchEvent(new Event('keyup'));
        }
        return;
      }
    }

    // Halaman read-only lainnya (notifications, detail_akun, detail_activity, dll.)
    const currentSection = currentMain.querySelector('section.section');
    const latestSection = latestMain.querySelector('section.section');
    if (currentSection && latestSection) {
      currentSection.innerHTML = latestSection.innerHTML;
    }
  }

  function performPageSync(scopes) {
    if (state.syncInFlight) {
      state.pendingSync = true;
      (scopes || []).forEach(function(s) { state.pendingScopes.add(s); });
      return Promise.resolve();
    }

    if (isInteractionBusy()) {
      state.pendingSync = true;
      (scopes || []).forEach(function(s) { state.pendingScopes.add(s); });
      return Promise.resolve();
    }

    state.syncInFlight = true;
    state.pendingSync = false;
    const activeScopes = Array.from(state.pendingScopes);
    state.pendingScopes.clear();
    (scopes || []).forEach(function(s) {
      if (activeScopes.indexOf(s) === -1) activeScopes.push(s);
    });

    if (typeof window.kevstoreRealtimeSync === 'function' && window.kevstoreRealtimeSync.length === 0) {
      // Handler tanpa argumen doc (mis. chat.php)
      return Promise.resolve(window.kevstoreRealtimeSync())
        .catch(function(err) {
          console.error('Realtime sync handler error:', err);
        })
        .finally(function() {
          state.syncInFlight = false;
          if (state.pendingSync && !isInteractionBusy()) {
            flushPendingSync();
          }
        });
    }

    return fetch(window.location.href, {
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      },
      cache: 'no-store'
    })
      .then(function(res) {
        if (!res.ok) {
          throw new Error('HTTP ' + res.status);
        }
        return res.text();
      })
      .then(function(html) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        updateTopbarNotifications(doc);

        if (typeof window.kevstoreRealtimeSync === 'function') {
          return window.kevstoreRealtimeSync(doc, activeScopes);
        }

        applyGenericMainUpdate(doc);
      })
      .catch(function(err) {
        console.error('Realtime page sync failed:', err);
      })
      .finally(function() {
        state.syncInFlight = false;
        if (state.pendingSync && !isInteractionBusy()) {
          flushPendingSync();
        }
      });
  }

  function flushPendingSync() {
    if (!state.pendingSync || isInteractionBusy()) return;
    const scopes = Array.from(state.pendingScopes);
    state.pendingScopes.clear();
    performPageSync(scopes);
  }

  function checkVersionAndSync(forceRefresh) {
    if (!cfg.versionUrl || document.hidden) return Promise.resolve();
    state.lastVersionCheckAt = Date.now();

    return fetch(cfg.versionUrl, {
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      },
      cache: 'no-store'
    })
      .then(function(res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function(data) {
        if (!data || !data.version) return;
        const latestVersion = String(data.version);
        if (forceRefresh || latestVersion !== state.currentVersion) {
          state.currentVersion = latestVersion;
          broadcastVersion(latestVersion, []);
          return performPageSync([]);
        }
      })
      .catch(function() {
        // Diam saat jaringan sementara terputus; siklus berikutnya akan mencoba lagi
      });
  }

  function startSafetyPolling() {
    if (state.safetyPollTimer || !cfg.versionUrl) return;
    const interval = Math.max(4000, Number(cfg.wsSafetyPollMs || 4000));
    state.safetyPollTimer = setInterval(function() {
      if (!state.wsConnected || document.hidden) return;
      if (Date.now() - state.lastVersionCheckAt < interval - 500) return;
      checkVersionAndSync(false);
    }, interval);
  }

  function stopSafetyPolling() {
    if (state.safetyPollTimer) {
      clearInterval(state.safetyPollTimer);
      state.safetyPollTimer = null;
    }
  }

  function startPolling() {
    if (state.pollTimer || !cfg.versionUrl) return;
    const interval = Math.max(1500, Number(cfg.pollIntervalMs || 3000));
    state.pollTimer = setInterval(function() {
      if (!state.wsConnected && !document.hidden) {
        checkVersionAndSync(false);
      }
    }, interval);
  }

  function stopPolling() {
    if (state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
  }

  function getSocketPath() {
    const raw = String(cfg.socketPath || '/realtime/socket.io').trim();
    return '/' + raw.replace(/^\/+|\/+$/g, '');
  }

  function initSocket() {
    if (!cfg.clientUrl || typeof window.io !== 'function') {
      updateStatusBadge('rt-poll', 'Live • Sync', 'Sinkronisasi otomatis aktif (polling)');
      startPolling();
      return;
    }

    const socket = window.io(cfg.clientUrl, {
      path: getSocketPath(),
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1500,
      reconnectionDelayMax: 8000
    });
    state.socket = socket;

    function measurePing() {
      const startedAt = Date.now();
      socket.emit('ping-test', { t: startedAt });
      socket.once('pong-test', function() {
        state.lastLatencyMs = Math.max(1, Date.now() - startedAt);
        const transport = socket.io && socket.io.engine && socket.io.engine.transport
          ? socket.io.engine.transport.name
          : 'ws';
        updateStatusBadge(
          'rt-ws',
          'Live • ' + (transport === 'websocket' ? 'WS' : 'Socket'),
          'Realtime terhubung (' + transport + ' • ' + state.lastLatencyMs + 'ms)'
        );
      });
    }

    socket.on('connect', function() {
      const wasDisconnected = !state.wsConnected;
      state.wsConnected = true;
      stopPolling();
      startSafetyPolling();

      const transport = socket.io && socket.io.engine && socket.io.engine.transport
        ? socket.io.engine.transport.name
        : 'ws';
      updateStatusBadge(
        'rt-ws',
        'Live • ' + (transport === 'websocket' ? 'WS' : 'Socket'),
        'Realtime Socket.IO terhubung (' + transport + ')'
      );
      measurePing();

      if (socket.io && socket.io.engine) {
        socket.io.engine.on('upgrade', function(t) {
          updateStatusBadge(
            'rt-ws',
            'Live • ' + (t.name === 'websocket' ? 'WS' : 'Socket'),
            'Realtime Socket.IO terhubung (' + t.name + ')'
          );
        });
      }

      if (wasDisconnected) {
        checkVersionAndSync(false);
      }
    });

    socket.on('data:updated', function(payload) {
      state.lastVersionCheckAt = Date.now();
      const nextVersion = payload && payload.version ? String(payload.version) : '';
      if (nextVersion && nextVersion === state.currentVersion) {
        return;
      }
      const scopes = payload && Array.isArray(payload.scopes) ? payload.scopes : [];
      if (nextVersion) {
        state.currentVersion = nextVersion;
        broadcastVersion(nextVersion, scopes);
      }
      performPageSync(scopes);
    });

    socket.on('disconnect', function() {
      state.wsConnected = false;
      stopSafetyPolling();
      updateStatusBadge('rt-poll', 'Live • Sync', 'Koneksi Socket terputus, beralih ke sinkronisasi cadangan');
      startPolling();
    });

    socket.on('connect_error', function() {
      state.wsConnected = false;
      stopSafetyPolling();
      updateStatusBadge('rt-poll', 'Live • Sync', 'Server Socket.IO belum aktif, menggunakan sinkronisasi cadangan');
      startPolling();
    });
  }

  function loadSocketScriptAndConnect() {
    if (!cfg.clientUrl) {
      updateStatusBadge('rt-poll', 'Live • Sync', 'Sinkronisasi otomatis aktif (mode polling)');
      startPolling();
      return;
    }

    if (typeof window.io === 'function') {
      initSocket();
      return;
    }

    const script = document.createElement('script');
    script.src = cfg.clientUrl.replace(/\/+$/, '') + getSocketPath() + '/socket.io.js';
    script.async = true;
    script.onload = function() {
      initSocket();
    };
    script.onerror = function() {
      updateStatusBadge('rt-poll', 'Live • Sync', 'Socket.IO server tidak terjangkau, menggunakan sinkronisasi cadangan');
      startPolling();
    };
    document.head.appendChild(script);
  }

  document.addEventListener('change', function(event) {
    const absensiForm = event.target.closest('form[action*="simpan_absensi"]');
    if (absensiForm) {
      absensiForm.dataset.dirty = '1';
    }
  });

  document.addEventListener('hidden.bs.modal', flushPendingSync);
  document.addEventListener('hidden.bs.dropdown', flushPendingSync);
  document.addEventListener('focusout', function() {
    setTimeout(flushPendingSync, 80);
  });

  document.addEventListener('visibilitychange', function() {
    if (!document.hidden) {
      checkVersionAndSync(false);
    }
  });

  if (syncChannel) {
    syncChannel.onmessage = function(event) {
      const msg = event && event.data ? event.data : null;
      if (!msg || msg.type !== 'version' || !msg.version) return;
      const nextVersion = String(msg.version);
      if (nextVersion === state.currentVersion) return;
      state.currentVersion = nextVersion;
      performPageSync(Array.isArray(msg.scopes) ? msg.scopes : []);
    };
  }

  window.KevstoreRealtime = {
    syncNow: function(scopes) {
      return performPageSync(scopes || []);
    },
    checkNow: function(forceRefresh) {
      return checkVersionAndSync(Boolean(forceRefresh));
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadSocketScriptAndConnect);
  } else {
    loadSocketScriptAndConnect();
  }
})();
