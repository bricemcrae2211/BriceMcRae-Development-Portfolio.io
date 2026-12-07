
"use strict";

/* =========================================================
   PROJECT FOLDER DISCOVERY CONTROLLER

   FEATURES
   01. Discover project folders through the GitHub API.
   02. Scan direct project folders only.
   03. Find and validate project.json files.
   04. Build the project index.
   05. Compare the index with GitHub.
   06. Save changes through the encrypted-token system.
   07. Automatically check every 30 minutes.
   08. Prevent multiple tabs from refreshing simultaneously.
   09. Provide debug reports and index downloads.
   10. Allow manual checks and forced saves.

   IMPORTANT
   GitHub Pages does not provide directory listings.
   Folder discovery must use the GitHub Contents API.
========================================================= */

import { CONFIG } from "./maintain-project-index/config.js";

import {
    createResults,
    resetResults
} from "./maintain-project-index/state.js";

import {
    log,
    recordError
} from "./maintain-project-index/logging.js";

import {
    discoverProjectFolders
} from "./maintain-project-index/discovery.js";

import {
    scanProjectFolders
} from "./maintain-project-index/scanner.js";

import {
    buildProjectIndex
} from "./maintain-project-index/index-builder.js";

import {
    saveIndexToGitHub
} from "./maintain-project-index/github-save.js";

import {
    readLastRefresh,
    writeLastRefresh
} from "./maintain-project-index/refresh-storage.js";

import {
    acquireRefreshLock,
    readRefreshLock,
    releaseRefreshLock
} from "./maintain-project-index/refresh-lock.js";

import {
    dispatchScheduleUpdate,
    dispatchDiscoveryCompleted
} from "./maintain-project-index/event-dispatcher.js";

import {
    createScheduler
} from "./maintain-project-index/scheduler.js";


/* =========================================================
   PROJECT FOLDER DISCOVERY
========================================================= */

const ProjectFolderDiscovery = (() => {

    /* =====================================================
       STATE
    ===================================================== */

    const results = createResults();

    let lastRefreshAt = readLastRefresh();

    let runningPromise = null;

    let scheduler = null;


    /* =====================================================
       SCHEDULE STATUS
    ===================================================== */

    function scheduleStatus() {

        return scheduler.status();

    }


    /* =====================================================
       RESULTS SNAPSHOT
    ===================================================== */

    function getResults() {

        const snapshot = structuredClone(results);

        snapshot.schedule = scheduleStatus();

        return snapshot;

    }


    /* =====================================================
       PROJECT DIRECTORY CONFIGURATION
    ===================================================== */

    function getProjectsDirectoryPath() {

        /*
           Use the actual repository folder path.

           Do not use the pathname of the GitHub API URL.
        */

        if (CONFIG.projectsDirectoryPath) {

            return CONFIG.projectsDirectoryPath
                .replace(/^\/+|\/+$/g, "");

        }

        if (CONFIG.github?.projectsPath) {

            return CONFIG.github.projectsPath
                .replace(/^\/+|\/+$/g, "");

        }

        throw new Error(
            "Missing CONFIG.projectsDirectoryPath or CONFIG.github.projectsPath."
        );

    }


    /* =====================================================
       REFRESH CONTROLLER
    ===================================================== */

    async function runDiscovery(
        runType = "AUTOMATIC",
        saveMode = "COMPARE"
    ) {

        if (runningPromise) {

            return runningPromise;

        }


        runningPromise = (async () => {

            resetResults(results);

            results.isRunning = true;

            results.completed = false;

            results.startedAt = new Date().toISOString();


            /* ---------------------------------------------
               DIRECTORY INFORMATION
            --------------------------------------------- */

            results.projectsDirectory =
                CONFIG.projectsDirectoryURL;

            results.projectsDirectoryPath =
                getProjectsDirectoryPath();


            results.github.saveReason =
                `${runType} refresh started. Waiting for project discovery and GitHub comparison.`;


            /*
               Track whether discovery and index generation
               completed successfully.

               A failed refresh must not reset the 30-minute
               schedule.
            */

            let discoverySuccessful = false;


            try {

                /* -----------------------------------------
                   START LOG
                ----------------------------------------- */

                log(
                    results,
                    `REFRESH TYPE: ${runType}`
                );

                log(
                    results,
                    `PROJECTS DIRECTORY URL: ${results.projectsDirectory}`
                );

                log(
                    results,
                    `REPOSITORY PROJECT PATH: ${results.projectsDirectoryPath}`
                );

                log(
                    results,
                    "DISCOVERY SOURCE: GITHUB CONTENTS API."
                );

                log(
                    results,
                    "FOLDER RULE: DIRECT GITHUB ENTRIES WITH TYPE DIR."
                );

                log(
                    results,
                    "FILE RULE: DIRECT GITHUB ENTRIES WITH TYPE FILE."
                );

                log(
                    results,
                    "SCAN DEPTH: 1."
                );

                log(
                    results,
                    "RECURSIVE SCANNING: FALSE."
                );


                /* -----------------------------------------
                   STEP 01: DISCOVER PROJECT FOLDERS
                ----------------------------------------- */

                log(
                    results,
                    "STEP 01: DISCOVERING PROJECT FOLDERS."
                );

                await discoverProjectFolders(results);


                log(
                    results,
                    `DISCOVERED PROJECT FOLDERS: ${results.projectFolders.length}`
                );


                /* -----------------------------------------
                   STEP 02: SCAN PROJECT FOLDERS
                ----------------------------------------- */

                log(
                    results,
                    "STEP 02: SCANNING PROJECT FOLDERS."
                );

                await scanProjectFolders(results);


                log(
                    results,
                    `SUCCESSFUL FOLDER SCANS: ${results.successfulFolders.length}`
                );

                log(
                    results,
                    `FAILED FOLDER SCANS: ${results.failedFolders.length}`
                );

                log(
                    results,
                    `VALID PROJECT JSON FILES: ${results.discoveredJSONFiles.length}`
                );


                /* -----------------------------------------
                   STEP 03: BUILD PROJECT INDEX
                ----------------------------------------- */

                log(
                    results,
                    "STEP 03: BUILDING PROJECT INDEX."
                );

                buildProjectIndex(results);


                if (!results.indexData) {

                    throw new Error(
                        "Project index builder did not generate indexData."
                    );

                }


                if (!Array.isArray(results.indexData.projects)) {

                    throw new Error(
                        "Generated project index does not contain a valid projects array."
                    );

                }


                log(
                    results,
                    `PROJECTS IN GENERATED INDEX: ${results.indexData.projects.length}`
                );


                /*
                   Discovery and index generation succeeded.
                   Saving can now be attempted.
                */

                discoverySuccessful = true;


                /* -----------------------------------------
                   STEP 04: SAVE PROJECT INDEX
                ----------------------------------------- */

                log(
                    results,
                    "STEP 04: CHECKING AND SAVING GITHUB INDEX."
                );


                await saveIndexToGitHub(
                    results,
                    {
                        skipComparison: saveMode === "FORCE"
                    }
                );


            } catch (error) {

                const message =
                    error?.message || String(error);


                results.github.error = message;


                if (
                    !results.github.saveReason ||
                    results.github.saveReason.includes("refresh started")
                ) {

                    results.github.saveReason =
                        `NOT SAVED: ${message}`;

                }


                recordError(
                    results,
                    "DISCOVERY OR GITHUB SAVE",
                    message
                );


                log(
                    results,
                    `REFRESH ERROR: ${message}`,
                    "ERROR"
                );

            } finally {

                /* -----------------------------------------
                   FINISH REFRESH
                ----------------------------------------- */

                results.isRunning = false;

                results.completed = true;

                results.completedAt =
                    new Date().toISOString();


                /*
                   Only update the refresh timestamp when
                   discovery and index generation succeeded.

                   A GitHub save failure does not mean that
                   folder discovery failed.
                */

                if (discoverySuccessful) {

                    lastRefreshAt = Date.now();

                    writeLastRefresh(
                        results,
                        lastRefreshAt
                    );

                    log(
                        results,
                        "DISCOVERY COMPLETED SUCCESSFULLY."
                    );

                } else {

                    log(
                        results,
                        "DISCOVERY FAILED. AUTOMATIC RETRY REMAINS AVAILABLE.",
                        "WARNING"
                    );

                }


                /* -----------------------------------------
                   FINAL REPORT
                ----------------------------------------- */

                log(
                    results,
                    "PROJECT INDEX CHECK COMPLETED."
                );

                log(
                    results,
                    `PROJECT FOLDERS: ${results.projectFolders.length}`
                );

                log(
                    results,
                    `VALID project.json FILES: ${results.discoveredJSONFiles.length}`
                );

                log(
                    results,
                    `PROJECTS IN INDEX: ${results.indexData?.projects?.length || 0}`
                );

                log(
                    results,
                    `GITHUB INDEX SAVED: ${results.github.saved ? "YES" : "NO"}`
                );

                log(
                    results,
                    `TOKEN REQUESTED: ${results.github.tokenRetrieved ? "YES" : "NO"}`
                );

                log(
                    results,
                    `SAVE RESULT: ${results.github.saveReason}`,
                    results.github.saved ? "SUCCESS" : "WARNING"
                );


                /* -----------------------------------------
                   RELEASE REFRESH LOCK
                ----------------------------------------- */

                releaseRefreshLock();


                /* -----------------------------------------
                   UPDATE SCHEDULE
                ----------------------------------------- */

                dispatchScheduleUpdate(
                    scheduleStatus()
                );


                /* -----------------------------------------
                   DISCOVERY COMPLETED EVENT
                ----------------------------------------- */

                dispatchDiscoveryCompleted(
                    getResults()
                );


                /* -----------------------------------------
                   SCHEDULE NEXT CHECK
                ----------------------------------------- */

                scheduler?.scheduleNext();

            }


            return getResults();

        })();


        try {

            return await runningPromise;

        } finally {

            runningPromise = null;

        }

    }


    /* =====================================================
       AUTOMATIC REFRESH CHECK
    ===================================================== */

    async function checkIfRefreshIsDue(
        trigger = "AUTOMATIC VISIT CHECK"
    ) {

        if (runningPromise) {

            return runningPromise;

        }


        /* ---------------------------------------------
           READ STORED REFRESH TIME
        --------------------------------------------- */

        const stored = readLastRefresh();


        if (stored > lastRefreshAt) {

            lastRefreshAt = stored;

        }


        /* ---------------------------------------------
           CHECK SCHEDULE
        --------------------------------------------- */

        const schedule = scheduleStatus();


        if (!schedule.due) {

            results.github.scheduleReason =
                `Refresh not due. Last refresh: ${new Date(lastRefreshAt).toLocaleString()}. Next refresh: ${new Date(lastRefreshAt + CONFIG.schedule.intervalMinutes * 60000).toLocaleString()}.`;

            results.github.scheduleStatus = "WAITING";


            dispatchScheduleUpdate(schedule);

            scheduler?.scheduleNext();


            return getResults();

        }


        /* ---------------------------------------------
           ACQUIRE REFRESH LOCK
        --------------------------------------------- */

        if (!acquireRefreshLock(results)) {

            const lock = readRefreshLock();


            results.github.scheduleStatus =
                "WAITING_FOR_OTHER_TAB";


            results.github.scheduleReason =
                `Refresh is due, but another tab owns the refresh lock${lock ? ` until ${new Date(lock.expiresAt).toLocaleString()}` : ""}.`;


            log(
                results,
                results.github.scheduleReason,
                "WARNING"
            );


            dispatchScheduleUpdate(schedule);

            scheduler?.scheduleNext();


            return getResults();

        }


        /* ---------------------------------------------
           REFRESH REASON
        --------------------------------------------- */

        const reason = schedule.firstVisit

            ? "No previous successful discovery timestamp exists. Refreshing on this page visit."

            : `Last successful discovery was ${schedule.elapsedMinutes} minutes ago; the ${CONFIG.schedule.intervalMinutes}-minute interval has elapsed.`;


        results.github.scheduleStatus = "DUE";

        results.github.scheduleReason = reason;


        log(
            results,
            `${trigger}: ${reason}`,
            "WARNING"
        );


        return runDiscovery(
            trigger,
            "COMPARE"
        );

    }


    /* =====================================================
       MANUAL PROJECT INDEX CHECK
    ===================================================== */

    function checkProjectIndexNow() {

        if (runningPromise) {

            return runningPromise;

        }


        if (!acquireRefreshLock(results)) {

            const lock = readRefreshLock();


            log(
                results,
                `MANUAL CHECK NOT STARTED: another tab owns the lock${lock ? ` until ${new Date(lock.expiresAt).toLocaleString()}` : ""}.`,
                "WARNING"
            );


            return Promise.resolve(
                getResults()
            );

        }


        return runDiscovery(
            "MANUAL BUTTON",
            "COMPARE"
        );

    }


    /* =====================================================
       FORCE SAVE WITHOUT COMPARISON
    ===================================================== */

    function saveWithoutGitHubComparisonNow() {

        if (runningPromise) {

            return runningPromise.then(
                () => saveWithoutGitHubComparisonNow()
            );

        }


        if (!acquireRefreshLock(results)) {

            const lock = readRefreshLock();


            log(
                results,
                `FORCED SAVE NOT STARTED: another tab owns the lock${lock ? ` until ${new Date(lock.expiresAt).toLocaleString()}` : ""}.`,
                "WARNING"
            );


            return Promise.resolve(
                getResults()
            );

        }


        return runDiscovery(
            "DEBUG FORCE SAVE BUTTON",
            "FORCE"
        );

    }


    /* =====================================================
       DOWNLOAD HELPER
    ===================================================== */

    function downloadText(
        content,
        filename,
        mime
    ) {

        const blob = new Blob(
            [content],
            {
                type: `${mime};charset=utf-8`
            }
        );


        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");


        link.href = url;

        link.download = filename;


        document.body.appendChild(link);

        link.click();

        link.remove();


        setTimeout(
            () => URL.revokeObjectURL(url),
            1000
        );

    }


    /* =====================================================
       GENERATE DEBUG REPORT
    ===================================================== */

    function generateReport() {

        const schedule = scheduleStatus();


        return [

            "PROJECT INDEX DISCOVERY REPORT",

            "========================================",

            `Generated: ${new Date().toLocaleString()}`,

            "",

            "DISCOVERY",

            `Projects directory URL: ${results.projectsDirectory}`,

            `Repository projects path: ${results.projectsDirectoryPath}`,

            `Discovery completed: ${results.completed}`,

            `Discovery running: ${results.isRunning}`,

            `Folders discovered: ${results.projectFolders.length}`,

            `Successful scans: ${results.successfulFolders.length}`,

            `Failed scans: ${results.failedFolders.length}`,

            `Valid JSON files: ${results.discoveredJSONFiles.length}`,

            `Projects in index: ${results.indexData?.projects?.length || 0}`,

            "",

            "SCHEDULE",

            `Refresh interval: ${schedule.intervalMinutes} minutes`,

            `Last refresh: ${schedule.lastRefreshAt || "NEVER"}`,

            `Next refresh: ${schedule.nextRefreshAt}`,

            `Refresh due: ${schedule.due ? "YES" : "NO"}`,

            "",

            "GITHUB",

            `Owner: ${CONFIG.github.owner}`,

            `Repository: ${CONFIG.github.repository}`,

            `Branch: ${CONFIG.github.branch}`,

            `Index path: ${CONFIG.github.filePath}`,

            `GitHub checked: ${results.github.fileChecked}`,

            `GitHub unchanged: ${results.github.unchanged}`,

            `Token retrieved: ${results.github.tokenRetrieved}`,

            `Saved: ${results.github.saved}`,

            `Save reason: ${results.github.saveReason}`,

            "",

            "ERRORS",

            ...results.errors.map(
                (error, index) =>
                    `${index + 1}. ${error.location}: ${error.message}`
            )

        ].join("\n");

    }


    /* =====================================================
       DOWNLOAD DEBUG REPORT
    ===================================================== */

    function downloadReport() {

        downloadText(
            generateReport(),
            `project-index-report-${Date.now()}.txt`,
            "text/plain"
        );

    }


    /* =====================================================
       DOWNLOAD GENERATED PROJECT INDEX
    ===================================================== */

    function downloadIndex() {

        if (!results.indexData) {

            throw new Error(
                "No project index has been generated."
            );

        }


        downloadText(
            JSON.stringify(
                results.indexData,
                null,
                4
            ),
            "project-index.json",
            "application/json"
        );

    }


    /* =====================================================
       MANUAL GITHUB SAVE
    ===================================================== */

    async function manualSave() {

        if (results.isRunning) {

            throw new Error(
                "Cannot manually save while discovery is running."
            );

        }


        if (!results.indexData) {

            throw new Error(
                "Run a project index refresh before saving the index."
            );

        }


        return saveIndexToGitHub(
            results
        );

    }


    /* =====================================================
       SCHEDULER
    ===================================================== */

    scheduler = createScheduler({

        getLastRefresh: () => lastRefreshAt,

        setLastRefresh: value => {

            lastRefreshAt = value;

        },

        checkIfDue: checkIfRefreshIsDue,

        dispatchUpdate: dispatchScheduleUpdate

    });


    /* =====================================================
       PUBLIC CONTROLLER
    ===================================================== */

    return {

        discover: checkProjectIndexNow,

        checkProjectIndexNow,

        startSchedule: scheduler.start,

        stopSchedule: scheduler.stop,

        getResults,

        getScheduleStatus: scheduleStatus,

        getDiscoveredFolders: () =>
            structuredClone(results.projectFolders),

        getDiscoveredJSONFiles: () =>
            structuredClone(results.discoveredJSONFiles),

        getProjectsDirectory: () =>
            results.projectsDirectory,

        getErrors: () =>
            structuredClone(results.errors),

        getScannedDirectories: () =>
            structuredClone(results.scanAttempts),

        getIndexData: () =>
            results.indexData
                ? structuredClone(results.indexData)
                : null,

        getConfiguration: () =>
            structuredClone(CONFIG),

        saveIndexToGitHub: manualSave,

        saveWithoutGitHubComparisonNow,

        generateReport,

        downloadReport,

        downloadIndex

    };

})();


/* =========================================================
   GLOBAL ACCESS
========================================================= */

window.ProjectFolderDiscovery =
    ProjectFolderDiscovery;


/* =========================================================
   START AUTOMATIC SCHEDULE
========================================================= */

ProjectFolderDiscovery.startSchedule();
