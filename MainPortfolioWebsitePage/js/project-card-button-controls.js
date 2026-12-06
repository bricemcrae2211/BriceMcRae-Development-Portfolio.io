
"use strict";

/* =========================================================
   PROJECT CARD BUTTON CONTROLS

   ONLY CONTROLS ELEMENTS INSIDE THIS PROJECT CARD.

   ADMIN MODE OFF:
   - View label: "View"
   - Delete Project: Hidden

   ADMIN MODE ON:
   - View label: "View Game"
   - Delete Project: Visible

   STATUS:
   - Receives project-account-status-update
     from the parent Projects page.

   DOES NOT CONTROL:
   - Project debug buttons
   - Project diagnostics
   - All Project Information
   - Analyze Projects
   - Below Cards Debug
   - Any elements outside this card
========================================================= */

(() => {

    /* =====================================================
       GET ONLY THIS CARD'S ELEMENTS
    ===================================================== */

    const card = document.querySelector("[data-project-card]");

    if (!card) {

        console.error(
            "[PROJECT CARD BUTTON CONTROLS] Project card not found."
        );

        return;

    }

    const viewGameLabel = card.querySelector(
        "[data-view-game-button] .view-game-label"
    );

    const deleteControls = card.querySelector(
        ".project-delete-controls"
    );

    if (!viewGameLabel || !deleteControls) {

        console.error(
            "[PROJECT CARD BUTTON CONTROLS] Required card buttons not found."
        );

        return;

    }

    let adminMode = false;

    /* =====================================================
       UPDATE ONLY THIS CARD'S BUTTONS
    ===================================================== */

    function updateButtons() {

        viewGameLabel.textContent = adminMode
            ? "View Game"
            : "View";

        deleteControls.hidden = !adminMode;

        console.log(
            "[PROJECT CARD BUTTON CONTROLS]",
            adminMode ? "ADMIN ON" : "ADMIN OFF"
        );

    }

    /* =====================================================
       RECEIVE LIVE STATUS FROM PARENT PROJECTS PAGE
    ===================================================== */

    window.addEventListener("message", event => {

        if (event.source !== window.parent) return;

        if (event.origin !== window.location.origin) return;

        const message = event.data;

        if (
            !message ||
            message.type !== "project-account-status-update"
        ) {
            return;
        }

        const account = message.accountStatus;

        adminMode = !!(
            account &&
            account.isSignedIn === true &&
            account.isanadmin === true &&
            account.isadmin === true
        );

        updateButtons();

    });

    /* =====================================================
       INITIAL CARD STATE
    ===================================================== */

    adminMode = false;

    updateButtons();

})();
