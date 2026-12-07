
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

    let initialized = false;

    const DEBUG = window.TextEditToolbarDebug;


    /* =============================================
       DEBUG MESSAGE HELPERS

       No browser alerts.
       No browser confirmation dialogs.
    ============================================= */

    function debugInfo(message, details = null) {

        DEBUG?.info(message, details);

    }

    function debugSuccess(message, details = null) {

        DEBUG?.success(message, details);

    }

    function debugWarning(message, details = null) {

        DEBUG?.warning(message, details);

    }

    function debugError(message, details = null) {

        DEBUG?.error(message, details);

    }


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

            debugError(
                "Could not read account status from localStorage.",
                error.message
            );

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
       CREATE TOOLBAR BUTTONS
    ============================================= */

    function createToolbarButtons() {

        editTextButton = document.getElementById(BUTTON_ID);

        if (!editTextButton) {

            debugError(
                "Initialization failed: Edit Text toolbar button could not be found.",
                {
                    expectedButtonID: BUTTON_ID
                }
            );

            return false;

        }

        const toolbar = editTextButton.parentElement;

        if (!toolbar) {

            debugError(
                "Initialization failed: toolbar container does not exist."
            );

            return false;

        }


        /* =============================================
           SAVE BUTTON
        ============================================= */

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


        /* =============================================
           CANCEL BUTTON
        ============================================= */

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


        /* =============================================
           BUTTON ORDER

           Cancel | Save | Edit Text
        ============================================= */

        toolbar.insertBefore(
            cancelButton,
            editTextButton
        );

        toolbar.insertBefore(
            saveButton,
            editTextButton
        );

        debugSuccess(
            "Save, Cancel, and Edit Text toolbar buttons are ready."
        );

        return true;

    }


    /* =============================================
       SAVE BUTTON
    ============================================= */

    function handleSave() {

        debugInfo(
            "Save button pressed. Checking save conditions."
        );


        /* =============================================
           CHECK AUTHORIZATION
        ============================================= */

        if (!isAuthorized()) {

            debugWarning(
                "Save blocked: user is not authorized.",
                {
                    signedIn: getAccountStatus()?.isSignedIn === true,
                    isAdmin: getAccountStatus()?.isanadmin === true
                }
            );

            return;

        }


        /* =============================================
           CHECK EDIT MODE
        ============================================= */

        if (!editingEnabled) {

            debugWarning(
                "Save blocked: Text Edit Mode is OFF."
            );

            return;

        }


        /* =============================================
           CONFIRM ACTIVE EDITOR
        ============================================= */

        document.dispatchEvent(
            new CustomEvent(
                "textEditConfirmActiveRequested"
            )
        );

        debugInfo(
            "Active text editor confirmation requested."
        );


        /* =============================================
           REQUEST GITHUB SAVE
        ============================================= */

        window.dispatchEvent(
            new CustomEvent(
                "textEditGitSaveRequested"
            )
        );

        debugSuccess(
            "GitHub save request dispatched.",
            {
                event: "textEditGitSaveRequested"
            }
        );

    }


    /* =============================================
       CANCEL BUTTON
    ============================================= */

    function handleCancel() {

        debugInfo(
            "Cancel button pressed. Checking cancellation conditions."
        );


        /* =============================================
           CHECK AUTHORIZATION
        ============================================= */

        if (!isAuthorized()) {

            debugWarning(
                "Cancel blocked: user is not authorized."
            );

            return;

        }


        /* =============================================
           CHECK EDIT MODE
        ============================================= */

        if (!editingEnabled) {

            debugWarning(
                "Cancel blocked: Text Edit Mode is OFF."
            );

            return;

        }


        /* =============================================
           CANCEL ACTIVE EDITOR
        ============================================= */

        document.dispatchEvent(
            new CustomEvent(
                "textEditCancelActiveRequested"
            )
        );

        debugInfo(
            "Active text editor cancellation requested."
        );


        /* =============================================
           CANCEL ALL CONFIRMED CHANGES
        ============================================= */

        window.dispatchEvent(
            new CustomEvent(
                "textEditCancelAllRequested"
            )
        );

        debugSuccess(
            "All pending text changes cancellation requested.",
            {
                event: "textEditCancelAllRequested"
            }
        );

    }


    /* =============================================
       EDIT MODE
    ============================================= */

    function setEditingEnabled(enabled) {

        const requestedState = enabled === true;

        editingEnabled =
            requestedState && isAuthorized();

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


        /* =============================================
           REPORT STATE CHANGE
        ============================================= */

        window.dispatchEvent(
            new CustomEvent("editTextModeChanged", {
                detail: {
                    enabled: editingEnabled
                }
            })
        );

        if (editingEnabled) {

            debugSuccess(
                "Text Edit Mode enabled."
            );

        } else {

            debugInfo(
                "Text Edit Mode disabled."
            );

        }

        if (
            requestedState &&
            !editingEnabled
        ) {

            debugWarning(
                "Text Edit Mode could not be enabled because the account is not authorized."
            );

        }

    }


    /* =============================================
       UPDATE BUTTON VISIBILITY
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

            debugWarning(
                "Administrator authorization was lost. Text Edit Mode has been disabled."
            );

            setEditingEnabled(false);

        }

    }


    /* =============================================
       ACCOUNT STATUS CHANGED
    ============================================= */

    function handleAccountStatusChanged() {

        const authorized = isAuthorized();

        debugInfo(
            "Account status changed.",
            {
                authorized,
                signedIn: getAccountStatus()?.isSignedIn === true,
                isAdmin: getAccountStatus()?.isanadmin === true
            }
        );

        updateButtons();

    }


    /* =============================================
       STORAGE CHANGED
    ============================================= */

    function handleStorageChanged(event) {

        if (event.key !== STORAGE_KEY) return;

        debugInfo(
            "Portfolio account status storage changed."
        );

        updateButtons();

    }


    /* =============================================
       INITIALIZE
    ============================================= */

    function initialize() {

        if (initialized) return;

        initialized = true;

        debugInfo(
            "Initializing Text Edit Toolbar controller."
        );

        if (!createToolbarButtons()) {

            return;

        }


        /* =============================================
           EDIT TEXT BUTTON
        ============================================= */

        editTextButton.addEventListener(
            "click",
            function () {

                setEditingEnabled(!editingEnabled);

            }
        );


        /* =============================================
           PUBLIC TEXT EDIT MODE API
        ============================================= */

        window.TextEditMode = {

            setEnabled: setEditingEnabled,

            isEnabled: function () {

                return editingEnabled;

            }

        };


        /* =============================================
           ACCOUNT STATUS EVENTS
        ============================================= */

        window.addEventListener(
            "accountStatusChanged",
            handleAccountStatusChanged
        );

        window.addEventListener(
            "storage",
            handleStorageChanged
        );


        /* =============================================
           INITIAL BUTTON STATE
        ============================================= */

        updateButtons();


        /* =============================================
           INITIALIZATION COMPLETE
        ============================================= */

        debugSuccess(
            "Text Edit Toolbar controller initialized."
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
