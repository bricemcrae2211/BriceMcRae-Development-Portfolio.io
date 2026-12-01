
"use strict";

/* =========================================
   ACCOUNT OVERLAY TOGGLE
========================================= */

window.ACCOUNT_OVERLAY_ENABLED = false;

/* =========================================
   TURN OVERLAY ON
========================================= */

window.openAccountOverlay = function () {

    const accountStatus = window.AccountStatus;

    if (!accountStatus) {
        console.error(
            "[ACCOUNT OVERLAY] Account status is unavailable."
        );
        return false;
    }

    if (accountStatus.isSignedIn === true) {
        window.closeAccountOverlay();
        return false;
    }

    window.ACCOUNT_OVERLAY_ENABLED = true;

    document.dispatchEvent(
        new Event("accountOverlayToggle")
    );

    return true;

};

/* =========================================
   TURN OVERLAY OFF
========================================= */

window.closeAccountOverlay = function () {

    window.ACCOUNT_OVERLAY_ENABLED = false;

    document.dispatchEvent(
        new Event("accountOverlayToggle")
    );

    return true;

};
