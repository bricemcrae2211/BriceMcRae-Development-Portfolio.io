
"use strict";

window.ProjectImageExporter = (() => {

    const U = () => window.ProjectExportUtils;
    const S = () => window.ProjectExportStructure;

    const EMPTY_PNG =
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j4WQAAAAASUVORK5CYII=";

    /* =====================================================
       01. GET SECTION 03 DATA
    ===================================================== */

    function getSectionData() {

        const section = window.ProjectImageSection;

        if (!section || typeof section.getData !== "function") {
            return {
                cover: null,
                screenshots: []
            };
        }

        const data = section.getData();

        return {
            cover: data.cover || null,
            screenshots: Array.isArray(data.screenshots)
                ? data.screenshots
                : []
        };
    }

    /* =====================================================
       02. GET IMAGE EXTENSION
    ===================================================== */

    function getExtension(file) {

        const match = file?.name?.match(/\.([a-z0-9]+)$/i);

        if (match) {
            return "." + match[1].toLowerCase();
        }

        const types = {
            "image/png": ".png",
            "image/jpeg": ".jpg",
            "image/webp": ".webp",
            "image/gif": ".gif",
            "image/bmp": ".bmp",
            "image/avif": ".avif"
        };

        return types[file?.type] || ".png";
    }

    /* =====================================================
       03. CREATE FILENAME FROM TITLE

       IMPORTANT:
       NEVER USE file.name AS THE FILENAME.

       The file extension is preserved, but the
       original uploaded filename is discarded.
    ===================================================== */

    function createFilename(title, file, fallback) {

        let name = String(title || "").trim();

        if (!name) {
            name = fallback;
        }

        // Remove invalid filename characters.
        name = name.replace(/[<>:"/\\|?*\x00-\x1F]/g, "");

        // Remove trailing dots and spaces.
        name = name.replace(/[. ]+$/g, "");

        // Remove an extension typed into the title.
        name = name.replace(/\.[^.]+$/, "");

        name = name.trim();

        if (!name) {
            name = fallback;
        }

        // Only use the uploaded file's extension.
        return name + getExtension(file);
    }

    /* =====================================================
       04. UNIQUE ZIP PATH
    ===================================================== */

    function getUniquePath(zip, folder, filename) {

        const extensionIndex = filename.lastIndexOf(".");

        const base = extensionIndex > 0
            ? filename.substring(0, extensionIndex)
            : filename;

        const extension = extensionIndex > 0
            ? filename.substring(extensionIndex)
            : "";

        let candidate = folder + "/" + filename;

        let counter = 2;

        while (zip.file(candidate)) {

            candidate =
                folder + "/" +
                base + " (" + counter + ")" +
                extension;

            counter++;

        }

        return candidate;
    }

    /* =====================================================
       05. TAG FOLDER
    ===================================================== */

    function getTagFolder(tags) {

        if (Array.isArray(tags)) {
            tags = tags[0] || "";
        }

        if (typeof tags !== "string") {
            return "other";
        }

        const firstTag = tags.split(",")[0].trim();

        if (!firstTag) {
            return "other";
        }

        let folder = U().safeFolder(firstTag);

        folder = folder
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "");

        return folder || "other";
    }

    /* =====================================================
       06. CREATE PLACEHOLDER
    ===================================================== */

    function createPlaceholder(zip, folder, filename) {

        U().ensureFolder(zip, folder);

        filename = String(filename || "missing-image.png")
            .replace(/\.[^.]+$/, "") + ".png";

        const path = getUniquePath(
            zip,
            folder,
            filename
        );

        zip.file(path, EMPTY_PNG, {
            base64: true
        });

        U().debug(
            "warning",
            "PLACEHOLDER IMAGE CREATED.",
            { path }
        );

        return path;
    }

    /* =====================================================
       07. COPY IMAGE USING TITLE

       THIS IS THE IMPORTANT FIX.

       No U().addFile().
       No original uploaded filename.
       Direct ZIP path controls the actual filename.
    ===================================================== */

    async function exportFile(zip, file, folder, filename) {

        U().ensureFolder(zip, folder);

        if (
            !file ||
            !(file instanceof Blob) ||
            file.size <= 0
        ) {

            return createPlaceholder(
                zip,
                folder,
                filename || "missing-image.png"
            );

        }

        try {

            // Generate the exact filename requested.
            const zipPath = getUniquePath(
                zip,
                folder,
                filename
            );

            // Copy the image bytes directly.
            // JSZip uses zipPath as the actual ZIP filename.
            zip.file(
                zipPath,
                file,
                {
                    binary: true,
                    createFolders: true
                }
            );

            U().debug(
                "success",
                "IMAGE COPIED USING TITLE.",
                {
                    uploadedName: file.name,
                    exportedName: zipPath.split("/").pop(),
                    zipPath: zipPath
                }
            );

            return zipPath;

        } catch (error) {

            U().debug(
                "error",
                "IMAGE COPY FAILED.",
                error
            );

            return createPlaceholder(
                zip,
                folder,
                filename
            );

        }
    }

    /* =====================================================
       08. EXPORT COVER
    ===================================================== */

    async function exportCover(zip, coverFile) {

        const folder = "images/cover";

        return await exportFile(
            zip,
            coverFile,
            folder,
            "cover.png"
        );
    }

    /* =====================================================
       09. EXPORT SCREENSHOTS
    ===================================================== */

    async function exportScreenshots(zip, screenshotData) {

        const exportedScreenshots = [];

        for (let index = 0; index < screenshotData.length; index++) {

            const screenshot = screenshotData[index] || {};

            const id = screenshot.id ?? index + 1;

            const title = String(
                screenshot.title || ""
            ).trim();

            const tags = screenshot.tags || "";

            const description = screenshot.description || "";

            // Use title, or Screenshot 1, Screenshot 2, etc.
            const filename = createFilename(
                title,
                screenshot.file,
                "Screenshot " + (index + 1)
            );

            // Use first tag, or other.
            const tagFolder = getTagFolder(tags);

            const folder =
                "images/screenshots/" + tagFolder;

            // ACTUAL IMAGE IS COPIED USING THE TITLE.
            const imagePath = await exportFile(
                zip,
                screenshot.file,
                folder,
                filename
            );

            exportedScreenshots.push({

                id: id,

                title: title,

                tags: tags,

                description: description,

                image: imagePath,

                path: imagePath,

                filename: imagePath.split("/").pop()

            });

        }

        return exportedScreenshots;
    }

    /* =====================================================
       10. EXPORT ALL SECTION 03 IMAGES
    ===================================================== */

    async function exportSectionImages(zip, project) {

        if (!zip || !project) {
            throw new Error(
                "ZIP and project data are required."
            );
        }

        if (
            !project.projectImages ||
            typeof project.projectImages !== "object"
        ) {
            project.projectImages = {};
        }

        const images = project.projectImages;

        const sectionData = getSectionData();

        U().debug(
            "info",
            "STARTING SECTION 03 IMAGE EXPORT.",
            {
                coverFound: !!sectionData.cover,
                screenshotCount: sectionData.screenshots.length
            }
        );

        U().ensureFolder(zip, "images/cover");

        U().ensureFolder(zip, "images/screenshots");

        U().ensureFolder(zip, "images/screenshots/other");

        // COVER
        const coverPath = await exportCover(
            zip,
            sectionData.cover
        );

        images.cover = coverPath;

        delete images.coverData;
        delete images.coverImage;

        // SCREENSHOTS
        const screenshots = await exportScreenshots(
            zip,
            sectionData.screenshots
        );

        images.screenshots = screenshots;

        U().debug(
            "success",
            "IMAGE EXPORT COMPLETE.",
            {
                cover: coverPath,
                screenshots: screenshots.length
            }
        );

        return {
            cover: coverPath,
            screenshots: screenshots,
            projectImages: images
        };
    }

    /* =====================================================
       11. GENERAL IMAGE SUPPORT
    ===================================================== */

    function hasSource(value, depth = 0) {

        if (value == null || depth > 8) {
            return false;
        }

        if (value instanceof Blob) {
            return value.size > 0;
        }

        if (typeof value === "string") {
            return !!value.trim();
        }

        if (Array.isArray(value)) {
            return value.some(item =>
                hasSource(item, depth + 1)
            );
        }

        if (typeof value === "object") {
            return Object.values(value).some(item =>
                hasSource(item, depth + 1)
            );
        }

        return false;
    }

    function hasCover(images) {

        if (!images) {
            return false;
        }

        return hasSource(images.cover) ||
            hasSource(images.coverData) ||
            hasSource(images.coverImage);
    }

    function normalize(project, placeholderPath) {

        if (!project.projectImages) {
            project.projectImages = {};
        }

        const images = project.projectImages;

        const keys = S().IMAGE_KEYS || [];

        keys.forEach(key => {

            if (!Array.isArray(images[key])) {
                images[key] = [];
            }

        });

        if (!images.cover && placeholderPath) {
            images.cover = placeholderPath;
        }

        return images;
    }

    async function exportSource(zip, source, folder, key) {

        const destination =
            folder || "images/screenshots/other";

        if (source instanceof Blob) {

            return await exportFile(
                zip,
                source,
                destination,
                key + getExtension(source)
            );

        }

        return createPlaceholder(
            zip,
            destination,
            key + ".png"
        );
    }

    /* =====================================================
       12. PUBLIC API
    ===================================================== */

    return Object.freeze({

        getSectionData,

        exportSectionImages,

        exportCover,

        exportScreenshots,

        exportSource,

        hasSource,

        hasCover,

        normalize,

        createPlaceholder,

        getTagFolder,

        createFilename

    });

})();
