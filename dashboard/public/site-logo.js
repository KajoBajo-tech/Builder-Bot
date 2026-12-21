(() => {
  const path = window.location.pathname || "/";
  if (path === "/dashboard" || path.startsWith("/dashboard/")) {
    return;
  }

  const MASCOT_SRC = "/mascot.png";
  const MASCOT_ALT = "Camoli maskotka";

  function setFavicon() {
    let link = document.querySelector('link[rel~="icon"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.href = MASCOT_SRC;
  }

  function applyMascotLogo() {
    setFavicon();

    if (document.querySelector('[data-camoli-mascot="true"]')) return;

    const existingImg = document.querySelector(
      "header img, nav img, .navbar-brand img, .brand img, .logo img"
    );
    if (existingImg) {
      existingImg.src = MASCOT_SRC;
      existingImg.alt = MASCOT_ALT;
      existingImg.dataset.camoliMascot = "true";
      existingImg.style.objectFit = "contain";
      return;
    }

    const badge = document.querySelector(
      "header .logo-icon, header .brand-icon, .logo span:first-child"
    );
    if (badge) {
      const img = document.createElement("img");
      img.src = MASCOT_SRC;
      img.alt = MASCOT_ALT;
      img.dataset.camoliMascot = "true";
      img.style.cssText =
        "width:32px;height:32px;border-radius:8px;object-fit:contain;display:block;";
      badge.replaceWith(img);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyMascotLogo);
  } else {
    applyMascotLogo();
  }
})();