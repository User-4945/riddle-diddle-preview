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
