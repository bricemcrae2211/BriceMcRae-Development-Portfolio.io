
"use strict";

/* =========================================
   ACCOUNT NAME DISPLAY

   RESPONSIBILITIES:
   - Show the username when signed in.
      - Show "Signed In" when the username is unavailable.
      - Show "Signed Out" when signed out.
   - Update when AccountStatus changes.

   DOES NOT:
   - Sign users in.
   - Sign users out.
   - Change account status.
========================================= */

document.addEventListener("DOMContentLoaded", () => {

    const nameDisplay =
        document.getElementById("accountNameDisplay");


    /* =====================================
       CHECK HTML ELEMENT
    ===================================== */

    if (!nameDisplay) {

        console.error(
            "[ACCOUNT NAME] FAIL: Display element not found."
        );

        return;

    }


    /* =====================================
       UPDATE ACCOUNT NAME
    ===================================== */

    function updateAccountName() {

        const account = window.AccountStatus;


        /* =================================
           ACCOUNT STATUS NOT FOUND
        ================================= */

        if (!account) {

            nameDisplay.textContent = "Signed Out";

            console.error(
                "[ACCOUNT NAME] AccountStatus not found."
            );

            return;

        }


        /* =================================
           SIGNED OUT
        ================================= */

        if (account.isSignedIn !== true) {

            nameDisplay.textContent = "Signed Out";

            return;

        }


        /* =================================
           SIGNED IN

           SHOW USERNAME.
           IF EMPTY, SHOW "NAME".
        ================================= */

        const username =
            String(account.username || "").trim();

        nameDisplay.textContent = username
            ? "Signed In: " + username
            : "Signed In";

    }


    /* =====================================
       INITIAL UPDATE
    ===================================== */

    updateAccountName();


    /* =====================================
       LISTEN FOR STATUS CHANGES
    ===================================== */

    window.addEventListener(
        "accountStatusChanged",
        updateAccountName
    );


    console.log(
        "[ACCOUNT NAME] Display initialized."
    );

});
