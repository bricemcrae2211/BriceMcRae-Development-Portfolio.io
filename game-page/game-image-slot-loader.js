
"use strict";

(function () {

    const SETTINGS = {
        SLOT_HEIGHT: 400,
        GRID_COLUMNS: 3,
        GRID_GAP: 12,
        CHECK_INTERVAL: 100,
        MAX_ATTEMPTS: 600,
        GALLERY_SELECTOR: '[data-game-section="gallery"]',
        IMAGE_EXTENSIONS: /\.(png|jpe?g|gif|webp|bmp|svg|avif|tiff?)(?:[?#].*)?$/i
    };

    let attempts = 0;
    let slotsCreated = false;
    let currentProject = null;
    let currentGallery = null;
    let imagePaths = [];

    /* =========================================
       CSS
    ========================================= */

    function injectStyles() {

        if (document.getElementById("static-image-slot-styles")) return;

        const style = document.createElement("style");
        style.id = "static-image-slot-styles";

        style.textContent = `
            .project-image-slots-grid {
                display: grid !important;
                grid-template-columns: repeat(${SETTINGS.GRID_COLUMNS}, minmax(0, 1fr));
                gap: ${SETTINGS.GRID_GAP}px;
                width: 100%;
                min-width: 0;
                align-items: start;
                box-sizing: border-box;
            }

            .project-image-slot {
                display: block;
                position: relative;
                width: 100%;
                height: ${SETTINGS.SLOT_HEIGHT}px;
                min-width: 0;
                box-sizing: border-box;
                overflow: hidden;
                margin: 0;
                padding: 0;
            }

            @media (max-width: 900px) {
                .project-image-slots-grid {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                }
            }

            @media (max-width: 550px) {
                .project-image-slots-grid {
                    grid-template-columns: 1fr;
                }
            }
        `;

        document.head.appendChild(style);
    }

    /* =========================================
       GET PROJECT JSON
    ========================================= */

    function getProjectInformation() {

        let information = null;

        if (
            window.ProjectInformationLoader &&
            typeof window.ProjectInformationLoader.get === "function"
        ) {
            information = window.ProjectInformationLoader.get();
        }

        if (!information) {
            information =
                window.SelectedProjectInformation ||
                window.selectedProjectInformation ||
                window.projectInformation ||
                window.ProjectInformation ||
                null;
        }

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
                console.error("[Image Slots] Invalid project JSON:", error);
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

    /* =========================================
       NORMALIZE PATH FOR DUPLICATE CHECKING
    ========================================= */

    function normalizeImagePath(path) {

        return path
            .trim()
            .replace(/\\/g, "/")
            .replace(/\/+/g, "/")
            .toLowerCase();
    }

    /* =========================================
       FIND ALL UNIQUE SCREENSHOT PATHS

       ONLY READS:
       projectImages.screenshots[].path
    ========================================= */

    function findAllImagePaths(project) {

        const uniquePaths = new Map();

        const screenshots = project?.projectImages?.screenshots;

        if (!Array.isArray(screenshots)) {
            console.warn("[Image Slots] No screenshots array found.");
            return [];
        }

        screenshots.forEach(function (screenshot, index) {

            if (!screenshot || typeof screenshot !== "object") return;

            if (typeof screenshot.path !== "string") return;

            const path = screenshot.path.trim();

            if (!path) return;

            if (!SETTINGS.IMAGE_EXTENSIONS.test(path)) {
                console.warn("[Image Slots] Invalid image path:", path);
                return;
            }

            const key = normalizeImagePath(path);

            if (uniquePaths.has(key)) {
                console.log("[Image Slots] Duplicate ignored:", path);
                return;
            }

            uniquePaths.set(key, {
                path: path,
                location: "projectImages.screenshots[" + index + "].path",
                originalEntry: screenshot
            });

        });

        return Array.from(uniquePaths.values());
    }

    /* =========================================
       FIND GALLERY
    ========================================= */

    function findGallery() {

        const section = document.querySelector(
            SETTINGS.GALLERY_SELECTOR
        );

        if (!section) return null;

        let gallery =
            section.querySelector("#gameImageGrid") ||
            section.querySelector(".game-image-grid") ||
            section.querySelector(".image-grid") ||
            section.querySelector("[data-image-grid]") ||
            section.querySelector(".gallery-grid");

        if (!gallery) {
            gallery = document.createElement("div");
            gallery.id = "gameImageGrid";
            section.appendChild(gallery);
        }

        return gallery;
    }

    /* =========================================
       CREATE ONE EMPTY SLOT
    ========================================= */

    function createImageSlot(information, index) {

        const slot = document.createElement("div");

        slot.className = "project-image-slot";

        slot.dataset.imageSlot = "true";
        slot.dataset.imageType = "screenshot";
        slot.dataset.imageIndex = String(index + 1);
        slot.dataset.imagePath = information.path;
        slot.dataset.imageLocation = information.location;
        slot.dataset.cardLoaded = "false";

        slot._projectImageInformation = {
            path: information.path,
            index: index + 1,
            type: "screenshot",
            location: information.location,
            originalEntry: information.originalEntry
        };

        slot._projectImageData = information.originalEntry;

        return slot;
    }

    /* =========================================
       CREATE ALL SLOTS
    ========================================= */

    function createSlots(project, gallery) {

        injectStyles();

        currentProject = project;
        currentGallery = gallery;

        imagePaths = findAllImagePaths(project);

        if (imagePaths.length === 0) {
            console.warn("[Image Slots] No screenshot paths found.");
            return false;
        }

        gallery.classList.add("project-image-slots-grid");
        gallery.dataset.imageSlotGrid = "true";

        gallery.replaceChildren();

        imagePaths.forEach(function (information, index) {
            gallery.appendChild(
                createImageSlot(information, index)
            );
        });

        const slots = Array.from(
            gallery.querySelectorAll(":scope > .project-image-slot")
        );

        slotsCreated = true;

        window.ProjectImageSlotCreator = {

            create: function () {
                slotsCreated = false;
                attempts = 0;
                checkForProjectAndGallery();
            },

            getSlots: function () {
                return currentGallery
                    ? Array.from(
                        currentGallery.querySelectorAll(
                            ":scope > .project-image-slot"
                        )
                    )
                    : [];
            },

            getImagePaths: function () {
                return imagePaths;
            },

            getTotal: function () {
                return imagePaths.length;
            },

            getProject: function () {
                return currentProject;
            },

            refresh: function () {
                slotsCreated = false;
                attempts = 0;
                currentGallery = null;
                currentProject = null;
                imagePaths = [];
                checkForProjectAndGallery();
            }
        };

        console.log("[Image Slots] Screenshot paths:", imagePaths.length);
        console.log("[Image Slots] Empty slots created:", slots.length);

        document.dispatchEvent(
            new CustomEvent("projectImageSlotsCreated", {
                detail: {
                    total: slots.length,
                    paths: imagePaths,
                    gallery: gallery
                }
            })
        );

        return true;
    }

    /* =========================================
       WAIT FOR PROJECT AND GALLERY
    ========================================= */

    function checkForProjectAndGallery() {

        if (slotsCreated) return;

        const project = getProjectInformation();
        const gallery = findGallery();

        if (project && gallery) {
            if (createSlots(project, gallery)) return;
        }

        attempts++;

        if (attempts >= SETTINGS.MAX_ATTEMPTS) {
            console.error("[Image Slots] Could not create slots.", {
                projectFound: Boolean(project),
                galleryFound: Boolean(gallery)
            });
            return;
        }

        setTimeout(checkForProjectAndGallery, SETTINGS.CHECK_INTERVAL);
    }

    /* =========================================
       START
    ========================================= */

    function start() {

        injectStyles();

        const observer = new MutationObserver(function () {

            if (!slotsCreated) {
                checkForProjectAndGallery();
            }

        });

        observer.observe(document.documentElement, {
            childList: true,
            subtree: true
        });

        checkForProjectAndGallery();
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
