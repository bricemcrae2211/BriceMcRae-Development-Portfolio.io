
"use strict";

/* =========================================
   ACCOUNT OVERLAY CONTROLLER
========================================= */

(function () {

    document.addEventListener("DOMContentLoaded", function () {

        const accountButton = document.getElementById("accountButton");
        const accountOverlay = document.getElementById("accountOverlay");
        const accountFrame = document.getElementById("accountFrame");

        if (!accountButton || !accountOverlay || !accountFrame) {
            console.error("Account overlay elements not found.");
            return;
        }


        /* =========================================
           OPEN ACCOUNT
        ========================================= */

        accountButton.addEventListener("click", function () {

            accountFrame.src = "/01-Html's/Htmls/account/account.html";

            accountOverlay.hidden = false;

        });


        /* =========================================
           CLOSE ACCOUNT
        ========================================= */

        window.addEventListener("message", function (event) {

            if (event.origin !== window.location.origin) {
                return;
            }

            if (event.source !== accountFrame.contentWindow) {
                return;
            }

            if (event.data !== "closeAccount") {
                return;
            }

            // Stop the account iframe.
            accountFrame.src = "about:blank";

            // Remove the entire overlay.
            accountOverlay.remove();

            console.log("Account overlay completely closed.");

        });

    });

})();
