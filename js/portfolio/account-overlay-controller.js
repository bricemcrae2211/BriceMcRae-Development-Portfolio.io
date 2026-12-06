
"use strict";

/* =====================================================
   ACCOUNT OVERLAY CONTROLLER

   FEATURES:
   01. Automatically locates account-overlay.html.
   02. Uses the controller's own script location.
   03. Works regardless of which HTML page loads it.
   04. Prevents duplicate overlay iframes.
   05. Supports enabling and disabling the overlay.
   06. Supports custom overlay URLs.
   07. Automatically initializes if already enabled.
   08. Does not depend on the current page's folder.
===================================================== */

(function () {

    /* =================================================
       01. CONTROLLER CONFIGURATION
    ================================================= */

    const CONTROLLER_SCRIPT_NAME =
        "account-overlay-controller.js";

    const OVERLAY_RELATIVE_PATH =
        "../../MyAccountPage/Sign-in-overlay_page/account-overlay.html";

    const OVERLAY_FRAME_ID =
        "accountOverlayFrame";

    const DEBUG_MESSAGES = true;


    /* =================================================
       02. FIND THIS SCRIPT'S LOCATION
    ================================================= */

    function getControllerScriptURL() {

        // Preferred: currently executing script.
        if (document.currentScript &&
            document.currentScript.src) {

            return document.currentScript.src;

        }

        // Fallback: find the controller script.
        const scripts =
            document.getElementsByTagName("script");

        for (const script of scripts) {

            if (!script.src) {
                continue;
            }

            if (script.src.includes(
                CONTROLLER_SCRIPT_NAME
            )) {

                return script.src;

            }

        }

        throw new Error(
            "Could not locate account-overlay-controller.js"
        );

    }


    /* =================================================
       03. RESOLVE OVERLAY HTML LOCATION
    ================================================= */

    function getOverlayURL() {

        const controllerURL =
            getControllerScriptURL();

        // Allow an optional custom URL.
        if (window.ACCOUNT_OVERLAY_URL) {

            return new URL(
                window.ACCOUNT_OVERLAY_URL,
                controllerURL
            ).href;

        }

        // Resolve from the controller's location.
        return new URL(
            OVERLAY_RELATIVE_PATH,
            controllerURL
        ).href;

    }


    /* =================================================
       04. DEBUG LOGGER
    ================================================= */

    function debug(message, data = null) {

        if (!DEBUG_MESSAGES) {
            return;
        }

        if (data !== null) {

            console.log(
                "[ACCOUNT OVERLAY]",
                message,
                data
            );

        } else {

            console.log(
                "[ACCOUNT OVERLAY]",
                message
            );

        }

    }


    /* =================================================
       05. CREATE ACCOUNT OVERLAY
    ================================================= */

    function createAccountOverlay() {

        // Overlay must be explicitly enabled.
        if (window.ACCOUNT_OVERLAY_ENABLED !== true) {

            debug("Overlay is disabled.");

            return;

        }

        // Prevent duplicate iframes.
        if (document.getElementById(
            OVERLAY_FRAME_ID
        )) {

            debug("Overlay already exists.");

            return;

        }

        // Ensure the document body exists.
        if (!document.body) {

            document.addEventListener(
                "DOMContentLoaded",
                createAccountOverlay,
                { once: true }
            );

            return;

        }

        let overlayURL;

        try {

            overlayURL = getOverlayURL();

        } catch (error) {

            console.error(
                "[ACCOUNT OVERLAY] Failed to resolve overlay URL:",
                error
            );

            return;

        }


        /* =============================================
           CREATE IFRAME
        ============================================= */

        const overlayFrame =
            document.createElement("iframe");

        overlayFrame.id =
            OVERLAY_FRAME_ID;

        overlayFrame.src =
            overlayURL;

        overlayFrame.title =
            "Account Overlay";

        overlayFrame.setAttribute(
            "allow",
            "clipboard-read; clipboard-write"
        );

        overlayFrame.setAttribute(
            "loading",
            "eager"
        );

        overlayFrame.setAttribute(
            "frameborder",
            "0"
        );


        /* =============================================
           IFRAME STYLING
        ============================================= */

        Object.assign(
            overlayFrame.style,
            {

                position: "fixed",

                top: "0",
                left: "0",

                width: "100vw",
                height: "100vh",

                margin: "0",
                padding: "0",

                border: "none",

                background: "transparent",

                zIndex: "2147483646",

                display: "block",

                visibility: "visible",

                pointerEvents: "auto"

            }
        );


        /* =============================================
           ADD TO PAGE
        ============================================= */

        document.body.appendChild(
            overlayFrame
        );

        // Prevent background scrolling.
        document.body.style.overflow = "hidden";

        debug("Overlay created successfully.", {
            controller: getControllerScriptURL(),
            overlay: overlayURL
        });

    }


    /* =================================================
       06. REMOVE ACCOUNT OVERLAY
    ================================================= */

    function removeAccountOverlay() {

        const overlayFrame =
            document.getElementById(
                OVERLAY_FRAME_ID
            );

        if (overlayFrame) {

            overlayFrame.remove();

            debug("Overlay iframe removed.");

        }

        // Restore normal page scrolling.
        if (document.body) {

            document.body.style.overflow = "";

        }

        debug("Overlay disabled.");

    }


    /* =================================================
       07. TOGGLE EVENT LISTENER
    ================================================= */

    document.addEventListener(
        "accountOverlayToggle",
        function () {

            if (window.ACCOUNT_OVERLAY_ENABLED === true) {

                createAccountOverlay();

            } else {

                removeAccountOverlay();

            }

        }
    );


    /* =================================================
       08. INITIALIZE OVERLAY
    ================================================= */

    function initialize() {

        if (window.ACCOUNT_OVERLAY_ENABLED === true) {

            createAccountOverlay();

        }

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


    /* =================================================
       09. PUBLIC CONTROLLER FUNCTIONS
    ================================================= */

    window.AccountOverlayController = {

        create: createAccountOverlay,

        remove: removeAccountOverlay,

        getURL: getOverlayURL

    };

})();
