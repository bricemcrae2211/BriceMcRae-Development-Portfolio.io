"use strict";

const PROJECTS_DIRECTORY_URL = new URL("../", import.meta.url);

export const CONFIG = Object.freeze({
    projectsDirectoryURL: PROJECTS_DIRECTORY_URL.href,
    requiredJSONFilename: "project.json",
    scanDepth: 1,
    recursiveScanning: false,
    folderRule: "A direct directory-listing entry whose name has no period is a folder.",
    fileRule: "A direct directory-listing entry whose name has a period is a file.",
    schedule: { intervalMinutes: 30 },
    storage: {
        lastRefreshKey: "projectIndexLastSuccessfulRefresh",
        lockKey: "projectIndexRefreshLock",
        lockDurationMs: 5 * 60 * 1000
    },
    github: {
        owner: "bricemcrae2211",
        repository: "BriceMcRae-Development-Portfolio.io",
        branch: "main",
        filePath: "projects/project-index.json",
        tokenRetrieverURL: new URL("../../js/account/SIgn-Up/signup-token-retriever.js", import.meta.url).href
    }
});
