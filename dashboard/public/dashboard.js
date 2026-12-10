document.addEventListener("DOMContentLoaded", async () => {
  const defaultTab = "server-discovery";
  const guildLabel = document.getElementById("guild-label");
  const logoutBtn = document.getElementById("logout-btn");
  const backToPickerBtn = document.getElementById("back-to-picker-btn");
  const refreshBtn = document.getElementById("refresh-guilds-btn");
  const pickerBox = document.getElementById("server-picker");
  const pickerGrid = document.getElementById("server-picker-grid");
  const pickerTitle = document.getElementById("server-picker-title");
  const workspaceBox = document.getElementById("dashboard-workspace");
  const buttons = document.querySelectorAll("[data-tab]");
  const panels = document.querySelectorAll(".tab-panel");

  function parsePath() {
    const parts = window.location.pathname.split("/").filter(Boolean);
    const guildId = parts[0] === "dashboard" && parts[1] ? parts[1] : null;
    const tab = parts[0] === "dashboard" && parts[2] ? parts[2] : defaultTab;
    return { guildId, tab };
  }

  async function ensureAuth() {
    const res = await fetch("/api/auth/me", { cache: "no-store" });
    const data = await res.json();
    if (!data.authenticated) {
      window.location.href = `/auth/discord?returnTo=${encodeURIComponent(window.location.pathname)}`;
      return null;
    }
    return data.user;
  }

  async function loadServerPicker(user) {
    if (workspaceBox) workspaceBox.hidden = true;
    if (pickerBox) pickerBox.hidden = false;
    if (guildLabel) guildLabel.textContent = "Wybór serwera";
    if (pickerTitle && user) {
      pickerTitle.textContent = `Cześć, ${user.username}! Wybierz serwer`;
    }
    if (!pickerGrid) return;

    pickerGrid.innerHTML = "<p>Ładuję serwery...</p>";
    const res = await fetch("/api/guilds", { cache: "no-store" });
    const guilds = await res.json();

    if (!res.ok) {
      pickerGrid.innerHTML = `<p>${guilds.error || "Błąd ładowania serwerów."}</p>`;
      return;
    }

    if (!Array.isArray(guilds) || guilds.length === 0) {
      pickerGrid.innerHTML = "<p>Brak serwerów, którymi możesz zarządzać.</p>";
      return;
    }

    pickerGrid.innerHTML = "";
    guilds.forEach((g) => {
      const card = document.createElement("div");
      card.style.cssText =
        "display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px;border-radius:12px;background:rgba(255,255,255,0.05);";

      const avatar = g.icon
        ? `<img src="${g.icon}" alt="${g.name}" style="width:64px;height:64px;border-radius:50%;object-fit:cover;">`
        : `<div style="width:64px;height:64px;border-radius:50%;background:#5865f2;display:grid;place-items:center;font-weight:700;font-size:22px;">${g.name.slice(0, 1).toUpperCase()}</div>`;

      const actionHtml = g.hasBot
        ? `<button type="button" class="select-guild-btn" data-guild-id="${g.id}">Zarządzaj</button>`
        : `<a href="${g.inviteUrl}" target="_blank" rel="noopener noreferrer">Dodaj bota ↗</a>`;

      card.innerHTML = `
        ${avatar}
        <strong style="text-align:center;">${g.name}</strong>
        <small style="opacity:0.75;">${g.hasBot ? "Bot jest na serwerze" : "Bota nie ma na serwerze"}</small>
        ${actionHtml}
      `;
      pickerGrid.appendChild(card);
    });

    pickerGrid.querySelectorAll(".select-guild-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const selectedId = btn.dataset.guildId;
        history.pushState(
          { guildId: selectedId, tab: defaultTab },
          "",
          `/dashboard/${selectedId}/${defaultTab}`,
        );
        showWorkspace(selectedId, defaultTab);
      });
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

    if (guildLabel) {
      guildLabel.textContent = `Serwer: ${guildId} • ${activeTab}`;
    }

    if (updateUrl) {
      const nextUrl = `/dashboard/${guildId}/${activeTab}`;
      if (window.location.pathname !== nextUrl) {
        history.pushState({ guildId, tab: activeTab }, "", nextUrl);
      }
    }
  }

  function showWorkspace(guildId, tabName) {
    if (pickerBox) pickerBox.hidden = true;
    if (workspaceBox) workspaceBox.hidden = false;
    openTab(tabName, false);
  }

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const { guildId } = parsePath();
      if (guildId) openTab(guildId, btn.dataset.tab, true);
    });
  });

  if (backToPickerBtn) {
    backToPickerBtn.addEventListener("click", async () => {
      history.pushState({}, "", "/dashboard");
      const currentUser = await ensureAuth();
      if (currentUser) await loadServerPicker(currentUser);
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener("click", async () => {
      const currentUser = await ensureAuth();
      if (currentUser) await loadServerPicker(currentUser);
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      await fetch("/auth/logout", { method: "POST" });
      window.location.href = "/pl/home";
    });
  }

  const user = await ensureAuth();
  if (!user) return;

  async function renderFromRoute() {
    const { guildId, tab } = parsePath();
    if (!guildId) {
      await loadServerPicker(user);
    } else {
      showWorkspace(guildId, tab);
    }
  }

  window.addEventListener("popstate", renderFromRoute);
  await renderFromRoute();
});
