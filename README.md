# Riddle Fiddle desktop app (`desktop-releases` branch)

This branch holds only the early-access desktop app (Electron) and its build pipeline. The website lives on `main`.

- Source: [`desktop/`](desktop/). See [`desktop/README.md`](desktop/README.md) and [`desktop/CHANGELOG.md`](desktop/CHANGELOG.md).
- Releases are still published in this repository's [Releases](../../releases), so installed apps keep finding updates.

## Releasing a new version
1. Bump `version` in `desktop/package.json` and add a note to `desktop/CHANGELOG.md`.
2. Push to this branch (or open a PR into it and merge). The workflow runs the packaged-app smoke test, builds Windows,
   macOS and Linux, and publishes a prerelease named `v<version>`.
3. If the version already has a release, the workflow only builds (nothing is overwritten).
