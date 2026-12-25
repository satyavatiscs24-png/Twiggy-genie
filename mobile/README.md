# Twiggy Genie — Android Mobile App (EAS Build APK)

Independent React Native / Expo app built with **Expo Router + TypeScript + `expo-dev-client`** — explicitly configured for **direct installable Android APK builds via EAS Build (NO Expo Go)**.

Shares the **exact same FastAPI Commerce API, Supabase PostgreSQL database, JWT authentication, and Gemini + remote MCP AI agent** as the Next.js web app. **No API keys or secrets live inside the mobile app.**

---

## Direct APK Generation with EAS Build

1. Update `EXPO_PUBLIC_COMMERCE_API_URL` in [eas.json](eas.json) (and `extra.commerceApiUrl` in [app.json](app.json)) to your deployed HTTPS FastAPI backend URL.
2. Install dependencies & authenticate with Expo:
   ```powershell
   cd C:\Users\USER\Desktop\Twiggy-genie\mobile
   npm install
   npx eas-cli login
   npx eas-cli build:configure   # only needed once to link your Expo projectId
   ```
3. Build an **installable Android APK** directly (no Play Store, no Expo Go):
   ```powershell
   npm run build:apk:preview     # runs: npx eas-cli build --platform android --profile preview
   ```
4. Download the generated `.apk` from the EAS Build link and install directly on any Android device.

For local development with the **custom dev client** (still NOT Expo Go):
```powershell
npm run build:apk:preview
npm start                     # runs: expo start --dev-client
```
