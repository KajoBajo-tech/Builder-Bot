# Camoli — Panel Webowy Bota Discord

Panel webowy dla bota Discord hostowany na **Firebase Hosting** (`https://camoli.web.app`) z backendem w **Firebase Cloud Functions (TypeScript)** oraz bazą **Cloud Firestore**.

## Funkcje
- **Logowanie Discord OAuth2 (Authorization Code flow)** z ochroną CSRF (`state`) i sesją w ciasteczku `HttpOnly` zapisywaną w Firestore.
- **Wybór serwerów** filtrowany po uprawnieniach `MANAGE_GUILD` / `ADMINISTRATOR`.
- **Konfiguracja modułów w Firestore**: Powitania, Role z reakcji, AutoMod, Logi, Moderacja.
- **Reguły bezpieczeństwa Firestore** (`firestore.rules`) oraz obsługa RODO (`/privacy`, `/terms`, `/delete-data`).

## 1. Konfiguracja w Discord Developer Portal
1. Wejdź na [Discord Developer Portal](https://discord.com/developers/applications) i wybierz swoją aplikację.
2. W zakładce **OAuth2 → General** skopiuj **Client ID** oraz **Client Secret**.
3. W sekcji **Redirects** dodaj:
   - Produkcja: `https://camoli.web.app/auth/discord/callback`
   - Lokalny emulator Firebase (opcjonalnie): `http://127.0.0.1:5000/auth/discord/callback`

## 2. Konfiguracja Firebase (Secret Manager i parametry)
1. Zainstaluj zależności Cloud Functions:
   ```bash
   npm --prefix functions install
   ```
2. Ustaw sekrety w **Firebase Secret Manager** (nigdy nie zapisuj ich w kodzie ani w repozytorium):
   ```bash
   firebase functions:secrets:set DISCORD_CLIENT_SECRET
   firebase functions:secrets:set SESSION_SECRET
   ```
   *(Jako `SESSION_SECRET` podaj losowy ciąg minimum 32 znaków.)*
3. Utwórz plik `functions/.env` (ignorowany przez Git) na podstawie `.env.example`:
   ```env
   DISCORD_CLIENT_ID=twoj_client_id
   DISCORD_REDIRECT_URI=https://camoli.web.app/auth/discord/callback
   ```

## 3. Wdrożenie na Firebase
```bash
firebase deploy
```
Po wdrożeniu:
- Strona główna: `https://camoli.web.app/`
- Logowanie Discord OAuth2: `https://camoli.web.app/auth/discord`
- Panel serwerów: `https://camoli.web.app/dashboard`
