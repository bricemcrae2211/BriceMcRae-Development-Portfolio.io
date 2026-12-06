
"use strict";

/* =========================================================
   GAME SCREENSHOT IMAGE LOADER

   PURPOSE:
   01. Find existing screenshot slots.
   02. Read the selected project JSON.
   03. Get each screenshot path from the JSON.
   04. Get the project folder name from the slot's folder path.
   05. Build the image path:
       ../projects/PROJECT_FOLDER_NAME/JSON_IMAGE_PATH
   06. Load the image into the existing screenshot IMG.
   07. If found: display image only.
   08. If not found: display the full image path as text.

   DOES NOT:
   - Create screenshot slots.
   - Create screenshot cards.
   - Load game-image-card.html.
   - Change the original JSON image path.
========================================================= */


/* =========================================================
   CONFIGURATION
========================================================= */

const IMAGE_SLOT_SELECTOR =
    '.project-image-slot[data-image-slot="true"]';

const IMAGE_CARD_SELECTOR =
    ".screenshot-card";

const IMAGE_SELECTOR =
    ".screenshot-image";

const IMAGE_CONTAINER_SELECTOR =
    ".screenshot-image-container";


/* =========================================================
   SCRIPT LOCATION

   Resolve image paths from this JavaScript file.
========================================================= */

const IMAGE_LOADER_SCRIPT =
    document.currentScript;

const IMAGE_LOADER_URL =
    IMAGE_LOADER_SCRIPT?.src
        ? new URL(IMAGE_LOADER_SCRIPT.src)
        : new URL(window.location.href);


/* =========================================================
   STATE
========================================================= */

let imageObserver = null;


/* =========================================================
   GET PROJECT JSON
========================================================= */

function getScreenshotProjectJSON() {

    try {

        if (
            window.ProjectImageSlotCreator &&
            typeof window.ProjectImageSlotCreator.getProject === "function"
        ) {

            const project =
                window.ProjectImageSlotCreator.getProject();

            if (project) {
                return project;
            }
        }

    } catch (error) {

        console.error(
            "[GameScreenshotImageLoader] ProjectImageSlotCreator:",
            error
        );
    }


    try {

        if (
            window.ProjectInformationLoader &&
            typeof window.ProjectInformationLoader.get === "function"
        ) {

            const information =
                window.ProjectInformationLoader.get();

            if (information?.projectJSON) {
                return information.projectJSON;
            }
        }

    } catch (error) {

        console.error(
            "[GameScreenshotImageLoader] ProjectInformationLoader:",
            error
        );
    }


    if (
        window.GameImageCardLoader &&
        typeof window.GameImageCardLoader.getProjectJSON === "function"
    ) {

        return window.GameImageCardLoader.getProjectJSON();
    }


    return null;
}


/* =========================================================
   GET ORIGINAL IMAGE PATH FROM JSON
========================================================= */

function getOriginalImagePath(entry) {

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
        entry.url,
        entry.filePath,
        entry.file
    ];


    for (const path of possiblePaths) {

        if (
            typeof path === "string" &&
            path.trim()
        ) {

            return path.trim();
        }
    }


    return "";
}


/* =========================================================
   GET SCREENSHOT JSON ENTRY
========================================================= */

function getScreenshotEntry(slot, projectJSON) {

    if (
        slot?._projectImageInformation &&
        slot._projectImageInformation.originalEntry !== undefined
    ) {

        return slot._projectImageInformation.originalEntry;
    }


    const imageIndex =
        Number(slot?.dataset?.imageIndex);


    const screenshots =
        projectJSON?.projectImages?.screenshots;


    if (
        !Array.isArray(screenshots) ||
        !Number.isInteger(imageIndex) ||
        imageIndex < 0 ||
        imageIndex >= screenshots.length
    ) {

        return null;
    }


    return screenshots[imageIndex];
}


/* =========================================================
   GET PROJECT FOLDER NAME

   Source:
   slot.dataset.jsonFolderPath

   Example:
   projects/Anchor Bound/

   Returns:
   Anchor Bound
========================================================= */

function getProjectFolderName(slot) {

    const folderPath = (
        slot?.dataset?.jsonFolderPath || ""
    )
        .trim()
        .replace(/\\/g, "/")
        .split(/[?#]/)[0]
        .replace(/\/+$/, "");


    const folderParts =
        folderPath.split("/").filter(Boolean);


    return folderParts.length
        ? folderParts[folderParts.length - 1]
        : "";
}


/* =========================================================
   BUILD IMAGE PATH

   Source 1: Project folder information.
   Source 2: Original JSON screenshot path.

   Result:
   ../projects/PROJECT_FOLDER_NAME/JSON_IMAGE_PATH
========================================================= */

function buildScreenshotImagePath(slot, originalImagePath) {

    const projectFolder =
        getProjectFolderName(slot);


    const imagePath = (
        typeof originalImagePath === "string"
    )
        ? originalImagePath
            .trim()
            .replace(/\\/g, "/")
            .replace(/^\/+/, "")
        : "";


    if (!projectFolder || !imagePath) {
        return "";
    }


    const normalizedImagePath =
        imagePath.replace(/^(\.\.\/)+/, "");


    const projectPrefix =
        "projects/" + projectFolder + "/";


    if (normalizedImagePath.startsWith(projectPrefix)) {
        return "../" + normalizedImagePath;
    }


    if (normalizedImagePath.startsWith(projectFolder + "/")) {

        return "../../../projects/" + normalizedImagePath;
    }


    return (
        "../../../projects/" +
        projectFolder +
        "/" +
        normalizedImagePath
    );
}


/* =========================================================
   RESOLVE IMAGE URL FROM THIS JAVASCRIPT FILE
========================================================= */

function resolveScreenshotImageURL(relativeImagePath) {

    if (!relativeImagePath) {
        return "";
    }


    try {

        return new URL(
            relativeImagePath,
            IMAGE_LOADER_URL
        ).href;

    } catch (error) {

        console.error(
            "[GameScreenshotImageLoader] URL resolution failed:",
            error
        );

        return "";
    }
}


/* =========================================================
   DISPLAY PATH ONLY WHEN IMAGE CANNOT BE FOUND
========================================================= */

function displayMissingImagePath(card, imagePath) {

    const imageContainer =
        card.querySelector(IMAGE_CONTAINER_SELECTOR);


    if (!imageContainer) {
        return;
    }


    let pathElement =
        imageContainer.querySelector(".screenshot-image-path");


    if (!pathElement) {

        pathElement =
            document.createElement("pre");

        pathElement.className =
            "screenshot-image-path";

        imageContainer.appendChild(pathElement);
    }


    pathElement.textContent =
        imagePath || "SCREENSHOT PATH NOT FOUND";


    pathElement.style.display = "block";
}


/* =========================================================
   REMOVE PATH TEXT WHEN IMAGE IS FOUND
========================================================= */

function removeImagePathText(card) {

    const pathElement =
        card.querySelector(".screenshot-image-path");


    if (pathElement) {
        pathElement.remove();
    }
}


/* =========================================================
   LOAD SCREENSHOT IMAGE
========================================================= */

function loadScreenshotImage(card, relativeImagePath) {

    const image =
        card.querySelector(IMAGE_SELECTOR);


    if (!image) {
        return false;
    }


    if (!relativeImagePath) {

        image.removeAttribute("src");

        displayMissingImagePath(
            card,
            "SCREENSHOT PATH NOT FOUND"
        );

        return false;
    }


    const imageURL =
        resolveScreenshotImageURL(relativeImagePath);


    if (!imageURL) {

        image.removeAttribute("src");

        displayMissingImagePath(
            card,
            relativeImagePath
        );

        return false;
    }


    /* Remove old handlers before loading a new image. */

    image.onload = null;
    image.onerror = null;


    image.onload = function () {

        removeImagePathText(card);

        console.log(
            "[GameScreenshotImageLoader] PHOTO FOUND:",
            imageURL
        );
    };


    image.onerror = function () {

        image.removeAttribute("src");

        displayMissingImagePath(
            card,
            relativeImagePath
        );

        console.log(
            "[GameScreenshotImageLoader] PHOTO NOT FOUND:",
            relativeImagePath
        );
    };


    image.src = imageURL;


    return true;
}


/* =========================================================
   PROCESS ONE SCREENSHOT SLOT
========================================================= */

function processScreenshotSlot(slot, projectJSON) {

    if (!slot || !projectJSON) {
        return false;
    }


    const card =
        slot.querySelector(IMAGE_CARD_SELECTOR);


    if (!card) {
        return false;
    }


    if (slot.dataset.imageLoaderProcessed === "true") {
        return true;
    }


    /* GET THE JSON SCREENSHOT ENTRY. */

    const screenshotEntry =
        getScreenshotEntry(
            slot,
            projectJSON
        );


    /* GET THE IMAGE PATH FROM JSON. */

    const originalImagePath =
        getOriginalImagePath(screenshotEntry);


    /* GET THE PROJECT FOLDER NAME. */

    const projectFolder =
        getProjectFolderName(slot);


    /* BUILD THE FINAL RELATIVE PATH. */

    const relativeImagePath =
        buildScreenshotImagePath(
            slot,
            originalImagePath
        );


    /* LOAD THE IMAGE. */

    const imageStarted =
        loadScreenshotImage(
            card,
            relativeImagePath
        );


    if (!imageStarted) {

        slot.dataset.imageLoaderProcessed = "false";

        return false;
    }


    slot.dataset.imageLoaderProcessed = "true";


    console.log(
        "[GameScreenshotImageLoader] Screenshot:",
        {
            imageIndex: slot.dataset.imageIndex,
            projectFolder: projectFolder,
            originalJSONPath: originalImagePath,
            finalImagePath: relativeImagePath
        }
    );


    return true;
}


/* =========================================================
   FIND SCREENSHOT SLOTS
========================================================= */

function getScreenshotImageSlots() {

    return Array.from(
        document.querySelectorAll(IMAGE_SLOT_SELECTOR)
    );
}


/* =========================================================
   LOAD ALL SCREENSHOT IMAGES
========================================================= */

function loadAllScreenshotImages() {

    const projectJSON =
        getScreenshotProjectJSON();


    if (!projectJSON) {

        console.warn(
            "[GameScreenshotImageLoader] Project JSON not found."
        );

        return;
    }


    const slots =
        getScreenshotImageSlots();


    let processedCount = 0;


    for (const slot of slots) {

        if (
            processScreenshotSlot(
                slot,
                projectJSON
            )
        ) {

            processedCount++;
        }
    }


    console.log(
        "[GameScreenshotImageLoader] Processed:",
        processedCount,
        "of",
        slots.length,
        "screenshot slots."
    );
}


/* =========================================================
   WATCH FOR SCREENSHOT CARDS
========================================================= */

function startScreenshotImageObserver() {

    if (imageObserver) {
        return;
    }


    imageObserver = new MutationObserver(() => {

        const needsProcessing =
            getScreenshotImageSlots().some(slot => {

                return (
                    slot.dataset.imageLoaderProcessed !== "true" &&
                    slot.querySelector(IMAGE_CARD_SELECTOR)
                );
            });


        if (needsProcessing) {
            loadAllScreenshotImages();
        }
    });


    imageObserver.observe(
        document.body,
        {
            childList: true,
            subtree: true
        }
    );
}


/* =========================================================
   LISTEN FOR SLOT CREATION
========================================================= */

document.addEventListener(
    "projectImageSlotsCreated",
    loadAllScreenshotImages
);

window.addEventListener(
    "projectImageSlotsCreated",
    loadAllScreenshotImages
);


/* =========================================================
   PUBLIC API
========================================================= */

window.GameScreenshotImageLoader = {

    load: loadAllScreenshotImages,

    reload: function () {

        getScreenshotImageSlots().forEach(slot => {
            delete slot.dataset.imageLoaderProcessed;
        });

        loadAllScreenshotImages();
    },

    getSlots: getScreenshotImageSlots,

    getProjectJSON: getScreenshotProjectJSON,

    getProjectFolderName: getProjectFolderName,

    getOriginalImagePath: getOriginalImagePath,

    buildImagePath: buildScreenshotImagePath,

    resolveImagePathFromScript: resolveScreenshotImageURL,

    getScriptURL: function () {
        return IMAGE_LOADER_URL.href;
    },

    processSlot: processScreenshotSlot
};


/* =========================================================
   INITIALIZE
========================================================= */

function initializeGameScreenshotImageLoader() {

    console.log(
        "[GameScreenshotImageLoader] Initializing."
    );


    startScreenshotImageObserver();

    loadAllScreenshotImages();
}


if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeGameScreenshotImageLoader,
        {
            once: true
        }
    );

} else {

    initializeGameScreenshotImageLoader();
}
