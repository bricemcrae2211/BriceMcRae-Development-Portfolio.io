
"use strict";

window.ProjectSlotLoader = (() => {

    /* =========================================
       LOCATE THIS SCRIPT
    ========================================= */

    const loaderScript = document.currentScript;

    if (!loaderScript || !loaderScript.src) {
        throw new Error(
            "ProjectSlotLoader could not locate its own script URL."
        );
    }

    const SCRIPT_URL = new URL(loaderScript.src);

    /* =========================================
       PROJECT SLOT TEMPLATE URL
    ========================================= */

    const SLOT_HTML_URL = new URL(
        "../../Htmls/projects/project-slots.html",
        SCRIPT_URL
    ).href;

    let templatePromise = null;

    /* =========================================
       SLOT LAYOUT SETTINGS
    ========================================= */

    const DEBUG_INITIAL_HEIGHT = 100;
    const DEBUG_MAX_HEIGHT = 500;

    /* =========================================
       LOAD PROJECT SLOT TEMPLATE
    ========================================= */

    async function loadTemplate() {

        if (!templatePromise) {

            templatePromise = fetch(SLOT_HTML_URL, {
                cache: "no-cache"
            })
                .then(response => {

                    if (!response.ok) {
                        throw new Error(
                            `Failed to load project slots: ${response.status} (${SLOT_HTML_URL})`
                        );
                    }

                    return response.text();

                })
                .then(html => {

                    const parser = new DOMParser();

                    const parsed = parser.parseFromString(
                        html,
                        "text/html"
                    );

                    const group = parsed.querySelector(
                        ".projectGroup"
                    );

                    if (!group) {
                        throw new Error(
                            "projectGroup not found in project-slots.html."
                        );
                    }

                    const cardSlot = group.querySelector(
                        "[data-project-card-slot]"
                    );

                    const debugSlot = group.querySelector(
                        "[data-project-debug-slot]"
                    );

                    if (!cardSlot || !debugSlot) {
                        throw new Error(
                            "The project slot template must contain both the card slot and debug slot."
                        );
                    }

                    return group;

                })
                .catch(error => {

                    templatePromise = null;

                    throw error;

                });

        }

        return templatePromise;

    }

    /* =========================================
       RESET SLOT ELEMENT
    ========================================= */

    function resetSlotElement(element) {

        element.removeAttribute("src");
        element.removeAttribute("srcdoc");

        element.removeAttribute("data-loaded");
        element.removeAttribute("data-card-loaded");
        element.removeAttribute("data-debug-loaded");

        element.style.removeProperty("display");
        element.style.removeProperty("visibility");

        element.style.boxSizing = "border-box";
        element.style.width = "100%";
        element.style.maxWidth = "100%";

        element.style.margin = "0";
        element.style.padding = "0";

    }

    /* =========================================
       CONFIGURE PROJECT GROUP
    ========================================= */

    function configureProjectGroup(
        group,
        cardSlot,
        debugSlot
    ) {

        /* The card and debug slot stay together. */

        group.style.display = "flex";
        group.style.flexDirection = "column";
        group.style.alignItems = "stretch";

        group.style.width = "100%";
        group.style.minWidth = "0";
        group.style.height = "auto";

        group.style.margin = "0";
        group.style.padding = "0";

        group.style.gap = "0";

        group.style.boxSizing = "border-box";

        /* Card slot. */

        cardSlot.style.display = "block";
        cardSlot.style.width = "100%";
        cardSlot.style.maxWidth = "100%";

        cardSlot.style.height = "100px";

        cardSlot.style.margin = "0";
        cardSlot.style.padding = "0";

        cardSlot.style.border = "0";

        cardSlot.style.boxSizing = "border-box";

        /* Debug slot. */

        debugSlot.style.display = "block";
        debugSlot.style.width = "100%";
        debugSlot.style.maxWidth = "100%";

        debugSlot.style.height =
            `${DEBUG_INITIAL_HEIGHT}px`;

        debugSlot.style.maxHeight =
            `${DEBUG_MAX_HEIGHT}px`;

        debugSlot.style.margin = "0";
        debugSlot.style.padding = "0";

        debugSlot.style.border = "0";

        debugSlot.style.overflow = "auto";

        debugSlot.style.boxSizing = "border-box";

        /* Prevent iframe baseline spacing. */

        if (cardSlot.tagName === "IFRAME") {
            cardSlot.style.verticalAlign = "top";
        }

        if (debugSlot.tagName === "IFRAME") {
            debugSlot.style.verticalAlign = "top";
            debugSlot.setAttribute("scrolling", "yes");
        }

    }

    /* =========================================
       CREATE PROJECT GROUP
    ========================================= */

    async function createProjectGroup() {

        const template = await loadTemplate();

        const group = template.cloneNode(true);

        const cardSlot = group.querySelector(
            "[data-project-card-slot]"
        );

        const debugSlot = group.querySelector(
            "[data-project-debug-slot]"
        );

        if (!cardSlot || !debugSlot) {
            throw new Error(
                "Card slot or debug slot is missing from the cloned template."
            );
        }

        /* Reset both cloned slots. */

        resetSlotElement(cardSlot);
        resetSlotElement(debugSlot);

        /* Configure the complete group. */

        configureProjectGroup(
            group,
            cardSlot,
            debugSlot
        );

        return {
            group,
            cardSlot,
            debugSlot
        };

    }

    /* =========================================
       PUBLIC API
    ========================================= */

    return {

        createProjectGroup,

        loadTemplate,

        getTemplateURL() {
            return SLOT_HTML_URL;
        },

        getDebugMaxHeight() {
            return DEBUG_MAX_HEIGHT;
        },

        getDebugInitialHeight() {
            return DEBUG_INITIAL_HEIGHT;
        }

    };

})();
