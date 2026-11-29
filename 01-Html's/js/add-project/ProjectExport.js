
"use strict";

/* =====================================================
   PROJECT EXPORTER CONTROLLER

   RESPONSIBILITIES:
   01. Check that all exporter modules are loaded.
   02. Connect the Export Project button.
   03. Prevent duplicate button connections.
   04. Start the ZIP export.
   05. Provide access to project data collectors.
   06. Initialize after the HTML has loaded.

   REQUIRED MODULES:
   - ProjectExportUtils
   - ProjectExportStructure
   - ProjectZipSerializer
   - ProjectImageExporter
   - ProjectVideoExporter
   - ProjectDownloadExporter
   - ProjectDataCollector
   - ProjectZipExporter
===================================================== */

window.ProjectExporter = (() => {

    let initialized = false;

    /* =================================================
       01. REQUIRED MODULES
    ================================================= */

    function checkModules() {

        const requiredModules = [
            "ProjectExportUtils",
            "ProjectExportStructure",
            "ProjectZipSerializer",
            "ProjectImageExporter",
            "ProjectVideoExporter",
            "ProjectDownloadExporter",
            "ProjectDataCollector",
            "ProjectZipExporter"
        ];

        const missingModules = requiredModules.filter(
            moduleName => !window[moduleName]
        );

        if (missingModules.length > 0) {

            console.error(
                "[PROJECT EXPORTER] MISSING MODULES:",
                missingModules
            );

            return false;
        }

        return true;
    }


    /* =================================================
       02. DEBUG MESSAGE
    ================================================= */

    function debug(type, message) {

        if (
            window.ProjectExportUtils &&
            typeof window.ProjectExportUtils.debug === "function"
        ) {
            window.ProjectExportUtils.debug(type, message);
            return;
        }

        console.log("[PROJECT EXPORTER]", message);
    }


    /* =================================================
       03. EXPORT PROJECT
    ================================================= */

    function exportProject() {

        if (!checkModules()) {

            console.error(
                "[PROJECT EXPORTER] EXPORT CANCELLED. MODULES ARE MISSING."
            );

            return false;
        }

        return window.ProjectZipExporter.exportProject();
    }


    /* =================================================
       04. CONNECT EXPORT BUTTON
    ================================================= */

    function connectButton() {

        const button = document.getElementById("exportButton");

        if (!button) {

            debug(
                "error",
                "EXPORT BUTTON NOT FOUND: #exportButton"
            );

            return false;
        }

        // Prevent duplicate event listeners.
        if (button.dataset.exporterConnected === "true") {
            return true;
        }

        button.addEventListener("click", () => {
            exportProject();
        });

        button.dataset.exporterConnected = "true";

        debug(
            "success",
            "EXPORT BUTTON CONNECTED."
        );

        return true;
    }


    /* =================================================
       05. BUILD PROJECT DATA
    ================================================= */

    function buildProjectData() {

        if (!checkModules()) return false;

        return window.ProjectDataCollector.build();
    }


    /* =================================================
       06. GET IMAGE DATA
    ================================================= */

    function getImageData(...args) {

        if (!checkModules()) return false;

        return window.ProjectDataCollector.images(...args);
    }


    /* =================================================
       07. GET VIDEO DATA
    ================================================= */

    function getVideoData(...args) {

        if (!checkModules()) return false;

        return window.ProjectVideoExporter.collect(...args);
    }


    /* =================================================
       08. GET DOWNLOAD DATA
    ================================================= */

    function getDownloadData(...args) {

        if (!checkModules()) return false;

        return window.ProjectDownloadExporter.collect(...args);
    }


    /* =================================================
       09. INITIALIZE CONTROLLER
    ================================================= */

    function initialize() {

        if (initialized) return true;

        if (!checkModules()) {

            console.error(
                "[PROJECT EXPORTER] INITIALIZATION FAILED."
            );

            return false;
        }

        if (!connectButton()) {
            return false;
        }

        initialized = true;

        debug(
            "info",
            "PROJECT ZIP EXPORTER INITIALIZED."
        );

        return true;
    }


    /* =================================================
       10. PUBLIC CONTROLLER API
    ================================================= */

    return Object.freeze({

        initialize,

        exportProject,

        buildProjectData,

        getImageData,

        getVideoData,

        getDownloadData

    });

})();


/* =====================================================
   11. AUTOMATIC INITIALIZATION
===================================================== */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        () => window.ProjectExporter.initialize(),
        { once: true }
    );

} else {

    window.ProjectExporter.initialize();

}
