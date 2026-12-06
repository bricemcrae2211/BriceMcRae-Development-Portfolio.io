
"use strict";

/* =========================================================
   PROJECT CARD DELETE VISIBILITY

   RECEIVES LIVE ACCOUNT STATUS FROM MY PROJECTS.

   MESSAGE:
   project-account-status-update

   SHOW DELETE ONLY WHEN:
   01. Signed in.
   02. Administrator permission enabled.
   03. Admin mode ON.
========================================================= */

(() => {

    "use strict";

    let currentAccountStatus = {

        isSignedIn: false,

        isanadmin: false,

        isadmin: false

    };


    /* =====================================================
       UPDATE DELETE BUTTON
    ===================================================== */

    function updateDeleteVisibility() {

        const showDelete =
            currentAccountStatus.isSignedIn === true &&
            currentAccountStatus.isanadmin === true &&
            currentAccountStatus.isadmin === true;

        document
            .querySelectorAll("[data-project-delete-controls]")
            .forEach(controls => {

                controls.hidden = !showDelete;

                controls.style.display =
                    showDelete ? "flex" : "none";

            });

    }


    /* =====================================================
       RECEIVE LIVE ACCOUNT STATUS
    ===================================================== */

    window.addEventListener("message", event => {

        if (event.origin !== window.location.origin) {
            return;
        }

        if (event.source !== window.parent) {
            return;
        }

        const message = event.data;

        if (
            !message ||
            message.type !== "project-account-status-update"
        ) {
            return;
        }

        if (
            !message.accountStatus ||
            typeof message.accountStatus !== "object"
        ) {
            return;
        }

        currentAccountStatus = {

            isSignedIn:
                message.accountStatus.isSignedIn === true,

            isanadmin:
                message.accountStatus.isanadmin === true,

            isadmin:
                message.accountStatus.isadmin === true

        };

        updateDeleteVisibility();

        console.log(
            "[PROJECT CARD] DELETE VISIBILITY UPDATED:",
            currentAccountStatus
        );

    });


    /* =====================================================
       INITIAL VISIBILITY
    ===================================================== */

    updateDeleteVisibility();

})();
