
"use strict";

/* =========================================================
   GAME IMAGE CARD LOADER

   PURPOSE:
   01. Load game-image-card.html.
   02. Find every screenshot slot.
   03. Insert one card into every slot.
   04. Read the original screenshot path from project JSON.
   05. Get the project folder name from each slot's jsonFolderPath.
   06. Build the relative image path:
       ../projects/PROJECT_FOLDER/ORIGINAL_IMAGE_PATH
   07. Resolve that path from THIS JAVASCRIPT FILE.
   08. Load the image into the existing screenshot IMG.
   09. ALWAYS display the actual relative image path.
   10. Display CANNOT FIND PHOTO if the image fails to load.

   IMPORTANT:
   - Every card uses its own jsonFolderPath.
   - Every card uses its own imageIndex.
   - Card 1 uses screenshot path 1.
   - Card 2 uses screenshot path 2.
   - Card 3 uses screenshot path 3.
   - Does not use the game title as a folder name.
   - Does not replace the original JSON image path.
   - Does not create another screenshot area.
   - Image URL is resolved from this JS file.
========================================================= */


/* =========================================================
   CONFIGURATION
========================================================= */

const SLOT_SELECTOR =
    '.project-image-slot[data-image-slot="true"]';

const CARD_SELECTOR =
    ".screenshot-card";

const IMAGE_SELECTOR =
    ".screenshot-image";

const IMAGE_CONTAINER_SELECTOR =
    ".screenshot-image-container";


/* =========================================================
   SCRIPT LOCATION

   ALL IMAGE URLS ARE RESOLVED FROM THIS FILE.

   game-page/game-image-card-loader.js

   ../projects/

   HTML DOCUMENT LOCATION IS NOT USED.
========================================================= */

function getScriptURL() {

    const scripts =
        document.querySelectorAll("script");

    for (const script of scripts) {

        if (
            script.src &&
            script.src.includes("game-image-card-loader.js")
        ) {

            return new URL(script.src);
        }
    }

    const currentScript =
        document.currentScript;

    if (
        currentScript &&
        currentScript.src
    ) {

        return new URL(currentScript.src);
    }

    console.error(
        "[GameImageCardLoader] Could not find game-image-card-loader.js."
    );

    return new URL(
        window.location.href
    );
}


const SCRIPT_URL =
    getScriptURL();


/* =========================================================
   CARD HTML LOCATION

   Keep original card HTML location.
========================================================= */

const CARD_HTML_URL = new URL(
    "../01-Html's/Htmls/game-page/game-image-card.html",
    SCRIPT_URL
).href;


/* =========================================================
   STATE
========================================================= */

let cardDocument = null;

let cardHTMLLoaded = false;

let cardHTMLLoadingPromise = null;

let mutationObserver = null;


/* =========================================================
   GET PROJECT JSON
========================================================= */

function getProjectJSON() {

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

        console.warn(
            "[GameImageCardLoader] ProjectImageSlotCreator read failed:",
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

        console.warn(
            "[GameImageCardLoader] ProjectInformationLoader read failed:",
            error
        );
    }


    return null;
}


/* =========================================================
   WAIT FOR PROJECT JSON
========================================================= */

function waitForProjectInformation(timeout = 10000) {

    return new Promise(resolve => {

        const startTime = Date.now();

        function check() {

            const projectJSON =
                getProjectJSON();

            if (projectJSON) {

                resolve(projectJSON);

                return;
            }

            if (Date.now() - startTime >= timeout) {

                resolve(null);

                return;
            }

            setTimeout(check, 100);
        }

        check();
    });
}


/* =========================================================
   GET GAME TITLE
========================================================= */

function getGameTitle(projectJSON) {

    if (
        !projectJSON ||
        typeof projectJSON !== "object"
    ) {

        return "NO TITLE";
    }

    const titles = [
        projectJSON.projectName,
        projectJSON.gameTitle,
        projectJSON.title,
        projectJSON.name,
        projectJSON.project?.projectName,
        projectJSON.project?.title,
        projectJSON.project?.name
    ];

    for (const title of titles) {

        if (
            typeof title === "string" &&
            title.trim()
        ) {

            return title.trim();
        }
    }

    return "NO TITLE";
}


/* =========================================================
   GET ORIGINAL IMAGE PATH FROM JSON ENTRY
========================================================= */

function getImagePath(entry) {

    if (typeof entry === "string") {

        return entry.trim();
    }

    if (
        !entry ||
        typeof entry !== "object"
    ) {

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
   GET PROJECT FOLDER NAME

   Reads the folder path stored by THIS INDIVIDUAL SLOT.

   Examples:
   projects/asfas/
   http://127.0.0.1:5500/site/projects/asfas/

   Returns:
   asfas

   Each card gets its own folder name.
========================================================= */

function getProjectFolderName(slot) {

    const folderPath = (
        slot?.dataset?.jsonFolderPath || ""
    )
        .trim()
        .replace(/\\/g, "/")
        .split(/[?#]/)[0]
        .replace(/\/+$/, "");

    const folderParts = folderPath
        .split("/")
        .filter(Boolean);

    return folderParts.length > 0
        ? folderParts[folderParts.length - 1]
        : "";
}


/* =========================================================
   BUILD ACTUAL RELATIVE IMAGE PATH

   REQUIRED FORMAT:
   ../projects/PROJECT_FOLDER/IMAGE_PATH

   Example:
   ../projects/asfas/images/screenshots/screenshot_01.png

   IMPORTANT:
   The folder comes from this individual slot.
   The image path comes from this card's JSON entry.
========================================================= */

function buildImagePath(slot, originalImagePath) {

    const projectFolder =
        getProjectFolderName(slot);

    const imagePath = (
        typeof originalImagePath === "string" &&
        originalImagePath.trim()
    )
        ? originalImagePath
            .trim()
            .replace(/\\/g, "/")
            .replace(/^\/+/, "")
        : "";


    if (!projectFolder) {

        console.error(
            "[GameImageCardLoader] Project folder name was not found.",
            slot
        );

        return "";
    }


    if (!imagePath) {

        console.error(
            "[GameImageCardLoader] Original screenshot path was not found.",
            slot
        );

        return "";
    }


    /* Remove leading relative directory markers. */

    const normalizedImagePath =
        imagePath.replace(/^(\.\.\/)+/, "");


    /* Avoid adding the project folder twice. */

    const projectPrefix =
        "projects/" + projectFolder + "/";


    let finalImagePath;


    if (
        normalizedImagePath.startsWith(projectPrefix)
    ) {

        finalImagePath =
            "../" + normalizedImagePath;

    } else if (
        normalizedImagePath.startsWith(projectFolder + "/")
    ) {

        finalImagePath =
            "../projects/" + normalizedImagePath;

    } else {

        finalImagePath =
            "../projects/" +
            projectFolder +
            "/" +
            normalizedImagePath;
    }


    console.log(
        "[GameImageCardLoader] Relative image path:",
        finalImagePath
    );


    return finalImagePath;
}


/* =========================================================
   RESOLVE IMAGE PATH FROM THIS JAVASCRIPT FILE

   This is the important URL correction.

   The relative path remains:
   ../projects/PROJECT_FOLDER/IMAGE_PATH

   But the browser image URL is resolved against:
   game-image-card-loader.js

   NOT against the HTML document.
========================================================= */

function resolveImagePathFromScript(relativeImagePath) {

    if (
        typeof relativeImagePath !== "string" ||
        !relativeImagePath.trim()
    ) {

        return "";
    }

    try {

        const finalURL = new URL(
            relativeImagePath,
            SCRIPT_URL
        );

        console.log(
            "[GameImageCardLoader] Image URL resolved from JS:",
            finalURL.href
        );

        return finalURL.href;

    } catch (error) {

        console.error(
            "[GameImageCardLoader] Could not resolve image path from JS:",
            relativeImagePath,
            error
        );

        return "";
    }
}


/* =========================================================
   LOAD CARD HTML
========================================================= */

async function loadCardHTML() {

    if (
        cardHTMLLoaded &&
        cardDocument
    ) {

        return cardDocument;
    }

    if (cardHTMLLoadingPromise) {

        return cardHTMLLoadingPromise;
    }


    cardHTMLLoadingPromise = (async () => {

        try {

            const response = await fetch(
                CARD_HTML_URL,
                {
                    method: "GET",
                    cache: "no-store"
                }
            );


            if (!response.ok) {

                throw new Error(
                    "Could not load game-image-card.html. HTTP " +
                    response.status
                );
            }


            const html =
                await response.text();

            const parser =
                new DOMParser();

            const parsedDocument =
                parser.parseFromString(
                    html,
                    "text/html"
                );


            if (
                !parsedDocument.querySelector(CARD_SELECTOR)
            ) {

                throw new Error(
                    "The .screenshot-card element was not found."
                );
            }


            /* LOAD LINKED STYLESHEETS */

            const stylesheetLinks =
                parsedDocument.querySelectorAll(
                    'link[rel="stylesheet"]'
                );


            for (const link of stylesheetLinks) {

                const stylesheetURL = new URL(
                    link.getAttribute("href"),
                    CARD_HTML_URL
                ).href;


                const alreadyLoaded =
                    Array.from(
                        document.querySelectorAll(
                            'link[rel="stylesheet"]'
                        )
                    ).some(existing => {

                        return existing.href === stylesheetURL;
                    });


                if (!alreadyLoaded) {

                    const newLink =
                        document.createElement("link");

                    newLink.rel = "stylesheet";

                    newLink.href = stylesheetURL;

                    document.head.appendChild(newLink);
                }
            }


            /* LOAD EMBEDDED STYLES */

            const styles =
                parsedDocument.querySelectorAll("style");


            for (const style of styles) {

                const newStyle =
                    document.createElement("style");

                newStyle.textContent =
                    style.textContent;

                document.head.appendChild(newStyle);
            }


            cardDocument =
                parsedDocument;

            cardHTMLLoaded = true;

            return cardDocument;

        } catch (error) {

            console.error(
                "[GameImageCardLoader] Card HTML loading failed:",
                error
            );

            cardDocument = null;

            cardHTMLLoaded = false;

            throw error;

        } finally {

            cardHTMLLoadingPromise = null;
        }

    })();


    return cardHTMLLoadingPromise;
}


/* =========================================================
   CREATE CARD
========================================================= */

function createCardElement() {

    const templateCard =
        cardDocument?.querySelector(CARD_SELECTOR);

    if (!templateCard) {
        return null;
    }

    return templateCard.cloneNode(true);
}


/* =========================================================
   GET EXISTING IMAGE ELEMENT
========================================================= */

function getImageElement(card) {

    if (!card) {
        return null;
    }

    return card.querySelector(
        IMAGE_SELECTOR
    );
}


/* =========================================================
   DISPLAY IMAGE PATH

   IMPORTANT:
   Displays the relative path generated by buildImagePath().

   This is kept exactly as your original path system.

   It does not display a different path or use the HTML
   document to construct the path.
========================================================= */

function displayImagePath(card, imagePath) {

    const imageContainer =
        card.querySelector(IMAGE_CONTAINER_SELECTOR);

    if (!imageContainer) {

        console.error(
            "[GameImageCardLoader] Screenshot image container not found.",
            card
        );

        return;
    }


    let pathElement =
        imageContainer.querySelector(
            ".screenshot-image-path"
        );


    if (!pathElement) {

        pathElement =
            document.createElement("pre");

        pathElement.className =
            "screenshot-image-path";

        imageContainer.appendChild(pathElement);
    }


    pathElement.textContent =
        imagePath || "NO IMAGE PATH FOUND";


    pathElement.dataset.imagePath =
        imagePath || "";
}


/* =========================================================
   DISPLAY PHOTO STATUS

   Uses the existing screenshot image area.
========================================================= */

function displayPhotoStatus(card, status) {

    const imageContainer =
        card.querySelector(IMAGE_CONTAINER_SELECTOR);

    if (!imageContainer) {
        return;
    }


    let statusElement =
        imageContainer.querySelector(
            ".screenshot-image-status"
        );


    if (!statusElement) {

        statusElement =
            document.createElement("div");

        statusElement.className =
            "screenshot-image-status";

        imageContainer.appendChild(statusElement);
    }


    statusElement.textContent = status;

    statusElement.dataset.status = status;
}


/* =========================================================
   SET ACTUAL IMAGE SOURCE

   01. Display the original relative path.
   02. Resolve the image URL from this JS file.
   03. Set the existing IMG src.
   04. Keep the relative path visible if loading fails.
========================================================= */

function setScreenshotImage(card, relativeImagePath) {

    const image =
        getImageElement(card);

    if (!image) {

        console.error(
            "[GameImageCardLoader] Existing .screenshot-image element was not found.",
            card
        );

        return false;
    }


    /*
       ALWAYS DISPLAY THE RELATIVE PATH FIRST.

       This is the path produced by your original system.
    */

    displayImagePath(
        card,
        relativeImagePath
    );


    if (!relativeImagePath) {

        image.removeAttribute("src");

        image.alt = "CANNOT FIND PHOTO";

        image.dataset.imagePathStatus = "missing";

        displayPhotoStatus(
            card,
            "CANNOT FIND PHOTO"
        );

        return false;
    }


    /*
       RESOLVE FROM THIS JAVASCRIPT FILE.

       Do not assign the relative path directly to img.src,
       because that would resolve against the HTML page.
    */

    const absoluteImageURL =
        resolveImagePathFromScript(relativeImagePath);


    if (!absoluteImageURL) {

        image.removeAttribute("src");

        image.dataset.imagePathStatus = "failed";

        displayPhotoStatus(
            card,
            "CANNOT FIND PHOTO"
        );

        return false;
    }


    image.dataset.imagePath =
        relativeImagePath;

    image.dataset.imageURL =
        absoluteImageURL;

    image.dataset.imagePathStatus =
        "loading";

    image.alt =
        "Game screenshot";


    displayPhotoStatus(
        card,
        "LOADING PHOTO..."
    );


    /* HANDLE SUCCESSFUL IMAGE LOAD. */

    image.onload = () => {

        image.dataset.imagePathStatus =
            "loaded";

        displayPhotoStatus(
            card,
            "PHOTO FOUND"
        );

        console.log(
            "[GameImageCardLoader] Screenshot loaded:",
            absoluteImageURL
        );
    };


    /* HANDLE FAILED IMAGE LOAD. */

    image.onerror = () => {

        image.dataset.imagePathStatus =
            "failed";

        displayPhotoStatus(
            card,
            "CANNOT FIND PHOTO"
        );

        /*
           Keep the original relative path visible.
        */

        displayImagePath(
            card,
            relativeImagePath
        );

        console.error(
            "[GameImageCardLoader] CANNOT FIND PHOTO:",
            absoluteImageURL
        );
    };


    /*
       SET THE IMAGE SOURCE.

       This URL was resolved from SCRIPT_URL.
    */

    image.src =
        absoluteImageURL;

    return true;
}


/* =========================================================
   GET ORIGINAL SCREENSHOT ENTRY

   Each card uses its own screenshot index.

   Card 1 -> screenshots[0]
   Card 2 -> screenshots[1]
   Card 3 -> screenshots[2]

   If the slot creator already supplied an original entry,
   use that exact entry instead.
========================================================= */

function getScreenshotEntry(slot, projectJSON) {

    const storedInformation =
        slot?._projectImageInformation;


    if (
        storedInformation &&
        storedInformation.originalEntry !== undefined
    ) {

        return storedInformation.originalEntry;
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

        console.error(
            "[GameImageCardLoader] Screenshot entry not found for this card:",
            {
                imageIndex,
                slot
            }
        );

        return null;
    }


    return screenshots[imageIndex];
}


/* =========================================================
   INSERT CARD INTO SLOT

   Each card:
   - Uses its own slot.
   - Gets its own project folder.
   - Gets its own screenshot index.
   - Gets its own original JSON image path.
========================================================= */

function insertCard(slot, projectJSON) {

    if (!slot) {
        return false;
    }

    if (!projectJSON) {
        return false;
    }


    /* FIND OR CREATE CARD. */

    let card =
        slot.querySelector(CARD_SELECTOR);


    if (!card) {

        card =
            createCardElement();

        if (!card) {

            console.error(
                "[GameImageCardLoader] Could not create screenshot card."
            );

            return false;
        }

        slot.appendChild(card);
    }


    /* GET GAME TITLE. */

    const gameTitle =
        getGameTitle(projectJSON);


    const titleElement =
        card.querySelector(
            "[data-screenshot-title], .screenshot-title"
        );


    if (titleElement) {

        titleElement.textContent =
            gameTitle;
    }


    /* GET THIS CARD'S ORIGINAL JSON SCREENSHOT ENTRY. */

    const screenshotEntry =
        getScreenshotEntry(
            slot,
            projectJSON
        );


    const originalImagePath =
        getImagePath(screenshotEntry);


    /*
       GET THIS CARD'S PROJECT FOLDER.

       Do not share the folder value between cards.
    */

    const projectFolder =
        getProjectFolderName(slot);


    /*
       BUILD THIS CARD'S RELATIVE IMAGE PATH.

       The original per-slot path system is preserved.
    */

    const finalImagePath =
        buildImagePath(
            slot,
            originalImagePath
        );


    /*
       LOAD THIS CARD'S IMAGE.

       setScreenshotImage resolves the relative path
       from game-image-card-loader.js.
    */

    setScreenshotImage(
        card,
        finalImagePath
    );


    /* UPDATE SLOT STATE. */

    slot.dataset.cardLoaded = "true";

    slot.dataset.slotEmpty = "false";


    /* DEBUG INFORMATION. */

    console.log(
        "[GameImageCardLoader] Screenshot card processed:",
        {
            cardIndex: slot.dataset.imageIndex,
            projectFolder: projectFolder,
            originalImagePath: originalImagePath,
            relativeImagePath: finalImagePath,
            resolvedImageURL: resolveImagePathFromScript(finalImagePath)
        }
    );


    return true;
}


/* =========================================================
   FIND ALL SCREENSHOT SLOTS
========================================================= */

function getScreenshotSlots() {

    return Array.from(
        document.querySelectorAll(SLOT_SELECTOR)
    );
}


/* =========================================================
   LOAD ALL SCREENSHOT CARDS
========================================================= */

async function loadCards() {

    try {

        await loadCardHTML();


        const projectJSON =
            await waitForProjectInformation();


        const slots =
            getScreenshotSlots();


        if (slots.length === 0) {

            console.warn(
                "[GameImageCardLoader] No screenshot slots found."
            );

            return;
        }


        if (!projectJSON) {

            console.error(
                "[GameImageCardLoader] Project JSON could not be found. Waiting for project information."
            );

            /*
               Do not mark slots as loaded without JSON.
               The observer or a later event can retry.
            */

            return;
        }


        let insertedCount = 0;


        for (const slot of slots) {

            if (
                insertCard(
                    slot,
                    projectJSON
                )
            ) {

                insertedCount++;
            }
        }


        console.log(
            "[GameImageCardLoader] Finished:",
            insertedCount,
            "of",
            slots.length,
            "screenshot cards."
        );


    } catch (error) {

        console.error(
            "[GameImageCardLoader] Loading failed:",
            error
        );
    }
}


/* =========================================================
   HANDLE NEW SLOTS
========================================================= */

async function handleNewSlots() {

    const projectJSON =
        getProjectJSON();


    if (!projectJSON) {
        return;
    }


    if (!cardHTMLLoaded) {

        try {

            await loadCardHTML();

        } catch (error) {

            return;
        }
    }


    for (const slot of getScreenshotSlots()) {

        if (
            slot.dataset.cardLoaded === "true" &&
            slot.querySelector(CARD_SELECTOR)
        ) {

            continue;
        }


        insertCard(
            slot,
            projectJSON
        );
    }
}


/* =========================================================
   WATCH FOR NEW SLOTS
========================================================= */

function startMutationObserver() {

    if (mutationObserver) {
        return;
    }


    mutationObserver =
        new MutationObserver(() => {

            const needsCards =
                getScreenshotSlots().some(slot => {

                    return (
                        slot.dataset.cardLoaded !== "true" ||
                        !slot.querySelector(CARD_SELECTOR)
                    );
                });


            if (needsCards) {

                handleNewSlots();
            }
        });


    mutationObserver.observe(
        document.body,
        {
            childList: true,
            subtree: true
        }
    );
}


/* =========================================================
   SLOT CREATOR EVENTS
========================================================= */

document.addEventListener(
    "projectImageSlotsCreated",
    loadCards
);


window.addEventListener(
    "projectImageSlotsCreated",
    loadCards
);


/* =========================================================
   PUBLIC API
========================================================= */

window.GameImageCardLoader = {

    load: loadCards,

    reload: async function () {

        getScreenshotSlots().forEach(slot => {

            delete slot.dataset.cardLoaded;
        });

        await loadCards();
    },

    getSlots: getScreenshotSlots,

    getProjectJSON: getProjectJSON,

    getProjectFolderName: getProjectFolderName,

    buildImagePath: buildImagePath,

    resolveImagePathFromScript: resolveImagePathFromScript,

    setScreenshotImage: setScreenshotImage,

    displayImagePath: displayImagePath,

    displayPhotoStatus: displayPhotoStatus,

    getScriptURL: function () {
        return SCRIPT_URL.href;
    },

    getCardHTMLURL: function () {
        return CARD_HTML_URL;
    }
};


/* =========================================================
   INITIALIZE
========================================================= */

function initialize() {

    console.log(
        "[GameImageCardLoader] Initializing."
    );

    console.log(
        "[GameImageCardLoader] Script location:",
        SCRIPT_URL.href
    );

    console.log(
        "[GameImageCardLoader] Card HTML location:",
        CARD_HTML_URL
    );

    startMutationObserver();

    loadCards();
}


if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initialize,
        {
            once: true
        }
    );

} else {

    initialize();
}
