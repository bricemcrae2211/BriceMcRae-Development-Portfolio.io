"use strict";
window.ProjectExportUtils = (() => {
    let usedPaths = new Set();
    const savedFiles = new WeakMap();

    function reset() { usedPaths = new Set(); }
    function safeName(value) {
        return String(value || "uploaded-file").replace(/[<>:"/\\|?*\x00-\x1F]/g, "_").replace(/^\.+/, "").trim() || "uploaded-file";
    }
    function safeFolder(value) {
        return String(value || "files").split("/").filter(Boolean).map(safeName).join("/");
    }
    function uniquePath(folder, filename) {
        const directory = safeFolder(folder), name = safeName(filename);
        const dot = name.lastIndexOf(".");
        const base = dot > 0 ? name.substring(0, dot) : name;
        const ext = dot > 0 ? name.substring(dot) : "";
        let path = directory + "/" + name, counter = 1;
        while (usedPaths.has(path)) path = directory + "/" + base + "_" + counter++ + ext;
        usedPaths.add(path);
        return path;
    }
    function extension(type, name) {
        if (name && name.includes(".")) return name.substring(name.lastIndexOf("."));
        return ({
            "image/jpeg":".jpg","image/png":".png","image/webp":".webp","image/gif":".gif","image/svg+xml":".svg",
            "video/mp4":".mp4","video/webm":".webm","video/quicktime":".mov",
            "application/zip":".zip","application/pdf":".pdf","application/json":".json"
        })[type] || ".bin";
    }
    function isFile(value) {
        return (typeof File !== "undefined" && value instanceof File) || (typeof Blob !== "undefined" && value instanceof Blob);
    }
    function isDataURL(value) { return typeof value === "string" && value.startsWith("data:"); }
    function isBlobURL(value) { return typeof value === "string" && value.startsWith("blob:"); }
    function isEmpty(value) { return value === null || value === undefined || value === ""; }
    function debug(type, message, details = null) {
        if (window.DebugController && typeof window.DebugController[type] === "function")
            window.DebugController[type]("PROJECT EXPORTER", message, details);
        else console.log("[PROJECT EXPORTER]", message, details || "");
    }
    function ensureFolder(zip, folder) {
        const path = safeFolder(folder);
        zip.folder(path);
        return path;
    }
    async function addFile(zip, file, folder, preferredName = null) {
        if (!file || !isFile(file)) throw new Error("The supplied media is not a File or Blob.");
        if (!file.size) throw new Error("The selected file is empty.");
        if (savedFiles.has(file)) return savedFiles.get(file);
        ensureFolder(zip, folder);
        const filename = safeName(preferredName || file.name || ("uploaded-file" + extension(file.type)));
        const zipPath = uniquePath(folder, filename);
        zip.file(zipPath, file);
        const result = { name: filename, size: file.size, type: file.type || "application/octet-stream",
            lastModified: file.lastModified || null, zipPath };
        savedFiles.set(file, result);
        debug("success", "FILE SAVED TO ZIP.", result);
        return result;
    }
    async function addURL(zip, url, folder, filename) {
        const response = await fetch(url);
        if (!response.ok) throw new Error("Could not read media data.");
        const blob = await response.blob();
        if (!blob.size) throw new Error("The media data is empty.");
        return addFile(zip, blob, folder, filename || ("uploaded-file" + extension(blob.type)));
    }
    function addText(zip, folder, filename, content) {
        ensureFolder(zip, folder);
        const path = uniquePath(folder, filename);
        zip.file(path, content);
        return path;
    }
    function createEmptyCover(zip) {
        const folder = "images/cover";
        ensureFolder(zip, folder);
        const path = uniquePath(folder, "empty-image.png");
        const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=";
        zip.file(path, png, {base64:true});
        debug("info", "EMPTY COVER IMAGE CREATED.", path);
        return path;
    }
    return Object.freeze({ reset, safeName, safeFolder, uniquePath, extension, isFile, isDataURL, isBlobURL,
        isEmpty, debug, ensureFolder, addFile, addURL, addText, createEmptyCover });
})();