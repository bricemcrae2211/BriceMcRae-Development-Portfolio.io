
"use strict";

(function () {

    /* =====================================================
       CONFIGURATION
    ===================================================== */

    const BUTTON_ID = "toolbarEditTextButton";
    const SAVE_BUTTON_ID = "toolbarSaveTextButton";
    const CANCEL_BUTTON_ID = "toolbarCancelTextButton";

    const STORAGE_KEY = "portfolioAccountStatus";

    let editingEnabled = false;
    let editTextButton = null;
    let saveButton = null;
    let cancelButton = null;


    /* =====================================================
       ACCOUNT STATUS
    ===================================================== */

    function getAccountStatus() {

        if (window.AccountStatus) {
            return window.AccountStatus;
        }

        try {

            return JSON.parse(
                localStorage.getItem(STORAGE_KEY) || "null"
            );

        } catch (error) {

            console.error(
                "[EDIT TEXT] Could not read account status:",
                error
            );

            return null;

        }

    }


    /* =====================================================
       ADMIN AUTHORIZATION
    ===================================================== */

    function isAuthorized() {

        const status = getAccountStatus();

        return Boolean(
            status &&
            status.isSignedIn === true &&
            status.isanadmin === true
        );

    }


    /* =====================================================
       CREATE SAVE AND CANCEL BUTTONS
    ===================================================== */

    function createToolbarButtons() {

        editTextButton = document.getElementById(BUTTON_ID);

        if (!editTextButton) {

            console.error(
                "[EDIT TEXT] Edit Text button was not found."
            );

            return false;

        }

        const toolbarActions = editTextButton.parentElement;

        if (!toolbarActions) {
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

            saveButton.hidden = true;

            saveButton.addEventListener("click", function () {

                if (!editingEnabled || !isAuthorized()) {
                    return;
                }

                window.dispatchEvent(
                    new CustomEvent("textEditSaveAllRequested")
                );

            });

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

            cancelButton.hidden = true;

            cancelButton.addEventListener("click", function () {

                if (!editingEnabled || !isAuthorized()) {
                    return;
                }

                window.dispatchEvent(
                    new CustomEvent("textEditCancelAllRequested")
                );

            });

        }


        /*
            INSERTION ORDER:

            SAVE
            CANCEL
            EDIT TEXT
        */

        toolbarActions.insertBefore(
            saveButton,
            editTextButton
        );

        toolbarActions.insertBefore(
            cancelButton,
            editTextButton
        );

        return true;

    }


    /* =====================================================
       UPDATE BUTTON VISIBILITY
    ===================================================== */

    function updateButton() {

        const authorized = isAuthorized();

        if (!editTextButton) {
            return;
        }

        editTextButton.hidden = !authorized;
        editTextButton.disabled = !authorized;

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


    /* =====================================================
       ENABLE / DISABLE TEXT EDIT MODE
    ===================================================== */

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

        updateButton();

        window.dispatchEvent(
            new CustomEvent("editTextModeChanged", {
                detail: {
                    enabled: editingEnabled
                }
            })
        );

    }


    /* =====================================================
       CREATE FALLBACK EDIT BUTTON
    ===================================================== */

    function createFloatingButton() {

        editTextButton = document.createElement("button");

        editTextButton.type = "button";
        editTextButton.id = BUTTON_ID;

        editTextButton.className = "text-edit-toggle-floating";

        editTextButton.setAttribute(
            "data-text-edit-control",
            "true"
        );

        editTextButton.setAttribute(
            "aria-pressed",
            "false"
        );

        editTextButton.textContent = "Edit Text: OFF";

        document.body.appendChild(editTextButton);

    }


    /* =====================================================
       INITIALIZE
    ===================================================== */

    function initialize() {

        editTextButton = document.getElementById(BUTTON_ID);

        if (!editTextButton) {
            createFloatingButton();
        }

        if (!createToolbarButtons()) {
            return;
        }

        editTextButton.addEventListener("click", function () {

            setEditingEnabled(!editingEnabled);

        });

        window.TextEditMode = {

            setEnabled: setEditingEnabled,

            isEnabled: function () {
                return editingEnabled;
            }

        };

        window.addEventListener(
            "accountStatusChanged",
            updateButton
        );

        window.addEventListener("storage", function (event) {

            if (event.key === STORAGE_KEY) {
                updateButton();
            }

        });

        updateButton();

    }


    /* =====================================================
       START
    ===================================================== */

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
