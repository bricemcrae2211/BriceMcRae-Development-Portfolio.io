
"use strict";

/* =========================================================
   GAME IMAGE CARD LOADER

   PURPOSE:
   01. Load game-image-card.html.
   02. Find every screenshot slot.
   03. Create one card for every slot.
   04. Insert the card into its existing slot.
   05. Display the game title.
   06. Wait for the screenshot image loader to process images.

   DOES NOT:
   - Read screenshot image paths.
   - Build image paths.
   - Load images.
   - Change the JSON.
========================================================= */


/* =========================================================
   CONFIGURATION
========================================================= */

const SLOT_SELECTOR =
    '.project-image-slot[data-image-slot="true"]';

const CARD_SELECTOR =
    ".screenshot-card";


/* =========================================================
   SCRIPT LOCATION
========================================================= */

const CARD_LOADER_SCRIPT =
    document.currentScript;

const CARD_LOADER_URL =
    CARD_LOADER_SCRIPT?.src
        ? new URL(CARD_LOADER_SCRIPT.src)
        : new URL(window.location.href);


/* =========================================================
   CARD HTML LOCATION
========================================================= */

const CARD_HTML_URL = new URL(
    "../01-Html's/Htmls/game-page/game-image-card.html",
    CARD_LOADER_URL
).href;


/* =========================================================
   STATE
========================================================= */

let cardDocument = null;

let cardHTMLLoaded = false;

let cardHTMLLoadingPromise = null;

let cardObserver = null;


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

            if (project) return project;
        }

    } catch (error) {

        console.warn(
            "[GameImageCardLoader] ProjectImageSlotCreator:",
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
            "[GameImageCardLoader] ProjectInformationLoader:",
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

    if (!projectJSON) {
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
   LOAD CARD HTML
========================================================= */

async function loadCardHTML() {

    if (cardHTMLLoaded && cardDocument) {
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


            const html = await response.text();

            const parser = new DOMParser();

            const parsedDocument =
                parser.parseFromString(html, "text/html");


            if (!parsedDocument.querySelector(CARD_SELECTOR)) {

                throw new Error(
                    ".screenshot-card was not found in game-image-card.html."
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


            cardDocument = parsedDocument;

            cardHTMLLoaded = true;

            console.log(
                "[GameImageCardLoader] Card HTML loaded:",
                CARD_HTML_URL
            );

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
   FIND SCREENSHOT SLOTS
========================================================= */

function getScreenshotSlots() {

    return Array.from(
        document.querySelectorAll(SLOT_SELECTOR)
    );
}


/* =========================================================
   INSERT CARD INTO SLOT
========================================================= */

function insertCard(slot, projectJSON) {

    if (!slot || !projectJSON) {
        return false;
    }


    /* DO NOT INSERT A SECOND CARD. */

    let card =
        slot.querySelector(CARD_SELECTOR);


    if (!card) {

        card = createCardElement();

        if (!card) {
            return false;
        }

        slot.appendChild(card);
    }


    /* SET GAME TITLE. */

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


    /* MARK CARD AS CREATED. */

    slot.dataset.cardLoaded = "true";

    slot.dataset.slotEmpty = "false";


    console.log(
        "[GameImageCardLoader] Card inserted:",
        {
            imageIndex: slot.dataset.imageIndex,
            card: card,
            slot: slot
        }
    );


    return true;
}


/* =========================================================
   LOAD ALL CARDS
========================================================= */

async function loadCards() {

    try {

        await loadCardHTML();

        const projectJSON =
            await waitForProjectInformation();

        if (!projectJSON) {

            console.error(
                "[GameImageCardLoader] Project JSON not found."
            );

            return;
        }


        const slots =
            getScreenshotSlots();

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
            "cards."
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

    const slots = getScreenshotSlots();

    const needsCards = slots.some(slot => {

        return (
            slot.dataset.cardLoaded !== "true" ||
            !slot.querySelector(CARD_SELECTOR)
        );
    });


    if (!needsCards) {
        return;
    }


    try {

        await loadCardHTML();

        const projectJSON =
            getProjectJSON();

        if (!projectJSON) {
            return;
        }


        for (const slot of slots) {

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

    } catch (error) {

        console.error(
            "[GameImageCardLoader] New slot processing failed:",
            error
        );
    }
}


/* =========================================================
   WATCH FOR NEW SLOTS
========================================================= */

function startMutationObserver() {

    if (cardObserver) {
        return;
    }


    cardObserver = new MutationObserver(() => {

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


    cardObserver.observe(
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

    getCardHTMLURL: function () {
        return CARD_HTML_URL;
    },

    getScriptURL: function () {
        return CARD_LOADER_URL.href;
    }
};


/* =========================================================
   INITIALIZE
========================================================= */

function initializeGameImageCardLoader() {

    console.log(
        "[GameImageCardLoader] Initializing."
    );

    console.log(
        "[GameImageCardLoader] Script:",
        CARD_LOADER_URL.href
    );

    console.log(
        "[GameImageCardLoader] Card HTML:",
        CARD_HTML_URL
    );


    startMutationObserver();

    loadCards();
}


if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeGameImageCardLoader,
        {
            once: true
        }
    );

} else {

    initializeGameImageCardLoader();
}
