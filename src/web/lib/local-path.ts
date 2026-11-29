export function localPathSeparator(absolutePath: string) {
    return absolutePath.startsWith("/") ? "/" : "\\";
}

export function localChildPath(directory: string, name: string) {
    const separator = localPathSeparator(directory);
    return directory.endsWith(separator) ? directory + name : directory + separator + name;
}
