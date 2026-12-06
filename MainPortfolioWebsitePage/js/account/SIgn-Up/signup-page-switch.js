
"use strict";

/* =====================================================
   SIGNUP PAGE SWITCH
===================================================== */

export const SIGNUP_PAGE_SWITCH_ENABLED = true;


/* =====================================================
   PAGE SWITCH CONTROL
===================================================== */

/*
    Refreshes the current signup page after
    successful account registration.

    This does not redirect to another HTML file.
*/

export function switchSignupPage() {

    if (!SIGNUP_PAGE_SWITCH_ENABLED) {
        return false;
    }

    window.location.reload();

    return true;

}
