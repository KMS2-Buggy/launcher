import { app, autoUpdater, BrowserWindow, dialog, net, shell } from "electron";
import path from "node:path";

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

if (process.platform !== "win32") {
    updateElectronApp();
}
// #endregion

// #region Switches
app.commandLine.appendSwitch(
    "disable-features",
    "HardwareMediaKeyHandling,MediaSessionService",
);
// #endregion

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
app.on("ready", createWindow);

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
