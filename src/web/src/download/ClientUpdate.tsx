import { useEffect, useState } from "react";
import { t } from "i18next";
import { useAppState } from "../AppState";
import { Button } from "../../components/ui/button";
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "../../components/ui/dialog";

interface UpdateStatus {
    installedVersion: string | null;
    latestVersion: string;
    releaseTag: string;
}

export const ClientUpdate = ({ statusRefresh }: { statusRefresh: number }) => {
    const { clientPath, clientInstallRevision, downloadInProgress, startClientDownload } = useAppState();
    const [status, setStatus] = useState<UpdateStatus | null>(null);
    const [dismissed, setDismissed] = useState("");

    useEffect(() => {
        const api = window.electron as typeof window.electron & {
            getClientUpdateStatus?: () => Promise<UpdateStatus | null>;
        };
        let active = true;
        setStatus(null);
        if (clientPath && !downloadInProgress && api.getClientUpdateStatus) {
            api.getClientUpdateStatus().then((result) => {
                if (active) setStatus(result);
            }).catch((error: unknown) => console.warn("Could not check client update", error));
        }
        return () => { active = false; };
    }, [clientPath, clientInstallRevision, downloadInProgress, statusRefresh]);

    const current = !!status && status.installedVersion === status.latestVersion;
    const noticeKey = status ? JSON.stringify([clientPath, status.releaseTag, statusRefresh]) : "";
    const updateAvailable = !!status && !current && !downloadInProgress;
    const releaseUrl = status
        ? `https://github.com/KMS2-Buggy/client/releases/tag/${encodeURIComponent(status.releaseTag)}`
        : "";
    return (
        <>
            <Dialog
                open={updateAvailable && dismissed !== noticeKey}
                onOpenChange={(open) => { if (!open) setDismissed(noticeKey); }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{t("client.update.title", "클라이언트 업데이트")}</DialogTitle>
                        <DialogDescription>
                            {t("client.update.description", "클라이언트 {{version}} 버전을 사용할 수 있습니다.", {
                                version: status?.latestVersion,
                            })}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <a href={releaseUrl} target="_blank" rel="noreferrer" className="self-center text-sm underline">
                            {t("client.update.details", "자세히")}
                        </a>
                        <Button variant="outline" onClick={() => setDismissed(noticeKey)}>
                            {t("client.update.later", "나중에")}
                        </Button>
                        <Button onClick={() => {
                            setDismissed(noticeKey);
                            void startClientDownload("automatic");
                        }}>
                            {t("client.update.now", "지금 업데이트")}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
};
