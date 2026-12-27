# Zerify mobile app

The Zerify app for creators and brands on Android and iOS, built with Expo SDK 58, Expo Router and React Native. It uses the same API as the website (`apps/backend`).

This folder installs its own dependencies and is not part of the root npm workspace ([ADR 0003](../../docs/adr/0003-build-the-mobile-app-with-expo.md)). Run every command here, not in the repository root.

## Run it

```bash
cd apps/mobile
npm ci
cp .env.example .env.local   # then set EXPO_PUBLIC_API_URL
npm start                    # press a for Android, i for iOS, w for the browser
```

`localhost` on a phone is the phone itself. Use `http://10.0.2.2:4000/api/v1` for the Android emulator and `http://<your computer's LAN IP>:4000/api/v1` for a real phone. For the browser preview, add `http://localhost:8081` to `ALLOWED_ORIGINS` in the backend.

Every `EXPO_PUBLIC_*` value is compiled into the app and is public. Never put a secret in one.

## Check it

```bash
npm run lint
npm run typecheck
npm test
npm run build:web
```

## Where things are

| Path | What it holds |
| --- | --- |
| `src/app` | Routes only. `(auth)` is signed out, `(app)` is signed in, `(tabs)` has the bottom bar |
| `src/features/<area>` | Screens and the logic of one area, with its tests |
| `src/services` | All API calls |
| `src/contexts` | Session, realtime messages, currency |
| `src/ui`, `src/theme` | Shared components, colours, type and spacing |

## Build for a device

- Development build: `npx expo run:android` or, on a Mac, `npx expo run:ios`.
- On Windows, a native build can stop with `ninja: error: mkdir(...)` or `Filename longer than 260 characters`. The Ninja that comes with the Android SDK ignores the Windows long-path setting. Turn on long paths in Windows, then replace `ninja.exe` in `<Android SDK>\cmake\3.22.1\bin` with [Ninja 1.12 or newer](https://github.com/ninja-build/ninja/releases).
- Google sign-in needs one OAuth client ID per platform (`EXPO_PUBLIC_GOOGLE_*_CLIENT_ID`). Its button is hidden until the ID is set.
- For a production build, set `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_WEB_URL` to the live addresses and leave `EXPO_PUBLIC_PAYMENT_ENV` empty.
