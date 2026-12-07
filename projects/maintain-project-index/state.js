"use strict";

export function createResults() {
    return {
        isRunning: false, completed: false, startedAt: "", completedAt: "",
        projectsDirectory: "", projectsDirectoryPath: "",
        projectFolders: [], discoveredJSONFiles: [], successfulFolders: [],
        failedFolders: [], scanAttempts: [], ignoredEntries: [], errors: [],
        events: [], indexData: null,
        github: {
            filePath: "", fileChecked: false, fileExisted: false,
            unchanged: false, updateRequired: false, tokenRetrieved: false, comparisonSkipped: false,
            fileCreated: false, fileUpdated: false, saved: false,
            fileURL: "", commitURL: "", error: "", saveReason: "",
            scheduleReason: "", scheduleStatus: ""
        }
    };
}

export function resetResults(results) {
    const fresh = createResults();
    for (const key of Object.keys(fresh)) results[key] = fresh[key];
}
