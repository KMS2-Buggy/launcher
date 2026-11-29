# macOS compatibility preview (Apple Silicon)

This is phase 1, not a playable release. The native Electron launcher uses the same GitHub client manifest and server protocol. The Windows executable runs via a separately installed or manually staged compatible Wine build. No Lith binary or runtime is copied, and no automatic runtime installation or game compatibility is claimed.

## Build on a Mac
- Use Apple Silicon, a compatible Node.js version, and pnpm 10.6.4.
- Run `pnpm install --frozen-lockfile` then `pnpm make --platform=darwin --arch=arm64`.
- The existing Darwin ZIP maker produces an application ZIP under out/make. DMG, signing and notarization are future work.
- If using an x86-64 Wine distribution, Rosetta may be required; use a supported version of macOS and a trusted Wine distribution.

## Runtime selection
The experimental launcher searches for Wine in its userData/runtime/wine/bin, standard Homebrew paths and common Wine app bundles. For explicit testing, set MS2_WINE_BIN to an absolute Wine executable path when starting the app from Terminal. It uses a dedicated wine-prefix in Electron userData and translates the mods directory using winepath. Do not use an existing personal Wine prefix. No unverified runtime is downloaded.

## Acceptance checklist
1. Native arm64 application opens, Korean UI renders, folder picker works.
2. Download client via the existing automatic provider, verify files, repeat download.
3. Confirm compatible Wine initializes, loads the client and its existing DLLs, renders login and character screens.
4. Connect to the existing test server, enter map, verify keyboard/mouse, audio, Korean text, mod loading, character wardrobe and XML update.
5. Repeat on a clean physical Apple Silicon Mac; check the Windows build for regressions.
6. Only after compatibility is established: pin redistributable runtime and graphics dependencies, verify signatures/hashes and licenses, implement atomic install/update, progress and diagnostics, notarized DMG, macOS update feed.

The launcher starting a process is not proof that the game renders or logs in. The macOS preview disables launcher self-update; client updates remain unchanged.
