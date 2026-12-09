const state = {
  guilds: [],
  guildId: null,
  overview: null,
  status: null,
  welcome: {
    channelId: "",
    message:
      "Cześć {user}, witaj na **{server}**! Jesteś naszym {count} członkiem. ✨",
  },
  automod: { spam: true, links: true, mentions: true, caps: false },
  logs: { channelId: "" },
  reaction: { channelId: "", message: "" },
  noticeVisible: true,
};
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const titleMap = {
  overview: "Przegląd",
  welcome: "Powitania",
  reaction: "Role z reakcji",
  automod: "AutoMod",
  logs: "Logi",
  commands: "Komendy",
  channels: "Kanały i role",
  settings: "Ustawienia bota",
};
function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 3000);
}
async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Błąd ${response.status}`);
  return data;
}
function setServerName(name) {
  $("#server-name").textContent = name;
  $("#server-initial").textContent = (name || "N").slice(0, 1).toUpperCase();
}
function setNotice(text, mode = "info") {
  const banner = $("#status-banner");
  banner.hidden = !state.noticeVisible;
  $("#status-text").textContent = ` ${text}`;
  banner.classList.toggle("notice-error", mode === "error");
}
async function loadGuilds() {
  try {
    const [guilds, status] = await Promise.all([
      api("/api/guilds"),
      api("/api/status"),
    ]);
    state.guilds = guilds;
    state.status = status;
    $("#bot-status").textContent = status.ready ? "Online" : "Startuje";
    $("#bot-caption").textContent = status.tag || "Orbit Bot";
    $("#bot-status").classList.toggle("offline-value", !status.ready);
    if (!guilds.length) {
      setServerName("Brak serwerów");
      $("#status-text").textContent =
        " Bot jest online, ale nie znajduje jeszcze żadnego serwera.";
      return;
    }
    state.guildId ??= guilds[0].id;
    setServerName(
      guilds.find((g) => g.id === state.guildId)?.name || guilds[0].name,
    );
    await loadOverview();
    setNotice(
      `Połączono z botem${status.tag ? ` ${status.tag}` : ""}. Zmiany w konfiguracji są zapisywane lokalnie.`,
    );
  } catch (error) {
    $("#bot-status").textContent = "Offline";
    $("#bot-caption").textContent = "Uruchom bota przez node index.js";
    $("#member-count").textContent = "—";
    $("#channel-count").textContent = "—";
    $("#role-count").textContent = "—";
    setNotice(
      `${error.message} — uruchom bota poleceniem node index.js.`,
      `error`,
    );
  }
}
async function loadOverview() {
  if (!state.guildId) return;
  try {
    state.overview = await api(`/api/guilds/${state.guildId}/overview`);
    const o = state.overview;
    $("#member-count").textContent = Number(
      o.memberCount ||
        state.guilds.find((g) => g.id === state.guildId)?.memberCount ||
        0,
    ).toLocaleString("pl-PL");
    $("#channel-count").textContent = (o.channels || []).length;
    $("#role-count").textContent = (o.roles || []).length;
    setServerName(o.guild?.name || "Twój serwer");
  } catch (error) {
    setNotice(error.message, "error");
  }
}
function openView(view) {
  if (!titleMap[view]) view = "overview";
  $$(".nav-item").forEach((button) =>
    button.classList.toggle("active", button.dataset.view === view),
  );
  $("#crumb-title").textContent = titleMap[view];
  $("#page-title").innerHTML =
    view === "overview"
      ? 'Cześć, Kacper <span class="wave">✳</span>'
      : titleMap[view];
  $("#page-subtitle").textContent =
    view === "overview"
      ? "Wszystko, czego potrzebuje Twój serwer — w jednym miejscu."
      : "Ustaw wszystko wygodnie w panelu. Bez wpisywania komend.";
  if (view !== "overview") showModal(view);
}
function channelOptions(selected, allowed) {
  const channels = (state.overview?.channels || []).filter(
    (c) => !allowed || allowed.includes(c.type),
  );
  return `<option value="">Wybierz kanał</option>${channels.map((c) => `<option value="${esc(c.id)}" ${selected === c.id ? "selected" : ""}># ${esc(c.name)}</option>`).join("")}`;
}
function esc(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ],
  );
}
function form(view) {
  const o = state.overview,
    channels = o?.channels || [];
  if (view === "welcome")
    return `<div class="form-grid"><label class="form-label">Kanał powitań<select id="welcome-channel">${channelOptions(state.welcome.channelId)}</select><span class="form-help">Nowe osoby zobaczą wiadomość na wybranym kanale.</span></label><label class="form-label">Treść powitania<textarea id="welcome-message" placeholder="Napisz przyjazną wiadomość...">${esc(state.welcome.message)}</textarea><span class="form-help">Zmienne: <code>{user}</code> wzmianka, <code>{server}</code> nazwa serwera, <code>{count}</code> liczba osób.</span></label></div><div class="form-actions"><button class="button button-primary" data-save="welcome">Zapisz ustawienia</button></div>`;
  if (view === "automod")
    return `<div>${[
      ["spam", "Ochrona przed spamem", "Wykrywaj powtarzające się wiadomości."],
      ["links", "Blokowanie zaproszeń", "Kontroluj linki do innych serwerów."],
      [
        "mentions",
        "Ochrona przed oznaczeniami",
        "Ogranicz masowe oznaczanie osób.",
      ],
      [
        "caps",
        "Filtr WIELKICH LITER",
        "Zatrzymuj wiadomości pisane samymi wielkimi literami.",
      ],
    ]
      .map(
        ([key, name, desc]) =>
          `<label class="toggle-row"><span class="toggle-copy"><b>${name}</b><small>${desc}</small></span><input class="toggle" type="checkbox" data-rule="${key}" ${state.automod[key] ? "checked" : ""}></label>`,
      )
      .join(
        "",
      )}</div><div class="form-actions"><button class="button button-primary" data-save="automod">Zapisz ustawienia</button></div>`;
  if (view === "logs")
    return `<div class="form-grid"><label class="form-label">Kanał dziennika zdarzeń<select id="logs-channel">${channelOptions(state.logs.channelId)}</select><span class="form-help">W tym kanale mogą pojawiać się ważne zdarzenia z serwera.</span></label><div class="channel-table"><div class="channel-row"><span>✎ Edycja wiadomości</span><small>Gotowe do połączenia</small></div><div class="channel-row"><span>♙ Nowi i wychodzący członkowie</span><small>Gotowe do połączenia</small></div><div class="channel-row"><span>⛨ Zmiany ról i moderacja</span><small>Gotowe do połączenia</small></div></div></div><div class="form-actions"><button class="button button-primary" data-save="logs">Zapisz ustawienia</button></div>`;
  if (view === "reaction")
    return `<div class="form-grid"><label class="form-label">Kanał wiadomości z rolami<select id="reaction-channel">${channelOptions(state.reaction.channelId)}</select></label><label class="form-label">Wiadomość dla członków<textarea id="reaction-message" placeholder="Wybierz role, które pasują do Ciebie!">${esc(state.reaction.message)}</textarea><span class="form-help">Wybieranie roli kliknięciem pomaga nowym osobom znaleźć swoje miejsce.</span></label><div class="empty-state"><b>Prosty wybór ról — już wkrótce</b>Konfiguracja i podgląd wiadomości zostaną połączone z botem w następnym kroku.</div></div><div class="form-actions"><button class="button button-primary" data-save="reaction">Zapisz ustawienia</button></div>`;
  if (view === "channels")
    return `<div class="section-title-row"><span class="section-kicker">KANAŁY TEKSTOWE</span><span class="progress-pill">${channels.length} kanałów</span></div><div class="channel-table">${channels.length ? channels.map((c) => `<div class="channel-row"><span class="tiny-channel"># &nbsp;${esc(c.name)}</span><small>${esc(c.id)}</small></div>`).join("") : '<div class="empty-state"><b>Nie znaleziono kanałów</b>Upewnij się, że bot jest na serwerze.</div>'}</div><div class="section-kicker" style="margin-top:18px">ROLE SERWERA</div><div class="channel-table">${(o?.roles || []).length ? o.roles.map((r) => `<div class="channel-row"><span style="color:${esc(r.color || "#d0c8db")}">● &nbsp;${esc(r.name)}</span><small>${r.managed ? "zarządzana przez bota" : "rola"}</small></div>`).join("") : '<div class="empty-state">Brak ról do wyświetlenia.</div>'}</div>`;
  if (view === "commands")
    return `<div class="channel-table">${["add-channels", "add-roles", "delete-channels", "delete-roles", "permissions-preset"].map((name) => `<div class="channel-row"><span><code>/${name}</code></span><small>Komenda dostępna na Discordzie</small></div>`).join("")}</div><p class="form-help" style="margin-top:12px">Panel ułatwia ustawianie serwera kliknięciem. Lista pokazuje komendy bota dostępne na Discordzie.</p>`;
  return `<div class="form-grid"><label class="form-label">Nazwa bota<input id="bot-name" value="Orbit Bot" /></label><label class="form-label">Prefiks komend<input value="/" disabled /><span class="form-help">Bot używa komend aplikacji Discord. Wpisywanie prefiksu nie jest potrzebne.</span></label><div class="empty-state"><b>Połącz z Discordem</b>Statystyki i lista serwerów wczytują się bezpośrednio z działającego bota.</div></div>`;
}
function showModal(view) {
  const dialog = $("#modal");
  $("#modal-title").textContent = titleMap[view];
  $("#modal-body").innerHTML = form(view);
  if (!dialog.open) dialog.showModal();
}
async function save(kind, button) {
  const guildId = state.guildId;
  if (!guildId) {
    toast("Najpierw uruchom bota i wybierz serwer.");
    return;
  }
  button.disabled = true;
  const original = button.textContent;
  button.textContent = "Zapisywanie…";
  try {
    if (kind === "welcome") {
      state.welcome.channelId = $("#welcome-channel").value;
      state.welcome.message = $("#welcome-message").value;
      localStorage.setItem(
        `orbit:${guildId}:welcome`,
        JSON.stringify(state.welcome),
      );
      toast("Ustawienia powitań zapisane w przeglądarce.");
    } else if (kind === "logs") {
      state.logs.channelId = $("#logs-channel").value;
      localStorage.setItem(`orbit:${guildId}:logs`, JSON.stringify(state.logs));
      toast("Ustawienia logów zapisane w przeglądarce.");
    } else if (kind === "automod") {
      localStorage.setItem(
        `orbit:${guildId}:automod`,
        JSON.stringify(state.automod),
      );
      toast("Ustawienia AutoMod zapisane w przeglądarce.");
    } else if (kind === "reaction") {
      state.reaction.channelId = $("#reaction-channel").value;
      state.reaction.message = $("#reaction-message").value;
      localStorage.setItem(
        `orbit:${guildId}:reaction`,
        JSON.stringify(state.reaction),
      );
      toast("Ustawienia zapisane w przeglądarce.");
    } else toast("Zapisano.");
  } catch (error) {
    toast(error.message);
  } finally {
    button.disabled = false;
    button.textContent = original;
  }
}
function loadLocal() {
  if (!state.guildId) return;
  for (const key of ["welcome", "logs", "automod", "reaction"]) {
    try {
      const value = JSON.parse(
        localStorage.getItem(`orbit:${state.guildId}:${key}`) || "null",
      );
      if (value) state[key] = { ...state[key], ...value };
    } catch {}
  }
}
$("#navigation").addEventListener("click", (event) => {
  const button = event.target.closest("[data-view]");
  if (button) {
    event.preventDefault();
    openView(button.dataset.view);
  }
});
document.addEventListener("click", (event) => {
  const opener = event.target.closest("[data-open]");
  if (opener) {
    openView(opener.dataset.open);
    return;
  }
  const saver = event.target.closest("[data-save]");
  if (saver) save(saver.dataset.save, saver);
});
$("#modal-close").addEventListener("click", () => $("#modal").close());
$("#modal").addEventListener("click", (event) => {
  if (event.target === $("#modal")) $("#modal").close();
});
$("#notice-close").addEventListener("click", () => {
  state.noticeVisible = false;
  $("#status-banner").hidden = true;
});
$("#refresh-button").addEventListener("click", async () => {
  await loadGuilds();
  toast("Panel odświeżony");
});
$("#help-button").addEventListener("click", () =>
  toast("Wybierz kategorię z menu, aby ustawić funkcje bota."),
);
$("#server-select").addEventListener("click", () => {
  if (!state.guilds.length) {
    toast("Brak serwerów. Uruchom bota i dodaj go na Discordzie.");
    return;
  }
  if (state.guilds.length === 1) {
    toast(`Aktywny serwer: ${state.guilds[0].name}`);
    return;
  }
  $("#modal-title").textContent = "Wybierz serwer";
  $("#modal-body").innerHTML = state.guilds
    .map(
      (g) =>
        `<button class="server-option" data-guild="${esc(g.id)}"><span class="server-icon">${esc(g.name.slice(0, 1).toUpperCase())}</span><span>${esc(g.name)}<small>${Number(g.memberCount || 0).toLocaleString("pl-PL")} członków</small></span></button>`,
    )
    .join("");
  $("#modal").showModal();
});
$("#modal-body").addEventListener("change", (event) => {
  const key = event.target.dataset.rule;
  if (key) {
    state.automod[key] = event.target.checked;
    localStorage.setItem(
      `orbit:${state.guildId}:automod`,
      JSON.stringify(state.automod),
    );
  }
});
$("#modal-body").addEventListener("click", (event) => {
  const btn = event.target.closest("[data-guild]");
  if (btn) {
    state.guildId = btn.dataset.guild;
    loadLocal();
    $("#modal").close();
    loadOverview();
  }
});
loadGuilds();
