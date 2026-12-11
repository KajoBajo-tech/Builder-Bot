const dialog = document.querySelector("#login-dialog");
const OAUTH_LOGIN_URL =
  window.CAMOLI_OAUTH_URL || "https://oauth2-camoli.onrender.com/auth/discord";

document.querySelectorAll("[data-login]").forEach((button) =>
  button.addEventListener("click", (event) => {
    event.preventDefault();
    if (window.CAMOLI_OAUTH_READY || window.ORBIT_OAUTH_READY) {
      window.location.assign(OAUTH_LOGIN_URL);
      return;
    }
    if (dialog && typeof dialog.showModal === "function") {
      dialog.showModal();
    }
  }),
);

document
  .querySelectorAll("[data-close]")
  .forEach((button) =>
    button.addEventListener("click", () => dialog && dialog.close()),
  );

if (dialog) {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

const menu = document.querySelector(".mobile-menu");
if (menu) {
  menu.addEventListener("click", () =>
    document.querySelector(".landing-links")?.classList.toggle("open"),
  );
}

document
  .querySelectorAll(".landing-links a")
  .forEach((link) =>
    link.addEventListener("click", () =>
      document.querySelector(".landing-links")?.classList.remove("open"),
    ),
  );
