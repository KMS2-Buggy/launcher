import { app } from "electron";
import fs from "fs";
import path from "path";
import { execFile } from "child_process";

export function getMacRuntime() {
    if (process.platform !== "darwin" || process.arch !== "arm64") {
        throw new Error("이 macOS 테스트 빌드는 Apple Silicon(arm64) 전용입니다.");
    }

    // Phase 1: use an explicitly selected or independently installed Wine.
    // Do not download or execute an unverified third-party runtime.
    const roots = [
        path.join(app.getPath("userData"), "runtime", "wine", "bin"),
        "/opt/homebrew/bin",
        "/usr/local/bin",
        ...["Wine Stable", "Wine Staging", "Wine Devel", "Wine Crossover", "Wine CrossOver"].flatMap(name =>
            ["/Applications", path.join(app.getPath("home"), "Applications")].map(root =>
                path.join(root, name + ".app", "Contents", "Resources", "wine", "bin")
            )
        ),
    ];
    const candidates = [
        ...(process.env.MS2_WINE_BIN && path.isAbsolute(process.env.MS2_WINE_BIN)
            ? [process.env.MS2_WINE_BIN] : []),
        ...roots.flatMap(root => ["wine", "wine64"].map(bin => path.join(root, bin))),
    ];
    const wine = candidates.find(candidate => {
        try {
            fs.accessSync(candidate, fs.constants.X_OK);
            return fs.statSync(candidate).isFile();
        } catch {
            return false;
        }
    });
    if (!wine) {
        throw new Error("Wine 런타임을 찾을 수 없습니다. macOS 호환성 테스트 안내를 확인하세요.");
    }
    const prefix = path.join(app.getPath("userData"), "wine-prefix");
    fs.mkdirSync(prefix, { recursive: true });
    const env = {
        ...process.env,
        WINEPREFIX: prefix,
        PATH: [path.dirname(wine), process.env.PATH || "/usr/bin:/bin"].join(":"),
    };
    return { wine, env };
}

export async function getMacLaunch(exePath: string, args: string[], modsPath: string) {
    const { wine, env } = getMacRuntime();
    fs.mkdirSync(modsPath, { recursive: true });
    const windowsModsPath = await new Promise<string>((resolve, reject) => {
        execFile(wine, ["winepath", "-w", modsPath], { env, timeout: 120000, maxBuffer: 1024 * 1024 }, (error, stdout) => {
            if (error) {
                reject(new Error("Wine 경로 변환 또는 초기화에 실패했습니다."));
                return;
            }
            const result = stdout.trim();
            if (!/^[A-Za-z]:\\/.test(result) || /[\r\n]/.test(result)) {
                reject(new Error("Wine 모드 경로를 확인하지 못했습니다."));
                return;
            }
            resolve(result);
        });
    });
    return {
        command: wine,
        args: [exePath, ...args.filter(Boolean).map(arg =>
            arg.startsWith("--mods=") ? "--mods=" + windowsModsPath : arg
        )],
        env,
        cwd: path.dirname(exePath),
    };
}
