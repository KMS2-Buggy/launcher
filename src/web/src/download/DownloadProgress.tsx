import { useEffect, useState } from "react";
import { Progress } from "../../components/ui/progress";
import { useAppState } from "../AppState";
import { Container } from "../Container";
import { t } from "i18next";

export const DownloadProgress = () => {
    const { downloadInProgress } = useAppState();
    const [progress, setProgress] = useState(0);
    const [file, setFile] = useState("");

    useEffect(() => {
        if (!downloadInProgress) {
            setProgress(0);
            setFile("");
            return;
        }

        let active = true;
        let timer: ReturnType<typeof setTimeout>;
        const readProgress = async () => {
            try {
                const [percent, name] = await Promise.all([
                    window.electron.getDownloadProgress(),
                    window.electron.getDownloadFile(),
                ]);
                if (active) {
                    setProgress(percent);
                    setFile(name);
                }
            } finally {
                if (active) timer = setTimeout(poll, 250);
            }
        };
        const poll = () => { void readProgress().catch(console.error); };
        poll();
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [downloadInProgress]);

    if (!downloadInProgress) return null;

    return (
        <div className="absolute right-0 bottom-0 left-0 z-20 m-auto w-full p-2 drop-shadow-2xl">
            <Container title={<div className="text-sm">
                {file || t("download.checkingFiles", "Checking client files…")} · {Math.floor(progress)}%
            </div>}>
                <Progress aria-label={t("download.progress", "Client download progress")} value={progress} />
            </Container>
        </div>
    );
};
