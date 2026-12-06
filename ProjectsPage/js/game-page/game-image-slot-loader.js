"use strict";

/* =========================================================
   GAME IMAGE SLOT LOADER - MODULE ENTRY POINT

   THIS IS THE ONLY FILE THAT NEEDS A SCRIPT TAG.

   It imports:
   1. JSON path finder
   2. Screenshot information reader
   3. Slot creator
   4. Screenshot card observer

   HTML:
   <script type="module" src="./game-image-slot-loader.js"></script>
========================================================= */

import { createProjectPathFinder } from "./game-project-json-path-finder.js";
import { readScreenshotInformation } from "./game-screenshot-information-reader.js";
import { createImageSlots } from "./game-image-slot-creator.js";
import { observeImageSlots } from "./game-image-slot-card-observer.js";

const SETTINGS = {
    MINIMUM_SLOT_HEIGHT: 400,
    GRID_COLUMNS: 3,
    GRID_GAP: 12,
    CHECK_INTERVAL: 100,
    MAX_ATTEMPTS: 600,
    GALLERY_SELECTOR: '[data-game-section="gallery"]'
};

let attempts = 0;
let slotsCreated = false;
let currentProject = null;
let currentGallery = null;
let currentEntries = [];
let pathInformation = null;
let cardObserver = null;

function findGallery() {
    const section = document.querySelector(SETTINGS.GALLERY_SELECTOR);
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

function initialize() {
    if (slotsCreated) return true;

    const loader = window.ProjectInformationLoader;

    if (!loader || typeof loader.get !== "function") {
        return false;
    }

    const loaderInformation = loader.get();

    if (!loaderInformation || loaderInformation.success !== true) {
        return false;
    }

    pathInformation = createProjectPathFinder();

    if (!pathInformation.success) {
        console.error("[Image Slots] JSON file/folder path could not be found.", pathInformation);
        return false;
    }

    const screenshotInformation = readScreenshotInformation(pathInformation);

    if (!screenshotInformation) return false;

    const gallery = findGallery();
    if (!gallery) return false;

    currentProject = screenshotInformation.project;
    currentEntries = screenshotInformation.entries;
    currentGallery = gallery;

    const slots = createImageSlots({
        project: currentProject,
        entries: currentEntries,
        gallery: currentGallery,
        jsonFilePath: pathInformation.jsonFilePath,
        jsonFolderPath: pathInformation.jsonFolderPath,
        settings: SETTINGS
    });

    if (!slots.length) return false;

    if (cardObserver) cardObserver.disconnect();
    cardObserver = observeImageSlots(gallery);

    slotsCreated = true;

    window.ProjectImageSlotCreator = {
        create: refresh,
        getSlots: () => currentGallery
            ? Array.from(currentGallery.querySelectorAll(":scope > .project-image-slot"))
            : [],
        getEntries: () => currentEntries,
        getTotal: () => currentEntries.length,
        getProject: () => currentProject,
        getGallery: () => currentGallery,
        getJSONFilePath: () => pathInformation?.jsonFilePath || "",
        getJSONFolderPath: () => pathInformation?.jsonFolderPath || "",
        markCardLoaded(slot) {
            if (!slot?.classList?.contains("project-image-slot")) return false;
            slot.dataset.cardLoaded = "true";
            slot.dataset.slotEmpty = "false";
            return true;
        },
        refresh
    };

    console.log("[Image Slots] JSON file:", pathInformation.jsonFilePath);
    console.log("[Image Slots] JSON folder:", pathInformation.jsonFolderPath);
    console.log("[Image Slots] Screenshot JSON entries:", currentEntries.length);
    console.log("[Image Slots] Slots created:", slots.length);

    document.dispatchEvent(new CustomEvent("projectImageSlotsCreated", {
        detail: {
            total: slots.length,
            entries: currentEntries,
            jsonFilePath: pathInformation.jsonFilePath,
            jsonFolderPath: pathInformation.jsonFolderPath,
            gallery,
            slots
        }
    }));

    return true;
}

function refresh() {
    slotsCreated = false;
    attempts = 0;
    currentProject = null;
    currentGallery = null;
    currentEntries = [];
    pathInformation = null;

    if (cardObserver) {
        cardObserver.disconnect();
        cardObserver = null;
    }

    checkForProjectAndGallery();
}

function checkForProjectAndGallery() {
    if (slotsCreated) return;

    if (initialize()) return;

    attempts++;

    if (attempts >= SETTINGS.MAX_ATTEMPTS) {
        console.error("[Image Slots] Could not initialize. Check ProjectInformationLoader, JSON path, and gallery element.", {
            loaderFound: Boolean(window.ProjectInformationLoader),
            galleryFound: Boolean(findGallery())
        });
        return;
    }

    setTimeout(checkForProjectAndGallery, SETTINGS.CHECK_INTERVAL);
}

function start() {
    checkForProjectAndGallery();

    // Handles a gallery section that is inserted after this module runs.
    const pageObserver = new MutationObserver(() => {
        if (!slotsCreated) checkForProjectAndGallery();
    });

    pageObserver.observe(document.documentElement, {
        childList: true,
        subtree: true
    });
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
    start();
}
