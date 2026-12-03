
"use strict";

/* =========================================================
   GAME IMAGE SLOT CREATOR

   PURPOSE:
   01. Create one slot for every screenshot JSON entry.
   02. Never discard an entry because its image path is missing.
   03. Display EMPTY SLOT until a card is inserted.
   04. Hide EMPTY SLOT when a card is inserted.
   05. Preserve original JSON information for card fillers.
   06. Create one placeholder if no screenshot entries exist.
========================================================= */

(function () {

    const SETTINGS = {
        SLOT_HEIGHT: 400,
        GRID_COLUMNS: 3,
        GRID_GAP: 12,

        CHECK_INTERVAL: 100,
        MAX_ATTEMPTS: 600,

        GALLERY_SELECTOR: '[data-game-section="gallery"]',

        IMAGE_EXTENSIONS:
            /\.(png|jpe?g|gif|webp|bmp|svg|avif|tiff?)(?:[?#].*)?$/i
    };

    let attempts = 0;
    let slotsCreated = false;

    let currentProject = null;
    let currentGallery = null;
    let imageEntries = [];

    let slotObserver = null;

    /* =====================================================
       01. CSS
    ===================================================== */

    function injectStyles() {

        if (document.getElementById("static-image-slot-styles")) {
            return;
        }

        const style = document.createElement("style");

        style.id = "static-image-slot-styles";

        style.textContent = `

            .project-image-slots-grid {

                display: grid !important;

                grid-template-columns:
                    repeat(${SETTINGS.GRID_COLUMNS}, minmax(0, 1fr));

                gap: ${SETTINGS.GRID_GAP}px;

                width: 100%;
                min-width: 0;

                align-items: start;

                box-sizing: border-box;
            }

            .project-image-slot {

                display: flex;

                position: relative;

                width: 100%;
                height: ${SETTINGS.SLOT_HEIGHT}px;

                min-width: 0;

                align-items: center;
                justify-content: center;

                box-sizing: border-box;

                overflow: hidden;

                margin: 0;
                padding: 0;

                background: #181818;

                border: 2px dashed #555;

                border-radius: 8px;
            }

            /* EMPTY SLOT LABEL */

            .project-image-slot[data-slot-empty="true"]::after {

                content: "EMPTY SLOT";

                position: absolute;

                inset: 0;

                display: flex;

                align-items: center;
                justify-content: center;

                color: #aaaaaa;

                font-size: 18px;
                font-weight: 700;

                letter-spacing: 2px;

                text-align: center;

                pointer-events: none;

                z-index: 5;
            }

            /* FILLED SLOT */

            .project-image-slot[data-slot-empty="false"] {

                border: 1px solid #444;
            }

            .project-image-slot > img,
            .project-image-slot > picture,
            .project-image-slot > video {

                max-width: 100%;
                max-height: 100%;
            }

            @media (max-width: 900px) {

                .project-image-slots-grid {

                    grid-template-columns:
                        repeat(2, minmax(0, 1fr));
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

    /* =====================================================
       02. GET PROJECT INFORMATION
    ===================================================== */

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

        if (!information) {
            return null;
        }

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
                    "[Image Slots] Invalid project JSON:",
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
       03. GET IMAGE PATH
    ===================================================== */

    function getImagePath(entry) {

        if (typeof entry === "string") {
            return entry.trim();
        }

        if (!entry || typeof entry !== "object") {
            return "";
        }

        const possiblePaths = [
            entry.path,
            entry.imagePath,
            entry.image,
            entry.src,
            entry.url
        ];

        for (const value of possiblePaths) {

            if (
                typeof value === "string" &&
                value.trim()
            ) {

                return value.trim();
            }
        }

        return "";
    }

    /* =====================================================
       04. NORMALIZE PATH
    ===================================================== */

    function normalizeImagePath(path) {

        return path
            .trim()
            .replace(/\\/g, "/")
            .replace(/\/+/g, "/")
            .toLowerCase();
    }

    /* =====================================================
       05. FIND ALL SCREENSHOT ENTRIES

       IMPORTANT:
       Missing paths DO NOT remove screenshot entries.

       Every JSON array entry gets its own slot.
    ===================================================== */

    function findAllImageEntries(project) {

        const screenshots =
            project?.projectImages?.screenshots;

        if (!Array.isArray(screenshots)) {

            console.warn(
                "[Image Slots] screenshots is not an array."
            );

            return [];
        }

        const uniqueEntries = [];
        const seenPaths = new Set();

        screenshots.forEach(function (entry, index) {

            const path = getImagePath(entry);

            /* Only remove actual duplicate paths. */

            if (path) {

                const key = normalizeImagePath(path);

                if (seenPaths.has(key)) {

                    console.warn(
                        "[Image Slots] Duplicate path ignored:",
                        path
                    );

                    return;
                }

                seenPaths.add(key);
            }

            /* Preserve entries with missing paths. */

            uniqueEntries.push({

                path: path,

                index: index + 1,

                location:
                    "projectImages.screenshots[" +
                    index +
                    "]",

                originalEntry: entry

            });

        });

        return uniqueEntries;
    }

    /* =====================================================
       06. FIND GALLERY
    ===================================================== */

    function findGallery() {

        const section = document.querySelector(
            SETTINGS.GALLERY_SELECTOR
        );

        if (!section) {
            return null;
        }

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

    /* =====================================================
       07. CHECK WHETHER SLOT IS FILLED
    ===================================================== */

    function updateSlotStatus(slot) {

        if (!slot) {
            return;
        }

        const hasContent =
            slot.children.length > 0 ||
            slot.textContent.trim().length > 0 ||
            slot.dataset.cardLoaded === "true";

        slot.dataset.slotEmpty = hasContent
            ? "false"
            : "true";
    }

    /* =====================================================
       08. CREATE SLOT OBSERVER
    ===================================================== */

    function observeSlots(gallery) {

        if (slotObserver) {

            slotObserver.disconnect();
        }

        slotObserver = new MutationObserver(function (mutations) {

            mutations.forEach(function (mutation) {

                const slot = mutation.target;

                if (
                    slot &&
                    slot.classList.contains("project-image-slot")
                ) {

                    updateSlotStatus(slot);
                }
            });
        });

        gallery
            .querySelectorAll(":scope > .project-image-slot")
            .forEach(function (slot) {

                slotObserver.observe(slot, {

                    childList: true,
                    subtree: false,
                    characterData: true
                });

                updateSlotStatus(slot);
            });
    }

    /* =====================================================
       09. CREATE ONE EMPTY SLOT
    ===================================================== */

    function createImageSlot(information, index) {

        const slot = document.createElement("div");

        slot.className = "project-image-slot";

        slot.dataset.imageSlot = "true";

        slot.dataset.imageType = "screenshot";

        slot.dataset.imageIndex = String(index + 1);

        slot.dataset.imagePath = information.path || "";

        slot.dataset.imageLocation = information.location;

        slot.dataset.cardLoaded = "false";

        slot.dataset.slotEmpty = "true";

        /* Preserve original information for card fillers. */

        slot._projectImageInformation = {

            path: information.path || "",

            index: index + 1,

            type: "screenshot",

            location: information.location,

            originalEntry: information.originalEntry

        };

        slot._projectImageData =
            information.originalEntry;

        return slot;
    }

    /* =====================================================
       10. CREATE ALL SLOTS
    ===================================================== */

    function createSlots(project, gallery) {

        injectStyles();

        currentProject = project;

        currentGallery = gallery;

        imageEntries = findAllImageEntries(project);

        gallery.classList.add(
            "project-image-slots-grid"
        );

        gallery.dataset.imageSlotGrid = "true";

        /* Remove previous gallery contents. */

        gallery.replaceChildren();

        /* Create one placeholder if there are no entries. */

        if (imageEntries.length === 0) {

            imageEntries.push({

                path: "",

                index: 1,

                location: "empty-placeholder",

                originalEntry: null

            });

            console.warn(
                "[Image Slots] No screenshot entries found. " +
                "Created one empty placeholder."
            );
        }

        /* Create one slot per image entry. */

        imageEntries.forEach(function (information, index) {

            const slot = createImageSlot(
                information,
                index
            );

            gallery.appendChild(slot);
        });

        const slots = Array.from(
            gallery.querySelectorAll(
                ":scope > .project-image-slot"
            )
        );

        slotsCreated = true;

        observeSlots(gallery);

        /* PUBLIC API */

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

                return imageEntries.map(function (entry) {
                    return entry.path;
                });
            },

            getEntries: function () {

                return imageEntries;
            },

            getTotal: function () {

                return imageEntries.length;
            },

            getProject: function () {

                return currentProject;
            },

            getGallery: function () {

                return currentGallery;
            },

            getEmptySlots: function () {

                return this.getSlots().filter(function (slot) {

                    return slot.dataset.slotEmpty === "true";
                });
            },

            refresh: function () {

                slotsCreated = false;

                attempts = 0;

                currentGallery = null;

                currentProject = null;

                imageEntries = [];

                if (slotObserver) {
                    slotObserver.disconnect();
                }

                checkForProjectAndGallery();
            }

        };

        console.log(
            "[Image Slots] Screenshot entries:",
            imageEntries.length
        );

        console.log(
            "[Image Slots] Slots created:",
            slots.length
        );

        console.log(
            "[Image Slots] Empty slots:",
            slots.filter(function (slot) {
                return slot.dataset.slotEmpty === "true";
            }).length
        );

        document.dispatchEvent(

            new CustomEvent("projectImageSlotsCreated", {

                detail: {

                    total: slots.length,

                    entries: imageEntries,

                    paths: imageEntries.map(function (entry) {
                        return entry.path;
                    }),

                    gallery: gallery,

                    slots: slots

                }

            })

        );

        return true;
    }

    /* =====================================================
       11. WAIT FOR PROJECT AND GALLERY
    ===================================================== */

    function checkForProjectAndGallery() {

        if (slotsCreated) {
            return;
        }

        const project = getProjectInformation();

        const gallery = findGallery();

        if (project && gallery) {

            if (createSlots(project, gallery)) {
                return;
            }
        }

        attempts++;

        if (attempts >= SETTINGS.MAX_ATTEMPTS) {

            console.error(
                "[Image Slots] Could not create slots.",
                {

                    projectFound: Boolean(project),

                    galleryFound: Boolean(gallery)

                }
            );

            return;
        }

        setTimeout(

            checkForProjectAndGallery,

            SETTINGS.CHECK_INTERVAL

        );
    }

    /* =====================================================
       12. START
    ===================================================== */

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
