# macOS compatibility preview (Apple Silicon)

This is phase 1, not a playable release. The native Electron launcher uses the same GitHub client manifest and server protocol. The Windows executable uses Wine. An experimental automatic installer offers the pinned upstream Wine Staging 11.21 package if no compatible local Wine is found. No Lith binary or runtime is copied. Game compatibility is unverified.

## Build on a Mac
- Use Apple Silicon, a compatible Node.js version, and pnpm 10.6.4.
- Run `pnpm install --frozen-lockfile` then `pnpm make --platform=darwin --arch=arm64`.
- The existing Darwin ZIP maker produces an application ZIP under out/make. CI also attempts to make a DMG and checksum. Signing and notarization are future work.
- If using an x86-64 Wine distribution, Rosetta may be required; use a supported version of macOS and a trusted Wine distribution.

## Runtime selection
The experimental launcher searches for Wine in its userData/runtime/wine/bin, standard Homebrew paths and common Wine app bundles. For explicit testing, set MS2_WINE_BIN to an absolute Wine executable path when starting the app from Terminal. It uses a dedicated wine-prefix in Electron userData and translates the mods directory using winepath. Do not use an existing personal Wine prefix. The first-launch installer asks consent, checks Rosetta availability, verifies the exact archive length and SHA-256 against the pinned GitHub release metadata, stages extraction, then renames the staged directory into place. Download progress is shown in the macOS Dock. The candidate is not a confirmed MapleStory2-compatible runtime. If the upstream asset disappears, do not substitute an unpinned download.

## Acceptance checklist
1. Native arm64 application opens, Korean UI renders, folder picker works.
2. Download client via the existing automatic provider, verify files, repeat download.
3. Confirm compatible Wine initializes, loads the client and its existing DLLs, renders login and character screens.
4. Connect to the existing test server, enter map, verify keyboard/mouse, audio, Korean text, mod loading, character wardrobe and XML update.
5. Repeat on a clean physical Apple Silicon Mac; check the Windows build for regressions.
6. Only after compatibility is established: review licenses for any redistributed dependencies, confirm graphics stack, add signed/notarized DMG and macOS update feed.
7. If testing fails, share only the relevant [MAC] lines from Electron logs (usually ~/Library/Logs/MapleStory2 Launcher/main.log). They record architecture, OS release, install stage and process exit, not game credentials. Review any other logs before sharing. Never share app-config.json, which may hold authentication information.

The launcher starting a process is not proof that the game renders or logs in. The macOS preview disables launcher self-update; client updates remain unchanged.
