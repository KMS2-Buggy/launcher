import { useEffect, useState } from "react";
import {
    Breadcrumb,
    BreadcrumbList,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbSeparator,
} from "../../components/ui/breadcrumb";
import { localChildPath, localPathSeparator } from "../../lib/local-path";

export const ModsPath = () => {
    const [modsPath, setModsPath] = useState("");

    useEffect(() => {
        (async () => {
            const path = await window.electron.getAppDataPath();

            setModsPath(localChildPath(path, "mods"));
        })();
    }, []);

    const parts = modsPath ? modsPath.split(localPathSeparator(modsPath)) : [];

    return (
        <>
            <Breadcrumb>
                <BreadcrumbList>
                    {parts.map((part, index) => {
                        const isLast = index === parts.length - 1;
                        return (
                            <BreadcrumbItem key={index}>
                                <BreadcrumbLink
                                    href="#"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        window.electron.openFolder(
                                            parts
                                                .slice(0, index + 1)
                                                .join("/") || "/",
                                        );
                                    }}
                                >
                                    {index === 0 && modsPath.startsWith("/") ? "/" : part}
                                </BreadcrumbLink>
                                {!isLast && (
                                    <BreadcrumbSeparator>/</BreadcrumbSeparator>
                                )}
                            </BreadcrumbItem>
                        );
                    })}
                </BreadcrumbList>
            </Breadcrumb>
        </>
    );
};
