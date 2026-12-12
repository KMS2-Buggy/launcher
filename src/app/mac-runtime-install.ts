import { app, BrowserWindow, dialog } from "electron";
import axios from "axios";
import fs from "fs";
import path from "path";
import { createHash } from "crypto";
import { execFile } from "child_process";
import { pipeline } from "stream/promises";
import { Transform } from "stream";
import logger from "electron-log/main";

export const candidate = {
    version: "wine-staging-11.21",
    url: "https://github.com/Gcenx/macOS_Wine_builds/releases/download/11.21/wine-staging-11.21-macos-x64.tar.xz",
    bytes: 228148688,
    sha256: "d7bcd5abf4df27aae397a7898aef074fea4a2e0b51e0a55aa9659517bbf9d452",
};

export const managedRoot = () => path.join(app.getPath("userData"), "runtime", candidate.version);

export function runTool(command: string, args: string[], timeout = 120000, env?: NodeJS.ProcessEnv) {
    return new Promise<string>((resolve, reject) => {
        execFile(command, args, { timeout, env, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => {
            if (err) {
                const result = err.killed ? "시간 초과" : err.code ?? err.signal ?? "오류";
                reject(new Error(`호환 환경 명령 실행 실패: ${path.basename(command)} (${result})`));
            }
            else resolve(stdout);
        });
    });
}

export function findWine(root: string): string | undefined {
    for (const relative of ["bin", "Contents/Resources/wine/bin", "Wine Staging.app/Contents/Resources/wine/bin", "Wine Staging.app/Contents/Resources/bin", "Wine Staging.app/Contents/MacOS", "wine-staging-11.21-osx64/bin"]) {
        for (const name of ["wine", "wine64"]) {
            const file = path.join(root, relative, name);
            try {
                fs.accessSync(file, fs.constants.X_OK);
                if (fs.statSync(file).isFile()) return file;
            } catch { /* try next layout */ }
        }
    }
    return undefined;
}

let pending: Promise<void> | undefined;

async function install(interactive: boolean) {
    const parent = path.dirname(managedRoot());
    await fs.promises.mkdir(parent, { recursive: true, mode: 0o700 });
    if (findManagedWine()) return;
    // Require explicit consent before downloading and executing experimental software.
    const consent = interactive ? await dialog.showMessageBox({
        type: "question", buttons: ["설치", "취소"], defaultId: 0, cancelId: 1,
        title: "macOS 호환 환경",
        message: "게임 실행을 위해 실험용 Wine 환경을 설치하시겠습니까?",
        detail: "공개 Wine Staging 11.21 배포본(약 228 MB)을 다운로드하고 SHA-256을 검증합니다. Apple Silicon의 Rosetta 2가 필요할 수 있으며 게임 호환성은 아직 검증되지 않았습니다.",
    }) : undefined;
    if (consent && consent.response !== 0) throw new Error("Wine 설치가 취소되었습니다.");
    try {
        await runTool("/usr/bin/arch", ["-x86_64", "/usr/bin/true"], 15000);
    } catch {
        throw new Error("Rosetta 2가 필요합니다. macOS의 공식 Rosetta 설치 안내에 따라 설치 후 다시 실행하세요.");
    }
    const temp = await fs.promises.mkdtemp(path.join(parent, ".install-"));
    const archive = path.join(temp, "runtime.tar.xz");
    const extracted = path.join(temp, "extracted");
    const hash = createHash("sha256");
    let bytes = 0;
    let stage = "download";
    const windows = BrowserWindow.getAllWindows();
    try {
        logger.info("[MAC] runtime download started", candidate.version);
        const response = await axios.get(candidate.url, {
            responseType: "stream", timeout: 120000, maxRedirects: 5,
        });
        const meter = new Transform({
            transform(chunk: Buffer, _, cb) {
                bytes += chunk.length;
                if (bytes > candidate.bytes) return cb(new Error("Runtime size exceeded"));
                hash.update(chunk);
                for (const win of windows) if (!win.isDestroyed()) win.setProgressBar(bytes / candidate.bytes);
                cb(null, chunk);
            },
        });
        await pipeline(response.data, meter, fs.createWriteStream(archive, { flags: "wx", mode: 0o600 }));
        stage = "verify";
        if (bytes !== candidate.bytes || hash.digest("hex") !== candidate.sha256) {
            throw new Error("Runtime integrity mismatch");
        }
        stage = "extract";
        const entries = await runTool("/usr/bin/tar", ["-tf", archive], 180000);
        const rootEntry = "Wine Staging.app";
        if (!entries.trim() || entries.trimEnd().split("\n").some(entry =>
            (entry !== rootEntry && !entry.startsWith(rootEntry + "/")) ||
            entry.split("/").includes("..")
        )) throw new Error("Unsupported archive layout");
        await fs.promises.mkdir(extracted, { mode: 0o700 });
        // Only extract the exact, pinned upstream archive, not arbitrary URLs.
        await runTool("/usr/bin/tar", ["-xf", archive, "-C", extracted], 180000);
        const wine = findWine(extracted);
        if (!wine) throw new Error("Wine executable missing");
        const realWine = await fs.promises.realpath(wine);
        const realRoot = await fs.promises.realpath(extracted);
        if (!realWine.startsWith(realRoot + path.sep)) throw new Error("Invalid Wine executable path");
        stage = "runtime-check";
        await runTool(wine, ["--version"], 15000);
        await fs.promises.writeFile(path.join(extracted, ".verified-sha256"), candidate.sha256, { flag: "wx" });
        stage = "install";
        if (findManagedWine()) return;
        // Preserve any previous installation until the replacement passes verification.
        const previous = path.join(parent, path.basename(temp) + "-previous");
        try {
            await fs.promises.rename(managedRoot(), previous);
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        }
        try {
            await fs.promises.rename(extracted, managedRoot());
        } catch (error) {
            if (fs.existsSync(previous)) {
                if (!fs.existsSync(managedRoot())) await fs.promises.rename(previous, managedRoot());
            }
            throw error;
        }
        await fs.promises.rm(previous, { recursive: true, force: true }).catch(() => {
            logger.warn("[MAC] previous runtime cleanup failed");
        });
        logger.info("[MAC] runtime installed", candidate.version);
    } catch {
        logger.error("[MAC] runtime setup failed", stage);
        throw new Error("Wine 설치 실패 (" + stage + "). 런처 로그를 확인하세요.");
    } finally {
        for (const win of windows) if (!win.isDestroyed()) win.setProgressBar(-1);
        await fs.promises.rm(temp, { recursive: true, force: true });
    }
}

export function findManagedWine() {
    try {
        const root = managedRoot();
        if (fs.readFileSync(path.join(root, ".verified-sha256"), "utf8") === candidate.sha256) {
            return findWine(root);
        }
    } catch { /* Incomplete or missing installation */ }
    return undefined;
}

export async function installManagedWine(interactive = true) {
    if (process.platform !== "darwin" || process.arch !== "arm64") {
        throw new Error("Apple Silicon macOS 전용 기능입니다.");
    }
    if (!pending) pending = install(interactive).finally(() => { pending = undefined; });
    await pending;
}
