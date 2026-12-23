document.addEventListener("DOMContentLoaded", async () => {
  const API_BASE = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" ? "" : "https://oauth2-camoli.onrender.com";
  const TOKEN_KEY = "camoli_session_token";

  // Odbierz token z hash po powrocie z OAuth na Renderze
  if (window.location.hash.includes("token=")) {
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    const token = hashParams.get("token");
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    }
    history.replaceState(null, "", window.location.pathname + window.location.search);
  }

  function getAuthHeaders(extra = {}) {
    const token = localStorage.getItem(TOKEN_KEY);
    return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
  }

  const defaultTab = "overview";
  const guildLabel = document.getElementById("guild-label");
  const logoutBtn = document.getElementById("logout-btn");
  const backToPickerBtn = document.getElementById("back-to-picker-btn");
  const topServerPill = document.getElementById("top-server-pill");
  const refreshBtn = document.getElementById("refresh-guilds-btn");
  const refreshOverviewBtn = document.getElementById("refresh-overview-btn");
  const pickerBox = document.getElementById("server-picker");
  const pickerGrid = document.getElementById("server-picker-grid");
  const pickerTitle = document.getElementById("server-picker-title");
  const workspaceBox = document.getElementById("dashboard-workspace");
  const buttons = document.querySelectorAll("[data-tab]");
  const panels = document.querySelectorAll(".tab-panel");
  const searchInput = document.getElementById("server-search");
  const sidebar = document.getElementById("dashboard-sidebar");
  const sidebarScrim = document.getElementById("sidebar-scrim");
  let guildCache = [];

  let activeGuildId = null;
  let activeUser = null;
  let dirtyForm = null;

  function showToast(message, isError = false) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = `dash-toast ${isError ? "is-error" : ""}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 4500);
  }

  async function api(url, options = {}) {
    const res = await fetch(`${API_BASE}${url}`, {
      cache: "no-store",
      ...options,
      credentials: "include",
      headers: getAuthHeaders({ "Content-Type": "application/json", ...(options.headers || {}) }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) { localStorage.removeItem(TOKEN_KEY); window.location.href = "/verify"; throw new Error("Sesja wygasła."); }
    if (!res.ok) throw new Error(data.error || "Wystąpił błąd.");
    return data;
  }

  function parsePath() {
    const parts = window.location.pathname.split("/").filter(Boolean);
    const guildId = parts[0] === "dashboard" && parts[1] ? parts[1] : null;
    const tab = parts[0] === "dashboard" && parts[2] ? parts[2] : defaultTab;
    return { guildId, tab };
  }

  function recordAction(guildId, actionText) {
    const key = `camoli_actions_${guildId}`;
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    const now = new Date().toISOString().slice(0, 19).replace("T", " ");
    list.unshift({
      time: now,
      user: activeUser?.username || "Admin",
      action: actionText,
    });
    localStorage.setItem(key, JSON.stringify(list.slice(0, 12)));
    renderRecentActions(guildId);
  }

  function renderRecentActions(guildId) {
    const tbody = document.getElementById("recent-actions-body");
    if (!tbody) return;
    const list = JSON.parse(localStorage.getItem(`camoli_actions_${guildId}`) || "[]");
    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3" class="carl-muted">Brak ostatnich zmian w tej sesji.</td></tr>';
      return;
    }
    tbody.innerHTML = list
      .map(
        (item) => `
      <tr>
        <td>${item.time}</td>
        <td>${item.user}</td>
        <td><code>${item.action}</code></td>
      </tr>`,
      )
      .join("");
  }

  async function ensureAuth() {
    let data;
    try { const res = await fetch(`${API_BASE}/api/auth/me`, { cache: "no-store", credentials: "include", headers: getAuthHeaders() }); data = await res.json(); }
    catch { window.location.href = "/verify"; return null; }
    if (!data.authenticated) {
      localStorage.removeItem(TOKEN_KEY);
      window.location.href = "/verify";
      return null;
    }
    activeUser = data.user;
    const userChip = document.getElementById("user-chip");
    const userName = document.getElementById("user-name");
    const userAvatar = document.getElementById("user-avatar");
    if (userChip && userName && userAvatar) {
      userChip.hidden = false;
      userName.textContent = data.user.username;
      if (data.user.avatar && data.user.sub) {
        userAvatar.innerHTML = `<img src="https://cdn.discordapp.com/avatars/${data.user.sub}/${data.user.avatar}.png?size=64" alt="">`;
      } else {
        userAvatar.textContent = data.user.username.slice(0, 1).toUpperCase();
      }
    }
    return data.user;
  }

  async function loadGuildSettings(guildId) {
    try {
      setDirtyForm(null);
      const guilds = await api("/api/guilds");
      const allowed = guilds.find((g) => g.id === guildId && g.hasBot);
      if (!allowed) { showToast("Ten serwer nie ma bota lub nie masz do niego dostępu.", true); history.replaceState({}, "", "/dashboard"); await loadServerPicker(activeUser); return; }
      const s = await api(`/api/guilds/${guildId}/settings`);

      if (guildLabel) guildLabel.textContent = s.guildName || guildId;
      const topName = document.getElementById("top-server-name");
      const topIcon = document.getElementById("top-server-icon");
      if (topServerPill) topServerPill.hidden = false;
      if (topName) topName.textContent = s.guildName || guildId;
      if (topIcon) topIcon.textContent = (s.guildName || "S").slice(0, 1).toUpperCase();
      const sidebarName = document.getElementById("sidebar-server-name");
      const sidebarIcon = document.getElementById("sidebar-server-icon");
      if (sidebarName) sidebarName.textContent = s.guildName || guildId;
      if (sidebarIcon) sidebarIcon.textContent = (s.guildName || "S").slice(0, 1).toUpperCase();

      document.getElementById("welcome-enabled").checked = Boolean(s.welcome.enabled);
      document.getElementById("welcome-channel").value = s.welcome.channelName || "";
      document.getElementById("welcome-message").value = s.welcome.message || "";

      document.getElementById("rr-enabled").checked = Boolean(s.reactionRoles.enabled);
      document.getElementById("rr-channel").value = s.reactionRoles.channelName || "";
      document.getElementById("rr-message-id").value = s.reactionRoles.messageId || "";
      document.getElementById("rr-mappings").value = s.reactionRoles.mappings || "";

      document.getElementById("automod-enabled").checked = Boolean(s.automod.enabled);
      document.getElementById("automod-antispam").checked = Boolean(s.automod.antiSpam);
      document.getElementById("automod-links").checked = Boolean(s.automod.blockLinks);
      document.getElementById("automod-mentions").checked = Boolean(s.automod.antiMassMention);
      document.getElementById("automod-max-mentions").value = s.automod.maxMentions ?? 5;

      document.getElementById("logs-enabled").checked = Boolean(s.logs.enabled);
      document.getElementById("logs-channel").value = s.logs.channelName || "";
      document.getElementById("logs-deletes").checked = Boolean(s.logs.logDeletes);
      document.getElementById("logs-edits").checked = Boolean(s.logs.logEdits);
      document.getElementById("logs-joins").checked = Boolean(s.logs.logJoins);

      document.getElementById("mod-enabled").checked = Boolean(s.moderation.enabled);
      document.getElementById("mod-mute-role").value = s.moderation.muteRoleName || "";
      document.getElementById("mod-warn-limit").value = s.moderation.warnLimit ?? 3;
      document.getElementById("mod-autokick").checked = Boolean(s.moderation.autoKickOnWarnLimit);

      renderRecentActions(guildId);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function saveModuleSettings(formEl, moduleKey, payload, actionLabel) {
    const submitBtn = formEl.querySelector('button[type="submit"]');
    const originalText = submitBtn ? submitBtn.textContent : "";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Zapisywanie...";
    }
    try {
      await api(`/api/guilds/${activeGuildId}/settings`, {
        method: "PUT",
        body: JSON.stringify({ [moduleKey]: payload }),
      });
      showToast("Ustawienia zostały zapisane w Firestore.");
      recordAction(activeGuildId, actionLabel);
      if (dirtyForm === formEl) setDirtyForm(null);
    } catch (err) {
      showToast(err.message, true);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    }
  }

  function setDirtyForm(form) {
    dirtyForm = form;
    const bar = document.getElementById("save-bar");
    if (bar) bar.hidden = !form;
  }
  document.querySelectorAll(".settings-form").forEach((form) => form.addEventListener("input", () => setDirtyForm(form)));
  document.getElementById("save-changes-btn")?.addEventListener("click", () => dirtyForm?.requestSubmit());

  async function loadServerPicker(user) {
    if (workspaceBox) workspaceBox.hidden = true;
    if (topServerPill) topServerPill.hidden = true;
    if (pickerBox) pickerBox.hidden = false;
    if (pickerTitle && user) {
      pickerTitle.textContent = `Cześć, ${user.username}! Wybierz serwer, aby rozpocząć`;
    }
    if (!pickerGrid) return;

    pickerGrid.innerHTML = '<p class="carl-muted">Ładuję Twoje serwery z Discorda...</p>';
    try {
      const guilds = await api("/api/guilds");
      guildCache = guilds;
      if (!Array.isArray(guilds) || guilds.length === 0) {
        pickerGrid.innerHTML = '<p class="carl-muted">Brak serwerów z uprawnieniem MANAGE_GUILD lub ADMINISTRATOR.</p>';
        return;
      }

      pickerGrid.innerHTML = "";
      renderGuilds();
    } catch (err) {
      pickerGrid.innerHTML = `<p class="carl-muted">${err.message}</p>`;
    }
  }

  function renderGuilds() {
    if (!pickerGrid) return;
    const query = (searchInput?.value || "").trim().toLocaleLowerCase("pl");
    const visible = guildCache.filter((g) => g.name.toLocaleLowerCase("pl").includes(query));
    document.getElementById("server-count").textContent = `${visible.length} serwerów`;
    pickerGrid.replaceChildren();
    if (!visible.length) { pickerGrid.innerHTML = '<p class="carl-muted">Nie znaleziono serwerów.</p>'; return; }
    visible.forEach((g) => {
        const item = document.createElement("article");
        item.className = `server-card ${g.hasBot ? "" : "is-unavailable"}`;
        const avatar = g.icon ? `<img class="server-icon" src="${g.icon}" alt="">` : `<span class="server-icon">${g.name.slice(0,1).toUpperCase()}</span>`;
        const action = g.hasBot ? `<button class="server-action manage" type="button">Zarządzaj</button>` : `<a class="server-action" href="${g.inviteUrl}" target="_blank" rel="noopener">Zaproś bota</a>`;
        item.innerHTML = `${avatar}<div class="server-info"><strong>${g.name.replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}</strong><small class="server-badge">${g.hasBot ? "Bot jest na serwerze" : "Bot nie został dodany"}</small></div>${action}`;
        item.querySelector("button")?.addEventListener("click", () => {
          history.pushState(
            { guildId: g.id, tab: defaultTab },
            "",
            `/dashboard/${g.id}/${defaultTab}`,
          );
          showWorkspace(g.id, defaultTab);
        });
        pickerGrid.appendChild(item);
      });
  }

  function openTab(guildId, tabName, updateUrl = true) {
    const targetPanel = document.getElementById(`tab-${tabName}`);
    const activeTab = targetPanel ? tabName : defaultTab;

    panels.forEach((panel) => {
      panel.hidden = panel.id !== `tab-${activeTab}`;
    });

    buttons.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.tab === activeTab);
    });

    if (updateUrl) {
      const nextUrl = `/dashboard/${guildId}/${activeTab}`;
      if (window.location.pathname !== nextUrl) {
        history.pushState({ guildId, tab: activeTab }, "", nextUrl);
      }
    }
  }

  async function showWorkspace(guildId, tabName) {
    activeGuildId = guildId;
    if (pickerBox) pickerBox.hidden = true;
    if (workspaceBox) workspaceBox.hidden = false;
    openTab(guildId, tabName, false);
    await loadGuildSettings(guildId);
  }

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const { guildId } = parsePath();
      if (guildId) openTab(guildId, btn.dataset.tab, true);
    });
  });

  document.querySelectorAll("[data-goto]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (activeGuildId) openTab(activeGuildId, btn.dataset.goto, true);
    });
  });

  async function goToPicker() {
    history.pushState({}, "", "/dashboard");
    const currentUser = await ensureAuth();
    if (currentUser) await loadServerPicker(currentUser);
  }

  if (backToPickerBtn) backToPickerBtn.addEventListener("click", goToPicker);
  if (topServerPill) topServerPill.addEventListener("click", goToPicker);

  if (refreshBtn) {
    refreshBtn.addEventListener("click", async () => {
      const currentUser = await ensureAuth();
      if (currentUser) await loadServerPicker(currentUser);
    });
  }

  if (refreshOverviewBtn) {
    refreshOverviewBtn.addEventListener("click", async () => {
      if (activeGuildId) {
        await loadGuildSettings(activeGuildId);
        showToast("Odświeżono ustawienia z Firestore.");
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      await fetch(`${API_BASE}/auth/logout`, {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders(),
      }).catch(() => {});
      localStorage.removeItem(TOKEN_KEY);
      window.location.href = "/";
    });
  }

  searchInput?.addEventListener("input", renderGuilds);
  function closeSidebar() { sidebar?.classList.remove("is-open"); sidebarScrim?.classList.remove("is-open"); document.getElementById("mobile-menu-btn")?.setAttribute("aria-expanded", "false"); }
  document.getElementById("mobile-menu-btn")?.addEventListener("click", () => { const opened = sidebar?.classList.toggle("is-open"); sidebarScrim?.classList.toggle("is-open", opened); document.getElementById("mobile-menu-btn")?.setAttribute("aria-expanded", String(Boolean(opened))); });
  document.getElementById("sidebar-close-btn")?.addEventListener("click", closeSidebar);
  sidebarScrim?.addEventListener("click", closeSidebar);
  buttons.forEach((btn) => btn.addEventListener("click", closeSidebar));

  document.getElementById("form-welcome")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    await saveModuleSettings(
      e.currentTarget,
      "welcome",
      {
        enabled: document.getElementById("welcome-enabled").checked,
        channelName: document.getElementById("welcome-channel").value.trim(),
        message: document.getElementById("welcome-message").value.trim(),
      },
      "welcome.update",
    );
  });

  document.getElementById("form-reaction-roles")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    await saveModuleSettings(
      e.currentTarget,
      "reactionRoles",
      {
        enabled: document.getElementById("rr-enabled").checked,
        channelName: document.getElementById("rr-channel").value.trim(),
        messageId: document.getElementById("rr-message-id").value.trim(),
        mappings: document.getElementById("rr-mappings").value,
      },
      "reactionRoles.update",
    );
  });

  document.getElementById("form-automod")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    await saveModuleSettings(
      e.currentTarget,
      "automod",
      {
        enabled: document.getElementById("automod-enabled").checked,
        antiSpam: document.getElementById("automod-antispam").checked,
        blockLinks: document.getElementById("automod-links").checked,
        antiMassMention: document.getElementById("automod-mentions").checked,
        maxMentions: Number(document.getElementById("automod-max-mentions").value) || 5,
      },
      "automod.update",
    );
  });

  document.getElementById("form-logs")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    await saveModuleSettings(
      e.currentTarget,
      "logs",
      {
        enabled: document.getElementById("logs-enabled").checked,
        channelName: document.getElementById("logs-channel").value.trim(),
        logDeletes: document.getElementById("logs-deletes").checked,
        logEdits: document.getElementById("logs-edits").checked,
        logJoins: document.getElementById("logs-joins").checked,
      },
      "logs.update",
    );
  });

  document.getElementById("form-moderation")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    await saveModuleSettings(
      e.currentTarget,
      "moderation",
      {
        enabled: document.getElementById("mod-enabled").checked,
        muteRoleName: document.getElementById("mod-mute-role").value.trim(),
        warnLimit: Number(document.getElementById("mod-warn-limit").value) || 3,
        autoKickOnWarnLimit: document.getElementById("mod-autokick").checked,
      },
      "moderation.update",
    );
  });

  const user = await ensureAuth();
  if (!user) return;

  async function renderFromRoute() {
    const { guildId, tab } = parsePath();
    if (!guildId) {
      await loadServerPicker(user);
    } else {
      await showWorkspace(guildId, tab);
    }
  }

  window.addEventListener("popstate", renderFromRoute);
  await renderFromRoute();
});
