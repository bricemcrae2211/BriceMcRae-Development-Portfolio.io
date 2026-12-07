
"use strict";

/* =========================================================
   PROJECT INDEX CONFIGURATION

   GITHUB-BASED PROJECT DISCOVERY

   No local server required.
========================================================= */

const GITHUB_OWNER = "bricemcrae2211";

const GITHUB_REPOSITORY =
    "BriceMcRae-Development-Portfolio.io";

const GITHUB_BRANCH = "main";

const PROJECTS_PATH = "projects";

const PROJECTS_DIRECTORY_API =
    `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPOSITORY}/contents/${PROJECTS_PATH}?ref=${GITHUB_BRANCH}`;

export const CONFIG = Object.freeze({

    /* =========================================
       PROJECT DISCOVERY
    ========================================= */

    projectsDirectoryURL: PROJECTS_DIRECTORY_API,

    projectsDirectoryPath: PROJECTS_PATH,

    requiredJSONFilename: "project.json",

    scanDepth: 1,

    recursiveScanning: false,

    folderRule: "GitHub API entries with type dir are project folders.",

    fileRule: "GitHub API entries with type file are files.",

    /* =========================================
       AUTOMATIC REFRESH
    ========================================= */

    schedule: {
        intervalMinutes: 30
    },

    /* =========================================
       LOCAL REFRESH STORAGE
    ========================================= */

    storage: {
        lastRefreshKey: "projectIndexLastSuccessfulRefresh",
        lockKey: "projectIndexRefreshLock",
        lockDurationMs: 5 * 60 * 1000
    },

    /* =========================================
       GITHUB REPOSITORY
    ========================================= */

    github: {

        owner: GITHUB_OWNER,

        repository: GITHUB_REPOSITORY,

        branch: GITHUB_BRANCH,

        projectsPath: PROJECTS_PATH,

        filePath: "projects/project-index.json",

        apiRoot: "https://api.github.com",

        repositoryURL:
            `https://github.com/${GITHUB_OWNER}/${GITHUB_REPOSITORY}`,

        tokenRetrieverURL:
            new URL(
                "../../js/account/SIgn-Up/signup-token-retriever.js",
                import.meta.url
            ).href
    }

});
