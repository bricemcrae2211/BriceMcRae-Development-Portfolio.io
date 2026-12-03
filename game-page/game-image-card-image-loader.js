
"use strict";

/* =========================================================
   GAME SCREENSHOT IMAGE LOADER

   RESPONSIBILITY:
   01. Wait for screenshot cards to exist.
   02. Read the image path from each generated slot.
   03. Build the GitHub RAW image URL.
   04. Load the image into .screenshot-image.
   05. Report image loading errors.

   DOES NOT:
   - Create slots.
   - Create cards.
   - Load card HTML.
   - Load descriptions.
   - Change gallery layout.
========================================================= */

(function () {

    /* =====================================================
       01. SETTINGS
    ===================================================== */

    const SETTINGS = {

        SLOT_SELECTOR:
            '.project-image-slot[data-image-slot="true"]',

        CARD_SELECTOR:
            ".screenshot-card",

        IMAGE_SELECTOR:
            ".screenshot-image",

        CONTAINER_SELECTOR:
            ".screenshot-image-container",

        OWNER:
            "bricemcrae2211",

        REPOSITORY:
            "BriceMcRae-Development-Portfolio.io",

        BRANCH:
            "main"

    };

    let loading = false;
    let scheduled = false;

    const loadedImages = new WeakMap();

    /* =====================================================
       02. GET PROJECT INFORMATION
    ===================================================== */

    function getProjectInformation() {

        if (
            window.ProjectInformationLoader &&
            typeof window.ProjectInformationLoader.get === "function"
        ) {

            const information =
                window.ProjectInformationLoader.get();

            if (information) return information;
        }

        if (window.SelectedProjectInformation) {
            return window.SelectedProjectInformation;
        }

        if (window.selectedProjectInformation) {
            return window.selectedProjectInformation;
        }

        if (window.projectInformation) {
            return window.projectInformation;
        }

        try {

            const stored = localStorage.getItem(
                "selectedProjectInformation"
            );

            if (stored) {
                return JSON.parse(stored);
            }

        } catch (error) {

            console.error(
                "[Screenshot Loader] Could not read project information:",
                error
            );
        }

        return null;
    }

    /* =====================================================
       03. GET ACTUAL PROJECT JSON
    ===================================================== */

    function getProject() {

        const information = getProjectInformation();

        if (!information) return null;

        let project =
            information.projectJSON ||
            information.project ||
            information.completeSavedRecord?.project ||
            information.completeSavedRecord?.projectJSON ||
            information;

        if (typeof project === "string") {

            try {

                project = JSON.parse(project);

            } catch (error) {

                console.error(
                    "[Screenshot Loader] Invalid project JSON:",
                    error
                );

                return null;
            }
        }

        if (
            !project ||
            typeof project !== "object" ||
            Array.isArray(project)
        ) {
            return null;
        }

        if (
            project.project &&
            typeof project.project === "object" &&
            !Array.isArray(project.project)
        ) {

            project = project.project;
        }

        return project;
    }

    /* =====================================================
       04. GET PROJECT JSON PATH
    ===================================================== */

    function getJSONPath(project) {

        const information = getProjectInformation();

        return (
            information?.jsonPath ||
            information?.projectInformation?.jsonPath ||
            information?.completeSavedRecord?.jsonPath ||
            project?.jsonPath ||
            ""
        );
    }

    /* =====================================================
       05. GET PROJECT FOLDER

       Example:

       projects/project_123/project.json

       Returns:

       projects/project_123/
    ===================================================== */

    function getProjectFolder(project) {

        let jsonPath = getJSONPath(project);

        if (!jsonPath) {

            throw new Error(
                "Project JSON path is missing. " +
                "Cannot determine the GitHub project folder."
            );
        }

        jsonPath = String(jsonPath)
            .replace(/\\/g, "/")
            .split("?")[0]
            .split("#")[0];

        if (/^https?:\/\//i.test(jsonPath)) {

            jsonPath = new URL(jsonPath).pathname;
        }

        jsonPath = jsonPath.replace(/^\/+/, "");

        const lastSlash = jsonPath.lastIndexOf("/");

        if (lastSlash < 0) {

            throw new Error(
                "Invalid project JSON path: " + jsonPath
            );
        }

        const folder = jsonPath.substring(
            0,
            lastSlash + 1
        );

        return folder;
    }

    /* =====================================================
       06. GET IMAGE PATH FROM SLOT
    ===================================================== */

    function getImagePath(slot) {

        if (slot.dataset.imagePath) {

            return slot.dataset.imagePath.trim();
        }

        const information =
            slot._projectImageInformation;

        if (information?.path) {

            return information.path.trim();
        }

        const entry =
            information?.originalEntry ||
            slot._projectImageData;

        if (typeof entry === "string") {

            return entry.trim();
        }

        if (entry && typeof entry === "object") {

            return (
                entry.path ||
                entry.imagePath ||
                entry.image ||
                entry.src ||
                entry.url ||
                ""
            ).trim();
        }

        return "";
    }

    /* =====================================================
       07. CLEAN IMAGE PATH
    ===================================================== */

    function cleanImagePath(imagePath, projectFolder) {

        let cleanPath = String(imagePath)
            .trim()
            .replace(/\\/g, "/")
            .replace(/^\/+/, "")
            .replace(/^\.\/+/, "");

        const cleanFolder = projectFolder
            .replace(/\/+$/, "");

        if (cleanPath.startsWith(cleanFolder + "/")) {

            cleanPath = cleanPath.substring(
                cleanFolder.length + 1
            );
        }

        if (cleanPath.startsWith("projects/")) {

            const parts = cleanPath.split("/");

            const folderParts = cleanFolder.split("/");

            if (parts[1] === folderParts[1]) {

                cleanPath = parts.slice(2).join("/");
            }
        }

        return cleanPath;
    }

    /* =====================================================
       08. ENCODE GITHUB PATH
    ===================================================== */

    function encodeGitHubPath(path) {

        return path
            .split("/")
            .map(encodeURIComponent)
            .join("/");
    }

    /* =====================================================
       09. BUILD RAW IMAGE URL
    ===================================================== */

    function getRawImageURL(projectFolder, imagePath) {

        if (!imagePath) return "";

        /* Allow an already complete image URL. */

        if (/^https?:\/\//i.test(imagePath)) {

            return imagePath;
        }

        const cleanPath = cleanImagePath(
            imagePath,
            projectFolder
        );

        if (!cleanPath) return "";

        const repositoryURL =
            "https://raw.githubusercontent.com/" +
            SETTINGS.OWNER +
            "/" +
            SETTINGS.REPOSITORY +
            "/" +
            SETTINGS.BRANCH +
            "/";

        return (
            repositoryURL +
            encodeGitHubPath(projectFolder + cleanPath)
        );
    }

    /* =====================================================
       10. LOAD IMAGE INTO CARD
    ===================================================== */

    function loadImage(card, imagePath, imageURL) {

        const image = card.querySelector(
            SETTINGS.IMAGE_SELECTOR
        );

        const container = card.querySelector(
            SETTINGS.CONTAINER_SELECTOR
        );

        if (!image) {

            console.error(
                "[Screenshot Loader] Missing .screenshot-image:",
                card
            );

            return false;
        }

        if (!imageURL) return false;

        /* Prevent loading the same image repeatedly. */

        if (
            loadedImages.get(image) === imageURL ||
            image.dataset.loadedURL === imageURL
        ) {
            return false;
        }

        loadedImages.set(image, imageURL);

        image.dataset.loadedURL = imageURL;
        image.dataset.loadedPath = imagePath;

        image.alt = imagePath;

        if (container) {

            container.classList.remove("image-error");
        }

        image.onload = function () {

            if (container) {

                container.classList.remove("image-error");
            }

            image.dataset.imageLoaded = "true";

            console.log(
                "[Screenshot Loader] Image loaded:",
                imagePath
            );

            document.dispatchEvent(
                new CustomEvent("projectScreenshotImageLoaded", {

                    detail: {
                        image: image,
                        path: imagePath,
                        url: imageURL,
                        card: card
                    }

                })
            );
        };

        image.onerror = function () {

            image.dataset.imageLoaded = "false";

            if (container) {

                container.classList.add("image-error");
            }

            console.error(
                "[Screenshot Loader] Image failed:",
                imageURL
            );

            document.dispatchEvent(
                new CustomEvent("projectScreenshotImageError", {

                    detail: {
                        image: image,
                        path: imagePath,
                        url: imageURL,
                        card: card
                    }

                })
            );
        };

        image.src = imageURL;

        return true;
    }

    /* =====================================================
       11. LOAD ALL SCREENSHOT IMAGES
    ===================================================== */

    async function loadScreenshots() {

        if (loading) return;

        loading = true;

        try {

            const project = getProject();

            if (!project) {

                console.warn(
                    "[Screenshot Loader] Waiting for project JSON."
                );

                return;
            }

            const projectFolder =
                getProjectFolder(project);

            const slots = document.querySelectorAll(
                SETTINGS.SLOT_SELECTOR
            );

            let loaded = 0;
            let missing = 0;

            slots.forEach(function (slot) {

                const card = slot.querySelector(
                    SETTINGS.CARD_SELECTOR
                );

                if (!card) return;

                const imagePath = getImagePath(slot);

                if (!imagePath) {

                    missing++;

                    console.warn(
                        "[Screenshot Loader] No image path for slot:",
                        slot.dataset.imageIndex
                    );

                    return;
                }

                const imageURL = getRawImageURL(
                    projectFolder,
                    imagePath
                );

                if (!imageURL) {

                    missing++;

                    return;
                }

                if (
                    loadImage(
                        card,
                        imagePath,
                        imageURL
                    )
                ) {

                    loaded++;
                }

            });

            console.log(
                "[Screenshot Loader] Project:",
                project.projectTitle || "Unknown"
            );

            console.log(
                "[Screenshot Loader] Project folder:",
                projectFolder
            );

            console.log(
                "[Screenshot Loader] Total slots:",
                slots.length
            );

            console.log(
                "[Screenshot Loader] Images started:",
                loaded
            );

            console.log(
                "[Screenshot Loader] Missing paths:",
                missing
            );

        } catch (error) {

            console.error(
                "[Screenshot Loader] Loading failed:",
                error
            );

        } finally {

            loading = false;
        }
    }

    /* =====================================================
       12. SCHEDULE LOADING
    ===================================================== */

    function scheduleLoad() {

        if (scheduled) return;

        scheduled = true;

        requestAnimationFrame(function () {

            scheduled = false;

            loadScreenshots();

        });
    }

    /* =====================================================
       13. WATCH FOR CARDS
    ===================================================== */

    function startObserver() {

        const observer = new MutationObserver(
            function (mutations) {

                for (const mutation of mutations) {

                    for (const node of mutation.addedNodes) {

                        if (node.nodeType !== 1) continue;

                        if (
                            node.matches(SETTINGS.SLOT_SELECTOR) ||
                            node.matches(SETTINGS.CARD_SELECTOR) ||
                            node.querySelector(SETTINGS.SLOT_SELECTOR) ||
                            node.querySelector(SETTINGS.CARD_SELECTOR)
                        ) {

                            scheduleLoad();

                            return;
                        }
                    }
                }
            }
        );

        observer.observe(document.body, {

            childList: true,

            subtree: true

        });
    }

    /* =====================================================
       14. PUBLIC API
    ===================================================== */

    window.GameImageScreenshotLoader = {

        load: scheduleLoad,

        getProject: getProject,

        getProjectFolder: function () {

            const project = getProject();

            return project
                ? getProjectFolder(project)
                : null;
        }

    };

    /* =====================================================
       15. START
    ===================================================== */

    function start() {

        startObserver();

        scheduleLoad();
    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            start,
            { once: true }
        );

    } else {

        start();
    }

})();
