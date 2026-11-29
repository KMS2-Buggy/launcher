import {
    Breadcrumb,
    BreadcrumbList,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbSeparator,
} from "../../components/ui/breadcrumb";
import { useAppState } from "../AppState";
import { localPathSeparator } from "../../lib/local-path";

export const ClientPath = () => {
    const { clientPath } = useAppState();

    const separator = localPathSeparator(clientPath);
    const path = clientPath.split(separator);

    const pathPartsLength = path.length;

    return (
        <>
            <Breadcrumb>
                <BreadcrumbList>
                    {path.map((part, index) => {
                        const isLast = index === pathPartsLength - 1;
                        return (
                            <BreadcrumbItem key={index}>
                                <BreadcrumbLink
                                    href="#"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        window.electron.openFolder(
                                            path.slice(0, index + 1).join("/") || separator,
                                        );
                                    }}
                                >
                                    {index === 0 && !part && clientPath.startsWith("/") ? "/" : part}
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
