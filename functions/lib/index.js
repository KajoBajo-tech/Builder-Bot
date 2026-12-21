"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.api = void 0;
exports.requireAuth = requireAuth;
const crypto_1 = __importDefault(require("crypto"));
const express_1 = __importDefault(require("express"));
const app_1 = require("firebase-admin/app");
const firestore_1 = require("firebase-admin/firestore");
const https_1 = require("firebase-functions/v2/https");
const params_1 = require("firebase-functions/params");
(0, app_1.initializeApp)();
const db = (0, firestore_1.getFirestore)();
const DISCORD_CLIENT_SECRET = (0, params_1.defineSecret)("DISCORD_CLIENT_SECRET");
const SESSION_SECRET = (0, params_1.defineSecret)("SESSION_SECRET");
const DISCORD_CLIENT_ID = (0, params_1.defineString)("DISCORD_CLIENT_ID");
const DISCORD_REDIRECT_URI = (0, params_1.defineString)("DISCORD_REDIRECT_URI", {
    default: "https://camoli.web.app/auth/discord/callback",
});
const OAUTH_STATE_COOKIE = "camoli_oauth_state";
const SESSION_COOKIE = "camoli_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
function safeEqual(a, b) {
    const left = Buffer.from(a);
    const right = Buffer.from(b);
    return left.length === right.length && crypto_1.default.timingSafeEqual(left, right);
}
function parseCookies(req) {
    const header = req.headers.cookie || "";
    const out = {};
    for (const part of header.split(";")) {
        const idx = part.indexOf("=");
        if (idx === -1)
            continue;
        const key = part.slice(0, idx).trim();
        const val = part.slice(idx + 1).trim();
        if (key)
            out[key] = decodeURIComponent(val);
    }
    return out;
}
function safeReturnTo(value, fallback = "/dashboard") {
    if (typeof value !== "string")
        return fallback;
    const trimmed = value.trim();
    if (trimmed.startsWith("/") &&
        !trimmed.startsWith("//") &&
        !trimmed.includes("\\")) {
        return trimmed;
    }
    return fallback;
}
function signValue(value, secret) {
    return crypto_1.default.createHmac("sha256", secret).update(value).digest("base64url");
}
function isSecureRequest(req) {
    return (req.secure ||
        req.headers["x-forwarded-proto"] === "https" ||
        !req.hostname.includes("localhost"));
}
function formatCookie(name, value, maxAgeSec, path, secure) {
    const parts = [
        `${name}=${encodeURIComponent(value)}`,
        "HttpOnly",
        "SameSite=Lax",
        `Path=${path}`,
        `Max-Age=${maxAgeSec}`,
    ];
    if (secure)
        parts.push("Secure");
    return parts.join("; ");
}
async function readSession(req) {
    const secret = SESSION_SECRET.value();
    if (!secret)
        return null;
    const cookies = parseCookies(req);
    const raw = cookies[SESSION_COOKIE];
    if (!raw)
        return null;
    const [sessionId, sig] = raw.split(".");
    if (!sessionId || !sig)
        return null;
    const expected = signValue(sessionId, secret);
    if (!safeEqual(sig, expected))
        return null;
    const snap = await db.collection("sessions").doc(sessionId).get();
    if (!snap.exists)
        return null;
    const data = snap.data();
    if (Date.now() > data.expiresAt) {
        await snap.ref.delete().catch(() => undefined);
        return null;
    }
    return { id: sessionId, ...data };
}
const app = (0, express_1.default)();
app.use(express_1.default.json());
app.get("/auth/discord", (req, res) => {
    const clientId = DISCORD_CLIENT_ID.value();
    const redirectUri = DISCORD_REDIRECT_URI.value();
    const sessionSecret = SESSION_SECRET.value();
    if (!clientId || !redirectUri || !sessionSecret) {
        res.status(503).json({
            error: "OAuth2 nie jest jeszcze skonfigurowane (brak DISCORD_CLIENT_ID lub sekretów).",
        });
        return;
    }
    const state = crypto_1.default.randomBytes(32).toString("hex");
    const returnTo = safeReturnTo(req.query.returnTo, "/dashboard");
    const payload = Buffer.from(JSON.stringify({
        state,
        returnTo,
        expiresAt: Date.now() + 10 * 60 * 1000,
    })).toString("base64url");
    const sig = signValue(payload, sessionSecret);
    res.setHeader("Set-Cookie", formatCookie(OAUTH_STATE_COOKIE, `${payload}.${sig}`, 600, "/auth/discord/callback", isSecureRequest(req)));
    const authUrl = new URL("https://discord.com/oauth2/authorize");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("scope", "identify guilds");
    authUrl.searchParams.set("state", state);
    res.redirect(authUrl.toString());
});
app.get("/auth/discord/callback", async (req, res) => {
    if (req.query.error) {
        res.redirect("/?login=cancelled");
        return;
    }
    const clientId = DISCORD_CLIENT_ID.value();
    const clientSecret = DISCORD_CLIENT_SECRET.value();
    const redirectUri = DISCORD_REDIRECT_URI.value();
    const sessionSecret = SESSION_SECRET.value();
    if (!clientId || !clientSecret || !redirectUri || !sessionSecret) {
        res.redirect("/?login=not-configured");
        return;
    }
    const cookies = parseCookies(req);
    const rawState = cookies[OAUTH_STATE_COOKIE];
    if (!rawState) {
        res.status(400).send("Sesja logowania wygasła. Wróć i spróbuj ponownie.");
        return;
    }
    const [payload, sig] = rawState.split(".");
    if (!payload || !sig || !safeEqual(sig, signValue(payload, sessionSecret))) {
        res.status(400).send("Nieprawidłowy parametr state (ochrona CSRF).");
        return;
    }
    let parsedState;
    try {
        parsedState = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    }
    catch {
        res.status(400).send("Nieprawidłowy stan OAuth2.");
        return;
    }
    if (Date.now() > parsedState.expiresAt ||
        typeof req.query.state !== "string" ||
        !safeEqual(req.query.state, parsedState.state)) {
        res.status(400).send("Stan OAuth2 wygasł lub nie pasuje.");
        return;
    }
    if (typeof req.query.code !== "string" || req.query.code.length > 2048) {
        res.status(400).send("Brak kodu autoryzacji.");
        return;
    }
    try {
        const tokenRes = await fetch("https://discord.com/api/v10/oauth2/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                client_id: clientId,
                client_secret: clientSecret,
                grant_type: "authorization_code",
                code: req.query.code,
                redirect_uri: redirectUri,
            }),
            signal: AbortSignal.timeout(10000),
        });
        const tokenData = (await tokenRes.json());
        if (!tokenRes.ok || typeof tokenData.access_token !== "string") {
            res.status(502).send("Discord nie potwierdził wymiany kodu na token.");
            return;
        }
        const userRes = await fetch("https://discord.com/api/v10/users/@me", {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
            signal: AbortSignal.timeout(10000),
        });
        if (!userRes.ok) {
            res.status(502).send("Nie udało się pobrać profilu Discord.");
            return;
        }
        const user = (await userRes.json());
        const sessionId = crypto_1.default.randomBytes(32).toString("base64url");
        const sessionDoc = {
            sub: user.id,
            username: user.global_name || user.username,
            avatar: user.avatar || null,
            accessToken: tokenData.access_token,
            createdAt: Date.now(),
            expiresAt: Date.now() + SESSION_TTL_MS,
        };
        await db.collection("sessions").doc(sessionId).set(sessionDoc);
        const sessionSig = signValue(sessionId, sessionSecret);
        const secure = isSecureRequest(req);
        res.setHeader("Set-Cookie", [
            formatCookie(OAUTH_STATE_COOKIE, "", 0, "/auth/discord/callback", secure),
            formatCookie(SESSION_COOKIE, `${sessionId}.${sessionSig}`, Math.floor(SESSION_TTL_MS / 1000), "/", secure),
        ]);
        res.redirect(safeReturnTo(parsedState.returnTo, "/dashboard"));
    }
    catch (err) {
        console.error("Discord OAuth callback error:", err);
        res.status(502).send("Błąd połączenia z Discordem. Spróbuj ponownie.");
    }
});
app.get("/api/auth/me", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const oauthConfigured = Boolean(DISCORD_CLIENT_ID.value() && DISCORD_REDIRECT_URI.value());
    try {
        const session = await readSession(req);
        if (!session) {
            res.json({ authenticated: false, oauthConfigured });
            return;
        }
        res.json({
            authenticated: true,
            oauthConfigured,
            user: {
                sub: session.sub,
                username: session.username,
                avatar: session.avatar,
            },
        });
    }
    catch {
        res.json({ authenticated: false, oauthConfigured });
    }
});
app.post("/auth/logout", async (req, res) => {
    const cookies = parseCookies(req);
    const raw = cookies[SESSION_COOKIE];
    const sessionId = (raw || "").split(".")[0];
    if (sessionId) {
        await db.collection("sessions").doc(sessionId).delete().catch(() => undefined);
    }
    res.setHeader("Set-Cookie", formatCookie(SESSION_COOKIE, "", 0, "/", isSecureRequest(req)));
    res.status(204).end();
});
function requireAuth(req, res, next) {
    readSession(req)
        .then((session) => {
        if (!session) {
            res.status(401).json({ error: "Wymagane logowanie przez Discord." });
            return;
        }
        req.camoliSession = session;
        next();
    })
        .catch(() => {
        res.status(401).json({ error: "Błąd weryfikacji sesji." });
    });
}
const MANAGE_GUILD_BIT = 0x20n;
const ADMINISTRATOR_BIT = 0x8n;
function hasManagePermission(g) {
    if (g.owner)
        return true;
    try {
        const perms = BigInt(g.permissions || "0");
        return (perms & (MANAGE_GUILD_BIT | ADMINISTRATOR_BIT)) !== 0n;
    }
    catch {
        return false;
    }
}
async function fetchManageableGuilds(accessToken) {
    const response = await fetch("https://discord.com/api/v10/users/@me/guilds", {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
        throw new Error("DISCORD_UNAUTHORIZED");
    }
    const guilds = (await response.json());
    return guilds.filter(hasManagePermission);
}
const DEFAULT_GUILD_SETTINGS = {
    welcome: {
        enabled: false,
        channelName: "powitania",
        message: "Cześć {user}! Witamy na serwerze {server} 🎉",
    },
    reactionRoles: {
        enabled: false,
        channelName: "role",
        messageId: "",
        mappings: "🎮 = Gracz\n🎨 = Twórca",
    },
    automod: {
        enabled: false,
        antiSpam: true,
        blockLinks: false,
        antiMassMention: true,
        maxMentions: 5,
    },
    logs: {
        enabled: false,
        channelName: "logi-serwera",
        logDeletes: true,
        logEdits: true,
        logJoins: true,
    },
    moderation: {
        enabled: false,
        muteRoleName: "Wyciszony",
        warnLimit: 3,
        autoKickOnWarnLimit: false,
    },
};
app.get("/api/guilds", requireAuth, async (req, res) => {
    const session = req.camoliSession;
    const clientId = DISCORD_CLIENT_ID.value();
    try {
        const manageable = await fetchManageableGuilds(session.accessToken);
        const result = manageable.map((g) => ({
            id: g.id,
            name: g.name,
            icon: g.icon
                ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.${g.icon.startsWith("a_") ? "gif" : "png"}?size=128`
                : null,
            owner: g.owner,
            hasBot: true,
            inviteUrl: `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=8&scope=bot%20applications.commands&guild_id=${g.id}&disable_guild_select=true`,
        }));
        await db
            .collection("users")
            .doc(session.sub)
            .set({
            username: session.username,
            manageableGuildIds: result.map((g) => g.id),
            updatedAt: Date.now(),
        }, { merge: true });
        res.json(result);
    }
    catch (err) {
        if (err instanceof Error && err.message === "DISCORD_UNAUTHORIZED") {
            res.status(401).json({ error: "Sesja Discord wygasła. Zaloguj się ponownie." });
            return;
        }
        res.status(502).json({ error: "Nie udało się pobrać serwerów z Discorda." });
    }
});
app.get("/api/guilds/:guildId/settings", requireAuth, async (req, res) => {
    const session = req.camoliSession;
    const guildId = req.params.guildId;
    try {
        const manageable = await fetchManageableGuilds(session.accessToken);
        const targetGuild = manageable.find((g) => g.id === guildId);
        if (!targetGuild) {
            res.status(403).json({ error: "Brak uprawnień do zarządzania tym serwerem." });
            return;
        }
        const snap = await db.collection("guilds").doc(guildId).get();
        const saved = snap.exists ? snap.data() : {};
        const settings = {
            guildName: targetGuild.name,
            welcome: { ...DEFAULT_GUILD_SETTINGS.welcome, ...(saved?.welcome || {}) },
            reactionRoles: { ...DEFAULT_GUILD_SETTINGS.reactionRoles, ...(saved?.reactionRoles || {}) },
            automod: { ...DEFAULT_GUILD_SETTINGS.automod, ...(saved?.automod || {}) },
            logs: { ...DEFAULT_GUILD_SETTINGS.logs, ...(saved?.logs || {}) },
            moderation: { ...DEFAULT_GUILD_SETTINGS.moderation, ...(saved?.moderation || {}) },
        };
        res.json(settings);
    }
    catch (err) {
        if (err instanceof Error && err.message === "DISCORD_UNAUTHORIZED") {
            res.status(401).json({ error: "Sesja Discord wygasła. Zaloguj się ponownie." });
            return;
        }
        res.status(500).json({ error: "Nie udało się pobrać ustawień serwera." });
    }
});
app.put("/api/guilds/:guildId/settings", requireAuth, async (req, res) => {
    const session = req.camoliSession;
    const guildId = req.params.guildId;
    try {
        const manageable = await fetchManageableGuilds(session.accessToken);
        const targetGuild = manageable.find((g) => g.id === guildId);
        if (!targetGuild) {
            res.status(403).json({ error: "Brak uprawnień do edycji tego serwera." });
            return;
        }
        const body = req.body || {};
        const updatePayload = {
            guildName: targetGuild.name,
            updatedBy: session.sub,
            updatedAt: Date.now(),
        };
        const allowedModules = ["welcome", "reactionRoles", "automod", "logs", "moderation"];
        for (const mod of allowedModules) {
            if (body[mod] && typeof body[mod] === "object") {
                updatePayload[mod] = body[mod];
            }
        }
        await db.collection("guilds").doc(guildId).set(updatePayload, { merge: true });
        res.json({ ok: true, updatedAt: updatePayload.updatedAt });
    }
    catch (err) {
        if (err instanceof Error && err.message === "DISCORD_UNAUTHORIZED") {
            res.status(401).json({ error: "Sesja Discord wygasła. Zaloguj się ponownie." });
            return;
        }
        res.status(500).json({ error: "Nie udało się zapisać ustawień w Firestore." });
    }
});
app.delete("/api/user/data", requireAuth, async (req, res) => {
    const session = req.camoliSession;
    const { guildId } = (req.body || {});
    try {
        if (guildId && typeof guildId === "string") {
            const manageable = await fetchManageableGuilds(session.accessToken);
            if (!manageable.some((g) => g.id === guildId)) {
                res.status(403).json({ error: "Brak uprawnień do usunięcia danych tego serwera." });
                return;
            }
            await db.collection("guilds").doc(guildId).delete();
            res.json({ ok: true, deletedGuildId: guildId });
            return;
        }
        await db.collection("users").doc(session.sub).delete();
        const cookies = parseCookies(req);
        const raw = cookies[SESSION_COOKIE];
        const sessionId = (raw || "").split(".")[0];
        if (sessionId) {
            await db.collection("sessions").doc(sessionId).delete().catch(() => undefined);
        }
        res.setHeader("Set-Cookie", formatCookie(SESSION_COOKIE, "", 0, "/", isSecureRequest(req)));
        res.json({ ok: true, deletedUserId: session.sub });
    }
    catch {
        res.status(500).json({ error: "Nie udało się usunąć danych z Firestore." });
    }
});
exports.api = (0, https_1.onRequest)({
    region: "europe-west1",
    secrets: [DISCORD_CLIENT_SECRET, SESSION_SECRET],
}, app);
//# sourceMappingURL=index.js.map