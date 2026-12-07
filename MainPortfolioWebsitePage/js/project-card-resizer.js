
"use strict";

(() => {

    /* =========================================
       ELEMENT REFERENCES
    ========================================= */

    const root = document.getElementById("cardContentRoot");
    const card = document.getElementById("projectCard");


    /* =========================================
       SETTINGS
    ========================================= */

    const SLOT_IFRAME_EXTRA_HEIGHT = 10;


    /* =========================================
       RESIZE SYSTEM
    ========================================= */

    let resizeObserver = null;
    let mutationObserver = null;

    let resizeFrame = null;
    let lastHeight = -1;
    let measuring = false;


    /* =========================================
       GET CARD HEIGHT

       Measures the existing card.
       Does not modify the card.
    ========================================= */

    function getCardHeight() {

        if (!root || !card) return 0;

        const cardRect = card.getBoundingClientRect();
        const rootRect = root.getBoundingClientRect();

        const height = Math.max(
            cardRect.height,
            card.offsetHeight,
            card.scrollHeight,
            rootRect.height,
            root.offsetHeight,
            root.scrollHeight
        );

        if (
            !Number.isFinite(height) ||
            height <= 0
        ) {
            return 0;
        }

        return Math.ceil(height);
    }


    /* =========================================
       UPDATE FRAME HEIGHT

       Adds 100px to the containing iframe.
       Does not change the card itself.
    ========================================= */

    function updateFrameHeight() {

        resizeFrame = null;

        if (measuring) return;

        measuring = true;

        try {

            const frame = window.frameElement;
            const height = getCardHeight();

            if (!height) return;

            const adjustedHeight =
                height + SLOT_IFRAME_EXTRA_HEIGHT;

            if (adjustedHeight === lastHeight) return;

            lastHeight = adjustedHeight;


            /* =================================
               RESIZE CONTAINING SLOT IFRAME
            ================================= */

            if (frame) {

                frame.style.setProperty(
                    "display",
                    "block",
                    "important"
                );

                frame.style.setProperty(
                    "width",
                    "100%",
                    "important"
                );

                frame.style.setProperty(
                    "height",
                    `${adjustedHeight}px`,
                    "important"
                );

                frame.style.setProperty(
                    "min-height",
                    "0",
                    "important"
                );

                frame.style.setProperty(
                    "max-height",
                    "none",
                    "important"
                );

                frame.style.setProperty(
                    "overflow",
                    "hidden",
                    "important"
                );

                frame.setAttribute(
                    "height",
                    String(adjustedHeight)
                );
            }


            /* =================================
               NOTIFY PARENT PAGE
            ================================= */

            if (window.parent !== window) {

                window.parent.postMessage(
                    {
                        type: "project-card-resized",
                        height: adjustedHeight
                    },
                    window.location.origin
                );
            }

        } finally {

            measuring = false;
        }
    }


    /* =========================================
       REQUEST CARD RESIZE
    ========================================= */

    function requestCardResize() {

        if (resizeFrame !== null) {
            cancelAnimationFrame(resizeFrame);
        }

        resizeFrame = requestAnimationFrame(() => {
            updateFrameHeight();
        });
    }


    /* =========================================
       OBSERVE NEW ELEMENTS
    ========================================= */

    function observeElements(element) {

        if (!resizeObserver || !element) return;

        if (element.nodeType !== Node.ELEMENT_NODE) {
            return;
        }

        resizeObserver.observe(element);

        element.querySelectorAll("*").forEach(child => {
            resizeObserver.observe(child);
        });
    }


    /* =========================================
       SETUP CARD RESIZE
    ========================================= */

    function setupCardResize() {

        if (!root || !card) return;

        resizeObserver?.disconnect();
        mutationObserver?.disconnect();


        /* =================================
           WATCH CARD DIMENSIONS
        ================================= */

        resizeObserver = new ResizeObserver(() => {
            requestCardResize();
        });

        resizeObserver.observe(root);
        resizeObserver.observe(card);

        observeElements(root);


        /* =================================
           WATCH CONTENT CHANGES
        ================================= */

        mutationObserver = new MutationObserver(mutations => {

            mutations.forEach(mutation => {

                mutation.addedNodes.forEach(node => {

                    if (node.nodeType === Node.ELEMENT_NODE) {
                        observeElements(node);
                    }

                });

            });

            requestCardResize();
        });

        mutationObserver.observe(root, {
            childList: true,
            subtree: true,
            attributes: true,
            characterData: true
        });


        /* =================================
           WATCH DROPDOWN CHANGES
        ================================= */

        root.addEventListener(
            "toggle",
            requestCardResize,
            true
        );


        /* =================================
           WATCH IMAGE LOADING
        ================================= */

        root.addEventListener(
            "load",
            requestCardResize,
            true
        );

        root.addEventListener(
            "error",
            requestCardResize,
            true
        );


        /* =================================
           WATCH BROWSER FONT LOADING
        ================================= */

        if (document.fonts) {

            document.fonts.ready.then(() => {
                requestCardResize();
            });

            document.fonts.addEventListener(
                "loadingdone",
                requestCardResize
            );
        }


        /* =================================
           WATCH VIEWPORT CHANGES
        ================================= */

        window.addEventListener(
            "resize",
            requestCardResize
        );


        /* =================================
           INITIAL MEASUREMENTS
        ================================= */

        requestCardResize();

        requestAnimationFrame(requestCardResize);

        requestAnimationFrame(() => {
            requestAnimationFrame(requestCardResize);
        });
    }


    /* =========================================
       PUBLIC ACCESS
    ========================================= */

    window.ProjectCardResizer = {

        setup: setupCardResize,

        requestResize: requestCardResize,

        getHeight: getCardHeight

    };

})();
