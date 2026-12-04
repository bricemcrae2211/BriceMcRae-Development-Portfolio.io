
"use strict";

/* =========================================================
   GAME IMAGE CARD LOADER

   PURPOSE:
   01. Load game-image-card.html.
   02. Find screenshot slots.
   03. Clone the HTML card.
   04. Insert one card into each slot.

   DOES NOT:
   - Read JSON.
   - Read image paths.
   - Load images.
   - Modify screenshot information.
========================================================= */


/* =========================================================
   CONFIGURATION
========================================================= */

const SLOT_SELECTOR =
    '.project-image-slot[data-image-slot="true"]';

const CARD_SELECTOR =
    ".screenshot-card";


/* =========================================================
   FILE LOCATIONS
========================================================= */

const SCRIPT_URL = new URL(
    document.currentScript.src,
    window.location.href
);

const CARD_HTML_URL = new URL(
    "../01-Html's/Htmls/game-page/game-image-card.html",
    SCRIPT_URL
).href;


/* =========================================================
   STATE
========================================================= */

let cardTemplate = null;
let cardLoadingPromise = null;


/* =========================================================
   LOAD HTML CARD
========================================================= */

async function loadCardHTML() {

    if (cardTemplate) {
        return cardTemplate;
    }

    if (cardLoadingPromise) {
        return cardLoadingPromise;
    }

    cardLoadingPromise = (async () => {

        const response = await fetch(
            CARD_HTML_URL,
            {
                method: "GET",
                cache: "no-cache"
            }
        );

        if (!response.ok) {
            throw new Error(
                "Failed to load game-image-card.html: HTTP " +
                response.status
            );
        }

        const html = await response.text();

        const parser = new DOMParser();

        const parsedDocument = parser.parseFromString(
            html,
            "text/html"
        );

        const template = parsedDocument.querySelector(
            CARD_SELECTOR
        );

        if (!template) {
            throw new Error(
                ".screenshot-card was not found in game-image-card.html."
            );
        }

        /* Load the template's linked stylesheets. */

        for (const link of parsedDocument.querySelectorAll(
            'link[rel="stylesheet"]'
        )) {

            const stylesheetURL = new URL(
                link.getAttribute("href"),
                CARD_HTML_URL
            ).href;

            const alreadyLoaded = Array.from(
                document.querySelectorAll(
                    'link[rel="stylesheet"]'
                )
            ).some(existing => existing.href === stylesheetURL);

            if (!alreadyLoaded) {

                const stylesheet = document.createElement("link");

                stylesheet.rel = "stylesheet";
                stylesheet.href = stylesheetURL;

                document.head.appendChild(stylesheet);
            }
        }

        /* Copy embedded styles. */

        for (const style of parsedDocument.querySelectorAll("style")) {

            const newStyle = document.createElement("style");

            newStyle.textContent = style.textContent;

            document.head.appendChild(newStyle);
        }

        cardTemplate = template;

        console.log(
            "[GameImageCardLoader] HTML card loaded:",
            CARD_HTML_URL
        );

        return cardTemplate;

    })();

    try {
        return await cardLoadingPromise;
    } finally {
        cardLoadingPromise = null;
    }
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

function insertCard(slot) {

    if (!slot) {
        return false;
    }

    /* Do not insert a duplicate card. */

    if (slot.querySelector(CARD_SELECTOR)) {

        slot.dataset.cardLoaded = "true";

        return false;
    }

    /* Clone the HTML card. */

    const card = cardTemplate.cloneNode(true);

    /* Insert the card into its existing slot. */

    slot.appendChild(card);

    /* Mark the slot as filled. */

    slot.dataset.cardLoaded = "true";
    slot.dataset.slotEmpty = "false";

    console.log(
        "[GameImageCardLoader] Card inserted:",
        slot
    );

    return true;
}


/* =========================================================
   LOAD CARDS INTO ALL SLOTS
========================================================= */

async function loadCards() {

    try {

        await loadCardHTML();

        const slots = getScreenshotSlots();

        let insertedCount = 0;

        for (const slot of slots) {

            if (insertCard(slot)) {
                insertedCount++;
            }
        }

        console.log(
            "[GameImageCardLoader] Finished:",
            insertedCount,
            "cards inserted into",
            slots.length,
            "slots."
        );

    } catch (error) {

        console.error(
            "[GameImageCardLoader] Failed:",
            error
        );
    }
}


/* =========================================================
   WATCH FOR NEW SCREENSHOT SLOTS
========================================================= */

let slotObserver = null;

function startObserver() {

    if (slotObserver || !document.body) {
        return;
    }

    slotObserver = new MutationObserver(() => {

        const needsCards = getScreenshotSlots().some(slot => {

            return !slot.querySelector(CARD_SELECTOR);

        });

        if (needsCards) {
            loadCards();
        }
    });

    slotObserver.observe(
        document.body,
        {
            childList: true,
            subtree: true
        }
    );
}


/* =========================================================
   SLOT CREATOR EVENT
========================================================= */

document.addEventListener(
    "projectImageSlotsCreated",
    loadCards
);


/* =========================================================
   PUBLIC API
========================================================= */

window.GameImageCardLoader = {

    load: loadCards,

    getSlots: getScreenshotSlots,

    getCardHTMLURL: function () {
        return CARD_HTML_URL;
    }

};


/* =========================================================
   INITIALIZE
========================================================= */

function initialize() {

    startObserver();

    loadCards();

}

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initialize,
        { once: true }
    );

} else {

    initialize();
}
