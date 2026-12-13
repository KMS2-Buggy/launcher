import { useState } from "react";
import { Button } from "../../components/ui/button";
import { useAppState } from "../AppState";
import { t } from "i18next";
import { toast } from "sonner";
import { Spinner } from "../../components/Spinner";

export const LaunchClient = () => {
    const { selectedServer, downloadInProgress } = useAppState();
    const [loading, setLoading] = useState(false);

    const launchClient = async () => {
        if (!selectedServer) {
            toast("Please select a server to launch the client.");
            return;
        }

        setLoading(true);

        try {
            const [preLaunchResponse, preLaunchMessage] =
                await window.electron.preLaunchChecks(selectedServer.id);
            if (!preLaunchResponse) {
                toast.error(preLaunchMessage || "Pre-launch checks failed.");
                return;
            }
            const [res, message] = await window.electron.launchClient(selectedServer.id);
            if (!res) toast.error(message || "Failed to launch the client.");
        } catch {
            toast.error("게임 실행 준비에 실패했습니다. 런처 로그를 확인하세요.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
            <Button
                variant="maplestory_primary"
                size="maplestory"
                className="w-full font-bold"
                disabled={!selectedServer || downloadInProgress || loading}
                onClick={launchClient}
            >
                {t("client.launch", "Launch")}

                {loading && <Spinner />}
            </Button>
        </div>
    );
};
