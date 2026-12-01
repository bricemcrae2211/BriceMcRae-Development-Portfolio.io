
"use strict";

(function () {

    let hasParentDebugSetting = false;
    let parentDebugEnabled = false;

    /* =========================================================
       CHECK GLOBAL DEBUG STATUS
    ========================================================= */

    function isDebugStatusEnabled() {

        if (hasParentDebugSetting) {
            return parentDebugEnabled;
        }

        return window.projectDebugStatus === true;

    }


    /* =========================================================
       UPDATE ONE PROJECT CARD
    ========================================================= */

    function updateProjectCardDebug(card) {

        if (!card) return;

        const enabled = isDebugStatusEnabled();

        card.dataset.cardDebug = enabled ? "on" : "off";


        /* =====================================================
           DEBUG ELEMENTS
        ===================================================== */

        const debugElements = [

            card.querySelector(
                "[data-project-card-number]"
            ),

            card.querySelector(
                "[data-project-grid-position]"
            ),
 
            card.querySelector(
                "[data-project-json-button]"
            )

        ];


        /* =====================================================
           SHOW OR HIDE ALL DEBUG ELEMENTS
        ===================================================== */

        debugElements.forEach(function (element) {

            if (!element) return;

            element.hidden = !enabled;

        });

    }


    /* =========================================================
       INITIALIZE ONE PROJECT CARD
    ========================================================= */

    function initializeProjectCardDebug(card) {

        if (!card) return;

        updateProjectCardDebug(card);

    }


    /* =========================================================
       INITIALIZE ALL PROJECT CARDS
    ========================================================= */

    function initializeAllProjectCardDebug() {

        document.querySelectorAll(
            "[data-project-card]"
        ).forEach(function (card) {

            initializeProjectCardDebug(card);

        });

    }


    /* =========================================================
       UPDATE ALL PROJECT CARDS
    ========================================================= */

    function updateAllProjectCardDebug() {

        initializeAllProjectCardDebug();

    }

    window.addEventListener("message", function (event) {

        if (
            event.origin !== window.location.origin ||
            event.source !== window.parent
        ) {
            return;
        }

        const message = event.data;

        if (
            !message ||
            message.type !== "project-card-debug-visibility"
        ) {
            return;
        }

        hasParentDebugSetting = true;
        parentDebugEnabled = message.enabled === true;
        updateAllProjectCardDebug();

    });


    /* =========================================================
       GLOBAL FUNCTIONS
    ========================================================= */

    window.initializeProjectCardDebug =
        initializeProjectCardDebug;

    window.initializeAllProjectCardDebug =
        initializeAllProjectCardDebug;

    window.updateAllProjectCardDebug =
        updateAllProjectCardDebug;


    /* =========================================================
       STARTUP
    ========================================================= */

    function startDebug() {

        initializeAllProjectCardDebug();

    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            startDebug
        );

    } else {

        startDebug();

    }

})();
