
"use strict";

/* =========================================================
   PROJECT SAVE CONTROLLER

   AUTOMATIC PROJECT SAVE + AUTOMATIC TOKEN RETRIEVAL

   01. Import signup-token-retriever.js.
   02. Automatically retrieve the GitHub token.
   03. Collect all project information.
   04. Collect all images.
   05. Collect all videos.
   06. Collect all downloads.
   07. Upload all images.
   08. Upload all videos.
   09. Upload all downloads.
   10. Build project.json automatically.
   11. Add upload information to project.json.
   12. Upload project.json automatically.

   NO MANUAL PASSWORD ENTRY.
   NO MANUAL TOKEN ENTRY.
   NO MANUAL JSON CREATION.

   TOKEN RETRIEVAL IS HANDLED BY:
   ../account/signup-token-retriever.js
========================================================= */


/* =========================================================
   01. IMPORT AUTOMATIC GITHUB TOKEN RETRIEVER
========================================================= */

import {
    requestGitHubToken
} from "../../../js/account/SIgn-Up/signup-token-retriever.js";


(() => {

    /* =====================================================
       02. SYSTEM ACCESS
    ===================================================== */

    function getSystem() {

        const S = window.ProjectSystem;

        if (!S) {

            throw new Error(
                "PROJECT CONFIG NOT LOADED: ProjectSystem is missing."
            );
        }

        if (!S.state) {

            throw new Error(
                "PROJECT STATE NOT FOUND."
            );
        }

        return S;
    }


    /* =====================================================
       03. CHECK MODULES
    ===================================================== */

    function checkModules(S) {

        const modules = [
            ["GitHub", S.github],
            ["Images", S.images],
            ["Videos", S.videos],
            ["Downloads", S.downloads],
            ["JSON Builder", S.jsonBuilder],
            ["Save Report", S.report]
        ];

        for (const [name, module] of modules) {

            if (!module) {

                throw new Error(
                    "PROJECT MODULE NOT FOUND: " + name
                );
            }
        }

        const functions = [
            [S.github, "uploadList"],
            [S.github, "uploadJSON"],
            [S.images, "collect"],
            [S.videos, "collect"],
            [S.downloads, "collect"],
            [S.jsonBuilder, "build"],
            [S.jsonBuilder, "clean"],
            [S.report, "create"],
            [S.report, "finish"],
            [S.report, "show"]
        ];

        for (const [module, name] of functions) {

            if (typeof module[name] !== "function") {

                throw new Error(
                    "PROJECT FUNCTION NOT FOUND: " + name
                );
            }
        }
    }


    /* =====================================================
       04. ERROR MESSAGE
    ===================================================== */

    function getErrorMessage(S, error) {

        if (typeof S?.errorMessage === "function") {

            return S.errorMessage(error);
        }

        return error?.message || String(error);
    }


    /* =====================================================
       05. AUTOMATIC GITHUB TOKEN RETRIEVAL

       Uses the supplied signup-token-retriever.js.

       This function does NOT:
       - Ask the user for a token.
       - Ask the user for a password.
       - Open an IndexedDB database itself.
       - Decrypt credentials itself.
       - Read another credential URL.

       All credential retrieval and decryption is
       delegated to requestGitHubToken().
    ===================================================== */

    async function getAutomaticGitHubToken() {

        console.log(
            "[PROJECT SAVE] REQUESTING AUTOMATIC GITHUB TOKEN"
        );

        if (
            typeof requestGitHubToken !== "function"
        ) {

            throw new Error(
                "signup-token-retriever.js did not provide requestGitHubToken()."
            );
        }

        let token;

        try {

            token = await requestGitHubToken();

        } catch (error) {

            throw new Error(
                "AUTOMATIC GITHUB TOKEN RETRIEVAL FAILED: " +
                getErrorMessage(null, error)
            );
        }

        if (
            typeof token !== "string" ||
            !token.trim()
        ) {

            throw new Error(
                "Automatic GitHub token retrieval returned an empty or invalid token."
            );
        }

        console.log(
            "[PROJECT SAVE] AUTOMATIC GITHUB TOKEN RETRIEVED"
        );

        /* Never log or expose the plaintext token. */

        return token.trim();
    }


    /* =====================================================
       06. PROJECT TITLE
    ===================================================== */

    function titleOf(S, state, collected) {

        const p = collected.projectInformation || {};

        const f = p.formInformation || {};

        const fields = collected.formFields || {};

        const value =
            f.projectTitle ||
            fields.projectTitle ||
            fields.projectName ||
            p.projectTitle ||
            p.title ||
            p.name;

        if (!value) {

            state.report.warnings.push(
                "Project title was missing. Folder name set to Untitled Project."
            );
        }

        return typeof S.safeName === "function"

            ? S.safeName(value || "Untitled Project")

            : String(value || "Untitled Project")
                .trim()
                .replace(/[<>:"/\\|?*]/g, "_");
    }


    /* =====================================================
       07. FALLBACK COLLECTION
    ===================================================== */

    function fallbackCollection() {

        return {

            projectInformation: {},

            formFields: {},

            images: {
                files: []
            },

            videos: {

                structure: {

                    allVideos: [],

                    mainVideo: [],

                    total: 0
                }
            },

            archives: {
                files: []
            },

            downloads: {

                files: [],

                links: []
            },

            totals: {}
        };
    }


    /* =====================================================
       08. COLLECT PROJECT INFORMATION
    ===================================================== */

    function collectInformation(state) {

        let collected = null;

        const collector =
            window.ProjectInformationCollector;

        if (collector) {

            try {

                if (
                    typeof collector.refresh === "function"
                ) {

                    collected = collector.refresh();
                }

            } catch (error) {

                state.report.warnings.push(
                    "Collector refresh failed: " +
                    getErrorMessage(null, error)
                );
            }

            if (!collected) {

                try {

                    if (
                        typeof collector.collect === "function"
                    ) {

                        collected = collector.collect();
                    }

                } catch (error) {

                    state.report.warnings.push(
                        "Collector failed: " +
                        getErrorMessage(null, error)
                    );
                }
            }
        }

        if (
            !collected ||
            typeof collected !== "object"
        ) {

            collected = fallbackCollection();

            state.report.warnings.push(
                "Normal collector unavailable. Fallback collection used."
            );
        }

        return collected;
    }


    /* =====================================================
       09. SECTION 03 IMAGE DATA
    ===================================================== */

    function collectSection03Images(collected, state) {

        const section =
            window.ProjectImageSection;

        if (
            !section ||
            typeof section.getData !== "function"
        ) {

            state.report.warnings.push(
                "Section 03 image API was not available."
            );

            return;
        }

        const data = section.getData();

        if (!data) {
            return;
        }

        if (!collected.images) {

            collected.images = {
                files: []
            };
        }

        if (!Array.isArray(collected.images.files)) {

            collected.images.files = [];
        }

        const records = collected.images.files;


        /* COVER IMAGE */

        if (data.cover) {

            const exists = records.some(item =>
                item.file === data.cover
            );

            if (!exists) {

                records.push({

                    inputId: "projectImage",

                    inputName: "projectImage",

                    name: data.cover.name,

                    file: data.cover,

                    category: "cover",

                    folder: "cover images",

                    path: "images/cover images"

                });
            }
        }


        /* ALL SCREENSHOTS */

        for (
            let i = 0;
            i < (data.screenshots || []).length;
            i++
        ) {

            const screenshot =
                data.screenshots[i];

            const exists = records.some(item =>
                item.screenshotId === screenshot.id &&
                item.file === screenshot.file
            );

            if (exists) {
                continue;
            }

            records.push({

                inputId: "screenshots",

                inputName: "screenshots",

                name: screenshot.file?.name ||
                    `screenshot_${i + 1}.png`,

                file: screenshot.file || null,

                screenshotId: screenshot.id,

                title: screenshot.title ||
                    `Screenshot ${i + 1}`,

                tags: screenshot.tags || "",

                description: screenshot.description || "",

                category: "screenshots",

                folder: "screenshots",

                path: "images/screenshots"

            });
        }

        console.log(
            "[PROJECT SAVE] SECTION 03 IMAGES",
            {

                coverFound: Boolean(data.cover),

                screenshotsFound:
                    (data.screenshots || []).length,

                totalImageRecords: records.length

            }
        );
    }


    /* =====================================================
       10. COLLECT FILE CATEGORY
    ===================================================== */

    function collectFiles(
        S,
        state,
        module,
        label,
        collected
    ) {

        try {

            const files = module.collect(
                collected,
                state.report
            );

            if (!Array.isArray(files)) {

                throw new Error(
                    label + " collector did not return an array."
                );
            }

            console.log(
                "[PROJECT SAVE] " +
                label.toUpperCase() +
                " FILES:",
                files.length,
                files
            );

            return files;

        } catch (error) {

            const message =
                label + " collection failed: " +
                getErrorMessage(S, error);

            state.report.warnings.push(message);

            if (
                typeof S.report.fail === "function"
            ) {

                S.report.fail(
                    state.report,
                    label.toUpperCase() + " COLLECTION",
                    label + " collection",
                    error
                );
            }

            throw error;
        }
    }


    /* =====================================================
       11. UPLOAD FILE CATEGORY
    ===================================================== */

    async function uploadFiles(
        S,
        state,
        files,
        label,
        token
    ) {

        try {

            const result = await S.github.uploadList(
                files,
                label,
                token
            );

            if (!Array.isArray(result)) {

                throw new Error(
                    label + " upload returned an invalid result."
                );
            }

            return result;

        } catch (error) {

            const message =
                label + " upload failed: " +
                getErrorMessage(S, error);

            state.report.warnings.push(message);

            if (
                typeof S.report.fail === "function"
            ) {

                S.report.fail(
                    state.report,
                    label.toUpperCase() + " UPLOAD",
                    label + " upload",
                    error
                );
            }

            throw error;
        }
    }


    /* =====================================================
       12. BUILD PROJECT JSON AUTOMATICALLY
    ===================================================== */

    function buildProjectJSON(
        S,
        collected,
        media,
        state
    ) {

        console.log(
            "[PROJECT SAVE] BUILDING PROJECT JSON"
        );

        const projectJSON =
            S.jsonBuilder.build(
                collected,
                media
            );

        if (
            !projectJSON ||
            typeof projectJSON !== "object"
        ) {

            throw new Error(
                "PROJECT JSON COULD NOT BE GENERATED."
            );
        }

        /* VERIFY JSON CAN BE SERIALIZED */

        const jsonText = JSON.stringify(
            projectJSON,
            null,
            4
        );

        if (!jsonText) {

            throw new Error(
                "PROJECT JSON COULD NOT BE CONVERTED TO TEXT."
            );
        }

        /* ATTACH SAVE REPORT */

        projectJSON.saveReport =
            S.jsonBuilder.clean(
                state.report
            );

        /* VERIFY FINAL JSON */

        JSON.stringify(
            projectJSON,
            null,
            4
        );

        console.log(
            "[PROJECT SAVE] PROJECT JSON GENERATED",
            projectJSON
        );

        return projectJSON;
    }


    /* =====================================================
       13. UPLOAD GENERATED PROJECT JSON
    ===================================================== */

    async function uploadProjectJSON(
        S,
        projectJSON,
        token,
        state
    ) {

        if (!projectJSON) {

            throw new Error(
                "PROJECT JSON DOES NOT EXIST. UPLOAD CANCELLED."
            );
        }

        if (!state.report.projectJSON) {

            throw new Error(
                "PROJECT SAVE REPORT IS MISSING ITS projectJSON STATUS OBJECT."
            );
        }

        state.report.projectJSON.attempted = true;

        console.log(
            "[PROJECT SAVE] AUTOMATICALLY UPLOADING PROJECT JSON"
        );

        const result = await S.github.uploadJSON(
            projectJSON,
            token
        );

        if (
            state.report.projectJSON.saved !== true
        ) {

            throw new Error(
                "GitHub did not confirm that project.json was saved."
            );
        }

        console.log(
            "[PROJECT SAVE] PROJECT JSON UPLOAD COMPLETE",
            state.report.projectJSON
        );

        return result;
    }


    /* =====================================================
       14. MAIN SAVE FUNCTION
    ===================================================== */

    async function saveProject() {

        let S;

        let state;

        let collected = null;

        let projectJSON = null;

        try {

            S = getSystem();

            state = S.state;

            if (state.saving) {

                alert(
                    "A project save is already running."
                );

                return {

                    success: false,

                    error: "A project save is already running."

                };
            }

            state.saving = true;

            state.uploadedFiles = [];

            state.report = S.report.create();


            /* CHECK MODULES */

            checkModules(S);

            console.log(
                "[PROJECT SAVE] STARTING AUTOMATIC PROJECT SAVE"
            );


            /* STOP COLLECTOR TIMER */

            if (state.timer) {

                clearTimeout(state.timer);

                state.timer = null;
            }


            /* COLLECT ALL INFORMATION */

            collected =
                collectInformation(state);


            /* COLLECT SECTION 03 IMAGES */

            collectSection03Images(
                collected,
                state
            );

            state.information = collected;

            window.ProjectCollectedInformation =
                collected;


            /* PROJECT TITLE */

            state.projectTitle =
                titleOf(
                    S,
                    state,
                    collected
                );

            state.report.project =
                state.projectTitle;


            /* =================================================
               AUTOMATIC GITHUB TOKEN RETRIEVAL

               This is the only credential retrieval call.

               The imported requestGitHubToken() function
               reads and decrypts the token using your
               signup-token-retriever.js implementation.

               No manual token entry.
               No manual password entry.
               No old IndexedDB recovery code here.
            ================================================= */

            console.log(
                "[PROJECT SAVE] AUTOMATICALLY RETRIEVING GITHUB TOKEN"
            );

            const token =
                await getAutomaticGitHubToken();

            console.log(
                "[PROJECT SAVE] TOKEN READY FOR GITHUB UPLOADS"
            );


            /* COLLECT ALL IMAGES */

            const imageFiles = collectFiles(
                S,
                state,
                S.images,
                "Image",
                collected
            );


            /* COLLECT ALL VIDEOS */

            const videoFiles = collectFiles(
                S,
                state,
                S.videos,
                "Video",
                collected
            );


            /* COLLECT ALL DOWNLOADS */

            const downloadFiles = collectFiles(
                S,
                state,
                S.downloads,
                "Download",
                collected
            );


            console.log(
                "[PROJECT SAVE] COLLECTION COMPLETE",
                {

                    images: imageFiles.length,

                    videos: videoFiles.length,

                    downloads: downloadFiles.length

                }
            );


            /* UPLOAD ALL IMAGES */

            const uploadedImages =
                await uploadFiles(
                    S,
                    state,
                    imageFiles,
                    "IMAGE",
                    token
                );


            /* UPLOAD ALL VIDEOS */

            const uploadedVideos =
                await uploadFiles(
                    S,
                    state,
                    videoFiles,
                    "VIDEO",
                    token
                );


            /* UPLOAD ALL DOWNLOADS */

            const uploadedDownloads =
                await uploadFiles(
                    S,
                    state,
                    downloadFiles,
                    "DOWNLOAD / ARCHIVE",
                    token
                );


            /* BUILD MEDIA INFORMATION */

            const media = {

                imageFiles,

                videoFiles,

                downloadFiles,

                uploadedImages,

                uploadedVideos,

                uploadedDownloads

            };


            /* GENERATE JSON AUTOMATICALLY */

            projectJSON =
                buildProjectJSON(
                    S,
                    collected,
                    media,
                    state
                );


            /* UPLOAD GENERATED JSON AUTOMATICALLY */

            await uploadProjectJSON(
                S,
                projectJSON,
                token,
                state
            );


            /* FINISH REPORT */

            S.report.finish();


            /* FINAL RESULT */

            const result = {

                success:
                    state.report.projectJSON.saved === true,

                complete:
                    state.report.status === "FULLY SAVED",

                report: state.report,

                projectJSON,

                collected,

                uploaded: {

                    images: uploadedImages,

                    videos: uploadedVideos,

                    downloads: uploadedDownloads

                }

            };


            window.ProjectLastSave = result;

            window.ProjectLastSaveReport =
                state.report;


            console.log(
                "[PROJECT SAVE] AUTOMATIC SAVE FINISHED",
                result
            );

            S.report.show();

            return result;

        } catch (error) {

            console.error(
                "[PROJECT SAVE] SAVE ERROR",
                error
            );

            if (state?.report) {

                state.report.warnings.push(
                    "Save system error: " +
                    getErrorMessage(S, error)
                );

                if (
                    state.report.projectJSON &&
                    !state.report.projectJSON.saved
                ) {

                    state.report.projectJSON.error =
                        getErrorMessage(S, error);
                }

                try {

                    S.report.finish();

                    S.report.show();

                } catch (reportError) {

                    console.error(
                        "[PROJECT SAVE] REPORT ERROR",
                        reportError
                    );
                }
            }

            const result = {

                success: false,

                complete: false,

                error: getErrorMessage(S, error),

                report: state?.report || null,

                collected,

                projectJSON

            };

            window.ProjectLastSave = result;

            window.ProjectLastSaveReport =
                state?.report || null;

            return result;

        } finally {

            if (state) {

                state.saving = false;
            }
        }
    }


    /* =====================================================
       15. PUBLIC API
    ===================================================== */

    window.ProjectSave = Object.freeze({

        saveProject,

        collectInformation: () => {

            return window.ProjectInformationCollector
                ?.refresh?.();
        },

        buildProjectJSON: (...args) => {

            const S = getSystem();

            return S.jsonBuilder.build(...args);
        },

        collectImages: (...args) => {

            const S = getSystem();

            return S.images.collect(...args);
        },

        collectVideos: (...args) => {

            const S = getSystem();

            return S.videos.collect(...args);
        },

        collectDownloads: (...args) => {

            const S = getSystem();

            return S.downloads.collect(...args);
        },

        isSaving: () => {

            return Boolean(
                window.ProjectSystem?.state?.saving
            );
        },

        getUploadedFiles: () => {

            return [
                ...(window.ProjectSystem?.state?.uploadedFiles || [])
            ];
        },

        getSaveReport: () => {

            return window.ProjectSystem?.state?.report || null;
        },

        getConfig: () => {

            const S = getSystem();

            return { ...S.config };
        }

    });


    /* =====================================================
       16. BACKWARD COMPATIBILITY
    ===================================================== */

    window.saveProject = saveProject;

    if (window.ProjectSystem) {

        window.ProjectSystem.saveProject = saveProject;
    }


    /* =====================================================
       17. READY
    ===================================================== */

    console.log(
        "[PROJECT SAVE CONTROLLER] LOADED"
    );

    console.log(
        "[PROJECT SAVE CONTROLLER] EXTERNAL TOKEN RETRIEVER CONNECTED"
    );

    console.log(
        "[PROJECT SAVE CONTROLLER] AUTOMATIC TOKEN RETRIEVAL READY"
    );

    console.log(
        "[PROJECT SAVE CONTROLLER] AUTOMATIC JSON GENERATION READY"
    );

    console.log(
        "[PROJECT SAVE CONTROLLER] AUTOMATIC GITHUB JSON UPLOAD READY"
    );

})();
