window.KevPages = window.KevPages || {};

window.KevPages.renderChatAI = async function (root, ctx) {
  const { esc, normStatus, toast } = window.Kev;
  const st = ctx.chatState;

  const loadConversations = async () => {
    try {
      const res = await window.Kev.invoke("api:get", "api/chat/conversations");
      st.conversations = res.conversations || [];
    } catch {
      st.conversations = st.conversations || [];
    }
  };

  const loadPrompts = async () => {
    if (st.promptsLoaded) return;
    st.promptsLoaded = true;
    try {
      const res = await window.Kev.invoke("api:get", "api/chat/prompts");
      st.prompts = res.prompts || [];
    } catch {
      st.prompts = [
        { title: "Cek Stok", prompt_body: "berapa stok hari ini" },
        { title: "Tambah Akun", prompt_body: "tambah\nusername|password|catatan" },
        { title: "Salin No Pesanan", prompt_body: "salin no pesanan saja\nNo. Pesanan " },
      ];
    }
  };

  const loadMessages = async (convId) => {
    if (!convId) {
      st.messages = [];
      return;
    }
    try {
      const res = await window.Kev.invoke("api:get", `api/chat/messages?conversation_id=${convId}`);
      st.messages = res.messages || res.data || [];
    } catch {
      st.messages = st.messages || [];
    }
  };

  const offlineLocalAnswer = (query) => {
    const q = query.trim().toLowerCase();
    const accounts = ctx.accounts || [];
    if (q.includes("stok")) {
      const counts = { SPOTIFY: 0, "APPLE MUSIC": 0, GEMINI: 0, ZOOM: 0, ADOBE: 0 };
      for (const a of accounts) {
        let p = String(a.nama_akun || "").toUpperCase();
        if (p.startsWith("ZOOM")) p = "ZOOM";
        if (p in counts && a.kategori === "belum_terjual" && normStatus(a.status) === "aktif") {
          counts[p] += 1;
        }
      }
      return `[Mode Offline - Backup Lokal]\nStok siap jual saat ini:\n- Spotify: ${counts.SPOTIFY}\n- Apple Music: ${counts["APPLE MUSIC"]}\n- Gemini: ${counts.GEMINI}\n- Zoom: ${counts.ZOOM}\n- Adobe: ${counts.ADOBE}`;
    }
    const hits = accounts.filter((a) => `${a.nama_akun} ${a.username} ${a.note || ""}`.toLowerCase().includes(q)).slice(0, 5);
    if (hits.length > 0) {
      return (
        `[Mode Offline - Pencarian Backup Lokal (${hits.length} hasil)]\n` +
        hits.map((a, i) => `${i + 1}. ${a.nama_akun} | ${a.username} | ${a.password} | ${a.status}`).join("\n")
      );
    }
    return "Server web sedang offline sehingga AI cloud tidak terjangkau. Anda tetap dapat menanyakan stok (`berapa stok hari ini`) atau mencari username dari backup lokal.";
  };

  const draw = () => {
    root.innerHTML = `
      <div class="pagetitle">
        <h1>Chat AI (Violence AI)</h1>
        <nav><ol class="breadcrumb"><li class="breadcrumb-item"><a href="javascript:void(0)" data-go-home>Admin</a></li><li class="breadcrumb-item active">Chat AI</li></ol></nav>
      </div>

      <section class="section">
        <div class="ks-chat-shell">
          <!-- History Sidebar -->
          <aside class="ks-chat-sidebar">
            <div class="p-3 border-bottom border-secondary border-opacity-25 d-flex justify-content-between align-items-center">
              <span class="fw-bold small text-white">Riwayat Chat</span>
              <button type="button" class="btn btn-sm btn-primary" id="chatNewBtn"><i class="bi bi-plus-lg me-1"></i> Baru</button>
            </div>
            <div class="ks-chat-history">
              ${(st.conversations || [])
                .map(
                  (c) => `
                <div class="d-flex align-items-center justify-content-between gap-1 mb-1 p-2 rounded-3 ${Number(st.activeConvId) === Number(c.id) ? "bg-primary bg-opacity-25 border border-primary border-opacity-50" : ""}" style="cursor:pointer;">
                  <div class="text-truncate small text-light flex-grow-1 chat-conv-item" data-id="${c.id}">${esc(c.title || `Chat #${c.id}`)}</div>
                  <button type="button" class="btn btn-sm text-danger p-0 px-1 chat-conv-del" data-id="${c.id}" title="Hapus"><i class="bi bi-trash3"></i></button>
                </div>`,
                )
                .join("")}
              ${(st.conversations || []).length === 0 ? `<div class="small text-secondary text-center py-4">Belum ada riwayat percakapan.</div>` : ""}
            </div>
          </aside>

          <!-- Main Chat Area -->
          <div class="ks-chat-main">
            <div class="p-3 border-bottom border-secondary border-opacity-25 d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div class="d-flex align-items-center gap-2">
                <i class="bi bi-stars text-info fs-5"></i>
                <span class="fw-bold text-white">Violence AI</span>
                <select id="chatModelSel" class="form-select form-select-sm" style="width:auto;">
                  <option value="gemini" ${st.model === "gemini" ? "selected" : ""}>Gemini AI</option>
                  <option value="local" ${st.model === "local" ? "selected" : ""}>Lokal</option>
                </select>
              </div>
              <div class="d-flex flex-wrap gap-1">
                ${(st.prompts || [])
                  .slice(0, 4)
                  .map(
                    (pr, i) =>
                      `<button type="button" class="btn btn-sm btn-outline-info chat-prompt-btn" data-pidx="${i}" style="font-size:11px;">${esc(pr.title || pr.command)}</button>`,
                  )
                  .join("")}
              </div>
            </div>

            <div class="ks-chat-thread" id="chatThreadBox">
              ${
                (st.messages || []).length === 0
                  ? `<div class="text-center my-auto text-secondary py-5">
                      <i class="bi bi-chat-dots fs-1 text-info d-block mb-2"></i>
                      <div class="fw-semibold text-white">Mulai percakapan dengan Violence AI</div>
                      <div class="small">Ketik perintah atau pilih salah satu template prompt di atas.</div>
                    </div>`
                  : (st.messages || [])
                      .map((m) => {
                        const role = m.role === "user" ? "user" : "assistant";
                        const text = m.content || m.message || "";
                        return `
                        <div class="ks-chat-bubble ${role}">
                          <div>${esc(text)}</div>
                          ${
                            role === "assistant"
                              ? `<div class="mt-2 text-end"><button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2 chat-copy-msg" data-text="${esc(text)}" style="font-size:11px;"><i class="bi bi-clipboard me-1"></i>Salin</button></div>`
                              : ""
                          }
                        </div>`;
                      })
                      .join("")
              }
              ${st.sending ? `<div class="ks-chat-bubble assistant text-info"><span class="spinner-border spinner-border-sm me-2"></span>Menghubungi Violence AI...</div>` : ""}
            </div>

            <form id="chatSendForm" class="p-3 border-top border-secondary border-opacity-25">
              <div class="input-group">
                <textarea id="chatComposerInput" rows="2" class="form-control" placeholder="Tulis pesan atau perintah untuk Violence AI..." style="resize:none;">${esc(st.draft || "")}</textarea>
                <button class="btn btn-primary px-4" type="submit" ${st.sending ? "disabled" : ""}><i class="bi bi-send-fill me-1"></i> Kirim</button>
              </div>
            </form>
          </div>
        </div>
      </section>
    `;

    const threadBox = document.getElementById("chatThreadBox");
    if (threadBox) threadBox.scrollTop = threadBox.scrollHeight;

    root.querySelector("[data-go-home]")?.addEventListener("click", () => ctx.navigate("dashboard"));
    document.getElementById("chatNewBtn")?.addEventListener("click", () => {
      st.activeConvId = null;
      st.messages = [];
      draw();
    });
    document.getElementById("chatModelSel")?.addEventListener("change", (e) => {
      st.model = e.target.value;
    });
    root.querySelectorAll(".chat-conv-item").forEach((el) => {
      el.addEventListener("click", async () => {
        st.activeConvId = Number(el.getAttribute("data-id"));
        await loadMessages(st.activeConvId);
        draw();
      });
    });
    root.querySelectorAll(".chat-conv-del").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const id = Number(btn.getAttribute("data-id"));
        try {
          await window.Kev.invoke("api:post", "api/chat/delete", { conversation_id: id });
          if (Number(st.activeConvId) === id) {
            st.activeConvId = null;
            st.messages = [];
          }
          await loadConversations();
          draw();
        } catch (err) {
          toast(err.message || "Gagal menghapus percakapan.", "danger");
        }
      });
    });
    root.querySelectorAll(".chat-prompt-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pr = st.prompts[Number(btn.getAttribute("data-pidx"))];
        const inp = document.getElementById("chatComposerInput");
        if (pr && inp) {
          inp.value = pr.prompt_body || pr.command || "";
          st.draft = inp.value;
          inp.focus();
        }
      });
    });
    root.querySelectorAll(".chat-copy-msg").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await navigator.clipboard.writeText(btn.getAttribute("data-text") || "");
        toast("Pesan disalin.");
      });
    });

    const inp = document.getElementById("chatComposerInput");
    inp?.addEventListener("input", () => {
      st.draft = inp.value;
    });
    inp?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        document.getElementById("chatSendForm")?.requestSubmit();
      }
    });

    document.getElementById("chatSendForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = (document.getElementById("chatComposerInput")?.value || "").trim();
      if (!text || st.sending) return;
      st.draft = "";
      st.sending = true;
      st.messages.push({ role: "user", content: text });
      draw();
      try {
        const res = await window.Kev.invoke("api:post", "api/chat/send", {
          conversation_id: st.activeConvId || 0,
          content: text,
          ai_model: st.model || "gemini",
        });
        if (res.deleted_conversation) {
          st.activeConvId = null;
          st.messages = [];
          await loadConversations();
        } else {
          if (res.conversation_id) st.activeConvId = res.conversation_id;
          if (res.assistant_message) {
            st.messages.push(res.assistant_message);
          } else if (res.reply) {
            st.messages.push({ role: "assistant", content: res.reply });
          } else {
            await loadMessages(st.activeConvId);
          }
          await loadConversations();
        }
      } catch {
        st.messages.push({ role: "assistant", content: offlineLocalAnswer(text) });
      } finally {
        st.sending = false;
        draw();
      }
    });
  };

  await Promise.all([loadConversations(), loadPrompts()]);
  if (st.activeConvId && (!st.messages || st.messages.length === 0)) {
    await loadMessages(st.activeConvId);
  }
  draw();
};
