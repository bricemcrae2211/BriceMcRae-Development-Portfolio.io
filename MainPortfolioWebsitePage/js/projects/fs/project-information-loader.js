
"use strict";

/* =========================================================
   PROJECT INFORMATION LOADER

   FILE:
   MainPortfolioWebsitePage/js/projects/project-information-loader.js

   PURPOSE:
   01. Receive all discovered JSON file locations.
   02. Read every JSON file.
   03. Parse the complete JSON object.
   04. Preserve every original JSON field.
   05. Match each JSON file to its corresponding card.
   06. Display the complete JSON below that card.

   DOES NOT:
   - Discover project folders.
   - Create project cards.
   - Filter JSON fields.
   - Remove empty fields.
   - Modify project-loader.js.
========================================================= */

window.ProjectInformationLoader = (() => {

    let loadedInformation = [];
    let loading = false;

    /* =====================================================
       READ ONE COMPLETE JSON FILE
    ===================================================== */

    async function readJSONFile(file) {

        try {

            const response = await fetch(file.url, {
                method: "GET",
                cache: "no-store"
            });

            if (!response.ok) {
                throw new Error(
                    `HTTP ${response.status}: ${file.url}`
                );
            }

            const json = await response.json();

            if (
                !json ||
                typeof json !== "object" ||
                Array.isArray(json)
            ) {
                throw new Error(
                    "Invalid project JSON object."
                );
            }

            return {
                success: true,
                url: file.url,
                folder: file.folder,
                filename: file.filename,

                // Preserve the COMPLETE original JSON.
                information: json,

                error: null
            };

        } catch (error) {

            console.error(
                "[PROJECT INFORMATION LOADER] FAILED:",
                file.url,
                error
            );

            return {
                success: false,
                url: file.url,
                folder: file.folder,
                filename: file.filename,
                information: null,
                error: error.message
            };

        }

    }


    /* =====================================================
       LOAD ALL DISCOVERED JSON FILES
    ===================================================== */

    async function loadAll() {

        if (loading) {
            throw new Error(
                "Project information loading is already running."
            );
        }

        if (!window.ProjectLoader) {
            throw new Error(
                "ProjectLoader is not available."
            );
        }

        loading = true;
        loadedInformation = [];

        try {

            const files =
                window.ProjectLoader.getDiscoveredProjectFiles();

            console.log(
                "[PROJECT INFORMATION LOADER] FILES TO READ:",
                files.length
            );

            for (const file of files) {

                const result = await readJSONFile(file);

                loadedInformation.push(result);

                console.log(
                    "[PROJECT INFORMATION LOADER]",
                    result.success ? "LOADED" : "FAILED",
                    result.filename
                );

            }

            const successful = loadedInformation.filter(
                item => item.success
            ).length;

            const failed = loadedInformation.length - successful;

            console.log(
                "[PROJECT INFORMATION LOADER] COMPLETE:",
                {
                    filesFound: files.length,
                    successfullyLoaded: successful,
                    failed: failed
                }
            );

            console.table(
                loadedInformation.map((item, index) => ({
                    card: index + 1,
                    filename: item.filename,
                    folder: item.folder,
                    success: item.success,
                    error: item.error
                }))
            );

            return getLoadedInformation();

        } finally {

            loading = false;

        }

    }


    /* =====================================================
       DISPLAY COMPLETE JSON BELOW ITS CARD
    ===================================================== */

    function populateCards(cards) {

        let populated = 0;
        let failed = 0;

        for (let i = 0; i < loadedInformation.length; i++) {

            const result = loadedInformation[i];
            const card = cards[i];

            if (!card || !card.informationSpot) {
                console.warn(
                    "[PROJECT INFORMATION LOADER] CARD SPOT MISSING:",
                    i + 1
                );

                continue;
            }

            const spot = card.informationSpot;

            const output = spot.querySelector(
                ".projectCardInformationJSON"
            );

            const status = spot.querySelector(
                ".projectCardInformationStatus"
            );

            if (!result.success) {

                failed++;

                if (status) {
                    status.textContent = "JSON LOAD FAILED";
                }

                if (output) {
                    output.textContent =
                        "Unable to load this JSON file.\n\n" +
                        result.error;
                }

                continue;

            }

            if (status) {
                status.textContent = "JSON LOADED SUCCESSFULLY";
            }

            if (output) {

                try {

                    output.textContent = JSON.stringify(
                        result.information,
                        null,
                        4
                    );

                } catch (error) {

                    output.textContent =
                        "Unable to display JSON:\n" +
                        error.message;

                    failed++;
                    continue;

                }

            }

            // Store the complete original JSON on its card record.
            card.information = result.information;

            card.jsonLoaded = true;

            populated++;

            console.log(
                "[PROJECT INFORMATION LOADER] CARD POPULATED:",
                card.cardNumber,
                result.filename
            );

        }

        console.log(
            "[PROJECT INFORMATION LOADER] FINAL CARD RESULTS:",
            {
                cardsPopulated: populated,
                failed: failed,
                totalJSONFiles: loadedInformation.length
            }
        );

        return populated;

    }


    /* =====================================================
       PUBLIC API
    ===================================================== */

    return Object.freeze({

        loadAll,

        readJSONFile,

        populateCards,

        getLoadedInformation() {

            return loadedInformation.map(item => ({
                ...item,

                // Return a copy of the complete JSON object.
                information: item.information
                    ? structuredClone(item.information)
                    : null
            }));

        },

        getSuccessfulCount() {
            return loadedInformation.filter(
                item => item.success
            ).length;
        },

        getFailedCount() {
            return loadedInformation.filter(
                item => !item.success
            ).length;
        },

        isLoading() {
            return loading;
        }

    });

})();
