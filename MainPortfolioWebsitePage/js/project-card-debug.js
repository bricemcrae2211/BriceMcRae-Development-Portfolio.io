
"use strict";

(function () {

    let hasParentDebugSetting = false;
    let parentDebugEnabled = false;


    /* =====================================================
       DEBUG STATUS
    ===================================================== */

    function isDebugStatusEnabled() {

        if (hasParentDebugSetting) {
            return parentDebugEnabled;
        }

        return window.projectDebugStatus === true;

    }


    /* =====================================================
       GET PROJECT ID FROM PARENT HTML
    ===================================================== */

    function getProjectID() {

        const parentGroup =
            window.frameElement?.closest(".projectGroup");

        const projectCard =
            document.querySelector("[data-project-card]");

        const projectID =
            projectCard
                ?.querySelector('[data-project-field="projectId"]')
                ?.textContent.trim();

        return (
            projectID ||
            parentGroup?.dataset.projectId ||
            parentGroup?.dataset.projectPath ||
            "NOT FOUND"
        );

    }


    /* =====================================================
       UPDATE VIEW GAME BUTTON
    ===================================================== */

    function updateViewGameButton(card) {

        if (!card) return;

        const projectID = getProjectID();

        const viewGameButton = card.querySelector(
            "[data-view-game-button]"
        );

        if (!viewGameButton) return;

        viewGameButton.dataset.projectId = projectID;

    }


    /* =====================================================
       DISPLAY PROJECT ID
    ===================================================== */

    function updateProjectIDDisplay(card) {

        if (!card) return;

        const projectID = getProjectID();

        const display = card.querySelector(
            "[data-project-json-button]"
        );

        if (!display) return;

        display.textContent = projectID;

    }


    /* =====================================================
       UPDATE PROJECT CARD DEBUG
    ===================================================== */

    function updateProjectCardDebug(card) {

        if (!card) return;

        const enabled = isDebugStatusEnabled();

        card.dataset.cardDebug = enabled ? "on" : "off";

        updateViewGameButton(card);

        updateProjectIDDisplay(card);

        const debugElements = [

            card.querySelector("[data-project-card-number]"),

            card.querySelector("[data-project-grid-position]"),

            card.querySelector("[data-project-json-button]")

        ];

        debugElements.forEach(function (element) {

            if (!element) return;

            element.hidden = !enabled;

        });

    }


    /* =====================================================
       INITIALIZE ONE PROJECT CARD
    ===================================================== */

    function initializeProjectCardDebug(card) {

        if (!card) return;

        updateProjectCardDebug(card);

    }


    /* =====================================================
       INITIALIZE ALL PROJECT CARDS
    ===================================================== */

    function initializeAllProjectCardDebug() {

        document.querySelectorAll(
            "[data-project-card]"
        ).forEach(function (card) {

            initializeProjectCardDebug(card);

        });

    }


    /* =====================================================
       UPDATE ALL PROJECT CARDS
    ===================================================== */

    function updateAllProjectCardDebug() {

        initializeAllProjectCardDebug();

    }


    /* =====================================================
       PROJECT ID DISPLAY CLICK
    ===================================================== */

    document.addEventListener("click", function (event) {

        const display = event.target.closest(
            "[data-project-json-button]"
        );

        if (!display) return;

        const card = display.closest(
            "[data-project-card]"
        );

        if (!card || card.dataset.cardDebug !== "on") return;

        const parentGroup =
            window.frameElement?.closest(".projectGroup");

        window.parent.postMessage(
            {
                type: "project-debug-message",
                cardNumber: parentGroup?.dataset.cardNumber,
                message: "PROJECT ID: " + getProjectID()
            },
            window.location.origin
        );

    });


    /* =====================================================
       RECEIVE PARENT DEBUG SETTING
    ===================================================== */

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


    /* =====================================================
       GLOBAL FUNCTIONS
    ===================================================== */

    window.initializeProjectCardDebug =
        initializeProjectCardDebug;

    window.initializeAllProjectCardDebug =
        initializeAllProjectCardDebug;

    window.updateAllProjectCardDebug =
        updateAllProjectCardDebug;


    /* =====================================================
       STARTUP
    ===================================================== */

    function startDebug() {

        initializeAllProjectCardDebug();

    }

    document.addEventListener(
        "projectCardDataLoaded",
        updateAllProjectCardDebug
    );

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            startDebug
        );

    } else {

        startDebug();

    }

})();
