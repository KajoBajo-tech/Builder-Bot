document.addEventListener("DOMContentLoaded", async () => {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";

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
  let isAuthenticated = false;
  let oauthConfigured = window.CAMOLI_OAUTH_READY === true;
  try {
    const authRes = await fetch("/api/auth/me", { cache: "no-store" });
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

  // 5. Logowanie przez Discord OAuth2 albo otwarcie modalu, gdy OAuth nie jest jeszcze skonfigurowane
  const loginDialog = document.getElementById("login-dialog");
  const oauthUrl =
    window.CAMOLI_OAUTH_URL || "/auth/discord?returnTo=/dashboard";
  if (oauthConfigured && loginDialog) {
    loginDialog.remove();
  }
  document.querySelectorAll("[data-login]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (isAuthenticated) {
        window.location.href = "/dashboard";
        return;
      }
      if (oauthConfigured) {
        window.location.href = oauthUrl;
      } else if (loginDialog?.showModal) {
        loginDialog.showModal();
      }
    });
  });

  if (loginDialog) {
    loginDialog.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => loginDialog.close());
    });
  }
});
