
"use strict";

/* =====================================================
   PROJECT BUTTON CONTROLLER

   CONTROLS:
   01. Import
   02. Export
   03. Save
   04. Cancel
   05. Button detection
   06. Script detection
   07. Function detection
   08. Missing file messages
===================================================== */

window.ProjectButtonController = (() => {

    const BUTTONS = {
        import: "importButton",
        export: "exportButton",
        save: "saveProjectButton",
        cancel: "cancelProjectButton"
    };

    const IMPORT_INPUT_ID = "importProjectFile";

    let initialized = false;


    /* =====================================================
       DISPLAY MISSING MESSAGE
    ===================================================== */

    function showMissing(message) {

        alert("NOTHING AVAILABLE: " + message);

        console.error(
            "[PROJECT BUTTON CONTROLLER] " + message
        );

    }


    /* =====================================================
       CHECK BUTTON
    ===================================================== */

    function checkButton(buttonId) {

        const button = document.getElementById(buttonId);

        if (!button) {

            showMissing(
                "BUTTON NOT FOUND: " + buttonId
            );

            return null;

        }

        return button;

    }


    /* =====================================================
       CHECK SCRIPT AND FUNCTION
    ===================================================== */

    function checkScript(scriptName, script, functionName) {

        if (!script) {

            showMissing(
                "SCRIPT NOT FOUND: " + scriptName
            );

            return false;

        }

        if (typeof script[functionName] !== "function") {

            showMissing(
                "FUNCTION NOT FOUND: " +
                scriptName + " -> " + functionName
            );

            return false;

        }

        return true;

    }


    /* =====================================================
       IMPORT
    ===================================================== */

    function handleImport() {

        if (!checkScript(
            "ProjectImport",
            window.ProjectImport,
            "importProject"
        )) return;

        const fileInput =
            document.getElementById(IMPORT_INPUT_ID);

        if (!fileInput) {

            showMissing(
                "FILE INPUT NOT FOUND: " + IMPORT_INPUT_ID
            );

            return;

        }

        fileInput.click();

    }


    async function handleImportFile(event) {

        const file = event.target.files[0];

        if (!file) return;

        const importButton =
            document.getElementById(BUTTONS.import);

        if (importButton) {
            importButton.disabled = true;
        }

        try {

            await window.ProjectImport.importProject(file);

        } catch (error) {

            console.error(error);

            alert(
                "PROJECT IMPORT FAILED: " +
                (error.message || "UNKNOWN ERROR")
            );

        }

        finally {
            event.target.value = "";

            if (importButton) {
                importButton.disabled = false;
            }
        }

    }


    /* =====================================================
       EXPORT
    ===================================================== */

    /* =====================================================
       EXPORT
    ===================================================== */

    async function handleExport() {

        if (!checkScript(
            "ProjectExporter",
            window.ProjectExporter,
            "exportProject"
        )) return;

        await window.ProjectExporter.exportProject();

    }


    /* =====================================================
       SAVE
    ===================================================== */

    function handleSave() {

        if (!checkScript(
            "ProjectSave",
            window.ProjectSave,
            "saveProject"
        )) return;

        window.ProjectSave.saveProject();

    }


    /* =====================================================
       CANCEL
    ===================================================== */

    function handleCancel() {

        if (!checkScript(
            "ProjectCancel",
            window.ProjectCancel,
            "cancelProject"
        )) return;

        window.ProjectCancel.cancelProject();

    }


    /* =====================================================
       INITIALIZE
    ===================================================== */

    function initialize() {

        if (initialized) return;

        initialized = true;


        const importButton = checkButton(BUTTONS.import);
        const exportButton = checkButton(BUTTONS.export);
        const saveButton = checkButton(BUTTONS.save);
        const cancelButton = checkButton(BUTTONS.cancel);

        const fileInput =
            document.getElementById(IMPORT_INPUT_ID);


        if (importButton) {
            importButton.addEventListener("click", handleImport);
        }

        if (
            exportButton &&
            exportButton.dataset.exporterConnected !== "true"
        ) {
            exportButton.addEventListener("click", handleExport);
        }

        if (saveButton) {
            saveButton.addEventListener("click", handleSave);
        }

        if (cancelButton) {
            cancelButton.addEventListener("click", handleCancel);
        }

        if (fileInput) {

            fileInput.addEventListener(
                "change",
                handleImportFile
            );

        }

    }


    /* =====================================================
       DOCUMENT READY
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


    /* =====================================================
       PUBLIC FUNCTIONS
    ===================================================== */

    return {
        initialize
    };

})();
