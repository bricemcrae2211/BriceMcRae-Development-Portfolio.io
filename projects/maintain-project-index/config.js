
"use strict";

/* =========================================================
   PROJECT INDEX CONFIGURATION
   GITHUB REST API
========================================================= */

const OWNER = "bricemcrae2211";
const REPOSITORY = "BriceMcRae-Development-Portfolio.io";
const BRANCH = "main";
const PROJECTS_PATH = "projects";

const API_ROOT = "https://api.github.com";

const ENCODED_PROJECTS_PATH = PROJECTS_PATH
    .split("/")
    .filter(Boolean)
    .map(encodeURIComponent)
    .join("/");

const PROJECTS_API_URL =
    `${API_ROOT}/repos/${OWNER}/${REPOSITORY}/contents/` +
    `${ENCODED_PROJECTS_PATH}?ref=${encodeURIComponent(BRANCH)}`;

export const CONFIG = Object.freeze({

    /* PROJECT DISCOVERY */

    projectsDirectoryURL: PROJECTS_API_URL,
    projectsDirectoryPath: PROJECTS_PATH,

    requiredJSONFilename: "project.json",

    scanDepth: 1,
    recursiveScanning: false,

    folderRule: "GitHub API entry type dir identifies a directory.",
    fileRule: "GitHub API entry type file identifies a file.",

    /* AUTOMATIC REFRESH */

    schedule: {
        intervalMinutes: 30
    },

    /* LOCAL STORAGE */

    storage: {
        lastRefreshKey: "projectIndexLastSuccessfulRefresh",
        lockKey: "projectIndexRefreshLock",
        lockDurationMs: 5 * 60 * 1000
    },

    /* GITHUB */

    github: {

        owner: OWNER,
        repository: REPOSITORY,
        branch: BRANCH,

        projectsPath: PROJECTS_PATH,

        filePath: "projects/project-index.json",

        apiRoot: API_ROOT,

        repositoryURL:
            `https://github.com/${OWNER}/${REPOSITORY}`,

        tokenRetrieverURL:
            new URL(
                "../../js/account/SIgn-Up/signup-token-retriever.js",
                import.meta.url
            ).href
    }

});
