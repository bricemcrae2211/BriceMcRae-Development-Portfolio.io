
"use strict";

/* =========================================================
   PROJECT INFORMATION LOADER

   PURPOSE:
   01. Receive JSON file locations from ProjectLoader.
   02. Fetch every discovered JSON file.
   03. Parse the complete JSON contents.
   04. Preserve every JSON property and value.
   05. Save all results to localStorage.
   06. Provide saved information to other scripts.

   DOES NOT:
   - Discover project folders.
   - Create project cards.
   - Create debug areas.
   - Display information on the page.
========================================================= */

window.ProjectInformationLoader = (() => {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const STORAGE_KEY = "projectInformationPageCache";

    /* =====================================================
       STATE
    ===================================================== */

    let loadedInformation = [];

    let loadPromise = null;

    let loading = false;

    /* =====================================================
       READ ONE JSON FILE
    ===================================================== */

    async function readJSONFile(file) {

        const result = {
            success: false,
            url: file.url,
            folder: file.folder,
            filename: file.filename,
            information: null,
            error: null
        };

        try {

            const response = await fetch(file.url, {
                method: "GET",
                cache: "no-store"
            });

            if (!response.ok) {
                throw new Error(
                    "HTTP " +
                    response.status +
                    ": " +
                    file.url
                );
            }

            const jsonText = await response.text();

            result.information = JSON.parse(jsonText);

            result.success = true;

        } catch (error) {

            result.success = false;

            result.error = error.message;

        }

        return result;
    }

    /* =====================================================
       SAVE INFORMATION
    ===================================================== */

    function saveInformationToStorage() {

        const successfulFiles =
            loadedInformation.filter(
                item => item.success
            ).length;

        const failedFiles =
            loadedInformation.filter(
                item => !item.success
            ).length;

        const cache = {

            page: window.location.href,

            savedAt: new Date().toISOString(),

            totalFiles: loadedInformation.length,

            successfulFiles,

            failedFiles,

            information: loadedInformation

        };

        try {

            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(cache)
            );

            return true;

        } catch (error) {

            return false;

        }
    }

    /* =====================================================
       READ SAVED INFORMATION
    ===================================================== */

    function getStoredInformation() {

        try {

            const stored = localStorage.getItem(
                STORAGE_KEY
            );

            if (!stored) {
                return null;
            }

            return JSON.parse(stored);

        } catch (error) {

            return null;

        }
    }

    /* =====================================================
       LOAD ALL DISCOVERED JSON FILES
    ===================================================== */

    async function loadAll() {

        if (loadPromise) {
            return loadPromise;
        }

        loadPromise = (async () => {

            loading = true;

            try {

                if (!window.ProjectLoader) {
                    throw new Error(
                        "ProjectLoader is not available."
                    );
                }

                const files =
                    window.ProjectLoader.getDiscoveredProjectFiles();

                loadedInformation = [];

                const results = await Promise.all(
                    files.map(file => readJSONFile(file))
                );

                loadedInformation = results;

                const saved =
                    saveInformationToStorage();

                if (!saved) {
                    throw new Error(
                        "Could not save project information to localStorage."
                    );
                }

                return getStoredInformation();

            } catch (error) {

                return null;

            } finally {

                loading = false;

            }

        })();

        return loadPromise;
    }

    /* =====================================================
       PUBLIC API
    ===================================================== */

    return Object.freeze({

        loadAll,

        readJSONFile,

        getLoadedInformation() {
            return loadedInformation.slice();
        },

        getStoredInformation,

        saveInformationToStorage,

        getStorageKey() {
            return STORAGE_KEY;
        },

        getTotalFiles() {
            return loadedInformation.length;
        },

        getSuccessfulFiles() {
            return loadedInformation.filter(
                item => item.success
            ).length;
        },

        getFailedFiles() {
            return loadedInformation.filter(
                item => !item.success
            ).length;
        },

        isLoading() {
            return loading;
        }

    });

})();
