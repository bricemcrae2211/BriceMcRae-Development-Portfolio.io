
"use strict";

/* =====================================================
   PROJECT MEDIA IMPORTER

   RESPONSIBILITIES:

   01. Read project JSON.
   02. Import cover photo.
   03. Import all image collections.
   04. Import project downloads.
   05. Import main download files.
   06. Import download version history.
   07. Preserve downloads without ZIP files.
   08. Update image previews.
   09. Update download section.

   DOES NOT IMPORT:

   - Videos
   - Main project videos
   - Additional videos
   - Video collections
   - Video previews
   - Video information

   PROJECT DOWNLOADS CONNECTION:

   window.ProjectState.projectDownloads
   window.ProjectState.downloadData
   window.ProjectDownloadsDisplay.render()
   projectDownloadsUpdated event

   PROJECT IMAGES CONNECTION:

   window.ProjectImagePreview

===================================================== */

window.ProjectMediaImporter = (() => {

    let projectData = null;
    let downloadPreviewURLs = [];

    /* =====================================================
       01. IMAGE COLLECTIONS
    ===================================================== */

    const IMAGE_COLLECTIONS = [
        "screenshots",
        "gameplayImages",
        "environmentImages",
        "characterImages",
        "uiImages",
        "technicalImages",
        "others"
    ];

    /* =====================================================
       02. PROJECT STATE
    ===================================================== */

    function getState() {

        window.ProjectState = window.ProjectState || {};

        return window.ProjectState;

    }

    /* =====================================================
       03. ELEMENT HELPER
    ===================================================== */

    const getElement = id =>
        document.getElementById(id);

    /* =====================================================
       04. MEDIA PATH HELPER

       IMAGE AND DOWNLOAD FILES ONLY
    ===================================================== */

    function getMediaPath(media) {

        if (typeof media === "string") {
            return media;
        }

        if (!media || typeof media !== "object") {
            return "";
        }

        if (typeof media.file === "string") {
            return media.file;
        }

        return (
            (typeof media.fileData === "string" ? media.fileData : "") ||
            (typeof media.image === "string" ? media.image : "") ||
            media.path ||
            media.url ||
            media.src ||
            media.filePath ||
            media.downloadUrl ||
            media.href ||
            ""
        );

    }

    /* =====================================================
       05. MEDIA OBJECT NORMALIZATION

       IMAGE AND DOWNLOAD FILES ONLY
    ===================================================== */

    function getMediaObject(media) {

        if (typeof media === "string") {

            return {
                name: media.split("/").pop(),
                title: "",
                path: media,
                tags: "",
                description: ""
            };

        }

        if (!media || typeof media !== "object") {
            return null;
        }

        const path = getMediaPath(media);

        if (!path) {
            return null;
        }

        return {

            ...media,

            id: media.id || null,

            name:
                media.name ||
                media.title ||
                path.split("/").pop(),

            title: media.title || "",

            path,

            tags: media.tags || "",

            description: media.description || ""

        };

    }

    /* =====================================================
       06. IMAGE COLLECTION HELPER
    ===================================================== */

    function getCollection(source, name) {

        if (!Array.isArray(source?.[name])) {
            return [];
        }

        return source[name]
            .map(getMediaObject)
            .filter(Boolean);

    }

    /* =====================================================
       07. GET PROJECT IMAGES
    ===================================================== */

    function getProjectImages(data) {

        return (
            data.projectImages ||
            data.project?.projectImages ||
            {}
        );

    }

    /* =====================================================
       08. READ JSON FILE
    ===================================================== */

    function readJSONFile(file) {

        return new Promise((resolve, reject) => {

            if (!file) {

                reject(
                    new Error("No JSON file selected.")
                );

                return;

            }

            const reader = new FileReader();

            reader.onload = () => {

                try {

                    const data = JSON.parse(reader.result);

                    if (
                        !data ||
                        typeof data !== "object" ||
                        Array.isArray(data)
                    ) {

                        throw new Error(
                            "JSON must contain a project object."
                        );

                    }

                    resolve(data);

                } catch (error) {

                    reject(
                        new Error(
                            "Invalid JSON file: " +
                            error.message
                        )
                    );

                }

            };

            reader.onerror = () => {

                reject(
                    new Error("Could not read JSON file.")
                );

            };

            reader.readAsText(file);

        });

    }

    /* =====================================================
       09. WAIT FOR IMAGE SYSTEM
    ===================================================== */

    function waitForImageSystem() {

        return new Promise((resolve, reject) => {

            const start = Date.now();

            function check() {

                const ready =

                    window.ProjectState &&

                    window.ProjectImagePreview &&

                    typeof window.ProjectImagePreview.updateCoverPreview === "function" &&

                    typeof window.ProjectImagePreview.updateScreenshotPreviews === "function" &&

                    getElement("previewImage") &&

                    getElement("screenshotPreviews");

                if (ready) {

                    resolve(true);

                } else if (Date.now() - start >= 10000) {

                    reject(
                        new Error(
                            "Image preview system or image slots were not found."
                        )
                    );

                } else {

                    setTimeout(check, 100);

                }

            }

            check();

        });

    }

    /* =====================================================
       10. IMPORT COVER
    ===================================================== */

    function importCover(images) {

        const state = getState();

        const path = getMediaPath(
            images.cover ||
            images.coverImage ||
            ""
        );

        state.coverData = path;

        window.ProjectImagePreview?.updateCoverPreview?.();

        console.log(
            "[MEDIA IMPORTER] Cover:",
            path ? "Imported" : "Not found"
        );

        return Boolean(path);

    }

    /* =====================================================
       11. IMPORT IMAGE COLLECTIONS
    ===================================================== */

    function importImages(images) {

        const state = getState();

        const imported = {};

        IMAGE_COLLECTIONS.forEach(name => {

            imported[name] = getCollection(images, name);

        });

        state.screenshotData =
            imported.screenshots.map(image => image.path);

        state.gameplayImageData =
            imported.gameplayImages;

        state.environmentImageData =
            imported.environmentImages;

        state.characterImageData =
            imported.characterImages;

        state.uiImageData =
            imported.uiImages;

        state.technicalImageData =
            imported.technicalImages;

        state.otherImageData =
            imported.others;

        window.ProjectImagePreview?.updateScreenshotPreviews?.();

        console.log(
            "[MEDIA IMPORTER] Image collections imported:",
            imported
        );

        return imported;

    }

    /* =====================================================
       12. GET PROJECT DOWNLOADS

       Supports:

       projectDownloads
       downloads
       project.projectDownloads
       project.downloads

       Empty collections do not block populated ones.
    ===================================================== */

    function getProjectDownloads(data) {

        const collections = [

            data.projectDownloads,

            data.downloads,

            data.project?.projectDownloads,

            data.project?.downloads

        ];

        return collections.find(collection => {

            return Array.isArray(collection)

                ? collection.length > 0

                : collection &&
                  typeof collection === "object" &&
                  Object.keys(collection).length > 0;

        }) || [];

    }

    /* =====================================================
       13. NORMALIZE DOWNLOAD FILE
    ===================================================== */

    function normalizeDownloadFile(file) {

        if (!file) {
            return null;
        }

        if (typeof file === "string") {

            return {

                name: file.split("/").pop(),

                path: file

            };

        }

        if (typeof file !== "object") {
            return null;
        }

        const path = getMediaPath(file);

        return {

            ...file,

            name:
                file.name ||
                file.filename ||
                file.title ||
                path.split("/").pop() ||
                "",

            path

        };

    }

    /* =====================================================
       14. NORMALIZE DOWNLOAD VERSIONS
    ===================================================== */

    function normalizeVersions(versions) {

        const imported = [];

        const entries = Array.isArray(versions)

            ? versions.map(version => [null, version])

            : versions && typeof versions === "object"

                ? Object.entries(versions)

                : [];

        entries.forEach(([key, data]) => {

            if (!data || typeof data !== "object") {
                return;
            }

            const version =

                data.version ||

                data.versionNumber ||

                data.name ||

                key ||

                "";

            const file = normalizeDownloadFile(

                data.file ||

                data.download ||

                (data.fileData
                    ? {
                        name: data.fileName || data.name || "",
                        path: typeof data.fileData === "string"
                            ? data.fileData
                            : data.fileData.name || "",
                        fileData: typeof data.fileData === "string"
                            ? null
                            : data.fileData
                    }
                    : null) ||

                null

            );

            imported.push({

                ...data,

                version,

                file

            });

        });

        return imported;

    }

    /* =====================================================
       15. NORMALIZE ONE DOWNLOAD

       ZIP FILE IS OPTIONAL.

       Downloads without files are preserved.
    ===================================================== */

    function normalizeDownload(download, fallbackName) {

        if (!download || typeof download !== "object") {
            return null;
        }

        const mainDownload = normalizeDownloadFile(

            download.mainDownload ||

            download.main ||

            download.currentDownload ||

            null

        );

        const versions = normalizeVersions(

            download.versions ||

            download.versionHistory ||

            download.downloadVersionHistory ||

            []

        );

        const title =

            download.title ||

            download.name ||

            download.downloadName ||

            fallbackName ||

            mainDownload?.name ||

            "Project Download";

        const version =

            download.version ||

            download.mainVersion ||

            download.currentVersionNumber ||

            download.currentVersionName ||

            "";

        return {

            ...download,

            id: download.id ||

                "imported_download_" +

                Date.now() + "_" +

                Math.random().toString(36).slice(2, 9),

            title,

            name: title,

            version,

            mainVersion: version,

            description: download.description || "",

            platform: download.platform || "Other",

            fileName:

                download.fileName ||

                download.filename ||

                mainDownload?.name ||

                "",

            fileSize:

                download.fileSize ??

                download.size ??

                mainDownload?.size ??

                0,

            fileType:

                download.fileType ||

                mainDownload?.type ||

                "",

            fileData:
                download.fileData ||
                mainDownload?.fileData ||
                null,

            mainDownload,

            versions

        };

    }

    /* =====================================================
       16. CONVERT DOWNLOAD COLLECTION TO ARRAY
    ===================================================== */

    function getDownloadCollection(data) {

        if (Array.isArray(data)) {
            return data;
        }

        if (!data || typeof data !== "object") {
            return [];
        }

        if (Array.isArray(data.downloads)) {
            return data.downloads;
        }

        if (
            data.title ||
            data.name ||
            data.mainDownload ||
            data.currentDownload ||
            data.fileName
        ) {
            return [data];
        }

        return Object.entries(data)

            .filter(([, value]) =>
                value && typeof value === "object"
            )

            .map(([name, value]) => ({

                name,

                ...value

            }));

    }

    /* =====================================================
       17. UPDATE PROJECT DOWNLOAD STATE
    ===================================================== */

    function updateProjectDownloads(downloads) {

        const state = getState();

        state.projectDownloads = downloads;

        state.downloadData = downloads;

        state.downloads = downloads;

        state.downloadVersionHistory = downloads.flatMap(
            download => download.versions || []
        );

        /* Refresh downloads section. */

        const display =

            window.ProjectDownloadsDisplay ||

            window.ProjectDownloads;

        if (typeof display?.render === "function") {

            display.render();

        }

        /* Notify other scripts. */

        document.dispatchEvent(
            new CustomEvent("projectDownloadsUpdated", {

                detail: {
                    downloads
                }

            })
        );

        console.log(
            "[MEDIA IMPORTER] Project Downloads section updated:",
            downloads
        );

        console.log(
            "[MEDIA IMPORTER] Total downloads:",
            downloads.length
        );

        return downloads;

    }

    /* =====================================================
       18. IMPORT DOWNLOADS
    ===================================================== */

    function importDownloads(downloadData) {

        const imported = getDownloadCollection(downloadData)

            .map(download => normalizeDownload(download))

            .filter(Boolean);

        updateProjectDownloads(imported);

        console.log(
            "[MEDIA IMPORTER] Downloads imported:",
            imported
        );

        return imported;

    }

    async function importZipData(data, resolveFile) {

        if (typeof resolveFile !== "function") {
            throw new Error("ZIP media resolver is unavailable.");
        }

        projectData = data;
        getState();
        await waitForImageSystem();

        const missingFiles = [];
        const resolveMedia = async media => {
            const normalized = getMediaObject(media);

            if (!normalized?.path) {
                return null;
            }

            const file = await resolveFile(normalized.path);

            if (!file) {
                missingFiles.push(normalized.path);
                return null;
            }

            return { ...normalized, file };
        };

        const images = getProjectImages(data);
        const cover = await resolveMedia(
            images.cover || images.coverImage || ""
        );
        const screenshots = [];

        for (const screenshot of getCollection(images, "screenshots")) {
            const resolved = await resolveMedia(screenshot);

            if (resolved) {
                screenshots.push({
                    ...resolved,
                    title: screenshot.title,
                    tags: screenshot.tags,
                    description: screenshot.description
                });
            }
        }

        const imageSection = window.ProjectImageSection;

        if (!imageSection || typeof imageSection.importImages !== "function") {
            throw new Error("Project image section import is unavailable.");
        }

        const imageResult = imageSection.importImages({
            cover: cover?.file || null,
            screenshots
        });

        const downloads = getProjectDownloads(data);
        const entries = getDownloadCollection(downloads);
        const hydratedDownloads = [];

        const hydrateDownloadFile = async file => {
            if (!file) {
                return file;
            }

            const path = getMediaPath(file);

            if (!path) {
                return file;
            }

            const resolved = await resolveFile(path);

            if (!resolved) {
                missingFiles.push(path);
                return typeof file === "object"
                    ? { ...file, path: "", fileData: null }
                    : {
                        name: path.split("/").pop(),
                        path: "",
                        fileData: null
                    };
            }

            const metadata = typeof file === "object" ? file : {};

            return {
                ...metadata,
                name: metadata.name || path.split("/").pop(),
                path,
                fileData: resolved
            };
        };

        for (const download of entries) {
            if (!download || typeof download !== "object") continue;

            const hydrated = { ...download };
            if (typeof download.fileData === "string") {
                const file = await resolveFile(download.fileData);

                if (file) {
                    hydrated.fileData = file;
                } else {
                    missingFiles.push(download.fileData);
                    hydrated.fileData = null;
                }
            }

            const mainKey = [
                "mainDownload",
                "main",
                "currentDownload"
            ].find(key => download[key]);

            if (mainKey) {
                hydrated[mainKey] = await hydrateDownloadFile(download[mainKey]);
            }

            const versionsKey = [
                "versions",
                "versionHistory",
                "downloadVersionHistory"
            ].find(key => download[key] && typeof download[key] === "object");

            if (versionsKey) {
                const versions = download[versionsKey];

                if (Array.isArray(versions)) {
                    hydrated[versionsKey] = await Promise.all(
                        versions.map(async version => {
                            if (!version || typeof version !== "object") {
                                return version;
                            }

                            const fileKey = ["file", "download"].find(
                                key => version[key]
                            );

                            if (!fileKey && typeof version.fileData === "string") {
                                const file = await resolveFile(version.fileData);

                                if (!file) missingFiles.push(version.fileData);

                                return {
                                    ...version,
                                    fileData: file || null
                                };
                            }

                            return fileKey
                                ? {
                                    ...version,
                                    [fileKey]: await hydrateDownloadFile(version[fileKey])
                                }
                                : version;
                        })
                    );
                } else {
                    hydrated[versionsKey] = {};

                    for (const [key, version] of Object.entries(versions)) {
                        if (!version || typeof version !== "object") {
                            hydrated[versionsKey][key] = version;
                            continue;
                        }

                        const fileKey = ["file", "download"].find(
                            name => version[name]
                        );

                        if (!fileKey && typeof version.fileData === "string") {
                            const file = await resolveFile(version.fileData);

                            if (!file) missingFiles.push(version.fileData);

                            hydrated[versionsKey][key] = {
                                ...version,
                                fileData: file || null
                            };
                            continue;
                        }

                        hydrated[versionsKey][key] = fileKey
                            ? {
                                ...version,
                                [fileKey]: await hydrateDownloadFile(version[fileKey])
                            }
                            : version;
                    }
                }
            }

            hydratedDownloads.push(hydrated);
        }

        const importedDownloads = importDownloads(hydratedDownloads);
        const downloadPreviewCount = updateDownloadPreviews(importedDownloads);

        return {
            success: true,
            imageResult,
            screenshotCount: imageResult.screenshotsImported,
            downloadCount: importedDownloads.length,
            downloadPreviewCount,
            missingFiles: Array.from(new Set(missingFiles))
        };
    }

    /* =====================================================
       19. CREATE DOWNLOAD LINK
    ===================================================== */

    function createDownloadLink(file, label) {

        if (!file?.path && !file?.fileData) {
            return null;
        }

        const link = document.createElement("a");

        if (
            typeof File !== "undefined" &&
            file.fileData instanceof File
        ) {
            link.href = URL.createObjectURL(file.fileData);
            downloadPreviewURLs.push(link.href);
        } else {
            link.href = file.path;
        }

        link.textContent =
            label ||
            file.name ||
            "Download file";

        link.target = "_blank";

        link.rel = "noopener noreferrer";

        link.download = file.name || "";

        return link;

    }

    /* =====================================================
       20. CREATE DOWNLOAD PREVIEW
    ===================================================== */

    function createDownloadPreview(download) {

        const wrapper = document.createElement("div");

        wrapper.className = "project-download-item";

        const title = document.createElement("h3");

        title.textContent =
            download.title ||
            download.name ||
            "Project Download";

        wrapper.appendChild(title);

        if (download.description) {

            const description = document.createElement("p");

            description.textContent = download.description;

            wrapper.appendChild(description);

        }

        /* MAIN DOWNLOAD */

        const mainHeading = document.createElement("h4");

        mainHeading.textContent = "MAIN DOWNLOAD";

        wrapper.appendChild(mainHeading);

        const mainLink = createDownloadLink(

            download.mainDownload,

            (download.mainDownload?.name || "Download") +
            " (Current)"

        );

        if (mainLink) {

            wrapper.appendChild(mainLink);

        } else {

            const missing = document.createElement("p");

            missing.textContent =
                "Main download file unavailable.";

            wrapper.appendChild(missing);

        }

        if (download.mainVersion || download.version) {

            const version = document.createElement("p");

            version.textContent =
                "Main Version: " +
                (download.mainVersion || download.version);

            wrapper.appendChild(version);

        }

        /* VERSION HISTORY */

        const versionsHeading = document.createElement("h4");

        versionsHeading.textContent = "VERSION HISTORY";

        wrapper.appendChild(versionsHeading);

        if (!download.versions?.length) {

            const empty = document.createElement("p");

            empty.textContent = "No previous versions found.";

            wrapper.appendChild(empty);

        }

        (download.versions || []).forEach(version => {

            const versionWrapper = document.createElement("div");

            versionWrapper.className = "project-download-version";

            const versionTitle = document.createElement("p");

            versionTitle.textContent =
                version.version || "Unspecified Version";

            versionWrapper.appendChild(versionTitle);

            const link = createDownloadLink(

                version.file,

                version.file?.name || "Download version"

            );

            if (link) {

                versionWrapper.appendChild(link);

            } else {

                const unavailable = document.createElement("p");

                unavailable.textContent =
                    "Version file unavailable.";

                versionWrapper.appendChild(unavailable);

            }

            wrapper.appendChild(versionWrapper);

        });

        return wrapper;

    }

    /* =====================================================
       21. UPDATE DOWNLOAD PREVIEWS
    ===================================================== */

    function updateDownloadPreviews(downloads) {

        const container = getElement("projectDownloadPreviews");

        downloadPreviewURLs.forEach(url => URL.revokeObjectURL(url));
        downloadPreviewURLs = [];

        if (!container) {

            console.log(
                "[MEDIA IMPORTER] No separate download preview container."
            );

            return 0;

        }

        container.replaceChildren();

        downloads.forEach(download => {

            container.appendChild(
                createDownloadPreview(download)
            );

        });

        console.log(
            "[MEDIA IMPORTER] Download previews updated:",
            downloads.length
        );

        return downloads.length;

    }

    /* =====================================================
       22. IMPORT PROJECT JSON

       IMAGES + DOWNLOADS ONLY
    ===================================================== */

    async function importFile(file) {

        try {

            console.log(
                "[MEDIA IMPORTER] Starting media import."
            );

            /* READ JSON */

            projectData = await readJSONFile(file);

            getState();

            /* WAIT FOR IMAGE SYSTEM */

            await waitForImageSystem();

            /* GET PROJECT DATA */

            const images = getProjectImages(projectData);

            const downloads = getProjectDownloads(projectData);

            /* IMPORT COVER */

            const coverImported = importCover(images);

            /* IMPORT IMAGES */

            const importedImages = importImages(images);

            /* IMPORT DOWNLOADS */

            const importedDownloads = importDownloads(downloads);

            /* UPDATE DOWNLOAD PREVIEWS */

            const downloadPreviewCount =
                updateDownloadPreviews(importedDownloads);

            /* CALCULATE TOTALS */

            const screenshotCount =
                importedImages.screenshots.length;

            const imageCount = IMAGE_COLLECTIONS.reduce(
                (total, name) =>
                    total + importedImages[name].length,
                0
            );

            const versionCount = importedDownloads.reduce(
                (total, download) =>
                    total + download.versions.length,
                0
            );

            const mainDownloadCount = importedDownloads.reduce(
                (total, download) =>
                    total +
                    (download.mainDownload?.path ? 1 : 0),
                0
            );

            const totalImported =

                (coverImported ? 1 : 0) +

                imageCount +

                mainDownloadCount +

                versionCount;

            /* IMPORT COMPLETE */

            console.log(
                "[MEDIA IMPORTER] Import complete."
            );

            console.log(
                "[MEDIA IMPORTER] Final ProjectState:",
                getState()
            );

            return {

                success: true,

                coverImported,

                importedImages,

                importedDownloads,

                screenshotCount,

                imageCount,

                downloadCount: importedDownloads.length,

                mainDownloadCount,

                versionCount,

                downloadPreviewCount,

                totalImported

            };

        } catch (error) {

            console.error(
                "[MEDIA IMPORTER]",
                error
            );

            return {

                success: false,

                message: error.message

            };

        }

    }

    /* =====================================================
       23. PUBLIC API

       IMAGES AND DOWNLOADS ONLY
    ===================================================== */

    return Object.freeze({

        importFile,
        importZipData,

        getProjectData: () => projectData,

        getDownloads: () =>
            getState().projectDownloads || [],

        getImages: () => ({

            cover: getState().coverData || "",

            screenshots: getState().screenshotData || []

        }),

        updateDownloadPreviews,

        importDownloads,

        updateProjectDownloads,

        importImages,

        importCover

    });

})();
