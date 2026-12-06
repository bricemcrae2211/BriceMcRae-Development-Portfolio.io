
"use strict";

/* =========================================
   ACCOUNT OVERLAY TOGGLE

   RESPONSIBILITIES:
   - Detect Sign In button clicks.
   - Open account overlay.
   - Close account overlay.
   - Support dynamically loaded headers.
   - No AccountStatus restrictions.
   - No dependency on header loading order.
========================================= */

window.ACCOUNT_OVERLAY_ENABLED = false;


/* =========================================
   OPEN ACCOUNT OVERLAY
========================================= */

window.openAccountOverlay = function () {

    console.log("[ACCOUNT OVERLAY] SIGN IN CLICKED.");

    window.ACCOUNT_OVERLAY_ENABLED = true;

    document.dispatchEvent(
        new Event("accountOverlayToggle")
    );

};


/* =========================================
   CLOSE ACCOUNT OVERLAY
========================================= */

window.closeAccountOverlay = function () {

    console.log("[ACCOUNT OVERLAY] CLOSE REQUESTED.");

    window.ACCOUNT_OVERLAY_ENABLED = false;

    document.dispatchEvent(
        new Event("accountOverlayToggle")
    );

};


/* =========================================
   SIGN IN BUTTON CLICK DETECTION

   Uses event delegation because the header
   is loaded dynamically.
========================================= */

document.addEventListener("click", function (event) {

    const button = event.target.closest("#accountButton");

    if (!button) {
        return;
    }

    if (
        button.textContent.trim().toLowerCase() !== "sign in"
    ) {
        return;
    }

    window.openAccountOverlay();

});
