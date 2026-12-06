
"use strict";

(function () {

    /* =============================================
       CONFIGURATION
    ============================================= */

    const BUTTON_ID = "toolbarEditTextButton";
    const SAVE_BUTTON_ID = "toolbarSaveTextButton";
    const CANCEL_BUTTON_ID = "toolbarCancelTextButton";
    const STORAGE_KEY = "portfolioAccountStatus";

    let editingEnabled = false;

    let editTextButton = null;
    let saveButton = null;
    let cancelButton = null;


    /* =============================================
       ACCOUNT STATUS
    ============================================= */

    function getAccountStatus() {

        if (window.AccountStatus) {
            return window.AccountStatus;
        }

        try {
            return JSON.parse(
                localStorage.getItem(STORAGE_KEY) || "null"
            );
        } catch (error) {
            console.error(error);
            return null;
        }

    }


    /* =============================================
       AUTHORIZATION
    ============================================= */

    function isAuthorized() {

        const status = getAccountStatus();

        return Boolean(
            status &&
            status.isSignedIn === true &&
            status.isanadmin === true
        );

    }


    /* =============================================
       CREATE BUTTONS
    ============================================= */

    function createToolbarButtons() {

        editTextButton = document.getElementById(BUTTON_ID);

        if (!editTextButton) {

            alert(
                "[EDIT TEXT] INITIALIZATION FAILED\n\n" +
                "The Edit Text toolbar button could not be found."
            );

            return false;

        }

        const toolbar = editTextButton.parentElement;

        if (!toolbar) {

            alert(
                "[EDIT TEXT] INITIALIZATION FAILED\n\n" +
                "The toolbar container does not exist."
            );

            return false;

        }


        /* SAVE BUTTON */

        saveButton = document.getElementById(SAVE_BUTTON_ID);

        if (!saveButton) {

            saveButton = document.createElement("button");

            saveButton.type = "button";
            saveButton.id = SAVE_BUTTON_ID;
            saveButton.textContent = "Save";

            saveButton.setAttribute(
                "data-text-edit-control",
                "true"
            );

            saveButton.addEventListener(
                "click",
                handleSave
            );

        }


        /* CANCEL BUTTON */

        cancelButton = document.getElementById(CANCEL_BUTTON_ID);

        if (!cancelButton) {

            cancelButton = document.createElement("button");

            cancelButton.type = "button";
            cancelButton.id = CANCEL_BUTTON_ID;
            cancelButton.textContent = "Cancel";

            cancelButton.setAttribute(
                "data-text-edit-control",
                "true"
            );

            cancelButton.addEventListener(
                "click",
                handleCancel
            );

        }


        /* BUTTON ORDER */

        toolbar.insertBefore(cancelButton, editTextButton);
        toolbar.insertBefore(saveButton, editTextButton);

        return true;

    }


    /* =============================================
       SAVE BUTTON
    ============================================= */

    function handleSave() {

        alert(
            "[SAVE BUTTON PRESSED]\n\n" +
            "Checking save conditions..."
        );

        if (!isAuthorized()) {

            alert(
                "[SAVE BLOCKED]\n\n" +
                "You are not authorized.\n\n" +
                "Requirements:\n" +
                "- Signed in\n" +
                "- isanadmin must be true"
            );

            return;

        }

        if (!editingEnabled) {

            alert(
                "[SAVE BLOCKED]\n\n" +
                "Text Edit Mode is OFF.\n\n" +
                "Turn Edit Text ON before saving."
            );

            return;

        }

        const confirmed = window.confirm(
            "SAVE TEXT CHANGES?\n\n" +
            "The system will:\n\n" +
            "1. Confirm the currently active editor.\n" +
            "2. Collect all confirmed text changes.\n" +
            "3. Request your GitHub token.\n" +
            "4. Read the existing overrides.json file.\n" +
            "5. Merge your changes.\n" +
            "6. Commit the updated file to GitHub.\n\n" +
            "Continue?"
        );

        if (!confirmed) {

            alert(
                "[SAVE CANCELLED]\n\n" +
                "You declined the GitHub save confirmation.\n\n" +
                "No GitHub save request was sent."
            );

            return;

        }


        /* CONFIRM ACTIVE EDITOR FIRST */

        document.dispatchEvent(
            new CustomEvent(
                "textEditConfirmActiveRequested"
            )
        );


        /* REQUEST GITHUB SAVE */

        window.dispatchEvent(
            new CustomEvent(
                "textEditGitSaveRequested"
            )
        );

        alert(
            "[SAVE REQUEST SENT]\n\n" +
            "The GitHub save controller has been requested.\n\n" +
            "Check the next alert for the actual result:\n\n" +
            "- No pending changes\n" +
            "- GitHub token failure\n" +
            "- GitHub read failure\n" +
            "- GitHub commit failure\n" +
            "- Successful commit"
        );

    }


    /* =============================================
       CANCEL BUTTON
    ============================================= */

    function handleCancel() {

        alert(
            "[CANCEL BUTTON PRESSED]\n\n" +
            "Checking cancellation conditions..."
        );

        if (!isAuthorized()) {

            alert(
                "[CANCEL BLOCKED]\n\n" +
                "You are not signed in as an administrator."
            );

            return;

        }

        if (!editingEnabled) {

            alert(
                "[CANCEL BLOCKED]\n\n" +
                "Text Edit Mode is OFF."
            );

            return;

        }

        const confirmed = window.confirm(
            "CANCEL ALL TEXT CHANGES?\n\n" +
            "This will:\n\n" +
            "1. Cancel the currently active editor.\n" +
            "2. Restore previously confirmed text changes.\n" +
            "3. Clear all pending changes.\n\n" +
            "Continue?"
        );

        if (!confirmed) {

            alert(
                "[CANCEL ABORTED]\n\n" +
                "You declined the cancellation confirmation.\n\n" +
                "Your changes have not been discarded."
            );

            return;

        }


        /* CANCEL ACTIVE EDITOR */

        document.dispatchEvent(
            new CustomEvent(
                "textEditCancelActiveRequested"
            )
        );


        /* CANCEL ALL CONFIRMED CHANGES */

        window.dispatchEvent(
            new CustomEvent(
                "textEditCancelAllRequested"
            )
        );

        alert(
            "[CANCEL REQUEST SENT]\n\n" +
            "The active editor was asked to cancel.\n\n" +
            "All pending changes were asked to restore their original text."
        );

    }


    /* =============================================
       EDIT MODE
    ============================================= */

    function setEditingEnabled(enabled) {

        editingEnabled =
            enabled === true && isAuthorized();

        if (editTextButton) {

            editTextButton.textContent = editingEnabled
                ? "Edit Text: ON"
                : "Edit Text: OFF";

            editTextButton.setAttribute(
                "aria-pressed",
                String(editingEnabled)
            );

            editTextButton.classList.toggle(
                "text-edit-toggle-on",
                editingEnabled
            );

        }

        document.documentElement.classList.toggle(
            "text-edit-mode",
            editingEnabled
        );

        updateButtons();

        window.dispatchEvent(
            new CustomEvent("editTextModeChanged", {
                detail: {
                    enabled: editingEnabled
                }
            })
        );

    }


    /* =============================================
       UPDATE BUTTONS
    ============================================= */

    function updateButtons() {

        const authorized = isAuthorized();

        if (editTextButton) {

            editTextButton.hidden = !authorized;
            editTextButton.disabled = !authorized;

        }

        if (saveButton) {

            saveButton.hidden =
                !authorized || !editingEnabled;

            saveButton.disabled =
                !authorized || !editingEnabled;

        }

        if (cancelButton) {

            cancelButton.hidden =
                !authorized || !editingEnabled;

            cancelButton.disabled =
                !authorized || !editingEnabled;

        }

        if (!authorized && editingEnabled) {
            setEditingEnabled(false);
        }

    }


    /* =============================================
       INITIALIZE
    ============================================= */

    function initialize() {

        if (!createToolbarButtons()) {
            return;
        }

        editTextButton.addEventListener(
            "click",
            function () {

                setEditingEnabled(!editingEnabled);

            }
        );

        window.TextEditMode = {

            setEnabled: setEditingEnabled,

            isEnabled: function () {
                return editingEnabled;
            }

        };

        window.addEventListener(
            "accountStatusChanged",
            updateButtons
        );

        window.addEventListener(
            "storage",
            function (event) {

                if (event.key === STORAGE_KEY) {
                    updateButtons();
                }

            }
        );

        updateButtons();

        console.log(
            "[EDIT TEXT] Toolbar controller initialized."
        );

        alert(
            "[EDIT TEXT] INITIALIZED\n\n" +
            "Save, Cancel, and Edit Text controls are ready."
        );

    }


    /* =============================================
       START
    ============================================= */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            { once: true }
        );

    } else {

        initialize();

    }

})();
