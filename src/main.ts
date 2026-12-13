import { app, autoUpdater, BrowserWindow, clipboard, dialog, Menu, net, shell } from "electron";
import path from "node:path";
import { getMacDiagnostics, getMacLaunch } from "./app/mac-runtime";
import { runTool } from "./app/mac-runtime-install";

// #region Squirrel Installer
import started from "electron-squirrel-startup";
// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
    app.quit();
}
// #endregion

// #region Auto Updater
import { updateElectronApp } from "update-electron-app";
import { InitApp } from "./app/app";
import { SaveConfig } from "./app/config";
import { KillDownloadClient } from "./app/download-client";
const windowsReleaseRoot = "https://github.com/KMS2-Buggy/launcher/releases";

function windowsVersion(version: string): number[] {
    const match = /^(\d+)\.(\d+)\.(\d+)-r(\d+)$/.exec(version);
    return match ? match.slice(1).map(Number) : [];
}

async function checkWindowsUpdate(window: BrowserWindow) {
    if (!app.isPackaged || process.argv.includes("--squirrel-firstrun")) return;

    try {
        const response = await net.fetch(
            "https://api.github.com/repos/KMS2-Buggy/launcher/releases/latest",
            { signal: AbortSignal.timeout(10_000) },
        );
        if (!response.ok) return;

        const release = (await response.json()) as {
            tag_name: string;
            assets: { name: string }[];
        };
        if (!release.tag_name.startsWith("kr-")) return;
        const version = release.tag_name.slice(3);
        const current = windowsVersion(app.getVersion());
        const next = windowsVersion(version);
        const difference = next.findIndex((part, index) => part !== current[index]);
        if (current.length !== 4 || difference < 0 || next[difference] <= current[difference]) return;

        const names = release.assets.map(({ name }) => name);
        if (!names.includes("RELEASES") || !names.some((name) => name.endsWith("-full.nupkg"))) return;

        const releasePage = `${windowsReleaseRoot}/tag/${release.tag_name}`;
        while (!window.isDestroyed()) {
            const { response: action } = await dialog.showMessageBox(window, {
                type: "info",
                title: "런처 업데이트",
                message: `새 런처 버전 ${version}을 사용할 수 있습니다.`,
                detail: "업데이트를 설치하면 런처가 다시 시작됩니다.",
                buttons: ["지금 업데이트", "나중에", "자세히"],
                defaultId: 0,
                cancelId: 1,
                noLink: true,
            });
            if (action === 1 || window.isDestroyed()) return;
            if (action === 2) {
                await shell.openExternal(releasePage);
                continue;
            }

            autoUpdater.on("error", (error) => {
                console.warn("Launcher update failed", error);
                if (!window.isDestroyed()) {
                    dialog.showErrorBox("런처 업데이트 실패", "런처를 다시 열어 재시도해 주세요.");
                }
            });
            autoUpdater.once("update-downloaded", () => {
                SaveConfig();
                KillDownloadClient();
                autoUpdater.quitAndInstall();
            });
            autoUpdater.setFeedURL({ url: `${windowsReleaseRoot}/download/${release.tag_name}` });
            autoUpdater.checkForUpdates();
            return;
        }
    } catch (error) {
        console.warn("Could not check launcher updates", error);
    }
}

if (process.platform !== "win32" && process.platform !== "darwin") {
    updateElectronApp();
}
// #endregion

// #region Switches
app.commandLine.appendSwitch(
    "disable-features",
    "HardwareMediaKeyHandling,MediaSessionService",
);
// #endregion

const macAppSmokeTest = process.argv.includes("--ms2-ci-app-test");
const macSmokeTest = process.platform === "darwin" &&
    process.env.GITHUB_ACTIONS === "true" &&
    (macAppSmokeTest || process.argv.includes("--ms2-ci-smoke-test"));

const createWindow = () => {
    // Create the browser window.
    const mainWindow = new BrowserWindow({
        resizable: true,
        width: 1024,
        height: 680,
        minWidth: 1024,
        minHeight: 680,
        autoHideMenuBar: true,
        icon: "./images/icon.ico",
        webPreferences: {
            preload: path.join(__dirname, "preload.js"),
        },
    });

    if (macSmokeTest) {
        const deadline = setTimeout(() => app.exit(1), 6 * 60 * 1000);
        mainWindow.webContents.once("render-process-gone", () => app.exit(1));
        mainWindow.webContents.once("did-fail-load", () => app.exit(1));
        mainWindow.webContents.once("did-finish-load", async () => {
            try {
                for (let attempt = 0; attempt < 60; attempt++) {
                    const ready = await mainWindow.webContents.executeJavaScript(
                        'Boolean(window.electron && document.querySelector("#root h1"))',
                    );
                    if (ready) break;
                    if (attempt === 59) throw new Error("Renderer or preload did not load");
                    await new Promise(resolve => setTimeout(resolve, 500));
                }
                console.info("[MS2 CI] Renderer and preload ready");
                if (macAppSmokeTest) {
                    clearTimeout(deadline);
                    app.exit(0);
                    return;
                }
                const scratch = path.join(app.getPath("userData"), "테스트 폴더");
                const launch = await getMacLaunch(
                    path.join(scratch, "MapleStory2.exe"), ["--mods=placeholder"],
                    path.join(scratch, "모드 경로"), false,
                );
                if (!launch.args[1]?.includes("모드 경로")) throw new Error("Unicode path conversion failed");
                await runTool(launch.command, ["cmd", "/c", "exit", "0"], 30000, launch.env);
                console.info("[MS2 CI] Wine initialized and Windows cmd exited successfully");
                clearTimeout(deadline);
                app.exit(0);
            } catch (error) {
                console.error("[MS2 CI]", error, getMacDiagnostics());
                app.exit(1);
            }
        });
    }

    // and load the index.html of the app.
    if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
        mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
    } else {
        mainWindow.loadFile(
            path.join(
                __dirname,
                `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`,
            ),
        );
    }

    if (process.env.NODE_ENV === "development") {
        // Open the DevTools.
        mainWindow.webContents.openDevTools({ mode: "detach" });
    }

    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith("https:")) shell.openExternal(url);
        return { action: "deny" };
    });

    // Listen for window focus event
    mainWindow.on("focus", () => {
        mainWindow.webContents.send("window-focused");
    });

    // Listen for window blur event
    mainWindow.on("blur", () => {
        mainWindow.webContents.send("window-blurred");
    });

    InitApp(mainWindow);
    if (process.platform === "win32" && !started) {
        mainWindow.once("ready-to-show", () => void checkWindowsUpdate(mainWindow));
    }
};

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.on("ready", () => {
    if (process.platform === "darwin") {
        Menu.setApplicationMenu(Menu.buildFromTemplate([
            { role: "appMenu" },
            { role: "editMenu" },
            { role: "viewMenu" },
            { role: "windowMenu" },
            {
                label: "도움말",
                submenu: [
                    { label: "macOS 진단 정보 복사", click: () => {
                        clipboard.writeText(getMacDiagnostics());
                        void dialog.showMessageBox({ message: "macOS 진단 정보를 복사했습니다." });
                    } },
                    { label: "호환 환경 폴더 열기", click: async () => {
                        const error = await shell.openPath(app.getPath("userData"));
                        if (error) await dialog.showMessageBox({ message: "런처 데이터 폴더를 열 수 없습니다." });
                    } },
                    { label: "Rosetta 설치 안내", click: () => {
                        void shell.openExternal("https://support.apple.com/ko-kr/102527");
                    } },
                ],
            },
        ]));
    }
    createWindow();
});

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on("window-all-closed", () => {
    SaveConfig();
    KillDownloadClient();

    if (process.platform !== "darwin") {
        app.quit();
    }
});

app.on("activate", () => {
    // On OS X it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});
