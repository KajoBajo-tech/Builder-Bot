const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const express = require("express");
const { ChannelType, PermissionFlagsBits } = require("discord.js");
const { PRESETS } = require("../permissions-preset.js");

const OAUTH_STATE_COOKIE = "orbit_oauth_state";

function loadFileConfig() {
  const candidates = [
    path.join(__dirname, "..", "config.json"),
    path.join(__dirname, "config.json"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      try {
        return JSON.parse(fs.readFileSync(candidate, "utf8"));
      } catch {
        return {};
      }
    }
  }
  return {};
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a || ""));
  const right = Buffer.from(String(b || ""));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function safeRedirectTarget(value, fallback = "/dashboard") {
  if (typeof value !== "string" || !value.trim()) return fallback;
  const trimmed = value.trim();
  if (
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.includes("\\")
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    const allowedHosts = new Set([
      "camoli.is-a.dev",
      "camoli.web.app",
      "oauth2-camoli.onrender.com",
      "localhost",
      "127.0.0.1",
    ]);
    if (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      allowedHosts.has(parsed.hostname)
    ) {
      return parsed.toString();
    }
  } catch {
    // niepoprawny URL
  }
  return fallback;
}

function privacyPage() {
  return `<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Polityka prywatności — Orbit</title><link rel="stylesheet" href="/styles.css"><body class="landing-body"><main class="legal-page"><a href="/">← Powrót do Orbit</a><p class="section-eyebrow">INFORMACJE O DANYCH</p><h1>Polityka prywatności</h1><p><strong>Ważne:</strong> to projektowy szablon. Przed publicznym uruchomieniem właściciel aplikacji musi uzupełnić dane operatora oraz potwierdzić, że poniższy opis odpowiada faktycznemu hostingowi, logom i przechowywaniu sesji.</p><h2>Operator i kontakt</h2><p>Operatorem panelu Orbit jest <strong>[wpisz imię/nazwę operatora]</strong>. Kontakt: <strong>[wpisz adres e-mail do spraw prywatności]</strong>. Nie publikuj panelu, dopóki pola w nawiasach nie zostaną uzupełnione.</p><h2>Jakie informacje przetwarza panel</h2><p>Przy logowaniu OAuth2 panel prosi Discord wyłącznie o zakres <code>identify</code> (identyfikator, nazwa użytkownika i awatar) oraz <code>guilds</code> (lista serwerów i informacje potrzebne do ustalenia uprawnień użytkownika). Panel nie prosi o hasło do Discorda. Token dostępu OAuth jest przechowywany po stronie serwera w sesji tylko na czas działania sesji; nie trafia do localStorage ani do kodu strony.</p><p>Panel używa danych serwera Discord dostępnych botowi do pokazania jego kanałów, ról i ustawień, a dane konfiguracji przetwarza wyłącznie do funkcji wybranych przez administratora. Nie używaj tych danych do reklam, profilowania ani innych celów niezwiązanych z botem.</p><h2>Cel, podstawa i czas</h2><p>Dane logowania służą do potwierdzenia tożsamości i sprawdzenia, którymi serwerami możesz zarządzać. Konfiguracje są przechowywane lokalnie przez bota w pliku <code>dashboard/data/</code>; sesja logowania wygasa po 7 dniach. Serwerowy właściciel powinien ustawić krótszy czas, jeśli lepiej odpowiada to jego potrzebom. Logi hostingu mogą przetwarzać adres IP zgodnie z polityką dostawcy hostingu — wpisz tu nazwę hostingu i jego okres retencji.</p><h2>Dostawcy i przekazywanie</h2><p>Discord obsługuje logowanie, a wybrany hosting obsługuje stronę. Zapoznaj się z ich warunkami i uzupełnij informacje o ewentualnych innych usługach. Nie sprzedajemy danych użytkowników.</p><h2>Twoje wybory</h2><p>Możesz nie logować się albo w każdej chwili odłączyć aplikację w ustawieniach Discorda. Możesz poprosić operatora o kopię lub usunięcie danych pod podanym wyżej adresem. Szczegóły procesu są na stronie <a href="/delete-data">Usunięcie danych</a>. W zakresie wymaganym prawem przysługują Ci także prawa dostępu, sprostowania, usunięcia, ograniczenia i sprzeciwu.</p><h2>Ochrona i aktualizacje</h2><p>Tokeny są przetwarzane po stronie serwera, a sesje wymagają losowego sekretu, ciasteczka HttpOnly/SameSite i HTTPS w publicznym wdrożeniu. Nie publikuj sekretów. Treść tej strony aktualizuj, gdy zmieni się aplikacja, hosting lub sposób przetwarzania.</p><h2>Dane młodszych użytkowników</h2><p>Nie kierujemy usługi do dzieci poniżej minimalnego wieku wymaganego przez Discorda lub prawo lokalne. Discord Developer Terms wymagają zgody rodzica lub opiekuna, jeżeli twórca nie ma wieku potrzebnego do samodzielnego zaakceptowania tych warunków.</p><p class="legal-updated">Szablon projektu — operator musi uzupełnić dane przed publikacją.</p></main></body></html>`;
}

function termsPage() {
  return `<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Regulamin — Orbit</title><link rel="stylesheet" href="/styles.css"><body class="landing-body"><main class="legal-page"><a href="/">← Powrót do Orbit</a><p class="section-eyebrow">ZASADY KORZYSTANIA</p><h1>Regulamin panelu Orbit</h1><p><strong>Szablon do uzupełnienia:</strong> przed publikacją wpisz operatora i kontakt oraz sprawdź tekst z osobą dorosłą lub prawnikiem. Nie obiecujemy braku roszczeń ani zgodności z każdym prawem.</p><h2>1. Operator i akceptacja</h2><p>Usługę Orbit prowadzi <strong>[wpisz imię/nazwę operatora]</strong>, kontakt: <strong>[wpisz adres e-mail]</strong>. Korzystając z panelu, akceptujesz ten regulamin i <a href="/privacy">Politykę prywatności</a>. Jeśli nie masz wieku potrzebnego do samodzielnej zgody na warunki dotyczące API Discorda, rodzic lub opiekun musi wyrazić zgodę zgodnie z Discord Developer Terms.</p><h2>2. Usługa</h2><p>Orbit jest niezależnym panelem do konfiguracji bota społeczności Discord. Dostępność zależy od Discorda, hostingu, bota i prawidłowych uprawnień na serwerze. Funkcje są dostępne wyłącznie w zakresie pokazanym przez aplikację i przyznanych uprawnień.</p><h2>3. Zasady użytkowania</h2><p>Korzystaj z panelu wyłącznie na serwerach, którymi możesz zarządzać. Nie omijaj uprawnień Discorda, nie zakłócaj działania usługi, nie próbuj uzyskać dostępu do danych innych osób i nie używaj bota do nękania, spamu ani łamania prawa.</p><h2>4. Discord i nazwy</h2><p>Discord jest osobną usługą i podlega własnym <a href="https://discord.com/terms" target="_blank" rel="noreferrer">Warunkom korzystania z Discorda</a> oraz <a href="https://discord.com/safety" target="_blank" rel="noreferrer">Wytycznym społeczności</a>. Orbit nie jest zatwierdzony ani sponsorowany przez Discord. Nie podajemy się za Discord ani Carl.gg.</p><h2>5. Zawieszenie i zakończenie</h2><p>Możesz przestać korzystać z panelu i odłączyć aplikację w ustawieniach Discorda. Operator może ograniczyć dostęp w przypadku nadużyć, zagrożenia bezpieczeństwa lub wymogów prawa. Usuwanie danych opisuje <a href="/delete-data">osobna strona</a>.</p><h2>6. Zmiany i kontakt</h2><p>Regulamin może wymagać aktualizacji, gdy zmieni się usługa lub prawo. Istotne zmiany powinny zostać wyraźnie ogłoszone. Pytania kieruj do <strong>[wpisz adres e-mail]</strong>.</p><p class="legal-updated">Szablon projektu — operator musi uzupełnić dane przed publikacją.</p></main></body></html>`;
}

function deleteDataPage() {
  return `<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Usunięcie danych — Orbit</title><link rel="stylesheet" href="/styles.css"><body class="landing-body"><main class="legal-page"><a href="/">← Powrót do Orbit</a><p class="section-eyebrow">TWOJE DANE</p><h1>Odłączenie i usunięcie danych</h1><p>Aby odłączyć Orbit, usuń aplikację w ustawieniach autoryzowanych aplikacji Discord. Bot możesz usunąć z serwera w ustawieniach serwera. Dostęp przestanie działać po wygaśnięciu sesji.</p><h2>Prośba o usunięcie</h2><p>Napisz na <strong>[wpisz adres e-mail operatora]</strong>. Podaj nazwę konta Discord, identyfikator serwera (jeśli dotyczy) i wskaż, które dane chcesz usunąć. Nie przesyłaj hasła, kodu logowania ani tokenu. Operator powinien potwierdzić prośbę i odpowiedzieć w terminie wymaganym przez lokalne prawo.</p><p>Przed publikacją operator musi opisać, skąd usuwa dane: sesje, lokalne pliki konfiguracji, kopie zapasowe i logi hostingu. Nie wpisuj obietnicy natychmiastowego usunięcia, jeśli nie można jej zagwarantować.</p><p><a href="/privacy">Polityka prywatności</a></p><p class="legal-updated">Szablon projektu — uzupełnij kontakt oraz prawdziwy proces retencji danych.</p></main></body></html>`;
}

function parseList(input) {
  if (!input || typeof input !== "string") return [];
  return input
    .split(/(?:(?:^|[\s,])\d+\.\s*|[\n,])/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function parseColors(input) {
  if (!input || typeof input !== "string") return [];
  return input
    .split(/[\s,\n]+/)
    .map((c) => c.trim())
    .filter((c) => c.length > 0)
    .map((c) => {
      const hex = c.startsWith("#") ? c : `#${c}`;
      if (/^#[A-Fa-f0-9]{6}$/.test(hex)) return hex;
      if (/^#[A-Fa-f0-9]{3}$/.test(hex)) {
        return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
      }
      return null;
    });
}

function startDashboard(client, port) {
  const fileConfig = loadFileConfig();
  const getCfg = (key) => process.env[key] || fileConfig[key] || "";

  const discordClientId = getCfg("DISCORD_CLIENT_ID") || getCfg("CLIENT_ID");
  const discordClientSecret = getCfg("DISCORD_CLIENT_SECRET");
  const discordRedirectUri = getCfg("DISCORD_REDIRECT_URI");
  const sessionSecret = getCfg("SESSION_SECRET");
  const turnstileSecret = getCfg("TURNSTILE_SECRET");
  const dashboardRedirectUrl = safeRedirectTarget(
    getCfg("DASHBOARD_REDIRECT_URL"),
    "/dashboard",
  );
  const activePort = port || getCfg("PORT") || 3000;

  const app = express();
  const allowedOrigins = new Set([
    "https://camoli.is-a.dev",
    "https://camoli.web.app",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
  ]);
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
    }
    if (req.method === "OPTIONS") {
      return res.status(204).end();
    }
    next();
  });
  app.use(express.json());
  const publicDir = path.join(__dirname, "public");
  app.use(express.static(publicDir, { index: false }));

  const oauthConfigured = Boolean(
    discordClientId &&
    discordClientSecret &&
    discordRedirectUri &&
    sessionSecret,
  );
  const secureCookies = getCfg("COOKIE_SECURE") === "true";
  const sessions = new Map();

  function readSession(req) {
    const authHeader = req.headers.authorization || "";
    const bearer = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";
    const raw =
      bearer ||
      (req.headers.cookie || "")
        .split(";")
        .map((value) => value.trim())
        .find((value) => value.startsWith("orbit_session="))
        ?.slice("orbit_session=".length);
    const [sessionId, signature] = (raw || "").split(".");
    if (!sessionId || !signature || !sessionSecret) return null;
    const expected = crypto
      .createHmac("sha256", sessionSecret)
      .update(sessionId)
      .digest("base64url");
    if (!safeEqual(signature, expected)) return null;
    const session = sessions.get(sessionId);
    if (!session || Date.now() > session.expiresAt) {
      sessions.delete(sessionId);
      return null;
    }
    return session;
  }

  function requireLogin(req, res, next) {
    const session = readSession(req);
    if (!session) {
      return res
        .status(401)
        .json({ error: "Zaloguj się przez Discord, aby zarządzać serwerem." });
    }
    req.orbitSession = session;
    next();
  }

  function sendHomePage(req, res) {
    const file = path.join(publicDir, "index.html");
    const html = fs
      .readFileSync(file, "utf8")
      .replace("__ORBIT_OAUTH_READY__", oauthConfigured ? "true" : "false");
    res.type("html").send(html);
  }

  function sendDashboardPage(req, res) {
    res.sendFile(path.join(publicDir, "dashboard.html"));
  }

  app.get("/privacy", (req, res) => res.type("html").send(privacyPage()));
  app.get("/terms", (req, res) => res.type("html").send(termsPage()));
  app.get("/delete-data", (req, res) =>
    res.type("html").send(deleteDataPage()),
  );
  app.get("/verify", (req, res) =>
    res.sendFile(path.join(publicDir, "verify.html")),
  );

  app.get("/", sendHomePage);
  app.get("/pl", sendHomePage);
  app.get("/pl/home", sendHomePage);

  app.get("/dashboard", sendDashboardPage);
  app.get("/dashboard/:guildId", sendDashboardPage);
  app.get("/dashboard/:guildId/:tab", sendDashboardPage);

  app.get("/auth/discord", async (req, res) => {
    if (!oauthConfigured) {
      return res
        .status(503)
        .type("html")
        .send(
          `<!doctype html><meta charset="utf-8"><title>Logowanie niedostępne — Orbit</title><p>Logowanie Discord nie jest jeszcze skonfigurowane. Uzupełnij DISCORD_CLIENT_SECRET, DISCORD_REDIRECT_URI i SESSION_SECRET w config.json lub zmiennych środowiskowych. <a href="/">Wróć</a>.</p>`,
        );
    }
    const turnstileSecret = getCfg("TURNSTILE_SECRET_KEY");
    if (turnstileSecret) {
      const token = req.query.turnstileToken;
      if (typeof token !== "string" || !token) {
        return res.status(403).send("Wymagana weryfikacja Cloudflare Turnstile.");
      }
      try {
        const verifyRes = await fetch(
          "https://challenges.cloudflare.com/turnstile/v0/siteverify",
          {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              secret: turnstileSecret,
              response: token,
            }),
            signal: AbortSignal.timeout(8000),
          },
        );
        const verifyData = await verifyRes.json();
        if (!verifyData.success) {
          return res.status(403).send("Weryfikacja Cloudflare Turnstile nie powiodła się.");
        }
      } catch {
        return res.status(502).send("Błąd połączenia z Cloudflare Turnstile.");
      }
    }
    const state = crypto.randomBytes(32).toString("hex");
    const returnTo = safeRedirectTarget(
      req.query.returnTo,
      dashboardRedirectUrl,
    );
    const payload = Buffer.from(
      JSON.stringify({
        state,
        returnTo,
        expiresAt: Date.now() + 10 * 60 * 1000,
      }),
    ).toString("base64url");
    const signature = crypto
      .createHmac("sha256", sessionSecret)
      .update(payload)
      .digest("base64url");
    const cookieSecure = secureCookies ? "; Secure" : "";
    res.setHeader(
      "Set-Cookie",
      `${OAUTH_STATE_COOKIE}=${payload}.${signature}; HttpOnly; SameSite=Lax; Path=/auth/discord/callback; Max-Age=600${cookieSecure}`,
    );
    const url = new URL("https://discord.com/oauth2/authorize");
    url.searchParams.set("client_id", discordClientId);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("redirect_uri", discordRedirectUri);
    url.searchParams.set("scope", "identify guilds");
    url.searchParams.set("state", state);
    res.redirect(url.toString());
  });

  app.get("/auth/discord/callback", async (req, res) => {
    if (!oauthConfigured) return res.redirect("/?login=not-configured");
    if (req.query.error) return res.redirect("/?login=cancelled");
    const rawCookie = (req.headers.cookie || "")
      .split(";")
      .map((value) => value.trim())
      .find((value) => value.startsWith(`${OAUTH_STATE_COOKIE}=`))
      ?.slice(OAUTH_STATE_COOKIE.length + 1);
    const [payload, signature] = (rawCookie || "").split(".");
    if (!payload || !signature) {
      return res
        .status(400)
        .send("Sesja logowania wygasła. Wróć i spróbuj ponownie.");
    }
    const expected = crypto
      .createHmac("sha256", sessionSecret)
      .update(payload)
      .digest("base64url");
    if (!safeEqual(signature, expected)) {
      return res.status(400).send("Nieprawidłowa sesja logowania.");
    }
    let signedState;
    try {
      signedState = JSON.parse(
        Buffer.from(payload, "base64url").toString("utf8"),
      );
    } catch {
      return res.status(400).send("Nieprawidłowa sesja logowania.");
    }
    if (
      Date.now() > signedState.expiresAt ||
      !safeEqual(req.query.state, signedState.state)
    ) {
      return res
        .status(400)
        .send(
          "Logowanie wygasło albo stan OAuth jest nieprawidłowy. Wróć i spróbuj ponownie.",
        );
    }
    if (typeof req.query.code !== "string" || req.query.code.length > 2048) {
      return res.status(400).send("Brak kodu autoryzacji.");
    }
    res.setHeader(
      "Set-Cookie",
      `${OAUTH_STATE_COOKIE}=; HttpOnly; SameSite=Lax; Path=/auth/discord/callback; Max-Age=0${secureCookies ? "; Secure" : ""}`,
    );
    try {
      const tokenResponse = await fetch(
        "https://discord.com/api/v10/oauth2/token",
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: discordClientId,
            client_secret: discordClientSecret,
            grant_type: "authorization_code",
            code: req.query.code,
            redirect_uri: discordRedirectUri,
          }),
          signal: AbortSignal.timeout(10000),
        },
      );
      const tokenData = await tokenResponse.json();
      if (!tokenResponse.ok || typeof tokenData.access_token !== "string") {
        return res
          .status(502)
          .send(
            "Discord nie potwierdził logowania. Wróć do strony i spróbuj ponownie.",
          );
      }
      const userResponse = await fetch(
        "https://discord.com/api/v10/users/@me",
        {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
          signal: AbortSignal.timeout(10000),
        },
      );
      if (!userResponse.ok) {
        return res
          .status(502)
          .send("Nie udało się potwierdzić profilu Discord.");
      }
      const user = await userResponse.json();
      const sessionId = crypto.randomBytes(32).toString("base64url");
      sessions.set(sessionId, {
        sub: user.id,
        username: user.global_name || user.username,
        avatar: user.avatar || null,
        createdAt: Date.now(),
        expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
        accessToken: tokenData.access_token,
      });
      const sessionSignature = crypto
        .createHmac("sha256", sessionSecret)
        .update(sessionId)
        .digest("base64url");
      res.setHeader("Set-Cookie", [
        `${OAUTH_STATE_COOKIE}=; HttpOnly; SameSite=Lax; Path=/auth/discord/callback; Max-Age=0${secureCookies ? "; Secure" : ""}`,
        `orbit_session=${sessionId}.${sessionSignature}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${secureCookies ? "; Secure" : ""}`,
      ]);
      const targetUrl = safeRedirectTarget(
        signedState.returnTo,
        dashboardRedirectUrl,
      );
      if (targetUrl.startsWith("https://") || targetUrl.startsWith("http://")) {
        const sep = targetUrl.includes("#") ? "&" : "#";
        return res.redirect(`${targetUrl}${sep}token=${encodeURIComponent(`${sessionId}.${sessionSignature}`)}`);
      }
      res.redirect(targetUrl);
    } catch (error) {
      console.error("Discord OAuth callback failed:", error.message);
      res
        .status(502)
        .send("Nie udało się połączyć z Discordem. Spróbuj ponownie później.");
    }
  });

  app.get("/api/auth/me", (req, res) => {
    const session = readSession(req);
    res.setHeader("Cache-Control", "no-store");
    if (!session) return res.json({ authenticated: false });
    const { accessToken, ...user } = session;
    return res.json({ authenticated: true, user });
  });

  app.post("/auth/logout", (req, res) => {
    const authHeader = req.headers.authorization || "";
    const bearer = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";
    const raw =
      bearer ||
      (req.headers.cookie || "")
        .split(";")
        .map((value) => value.trim())
        .find((value) => value.startsWith("orbit_session="))
        ?.slice("orbit_session=".length);
    const sessionId = (raw || "").split(".")[0];
    if (sessionId) sessions.delete(sessionId);
    res.setHeader(
      "Set-Cookie",
      `orbit_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureCookies ? "; Secure" : ""}`,
    );
    res.status(204).end();
  });

  app.post("/api/verify", async (req, res) => {
    const token = req.body?.token || req.body?.["cf-turnstile-response"];
    if (!token) {
      return res.status(400).json({ error: "Missing captcha token" });
    }
    if (!turnstileSecret) {
      return res.status(500).json({ error: "TURNSTILE_SECRET not configured" });
    }

    try {
      const response = await fetch(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            secret: turnstileSecret,
            response: token,
          }),
          signal: AbortSignal.timeout(10000),
        },
      );
      const data = await response.json();
      if (!data.success) {
        return res.status(403).json({ error: "Invalid captcha" });
      }
      return res.json({ ok: true });
    } catch {
      return res.status(502).json({ error: "Captcha verification failed" });
    }
  });

  app.use("/api/guilds", requireLogin);

  app.get("/api/status", (req, res) => {
    res.json({
      ready: client.isReady(),
      tag: client.user ? client.user.tag : null,
      guildsCount: client.guilds.cache.size,
    });
  });

  app.get("/api/presets", (req, res) => {
    const list = Object.entries(PRESETS).map(([key, value]) => ({
      key,
      name: value.name,
      description: value.description,
    }));
    res.json(list);
  });

  app.get("/api/guilds", (req, res) => {
    if (!client.isReady()) {
      return res.status(503).json({ error: "Bot jeszcze się uruchamia..." });
    }

    const botGuilds = client.guilds.cache;
    const permissionsBitfield = getCfg("BOT_PERMISSIONS") || "8";

    fetch("https://discord.com/api/v10/users/@me/guilds", {
      headers: { Authorization: `Bearer ${req.orbitSession.accessToken}` },
      signal: AbortSignal.timeout(10000),
    })
      .then(async (response) => {
        if (!response.ok) {
          return res
            .status(401)
            .json({ error: "Sesja Discord wygasła. Zaloguj się ponownie." });
        }

        const userGuilds = await response.json();
        const manageableGuilds = userGuilds.filter(
          (g) =>
            g.owner ||
            (BigInt(g.permissions) & (BigInt(1 << 5) | BigInt(1 << 3))) !== 0n,
        );

        const result = manageableGuilds.map((g) => {
          const botGuild = botGuilds.get(g.id);
          const hasBot = Boolean(botGuild);
          const iconUrl = g.icon
            ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.${
                g.icon.startsWith("a_") ? "gif" : "png"
              }?size=128`
            : null;

          const inviteUrl = `https://discord.com/oauth2/authorize?client_id=${discordClientId}&permissions=${permissionsBitfield}&scope=bot%20applications.commands&guild_id=${g.id}&disable_guild_select=true`;

          return {
            id: g.id,
            name: g.name,
            icon: iconUrl,
            memberCount: botGuild?.memberCount ?? null,
            hasBot,
            inviteUrl,
          };
        });

        result.sort((a, b) => Number(b.hasBot) - Number(a.hasBot));
        res.json(result);
      })
      .catch(() =>
        res
          .status(502)
          .json({ error: "Nie udało się pobrać serwerów z Discorda." }),
      );
  });

  app.get("/api/guilds/:id/overview", async (req, res) => {
    const guild = client.guilds.cache.get(req.params.id);
    if (!guild) {
      return res.status(404).json({ error: "Nie znaleziono serwera." });
    }

    try {
      const [channelsCol, rolesCol] = await Promise.all([
        guild.channels.fetch(),
        guild.roles.fetch(),
      ]);

      const channels = [];
      const categories = [];

      for (const [, ch] of channelsCol) {
        if (!ch) continue;
        const item = {
          id: ch.id,
          name: ch.name,
          type: ch.type,
          parentId: ch.parentId || null,
          position: ch.position ?? 0,
        };
        if (ch.type === ChannelType.GuildCategory) {
          categories.push(item);
        } else if (
          ch.type === ChannelType.GuildText ||
          ch.type === ChannelType.GuildVoice ||
          ch.type === ChannelType.GuildAnnouncement ||
          ch.type === ChannelType.GuildForum
        ) {
          channels.push(item);
        }
      }

      const roles = [...rolesCol.values()]
        .filter((r) => r && r.id !== guild.id)
        .sort((a, b) => b.position - a.position)
        .map((r) => ({
          id: r.id,
          name: r.name,
          color: r.hexColor,
          managed: r.managed,
          editable: r.editable,
        }));

      res.json({
        guild: {
          id: guild.id,
          name: guild.name,
          icon: guild.iconURL({ size: 128 }),
        },
        categories: categories.sort((a, b) => a.position - b.position),
        channels: channels.sort((a, b) => a.position - b.position),
        roles,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/guilds/:id/channels", async (req, res) => {
    const guild = client.guilds.cache.get(req.params.id);
    if (!guild) {
      return res.status(404).json({ error: "Nie znaleziono serwera." });
    }

    const { lista, categoryId, isVoice } = req.body;
    const channelNames = parseList(lista).map((n) =>
      n.toLowerCase().replace(/\s+/g, "-"),
    );
    if (channelNames.length === 0) {
      return res
        .status(400)
        .json({ error: "Nie wykryłem żadnych nazw kanałów." });
    }

    const channelType = isVoice
      ? ChannelType.GuildVoice
      : ChannelType.GuildText;
    const created = [];
    const failed = [];

    for (const name of channelNames) {
      try {
        const opts = { name, type: channelType };
        if (categoryId) opts.parent = categoryId;
        const ch = await guild.channels.create(opts);
        created.push(ch.name);
      } catch {
        failed.push(name);
      }
    }

    res.json({ created, failed });
  });

  app.delete("/api/guilds/:id/channels", async (req, res) => {
    const guild = client.guilds.cache.get(req.params.id);
    if (!guild) {
      return res.status(404).json({ error: "Nie znaleziono serwera." });
    }

    const { lista, deleteAll, safeChannelId } = req.body || {};
    const allChannels = await guild.channels.fetch();

    if (deleteAll) {
      let deletedCount = 0;
      for (const [, ch] of allChannels) {
        if (!ch) continue;
        if (
          ch.type !== ChannelType.GuildText &&
          ch.type !== ChannelType.GuildVoice
        ) {
          continue;
        }
        if (safeChannelId && ch.id === safeChannelId) continue;
        try {
          await ch.delete();
          deletedCount++;
        } catch {
          // pominięto kanał bez uprawnień
        }
      }
      return res.json({ deletedCount });
    }

    const targets = parseList(lista);
    if (targets.length === 0) {
      return res.status(400).json({
        error: "Podaj listę kanałów lub zaznacz usunięcie wszystkich.",
      });
    }

    const deleted = [];
    const failed = [];

    for (const rawTarget of targets) {
      const cleanId = rawTarget.replace(/[<#>]/g, "").trim();
      const lower = rawTarget.toLowerCase();
      const slug = lower.replace(/\s+/g, "-");
      const found = allChannels.find(
        (ch) =>
          ch &&
          (ch.id === cleanId ||
            ch.name.toLowerCase() === lower ||
            ch.name.toLowerCase() === slug),
      );

      if (!found) {
        failed.push(rawTarget);
        continue;
      }
      if (safeChannelId && found.id === safeChannelId) {
        failed.push(`${found.name} (chroniony)`);
        continue;
      }
      try {
        await found.delete();
        deleted.push(found.name);
      } catch {
        failed.push(found.name);
      }
    }

    res.json({ deleted, failed });
  });

  app.post("/api/guilds/:id/roles", async (req, res) => {
    const guild = client.guilds.cache.get(req.params.id);
    if (!guild) {
      return res.status(404).json({ error: "Nie znaleziono serwera." });
    }

    const { role, kolory } = req.body || {};
    const roleNames = parseList(role);
    const colorsList = parseColors(kolory);

    if (roleNames.length === 0) {
      return res.status(400).json({ error: "Nie wykryłem żadnych nazw ról." });
    }

    const created = [];
    const failed = [];

    for (let i = 0; i < roleNames.length; i++) {
      const roleName = roleNames[i];
      const color = colorsList[i] || null;
      try {
        const opts = { name: roleName };
        if (color) opts.color = color;
        const createdRole = await guild.roles.create(opts);
        created.push({ name: createdRole.name, color: color || "domyślny" });
      } catch {
        failed.push(roleName);
      }
    }

    res.json({ created, failed });
  });

  app.delete("/api/guilds/:id/roles", async (req, res) => {
    const guild = client.guilds.cache.get(req.params.id);
    if (!guild) {
      return res.status(404).json({ error: "Nie znaleziono serwera." });
    }

    const { lista, deleteAll, safeRoleId } = req.body || {};
    const allRoles = await guild.roles.fetch();

    if (deleteAll) {
      let deletedCount = 0;
      for (const [, r] of allRoles) {
        if (!r || r.id === guild.id || r.managed || !r.editable) continue;
        if (safeRoleId && r.id === safeRoleId) continue;
        try {
          await r.delete();
          deletedCount++;
        } catch {
          // pominięto rolę
        }
      }
      return res.json({ deletedCount });
    }

    const targets = parseList(lista);
    if (targets.length === 0) {
      return res
        .status(400)
        .json({ error: "Podaj listę ról lub zaznacz usunięcie wszystkich." });
    }

    const deleted = [];
    const failed = [];

    for (const target of targets) {
      const clean = target.replace(/[<@&>]/g, "").toLowerCase();
      const found = allRoles.find(
        (r) => r && (r.id === clean || r.name.toLowerCase() === clean),
      );

      if (!found) {
        failed.push(target);
        continue;
      }
      if (found.id === guild.id || found.managed || !found.editable) {
        failed.push(`${found.name} (systemowa/brak uprawnień)`);
        continue;
      }
      if (safeRoleId && found.id === safeRoleId) {
        failed.push(`${found.name} (chroniona)`);
        continue;
      }
      try {
        await found.delete();
        deleted.push(found.name);
      } catch {
        failed.push(found.name);
      }
    }

    res.json({ deleted, failed });
  });

  app.post("/api/guilds/:id/permissions-preset", async (req, res) => {
    const guild = client.guilds.cache.get(req.params.id);
    if (!guild) {
      return res.status(404).json({ error: "Nie znaleziono serwera." });
    }

    const {
      presetKey,
      adminRoleId,
      memberRoleId,
      channelId,
      syncChildren = true,
    } = req.body || {};
    const preset = PRESETS[presetKey];
    if (!preset) {
      return res
        .status(400)
        .json({ error: "Nieprawidłowy szablon uprawnień." });
    }

    const adminRole = guild.roles.cache.get(adminRoleId);
    const memberRole = guild.roles.cache.get(memberRoleId);
    const targetChannel = guild.channels.cache.get(channelId);

    if (!adminRole || !memberRole || !targetChannel) {
      return res.status(400).json({
        error:
          "Wybierz poprawną rolę Admina, rolę Członka oraz kanał/kategorię.",
      });
    }

    const botMember = guild.members.me;
    if (
      !botMember
        .permissionsIn(targetChannel)
        .has(PermissionFlagsBits.ManageRoles)
    ) {
      return res.status(403).json({
        error:
          "Bot nie ma uprawnienia Zarządzanie rolami/uprawnieniami na tym kanale.",
      });
    }

    try {
      const overwrites = preset.apply(guild, adminRole, memberRole);
      await targetChannel.permissionOverwrites.set(overwrites);

      let syncedCount = 0;
      if (targetChannel.type === ChannelType.GuildCategory && syncChildren) {
        const children = guild.channels.cache.filter(
          (ch) => ch.parentId === targetChannel.id,
        );
        for (const [, child] of children) {
          try {
            await child.lockPermissions();
            syncedCount++;
          } catch {
            // pominięto kanał
          }
        }
      }

      res.json({
        ok: true,
        presetName: preset.name,
        channelName: targetChannel.name,
        syncedCount,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.listen(activePort, () => {
    console.log(
      `🌐 Panel WWW (Dashboard) działa pod adresem: http://localhost:${activePort}`,
    );
  });

  return app;
}

module.exports = { startDashboard };
