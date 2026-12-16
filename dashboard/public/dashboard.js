document.addEventListener("DOMContentLoaded", async () => {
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

  let activeGuildId = null;
  let activeUser = null;
  let selectedPresetKey = "admin_only";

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
    const res = await fetch(url, {
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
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
    const now = new Date();
    const time = now.toISOString().slice(0, 19).replace("T", " ");
    list.unshift({
      time,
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
      tbody.innerHTML = '<tr><td colspan="3" class="carl-muted">Brak ostatnich akcji w tej sesji.</td></tr>';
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
    const res = await fetch("/api/auth/me", { cache: "no-store" });
    const data = await res.json();
    if (!data.authenticated) {
      window.location.href = `/auth/discord?returnTo=${encodeURIComponent(window.location.pathname)}`;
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

  async function loadPresets() {
    const grid = document.getElementById("presets-grid");
    if (!grid) return;
    try {
      const presets = await api("/api/presets");
      grid.innerHTML = "";
      presets.forEach((p, idx) => {
        if (idx === 0) selectedPresetKey = p.key;
        const card = document.createElement("div");
        card.className = `dash-preset-card ${p.key === selectedPresetKey ? "is-selected" : ""}`;
        card.innerHTML = `<strong>${p.name}</strong><span>${p.description}</span>`;
        card.addEventListener("click", () => {
          selectedPresetKey = p.key;
          grid.querySelectorAll(".dash-preset-card").forEach((c) => c.classList.remove("is-selected"));
          card.classList.add("is-selected");
        });
        grid.appendChild(card);
      });
    } catch {
      // ignoruj
    }
  }

  async function loadGuildOverview(guildId) {
    try {
      const data = await api(`/api/guilds/${guildId}/overview`);

      if (guildLabel) guildLabel.textContent = data.guild.name;
      const topName = document.getElementById("top-server-name");
      const topIcon = document.getElementById("top-server-icon");
      if (topServerPill) topServerPill.hidden = false;
      if (topName) topName.textContent = data.guild.name;
      if (topIcon) {
        if (data.guild.icon) {
          topIcon.innerHTML = `<img src="${data.guild.icon}" alt="">`;
        } else {
          topIcon.textContent = data.guild.name.slice(0, 1).toUpperCase();
        }
      }

      document.getElementById("stat-categories").textContent = data.categories.length;
      document.getElementById("stat-channels").textContent = data.channels.length;
      document.getElementById("stat-roles").textContent = data.roles.length;

      const catSelect = document.getElementById("add-channels-category");
      catSelect.innerHTML = '<option value="">Brak (główna lista)</option>';
      data.categories.forEach((c) => {
        catSelect.innerHTML += `<option value="${c.id}">📂 ${c.name}</option>`;
      });

      const safeChSelect = document.getElementById("del-channels-safe");
      safeChSelect.innerHTML = '<option value="">Brak</option>';
      data.channels.forEach((c) => {
        safeChSelect.innerHTML += `<option value="${c.id}">#${c.name}</option>`;
      });

      const permChSelect = document.getElementById("perm-channel");
      permChSelect.innerHTML = "";
      data.categories.forEach((c) => {
        permChSelect.innerHTML += `<option value="${c.id}">📂 [Kategoria] ${c.name}</option>`;
      });
      data.channels.forEach((c) => {
        permChSelect.innerHTML += `<option value="${c.id}">#${c.name}</option>`;
      });

      ["del-roles-safe", "perm-admin-role", "perm-member-role"].forEach((id) => {
        const sel = document.getElementById(id);
        sel.innerHTML = id === "del-roles-safe" ? '<option value="">Brak</option>' : "";
        data.roles.forEach((r) => {
          sel.innerHTML += `<option value="${r.id}">${r.name}</option>`;
        });
      });

      renderRecentActions(guildId);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function loadServerPicker(user) {
    if (workspaceBox) workspaceBox.hidden = true;
    if (topServerPill) topServerPill.hidden = true;
    if (pickerBox) pickerBox.hidden = false;
    if (pickerTitle && user) {
      pickerTitle.textContent = `Cześć, ${user.username}! Wybierz serwer, aby rozpocząć`;
    }
    if (!pickerGrid) return;

    pickerGrid.innerHTML = '<p class="carl-muted">Ładuję serwery...</p>';
    const res = await fetch("/api/guilds", { cache: "no-store" });
    const guilds = await res.json();

    if (!res.ok) {
      pickerGrid.innerHTML = `<p class="carl-muted">${guilds.error || "Błąd ładowania serwerów."}</p>`;
      return;
    }

    if (!Array.isArray(guilds) || guilds.length === 0) {
      pickerGrid.innerHTML = '<p class="carl-muted">Brak serwerów, którymi możesz zarządzać.</p>';
      return;
    }

    pickerGrid.innerHTML = "";
    guilds.forEach((g) => {
      const item = document.createElement(g.hasBot ? "button" : "a");
      item.className = `carl-server-circle-item ${g.hasBot ? "has-bot" : "no-bot"}`;

      if (g.hasBot) {
        item.type = "button";
        item.addEventListener("click", () => {
          history.pushState(
            { guildId: g.id, tab: defaultTab },
            "",
            `/dashboard/${g.id}/${defaultTab}`,
          );
          showWorkspace(g.id, defaultTab);
        });
      } else {
        item.href = g.inviteUrl;
        item.target = "_blank";
        item.rel = "noopener noreferrer";
      }

      const avatar = g.icon
        ? `<img src="${g.icon}" alt="${g.name}" class="carl-circle-img">`
        : `<span class="carl-circle-fallback">${g.name.slice(0, 1).toUpperCase()}</span>`;

      item.innerHTML = `
        <div class="carl-circle-ring">${avatar}</div>
        <span class="carl-circle-name">${g.name}</span>
      `;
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
    await loadGuildOverview(guildId);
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
        await loadGuildOverview(activeGuildId);
        showToast("Odświeżono dane serwera.");
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      await fetch("/auth/logout", { method: "POST" });
      window.location.href = "/pl/home";
    });
  }

  document.getElementById("form-add-channels")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api(`/api/guilds/${activeGuildId}/channels`, {
        method: "POST",
        body: JSON.stringify({
          lista: document.getElementById("add-channels-list").value,
          categoryId: document.getElementById("add-channels-category").value || null,
          isVoice: document.getElementById("add-channels-voice").checked,
        }),
      });
      showToast(`Utworzono ${res.created.length} kanałów (błędy: ${res.failed.length}).`);
      recordAction(activeGuildId, `channels.create (${res.created.length})`);
      await loadGuildOverview(activeGuildId);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById("form-delete-channels")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const deleteAll = document.getElementById("del-channels-all").checked;
    if (deleteAll && !confirm("Czy na pewno chcesz usunąć WSZYSTKIE kanały?")) return;
    try {
      const res = await api(`/api/guilds/${activeGuildId}/channels`, {
        method: "DELETE",
        body: JSON.stringify({
          lista: document.getElementById("del-channels-list").value,
          deleteAll,
          safeChannelId: document.getElementById("del-channels-safe").value || null,
        }),
      });
      const count = res.deletedCount ?? res.deleted.length;
      showToast(`Usunięto ${count} kanałów.`);
      recordAction(activeGuildId, `channels.delete (${count})`);
      await loadGuildOverview(activeGuildId);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById("form-add-roles")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api(`/api/guilds/${activeGuildId}/roles`, {
        method: "POST",
        body: JSON.stringify({
          role: document.getElementById("add-roles-list").value,
          kolory: document.getElementById("add-roles-colors").value,
        }),
      });
      showToast(`Utworzono ${res.created.length} ról (błędy: ${res.failed.length}).`);
      recordAction(activeGuildId, `roles.create (${res.created.length})`);
      await loadGuildOverview(activeGuildId);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById("form-delete-roles")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const deleteAll = document.getElementById("del-roles-all").checked;
    if (deleteAll && !confirm("Czy na pewno chcesz usunąć WSZYSTKIE możliwe role?")) return;
    try {
      const res = await api(`/api/guilds/${activeGuildId}/roles`, {
        method: "DELETE",
        body: JSON.stringify({
          lista: document.getElementById("del-roles-list").value,
          deleteAll,
          safeRoleId: document.getElementById("del-roles-safe").value || null,
        }),
      });
      const count = res.deletedCount ?? res.deleted.length;
      showToast(`Usunięto ${count} ról.`);
      recordAction(activeGuildId, `roles.delete (${count})`);
      await loadGuildOverview(activeGuildId);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById("form-permissions")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api(`/api/guilds/${activeGuildId}/permissions-preset`, {
        method: "POST",
        body: JSON.stringify({
          presetKey: selectedPresetKey,
          adminRoleId: document.getElementById("perm-admin-role").value,
          memberRoleId: document.getElementById("perm-member-role").value,
          channelId: document.getElementById("perm-channel").value,
          syncChildren: document.getElementById("perm-sync").checked,
        }),
      });
      showToast(`Zastosowano "${res.presetName}" na ${res.channelName} (zsynchronizowano: ${res.syncedCount}).`);
      recordAction(activeGuildId, `permissions.preset (${selectedPresetKey})`);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  const user = await ensureAuth();
  if (!user) return;
  await loadPresets();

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
