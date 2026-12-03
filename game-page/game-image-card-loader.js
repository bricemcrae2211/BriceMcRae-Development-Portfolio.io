
"use strict";

/* =========================================================
   GAME IMAGE CARD HTML LOADER

   ONLY RESPONSIBILITY:
   01. Load game-image-card.html.
   02. Find every generated image slot.
   03. Clone the screenshot card into each slot.
   04. Do not load images.
   05. Do not load descriptions.
   06. Do not access GitHub.
========================================================= */

(function () {

    const SETTINGS = {

        CARD_HTML:
            "/BriceMcRae-Development-Portfolio/01-Html's/Htmls/game-page/game-image-card.html",

        SLOT_SELECTOR:
            '.project-image-slot[data-image-slot="true"]',

        CARD_SELECTOR:
            ".screenshot-card"

    };

    let cardTemplate = null;
    let loadingPromise = null;
    let loadingCards = false;

    /* =====================================================
       01. LOAD CARD HTML
    ===================================================== */

    async function loadCardHTML() {

        if (cardTemplate) {
            return cardTemplate;
        }

        if (loadingPromise) {
            return loadingPromise;
        }

        loadingPromise = (async function () {

            const response = await fetch(SETTINGS.CARD_HTML, {
                cache: "no-cache"
            });

            if (!response.ok) {

                throw new Error(
                    "Could not load game-image-card.html. HTTP " +
                    response.status +
                    ". URL: " +
                    SETTINGS.CARD_HTML
                );
            }

            const html = await response.text();

            const parsed = new DOMParser().parseFromString(
                html,
                "text/html"
            );

            /* Copy card styles into the current document. */

            parsed.querySelectorAll("style").forEach(
                function (source, index) {

                    const id = "game-image-card-style-" + index;

                    if (document.getElementById(id)) {
                        return;
                    }

                    const style = document.createElement("style");

                    style.id = id;

                    style.textContent = source.textContent;

                    document.head.appendChild(style);
                }
            );

            /* Find the actual card template. */

            cardTemplate = parsed.querySelector(
                SETTINGS.CARD_SELECTOR
            );

            if (!cardTemplate) {

                throw new Error(
                    "game-image-card.html does not contain " +
                    SETTINGS.CARD_SELECTOR
                );
            }

            return cardTemplate;

        })();

        try {

            return await loadingPromise;

        } finally {

            loadingPromise = null;
        }
    }

    /* =====================================================
       02. INSERT CARD INTO ONE SLOT
    ===================================================== */

    function insertCard(slot, template) {

        if (!slot || !template) {
            return false;
        }

        /* Do not insert duplicate cards. */

        if (slot.querySelector(SETTINGS.CARD_SELECTOR)) {

            slot.dataset.cardLoaded = "true";

            return false;
        }

        /* Clone the card HTML. */

        const card = template.cloneNode(true);

        /* Insert the card without changing its contents. */

        slot.appendChild(card);

        slot.dataset.cardLoaded = "true";

        slot.dataset.slotEmpty = "false";

        return true;
    }

    /* =====================================================
       03. LOAD CARDS INTO ALL SLOTS
    ===================================================== */

    async function loadCards() {

        if (loadingCards) {
            return;
        }

        loadingCards = true;

        try {

            const slots = Array.from(
                document.querySelectorAll(
                    SETTINGS.SLOT_SELECTOR
                )
            );

            if (slots.length === 0) {

                return;
            }

            const template = await loadCardHTML();

            let inserted = 0;

            slots.forEach(function (slot) {

                if (insertCard(slot, template)) {
                    inserted++;
                }

            });

            console.log(
                "[Card Loader] Total slots:",
                slots.length
            );

            console.log(
                "[Card Loader] Cards inserted:",
                inserted
            );

            document.dispatchEvent(
                new CustomEvent("projectImageCardsCreated", {

                    detail: {

                        total: slots.length,

                        inserted: inserted

                    }

                })
            );

        } catch (error) {

            console.error(
                "[Card Loader] Failed:",
                error
            );

        } finally {

            loadingCards = false;
        }
    }

    /* =====================================================
       04. WATCH FOR NEW SLOTS
    ===================================================== */

    function startObserver() {

        const observer = new MutationObserver(
            function (mutations) {

                const hasNewSlot = mutations.some(
                    function (mutation) {

                        return Array.from(
                            mutation.addedNodes
                        ).some(function (node) {

                            if (node.nodeType !== 1) {
                                return false;
                            }

                            return (
                                node.matches(
                                    SETTINGS.SLOT_SELECTOR
                                ) ||
                                node.querySelector(
                                    SETTINGS.SLOT_SELECTOR
                                )
                            );

                        });

                    }
                );

                if (hasNewSlot) {
                    loadCards();
                }

            }
        );

        observer.observe(document.body, {

            childList: true,

            subtree: true

        });
    }

    /* =====================================================
       05. PUBLIC API
    ===================================================== */

    window.GameImageCardLoader = {

        load: loadCards,

        getTemplate: function () {
            return cardTemplate;
        }

    };

    /* =====================================================
       06. START
    ===================================================== */

    function start() {

        startObserver();

        loadCards();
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
