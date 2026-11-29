
"use strict";

/* =========================================
   ACCOUNT OVERLAY CONTROLLER
========================================= */

(function () {

    function createAccountOverlay() {

        // Do not create if OFF
        if (window.ACCOUNT_OVERLAY_ENABLED !== true) {
            return;
        }

        // Prevent duplicates
        if (document.getElementById("accountOverlayFrame")) {
            return;
        }

        // Create iframe
        const overlayFrame = document.createElement("iframe");

        overlayFrame.id = "accountOverlayFrame";

        overlayFrame.src =
            window.ACCOUNT_OVERLAY_URL ||
            "/01-Html's/Htmls/account/account-overlay.html";

        overlayFrame.title = "Account Overlay";

        Object.assign(overlayFrame.style, {

            position: "fixed",
            top: "0",
            left: "0",

            width: "100vw",
            height: "100vh",

            border: "none",

            background: "transparent",

            zIndex: "2147483646"

        });

        document.body.appendChild(overlayFrame);

        document.body.style.overflow = "hidden";

        console.log("Account overlay ON.");

    }

    function removeAccountOverlay() {

        const overlayFrame =
            document.getElementById("accountOverlayFrame");

        if (overlayFrame) {
            overlayFrame.remove();
        }

        document.body.style.overflow = "";

        console.log("Account overlay OFF.");

    }

    // Listen for toggle changes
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

})();
