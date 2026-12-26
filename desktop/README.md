# Riddle Diddle Desktop (early access)

A small Electron app that opens the Riddle Diddle Preview site in its own window.

## Run it locally
    cd desktop
    npm install
    npm start

## Build installers
    npm run dist

Windows (`.exe` installer and portable), macOS (`.dmg`) and Linux (`.AppImage`, `.deb`) builds are produced
automatically by GitHub Actions when you push a tag like `desktop-v0.1.0`. Installers are attached to a draft release.

The early-access builds are unsigned, so Windows SmartScreen and macOS Gatekeeper will warn on first launch.

## Security model (v0.2.3)
The app treats the website as an untrusted client. It runs with Electron's sandbox and context isolation, denies
every permission request, never exposes IPC to the website, and opens external links only over https. Settings,
About and Setup are bundled pages with a strict CSP; only they can use the update and settings IPC, and the main
process verifies the sender of every message.

Sessions: the Supabase login is stored by the site in the app's own persistent session partition
(`persist:riddle-diddle`), separate from any browser. It is not encrypted at rest beyond the operating system account
protecting the profile folder, like a normal browser. Use File > Sign out and clear app data on shared computers.

Password reset and email verification links open in your normal browser. Log in again in the app afterwards.
