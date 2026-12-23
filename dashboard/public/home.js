document.addEventListener("DOMContentLoaded", async () => {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";

  // 0. Wybudź backend na Renderze od razu po wejściu na stronę
  if (
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1"
  ) {
    fetch("https://oauth2-camoli.onrender.com/api/status", {
      mode: "no-cors",
      cache: "no-store",
    }).catch(() => {});
  }

  // 1. Stały adres /pl/home na stronie głównej
  if (path === "/" || path === "/pl" || path === "/pl/home") {
    history.replaceState(null, "", "/pl/home");
  } else if (!path.startsWith("/dashboard")) {
    const maybeSection = path.replace(/^\/+/, "");
    if (document.getElementById(maybeSection)) {
      history.replaceState(null, "", "/pl/home");
      setTimeout(() => {
        document
          .getElementById(maybeSection)
          .scrollIntoView({ behavior: "smooth" });
      }, 80);
    }
  }

  // 2. Płynny scroll po kliknięciu w linki z kotwicą (#home, #features, #about)
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      const id = link.getAttribute("href").slice(1);
      const target = id ? document.getElementById(id) : null;
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth" });
      }
    });
  });

  // 3. Menu mobilne (jeśli kliknie ☰)
  const mobileMenuBtn = document.querySelector(".mobile-menu");
  const navLinks = document.querySelector(".landing-links");
  if (mobileMenuBtn && navLinks) {
    mobileMenuBtn.addEventListener("click", () => {
      navLinks.classList.toggle("open");
    });
    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => navLinks.classList.remove("open"));
    });
  }

  // 4. Jeśli użytkownik jest już zalogowany, podmień tekst przycisku na przejście do panelu
  const apiBase = window.CAMOLI_API_BASE || "";
  const storedToken = localStorage.getItem("camoli_session_token") || "";
  let isAuthenticated = false;
  let oauthConfigured = window.CAMOLI_OAUTH_READY === true;
  try {
    const authRes = await fetch(`${apiBase}/api/auth/me`, {
      cache: "no-store",
      headers: storedToken ? { Authorization: `Bearer ${storedToken}` } : {},
    });
    if (authRes.ok) {
      const authData = await authRes.json();
      isAuthenticated = Boolean(authData.authenticated);
      if (typeof authData.oauthConfigured === "boolean") {
        oauthConfigured = authData.oauthConfigured;
      }
      if (isAuthenticated && authData.user?.username) {
        document
          .querySelectorAll("[data-login] span:last-child")
          .forEach((el) => {
            el.textContent = `Panel (${authData.user.username})`;
          });
      }
    }
  } catch {
    // Brak backendu lub tryb statyczny — zostawiamy standardowy przycisk
  }

  // 5. Logowanie przez Discord OAuth2 (+ opcjonalna weryfikacja Cloudflare Turnstile przed przejściem na Render)
  const loginDialog = document.getElementById("login-dialog");
  const turnstileDialog = document.getElementById("turnstile-dialog");
  const turnstileWidget = document.getElementById("turnstile-widget");
  const oauthUrl =
    window.CAMOLI_OAUTH_URL || "/auth/discord?returnTo=/dashboard";
  const turnstileSiteKey = (window.CAMOLI_TURNSTILE_SITE_KEY || "").trim();
  let turnstileWidgetId = null;

  if (oauthConfigured && loginDialog) {
    loginDialog.remove();
  }

  function redirectWithTurnstile(token) {
    const target = new URL(oauthUrl, window.location.origin);
    if (token) target.searchParams.set("turnstileToken", token);
    window.location.href = target.toString();
  }

  document.querySelectorAll("[data-login]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (isAuthenticated) {
        window.location.href = "/dashboard";
        return;
      }
      if (!oauthConfigured) {
        if (loginDialog?.showModal) loginDialog.showModal();
        return;
      }
      if (turnstileSiteKey && turnstileDialog) {
        turnstileDialog.hidden = false;
        const renderTurnstile = () => {
          if (!window.turnstile || !turnstileWidget) return false;
          if (turnstileWidgetId === null) {
            turnstileWidgetId = window.turnstile.render(turnstileWidget, {
              sitekey: turnstileSiteKey,
              theme: "dark",
              callback: (token) => redirectWithTurnstile(token),
            });
          } else {
            window.turnstile.reset(turnstileWidgetId);
          }
          return true;
        };
        if (!renderTurnstile()) {
          const timer = setInterval(() => {
            if (renderTurnstile()) clearInterval(timer);
          }, 150);
        }
        return;
      }
      window.location.href = oauthUrl;
    });
  });

  if (turnstileDialog) {
    turnstileDialog.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => {
        turnstileDialog.hidden = true;
      });
    });
  }

  if (loginDialog) {
    loginDialog.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => loginDialog.close());
    });
  }
});
