"use strict";

/* =====================================================
   PROJECT IMAGE EXPORTER

   RESPONSIBILITY:
   01. Export cover image.
   02. Export every SECTION 03 screenshot.
   03. Name images using screenshot titles.
   04. Use Screenshot 1, Screenshot 2, etc. when untitled.
   05. Preserve original image extensions.
   06. Organize screenshots into tag folders.
   07. Create placeholder PNG files.
   08. Update JSON paths to match ZIP filenames.

   EXAMPLE:

   images/
       cover/
           cover.png

       screenshots/
           gameplay/
               Combat System.png
               Screenshot 2.jpg

           environment/
               Ancient Temple.png

           other/
               Screenshot 4.png
===================================================== */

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

            U().debug(
                "warning",
                "SECTION 03 IMAGE DATA API NOT FOUND."
            );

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
       02. GET ORIGINAL FILE EXTENSION
    ===================================================== */

    function getExtension(file) {

        if (file && typeof file.name === "string") {

            const match = file.name.match(/\.([a-z0-9]+)$/i);

            if (match) {
                return "." + match[1].toLowerCase();
            }

        }

        const mimeExtensions = {

            "image/png": ".png",
            "image/jpeg": ".jpg",
            "image/webp": ".webp",
            "image/gif": ".gif",
            "image/bmp": ".bmp",
            "image/svg+xml": ".svg",
            "image/avif": ".avif"

        };

        return mimeExtensions[file?.type] || ".png";

    }

    /* =====================================================
       03. CREATE SAFE IMAGE FILENAME
    ===================================================== */

    function createImageFilename(name, file, fallback) {

        let filename = String(name || "").trim();

        if (!filename) {
            filename = fallback;
        }

        /*
           Remove an existing extension.
           The original uploaded extension is added later.
        */

        filename = filename.replace(/\.[^.]+$/, "");

        filename = U().safeName(filename);

        filename = filename.replace(/\.[^.]+$/, "");

        if (!filename) {
            filename = fallback;
        }

        const extension = getExtension(file);

        return filename + extension;

    }

    /* =====================================================
       04. GET SCREENSHOT TAG FOLDER
    ===================================================== */

    function getTagFolder(tags) {

        if (Array.isArray(tags)) {
            tags = tags[0] || "";
        }

        if (typeof tags !== "string") {
            return "other";
        }

        /*
           First tag determines the folder.

           Example:
           Gameplay, Environment

           Folder:
           gameplay/
        */

        const firstTag = tags
            .split(",")[0]
            .trim();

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
       05. CREATE PLACEHOLDER PNG
    ===================================================== */

    function createPlaceholder(zip, folder, filename) {

        U().ensureFolder(zip, folder);

        let name = U().safeName(filename || "missing-image");

        name = name.replace(/\.[^.]+$/, "");

        name += ".png";

        const path = U().uniquePath(
            folder,
            name
        );

        zip.file(
            path,
            EMPTY_PNG,
            {
                base64: true
            }
        );

        U().debug(
            "warning",
            "PLACEHOLDER IMAGE CREATED.",
            {
                path: path
            }
        );

        return path;

    }

    /* =====================================================
       06. RENAME UPLOADED FILE
    ===================================================== */

    function renameImageFile(file, filename) {

        return new File(
            [file],
            filename,
            {
                type: file.type,
                lastModified: file.lastModified
            }
        );

    }

    /* =====================================================
       07. EXPORT ONE IMAGE
    ===================================================== */



async function exportFile(
    zip,
    file,
    folder,
    desiredFilename
) {
    U().ensureFolder(zip, folder);

    if (
        !file ||
        !(file instanceof Blob) ||
        file.size <= 0
    ) {
        return createPlaceholder(
            zip,
            folder,
            desiredFilename || "missing-image.png"
        );
    }

    try {

        // Use ONLY the requested title-based filename.
        const filename = desiredFilename || "Screenshot.png";

        // Construct the exact ZIP path.
        const requestedPath = folder + "/" + filename;

        // Prevent duplicate filenames from overwriting images.
        const zipPath = U().uniquePath(
            folder,
            filename
        );

        // Copy the original image data directly.
        // The uploaded filename is never used.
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
            "IMAGE SAVED USING SCREENSHOT TITLE.",
            {
                originalUploadName: file.name,
                requestedPath: requestedPath,
                actualZipPath: zipPath
            }
        );

        return zipPath;

    } catch (error) {

        U().debug(
            "error",
            "IMAGE EXPORT FAILED.",
            {
                filename: desiredFilename,
                error: error.message
            }
        );

        return createPlaceholder(
            zip,
            folder,
            desiredFilename
        );

    }
}



    /* =====================================================
       08. EXPORT COVER IMAGE
    ===================================================== */

    async function exportCover(zip, coverFile) {

        const folder = "images/cover";

        U().ensureFolder(zip, folder);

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

        for (
            let index = 0;
            index < screenshotData.length;
            index++
        ) {

            const screenshot = screenshotData[index] || {};

            const id = screenshot.id ?? index + 1;

            const title = String(
                screenshot.title || ""
            ).trim();

            const tags = screenshot.tags || "";

            const description = screenshot.description || "";

            /*
               TITLE RULE:

               Has title:
               Combat System.png

               No title:
               Screenshot 1.png
               Screenshot 2.jpg
               Screenshot 3.webp
            */

            const imageName = createImageFilename(
                title,
                screenshot.file,
                "Screenshot " + (index + 1)
            );

            /*
               TAG FOLDER:

               Gameplay -> gameplay/
               Environment -> environment/
               UI -> ui/
               Empty -> other/
            */

            const tagFolder = getTagFolder(tags);

            const folder =
                "images/screenshots/" + tagFolder;

            /*
               Export image using the title-based name.
            */

            const imagePath = await exportFile(
                zip,
                screenshot.file,
                folder,
                imageName
            );

            /*
               JSON PATH MUST MATCH THE ACTUAL ZIP PATH.
            */

            exportedScreenshots.push({

                id: id,

                title: title,

                tags: tags,

                description: description,

                image: imagePath,

                path: imagePath,

                filename: imagePath.split("/").pop()

            });

            U().debug(
                "success",
                "SCREENSHOT EXPORTED.",
                {
                    id: id,
                    title: title || "Screenshot " + (index + 1),
                    tags: tags,
                    folder: tagFolder,
                    filename: imagePath.split("/").pop(),
                    path: imagePath
                }
            );

        }

        return exportedScreenshots;

    }

    /* =====================================================
       10. EXPORT ALL SECTION 03 IMAGES
    ===================================================== */

    async function exportSectionImages(zip, project) {

        if (!zip) {

            throw new Error(
                "Image exporter requires a ZIP instance."
            );

        }

        if (!project || typeof project !== "object") {

            throw new Error(
                "Image exporter requires project data."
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

        /* CREATE FOLDERS */

        U().ensureFolder(zip, "images/cover");

        U().ensureFolder(zip, "images/screenshots");

        U().ensureFolder(zip, "images/screenshots/other");

        /* EXPORT COVER */

        const coverPath = await exportCover(
            zip,
            sectionData.cover
        );

        images.cover = coverPath;

        delete images.coverData;
        delete images.coverImage;

        /* EXPORT SCREENSHOTS */

        const exportedScreenshots = await exportScreenshots(
            zip,
            sectionData.screenshots
        );

        images.screenshots = exportedScreenshots;

        U().debug(
            "success",
            "SECTION 03 IMAGE EXPORT COMPLETE.",
            {
                cover: coverPath,
                screenshots: exportedScreenshots.length
            }
        );

        return {

            cover: coverPath,

            screenshots: exportedScreenshots,

            projectImages: images

        };

    }

    /* =====================================================
       11. GENERAL IMAGE SOURCE SUPPORT
    ===================================================== */

    function hasSource(value, depth = 0) {

        if (value == null || depth > 8) {
            return false;
        }

        if (U().isFile(value)) {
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

        if (typeof value !== "object") {
            return false;
        }

        return Object.values(value).some(item =>
            hasSource(item, depth + 1)
        );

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

        if (
            !project.projectImages ||
            typeof project.projectImages !== "object"
        ) {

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

        if (
            source &&
            typeof source === "object" &&
            U().isFile(source)
        ) {

            return await exportFile(
                zip,
                source,
                destination,
                key + getExtension(source)
            );

        }

        if (
            typeof source === "string" &&
            (
                U().isDataURL(source) ||
                U().isBlobURL(source)
            )
        ) {

            try {

                const result = await U().addURL(
                    zip,
                    source,
                    destination,
                    key + ".png"
                );

                return result.zipPath;

            } catch (error) {

                U().debug(
                    "warning",
                    "IMAGE URL EXPORT FAILED.",
                    {
                        key: key,
                        error: error.message
                    }
                );

            }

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

        createImageFilename

    });

})();