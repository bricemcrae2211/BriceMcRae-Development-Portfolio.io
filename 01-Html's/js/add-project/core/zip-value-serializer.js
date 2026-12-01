
"use strict";

window.ProjectZipSerializer = (() => {

    const U = () => window.ProjectExportUtils;
    const S = () => window.ProjectExportStructure;
    const I = () => window.ProjectImageExporter;

    // --------------------------------------------------
    // VIDEO HELPERS
    // --------------------------------------------------

    function isMainVideo(value, key) {

        return (
            key === "mainVideo" ||
            key === "mainProjectVideo" ||
            (
                value &&
                typeof value === "object" &&
                (
                    value.isMainVideo === true ||
                    value.id === "mainVideo" ||
                    value.id === "mainProjectVideo"
                )
            )
        );
    }

    function isVideoCollection(key) {

        return (
            S().VIDEO_KEYS.includes(key) ||
            key === "additionalVideos"
        );
    }

    function isVideoRecord(value, key) {

        if (!value || typeof value !== "object" || Array.isArray(value)) {
            return false;
        }

        return (
            isMainVideo(value, key) ||
            isVideoCollection(key)
        );
    }

    function cleanName(value) {

        if (typeof value !== "string") {
            return "";
        }

        return value
            .replace(/\\/g, "/")
            .split("/")
            .pop()
            .trim()
            .replace(/[<>:"|?*]/g, "_");
    }

    function cleanFolder(value) {

        if (typeof value !== "string") {
            return "";
        }

        return value
            .trim()
            .replace(/\\/g, "-")
            .replace(/\//g, "-")
            .replace(/[<>:"|?*]/g, "")
            .replace(/\s+/g, "-");
    }

    function getVideoFilename(video) {

        const candidates = [
            video.exportFileName,
            video.fileName,
            video.file,
            video.path,
            video.name
        ];

        for (const candidate of candidates) {

            if (typeof candidate !== "string" || !candidate.trim()) {
                continue;
            }

            const filename = cleanName(candidate);

            if (filename && filename.includes(".")) {
                return filename;
            }
        }

        return "video.mp4";
    }

    function getVideoCategory(video, key) {

        const category =
            video.category ||
            video.videoCategory ||
            key;

        return cleanFolder(category);
    }

    function getVideoTag(video) {

        const tag =
            video.tags ||
            video.tag ||
            video.videoTags ||
            video.videoTag ||
            "";

        if (Array.isArray(tag)) {
            return cleanFolder(tag[0] || "");
        }

        return cleanFolder(tag);
    }

    function getVideoDestination(video, key) {

        const filename = getVideoFilename(video);

        // MAIN VIDEO: NEVER ADDITIONAL.
        if (isMainVideo(video, key)) {

            return {
                folder: "videos/main",
                filename,
                zipPath: "videos/main/" + filename,
                exportFolder: "main",
                exportPath: "videos/main/"
            };
        }

        // ADDITIONAL VIDEO.
        const category = getVideoCategory(video, key);
        const tag = getVideoTag(video);

        let folder = "videos/additional";

        if (tag && category) {
            folder += "/" + tag + "/" + category;
        } else if (tag) {
            folder += "/" + tag;
        } else if (category) {
            folder += "/" + category;
        }

        const exportFolder = tag
            ? tag + "/" + category
            : category;

        return {
            folder,
            filename,
            zipPath: folder + "/" + filename,
            exportFolder,
            exportPath: folder + "/"
        };
    }

    // --------------------------------------------------
    // COPY EXISTING ZIP FILE
    // --------------------------------------------------

    async function copyExistingVideo(zip, source, destination) {

        if (!source || typeof source !== "string") {
            return false;
        }

        source = source.replace(/\\/g, "/");

        if (
            source === destination ||
            source.startsWith("data:") ||
            source.startsWith("blob:")
        ) {
            return false;
        }

        const existing = zip.file(source);

        if (!existing || existing.dir) {
            return false;
        }

        const data = await existing.async("uint8array");

        zip.file(destination, data, {
            binary: true
        });

        U().ensureFolder(
            zip,
            destination.substring(0, destination.lastIndexOf("/"))
        );

        return true;
    }

    // --------------------------------------------------
    // EXPORT VIDEO FILE
    // --------------------------------------------------

    async function exportVideoFile(zip, value, destination) {

        U().ensureFolder(zip, destination.folder);

        if (value === null || value === undefined) {
            return destination.zipPath;
        }

        // File object.
        if (U().isFile(value)) {

            const result = await U().addFile(
                zip,
                value,
                destination.folder
            );

            return result.zipPath || destination.zipPath;
        }

        // Data URL.
        if (typeof value === "string" && U().isDataURL(value)) {

            const result = await U().addURL(
                zip,
                value,
                destination.folder,
                destination.filename
            );

            return result.zipPath || destination.zipPath;
        }

        // Blob URL.
        if (typeof value === "string" && U().isBlobURL(value)) {

            const result = await U().addURL(
                zip,
                value,
                destination.folder,
                destination.filename
            );

            return result.zipPath || destination.zipPath;
        }

        // Existing ZIP file.
        if (typeof value === "string" && value.trim()) {

            await copyExistingVideo(
                zip,
                value,
                destination.zipPath
            );

            return destination.zipPath;
        }

        return destination.zipPath;
    }

    // --------------------------------------------------
    // CONVERT VIDEO OBJECT
    // --------------------------------------------------

    async function convertVideo(zip, value, key, seen) {

        const destination = getVideoDestination(value, key);

        if (seen.has(value)) {
            return "[Circular Reference]";
        }

        seen.add(value);

        const result = {};

        // Export the actual video file.
        const originalFile = value.file;

        const originalPath = value.path;

        let exportedFile = destination.zipPath;

        if (originalFile && typeof originalFile === "object") {

            exportedFile = await exportVideoFile(
                zip,
                originalFile,
                destination
            );

        } else if (typeof originalFile === "string") {

            exportedFile = await exportVideoFile(
                zip,
                originalFile,
                destination
            );

        } else if (originalPath && typeof originalPath === "string") {

            await copyExistingVideo(
                zip,
                originalPath,
                destination.zipPath
            );

        }

        // Preserve ordinary metadata.
        for (const [property, item] of Object.entries(value)) {

            if (typeof item === "function") {
                continue;
            }

            // Never preserve old paths.
            if (
                property === "file" ||
                property === "path" ||
                property === "exportFolder" ||
                property === "exportPath" ||
                property === "isMainVideo"
            ) {
                continue;
            }

            result[property] = await convert(
                zip,
                item,
                destination.folder,
                seen,
                property
            );
        }

        // Write the corrected paths.
        result.file = exportedFile;
        result.path = exportedFile;

        if (isMainVideo(value, key)) {

            result.id = "mainVideo";

        } else {

            result.category = getVideoCategory(value, key);
            result.tags = getVideoTag(value);

            result.exportFolder = destination.exportFolder;
            result.exportPath = destination.exportPath;

            result.isMainVideo = false;
        }

        seen.delete(value);

        return result;
    }

    // --------------------------------------------------
    // MAIN CONVERTER
    // --------------------------------------------------

    async function convert(
        zip,
        value,
        folder = "files",
        seen = new WeakSet(),
        key = ""
    ) {

        // Missing images.
        if (value === null || value === undefined) {

            if (S().IMAGE_KEYS.includes(key)) {
                return I().addBroken(
                    zip,
                    value,
                    "Image entry is missing."
                );
            }

            return value;
        }

        // Empty image.
        if (
            typeof value === "string" &&
            !value.trim() &&
            S().IMAGE_KEYS.includes(key)
        ) {

            return I().addBroken(
                zip,
                value,
                "Image source is empty."
            );
        }

        // Primitive values.
        if (typeof value !== "object") {

            if (U().isDataURL(value) || U().isBlobURL(value)) {

                const destination = S().directFolder(folder, key);

                try {

                    const result = await U().addURL(
                        zip,
                        value,
                        destination,
                        key + U().extension("", value.split(";")[0])
                    );

                    return result.zipPath;

                } catch (error) {

                    if (
                        folder.startsWith("images/") &&
                        !S().COVER_KEYS.includes(key)
                    ) {

                        return I().addBroken(
                            zip,
                            {
                                name: key,
                                source: "[Image data unavailable]"
                            },
                            error.message
                        );
                    }

                    throw error;
                }
            }

            return value;
        }

        // File objects.
        if (U().isFile(value)) {

            const isImage =
                folder.startsWith("images/") ||
                S().IMAGE_KEYS.includes(key) ||
                S().COVER_KEYS.includes(key);

            if (
                isImage &&
                !value.size &&
                !S().COVER_KEYS.includes(key)
            ) {

                return I().addBroken(
                    zip,
                    {
                        name: value.name || key,
                        type: value.type,
                        size: value.size
                    },
                    "Image file is empty."
                );
            }

            const destination = S().directFolder(folder, key);

            try {

                return (
                    await U().addFile(
                        zip,
                        value,
                        destination
                    )
                ).zipPath;

            } catch (error) {

                if (
                    isImage &&
                    !S().COVER_KEYS.includes(key)
                ) {

                    return I().addBroken(
                        zip,
                        {
                            name: value.name || key,
                            type: value.type,
                            size: value.size
                        },
                        error.message
                    );
                }

                throw error;
            }
        }

        // VIDEO OBJECTS: HANDLE BEFORE GENERIC RECURSION.
        if (isVideoRecord(value, key)) {

            return convertVideo(
                zip,
                value,
                key,
                seen
            );
        }

        // Circular references.
        if (seen.has(value)) {
            return "[Circular Reference]";
        }

        seen.add(value);

        // Arrays.
        if (Array.isArray(value)) {

            const array = [];

            for (const item of value) {

                array.push(
                    await convert(
                        zip,
                        item,
                        folder,
                        seen,
                        key
                    )
                );
            }

            seen.delete(value);

            return array;
        }

        // Broken image objects.
        if (
            S().IMAGE_KEYS.includes(key) &&
            !I().hasSource(value)
        ) {

            const broken = I().addBroken(
                zip,
                value,
                "Image object has no valid image source."
            );

            seen.delete(value);

            return {
                ...value,
                exportStatus: "broken",
                zipPath: broken.zipPath
            };
        }

        // Generic objects.
        const destination = S().mediaFolder(
            value,
            folder,
            key
        );

        if (
            destination.startsWith("images/") ||
            destination.startsWith("videos/")
        ) {
            U().ensureFolder(zip, destination);
        }

        const result = {};

        for (const [property, item] of Object.entries(value)) {

            if (typeof item === "function") {
                continue;
            }

            const childFolder = S().folderForKey(
                property,
                destination
            );

            try {

                result[property] = await convert(
                    zip,
                    item,
                    childFolder,
                    seen,
                    property
                );

            } catch (error) {

                U().debug(
                    "error",
                    "MEDIA COULD NOT BE EXPORTED: " + property,
                    error
                );

                throw new Error(
                    "Failed to export " +
                    property +
                    ": " +
                    error.message
                );
            }
        }

        seen.delete(value);

        return result;
    }

    return Object.freeze({
        convert,
        getVideoDestination,
        getVideoFilename,
        getVideoCategory,
        getVideoTag,
        isMainVideo
    });

})();
