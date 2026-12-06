
"use strict";

/* =========================================
   ACCOUNT OVERLAY TOGGLE
========================================= */

window.ACCOUNT_OVERLAY_ENABLED = false;

window.openAccountOverlay = function () {

    window.ACCOUNT_OVERLAY_ENABLED = true;

    document.dispatchEvent(
        new Event("accountOverlayToggle")
    );

};

window.closeAccountOverlay = function () {

    window.ACCOUNT_OVERLAY_ENABLED = false;

    document.dispatchEvent(
        new Event("accountOverlayToggle")
    );

};
