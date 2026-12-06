
"use strict";

/* =========================================================
   PROJECT DEBUG CARD LOADER

   PURPOSE:
   01. Find every existing project card.
   02. Load project-debug-area.html.
   03. Insert one debug area underneath each project card.
   04. Prevent duplicate debug areas.
   05. Watch for newly created project cards.

   DOES NOT:
   - Load project cards.
   - Load project JSON.
   - Modify project-loader.js.
   - Rebuild existing project cards.
========================================================= */

(() => {

    const CONFIG = {

        CARD_CONTAINER_ID: "projectCardsContainer",

        DEBUG_TEMPLATE_PATH:
            "../../project-card/project-debug-area.html",

        DEBUG_BUTTON_SELECTOR:
            "[data-project-debug-button]",

        DEBUG_AREA_SELECTOR:
            "[data-project-debug-area]",

        CARD_SELECTOR:
            "[data-project-card]",

        DEBUG_WRAPPER_ATTRIBUTE:
            "data-project-debug-loaded"

    };

    let debugTemplate = null;

    let templateLoading = false;

    let observer = null;

    const pendingCards = new WeakSet();

    /* =========================================
       FIND PROJECT CARD CONTAINER
    ========================================= */

    function getProjectContainer() {

        return document.getElementById(
            CONFIG.CARD_CONTAINER_ID
        );

    }

    /* =========================================
       FIND EXISTING PROJECT CARDS
    ========================================= */

    function getProjectCards() {

        const container = getProjectContainer();

        if (!container) {
            return [];
        }

        return Array.from(
            container.querySelectorAll(
                CONFIG.CARD_SELECTOR
            )
        );

    }

    /* =========================================
       FIND CARD INSERTION LOCATION
    ========================================= */

    function getCardInsertionPoint(card) {

        if (!card || !card.parentElement) {
            return null;
        }

        return card;

    }

    /* =========================================
       LOAD DEBUG TEMPLATE
    ========================================= */

    async function loadDebugTemplate() {

        if (debugTemplate) {
            return debugTemplate;
        }

        if (templateLoading) {

            while (templateLoading) {

                await new Promise(resolve => {
                    requestAnimationFrame(resolve);
                });

            }

            return debugTemplate;

        }

        templateLoading = true;

        try {

            const response = await fetch(
                CONFIG.DEBUG_TEMPLATE_PATH,
                {
                    cache: "no-store"
                }
            );

            if (!response.ok) {

                throw new Error(
                    `Debug template failed: HTTP ${response.status}`
                );

            }

            debugTemplate = await response.text();

            if (!debugTemplate.trim()) {

                throw new Error(
                    "Debug template is empty."
                );

            }

            console.info(
                "[PROJECT DEBUG CARD LOADER] Template loaded."
            );

            return debugTemplate;

        } catch (error) {

            console.error(
                "[PROJECT DEBUG CARD LOADER]",
                error
            );

            return null;

        } finally {

            templateLoading = false;

        }

    }

    /* =========================================
       INSERT DEBUG AREA UNDER ONE CARD
    ========================================= */

    async function loadDebugArea(card) {

        if (!card || !card.isConnected) {
            return;
        }

        if (
            card.hasAttribute(
                CONFIG.DEBUG_WRAPPER_ATTRIBUTE
            )
        ) {
            return;
        }

        if (
            card.querySelector(
                CONFIG.DEBUG_AREA_SELECTOR
            )
        ) {
            card.setAttribute(
                CONFIG.DEBUG_WRAPPER_ATTRIBUTE,
                "true"
            );

            return;
        }

        if (pendingCards.has(card)) {
            return;
        }

        pendingCards.add(card);

        try {

            const template = await loadDebugTemplate();

            if (!template || !card.isConnected) {
                return;
            }

            if (
                card.hasAttribute(
                    CONFIG.DEBUG_WRAPPER_ATTRIBUTE
                )
            ) {
                return;
            }

            const insertionPoint =
                getCardInsertionPoint(card);

            if (!insertionPoint) {
                return;
            }

            const templateElement =
                document.createElement("template");

            templateElement.innerHTML = template;

            const fragment =
                templateElement.content.cloneNode(true);

            const debugButton = fragment.querySelector(
                CONFIG.DEBUG_BUTTON_SELECTOR
            );

            const debugArea = fragment.querySelector(
                CONFIG.DEBUG_AREA_SELECTOR
            );

            if (!debugButton || !debugArea) {

                console.error(
                    "[PROJECT DEBUG CARD LOADER] " +
                    "Template is missing its debug button or area."
                );

                return;

            }

            /* Each card starts with its own hidden debug area. */

            debugArea.hidden = true;

            debugButton.setAttribute(
                "aria-expanded",
                "false"
            );

            /* Insert immediately after this card. */

            insertionPoint.after(fragment);

            card.setAttribute(
                CONFIG.DEBUG_WRAPPER_ATTRIBUTE,
                "true"
            );

            console.info(
                "[PROJECT DEBUG CARD LOADER] " +
                "Debug area inserted.",
                card
            );

        } finally {

            pendingCards.delete(card);

        }

    }

    /* =========================================
       LOAD ALL EXISTING PROJECT DEBUG AREAS
    ========================================= */

    async function loadAllDebugAreas() {

        const cards = getProjectCards();

        if (!cards.length) {
            return;
        }

        await Promise.all(
            cards.map(card => loadDebugArea(card))
        );

        console.info(
            "[PROJECT DEBUG CARD LOADER] " +
            `${cards.length} project cards checked.`
        );

    }

    /* =========================================
       WATCH FOR NEW PROJECT CARDS
    ========================================= */

    function observeProjectCards() {

        const container = getProjectContainer();

        if (!container) {

            console.error(
                "[PROJECT DEBUG CARD LOADER] " +
                "projectCardsContainer was not found."
            );

            return;

        }

        if (observer) {
            observer.disconnect();
        }

        observer = new MutationObserver(() => {

            loadAllDebugAreas();

        });

        observer.observe(
            container,
            {
                childList: true,
                subtree: true
            }
        );

    }

    /* =========================================
       INITIALIZE
    ========================================= */

    async function initialize() {

        console.info(
            "[PROJECT DEBUG CARD LOADER] Initializing..."
        );

        const container = getProjectContainer();

        if (!container) {

            console.error(
                "[PROJECT DEBUG CARD LOADER] " +
                "Project container does not exist."
            );

            return;

        }

        observeProjectCards();

        await loadAllDebugAreas();

        console.info(
            "[PROJECT DEBUG CARD LOADER] Initialization complete."
        );

    }

    /* =========================================
       PUBLIC API
    ========================================= */

    window.ProjectDebugCardLoader = {

        loadAll: loadAllDebugAreas,

        loadCard: loadDebugArea,

        reload: async function () {

            debugTemplate = null;

            await loadAllDebugAreas();

        }

    };

    /* =========================================
       START
    ========================================= */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            { once: true }
        );

    } else {

        initialize();

    }

})();
