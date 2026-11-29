import { app } from "electron";
import fs from "fs";
import path from "path";
import { execFile } from "child_process";
import { candidate, findManagedWine, installManagedWine, runTool } from "./mac-runtime-install";
import logger from "electron-log/main";

const diagnostics = {
    macOS: process.platform === "darwin" ? process.getSystemVersion() : null,
    architecture: process.arch,
    launcher: app.getVersion(),
    wine: "확인 전",
    rosetta: "확인 전",
    runtime: "확인 전",
    graphics: "Wine 기본값 (별도 그래픽 계층 미설정)",
    stage: "실행 준비 전",
    exitCode: null as number | null,
    signal: null as string | null,
    error: null as string | null,
};

export function getMacDiagnostics() {
    return JSON.stringify(diagnostics, null, 2);
}

export function recordMacStage(stage: string, error: string | null = null, exitCode: number | null = null, signal: string | null = null) {
    Object.assign(diagnostics, { stage, error, exitCode, signal });
    logger.info("[MAC] stage", { stage, error, exitCode, signal });
}

function getMacRuntime() {
    const override = process.env.MS2_WINE_BIN;
    const wine = override || findManagedWine();
    if (!wine) throw new Error("관리형 Wine 런타임을 찾을 수 없습니다.");
    if (!path.isAbsolute(wine)) throw new Error("MS2_WINE_BIN에는 절대 경로가 필요합니다.");
    try {
        fs.accessSync(wine, fs.constants.X_OK);
        if (!fs.statSync(wine).isFile()) throw new Error();
    } catch {
        throw new Error("Wine 실행 파일에 접근할 수 없습니다.");
    }

    const prefix = path.join(app.getPath("userData"), override ? "wine-prefix-override" : "wine-prefix", candidate.version);
    fs.mkdirSync(prefix, { recursive: true });
    const env = {
        ...process.env,
        WINEPREFIX: prefix,
        PATH: [path.dirname(wine), process.env.PATH || "/usr/bin:/bin"].join(":"),
    };
    return { wine, env };
}

export async function ensureMacRuntime(interactive = true) {
    if (process.platform !== "darwin" || process.arch !== "arm64") throw new Error("Apple Silicon macOS 전용입니다.");
    recordMacStage("호환 환경 점검");
    diagnostics.runtime = findManagedWine() ? "관리형 설치 확인" : "관리형 설치 필요";
    try {
        try {
            await runTool("/usr/bin/arch", ["-x86_64", "/usr/bin/true"], 15000);
            diagnostics.rosetta = "실행 확인";
        } catch {
            diagnostics.rosetta = "x86_64 실행 실패";
            if (!process.env.MS2_WINE_BIN) {
                throw new Error("Rosetta 2 설치 후 다시 시도하세요. https://support.apple.com/ko-kr/102527");
            }
        }

        if (!process.env.MS2_WINE_BIN && !findManagedWine()) await installManagedWine(interactive);
        const runtime = getMacRuntime();
        diagnostics.runtime = process.env.MS2_WINE_BIN ? "테스트용 외부 Wine" : "관리형 설치 확인";
        const version = (await runTool(runtime.wine, ["--version"], 15000, runtime.env)).trim();
        diagnostics.wine = /^wine-[\w. ()-]{1,80}$/.test(version) ? version : "실행 확인";
        recordMacStage("Wine 실행 확인");
        return runtime;
    } catch (error) {
        const detail = error instanceof Error && !("path" in error)
            ? error.message : "호환 환경 파일에 접근할 수 없습니다.";
        recordMacStage("호환 환경 오류", detail);
        throw error;
    }
}

export async function getMacLaunch(exePath: string, args: string[], modsPath: string, interactive = true) {
    const { wine, env } = await ensureMacRuntime(interactive);
    fs.mkdirSync(modsPath, { recursive: true });
    recordMacStage("Wine 초기화 및 경로 변환");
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
    }).catch((error: Error) => {
        recordMacStage("Wine 초기화 또는 경로 변환 실패", error.message);
        throw error;
    });
    recordMacStage("Wine 경로 변환 완료");
    return {
        command: wine,
        args: [exePath, ...args.filter(Boolean).map(arg =>
            arg.startsWith("--mods=") ? "--mods=" + windowsModsPath : arg
        )],
        env,
        cwd: path.dirname(exePath),
    };
}
