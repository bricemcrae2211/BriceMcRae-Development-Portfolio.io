"use strict";

/* =========================================================
   PROJECT INFORMATION LOADER

   PURPOSE:
   01. Receive JSON file locations from ProjectLoader.
   02. Fetch every discovered JSON file directly.
   03. Parse the complete JSON contents.
   04. Preserve every JSON property and value.
   05. Keep loaded information in memory only.
   06. Provide freshly loaded information to other scripts.

   DOES:
   - Fetch actual JSON files using fetch().
   - Bypass the browser HTTP cache.
   - Read updated JSON file contents on every new load.
   - Share simultaneous loading requests.
   - Return complete JSON information.

   DOES NOT:
   - Use localStorage.
   - Create a cache.
   - Read previously cached information.
   - Discover project folders.
   - Create project cards.
   - Display information on the page.
========================================================= */

window.ProjectInformationLoader = (() => {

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


            const contentType =
                response.headers.get("content-type") || "";


            if (
                contentType.includes("text/html") ||
                contentType.includes("application/xhtml+xml")
            ) {

                throw new Error(
                    "Server returned HTML instead of JSON: " +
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
       LOAD ALL DISCOVERED JSON FILES

       Every new completed load performs fresh JSON requests.

       Simultaneous calls share the same active request.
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

                    files.map(file =>
                        readJSONFile(file)
                    )

                );


                loadedInformation = results;


                return {

                    success: true,

                    totalFiles: loadedInformation.length,

                    successfulFiles:
                        loadedInformation.filter(
                            item => item.success
                        ).length,

                    failedFiles:
                        loadedInformation.filter(
                            item => !item.success
                        ).length,

                    information: loadedInformation

                };


            } catch (error) {

                return {

                    success: false,

                    totalFiles: 0,

                    successfulFiles: 0,

                    failedFiles: 0,

                    information: [],

                    error: error.message

                };

            } finally {

                loading = false;

                loadPromise = null;

            }

        })();


        return loadPromise;
    }


    /* =====================================================
       GET LOADED INFORMATION
    ===================================================== */

    function getLoadedInformation() {

        return loadedInformation.slice();
    }


    /* =====================================================
       GET INFORMATION BY JSON URL
    ===================================================== */

    function getInformationByURL(url) {

        return loadedInformation.find(
            item =>
                item.success &&
                item.url === url
        ) || null;
    }


    /* =====================================================
       GET INFORMATION BY PROJECT FOLDER
    ===================================================== */

    function getInformationByFolder(folder) {

        return loadedInformation.filter(
            item =>
                item.success &&
                item.folder === folder
        );
    }


    /* =====================================================
       GET INFORMATION BY FILENAME
    ===================================================== */

    function getInformationByFilename(filename) {

        return loadedInformation.filter(
            item =>
                item.success &&
                item.filename === filename
        );
    }


    /* =====================================================
       PUBLIC API
    ===================================================== */

    return Object.freeze({

        loadAll,

        readJSONFile,

        getLoadedInformation,

        getInformationByURL,

        getInformationByFolder,

        getInformationByFilename,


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