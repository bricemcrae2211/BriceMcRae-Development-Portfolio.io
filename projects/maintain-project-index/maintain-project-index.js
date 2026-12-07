"use strict";

import { CONFIG } from "./maintain-project-index/config.js";
import { createResults, resetResults } from "./maintain-project-index/state.js";
import { log, recordError } from "./maintain-project-index/logging.js";
import { discoverProjectFolders } from "./maintain-project-index/discovery.js";
import { scanProjectFolders } from "./maintain-project-index/scanner.js";
import { buildProjectIndex } from "./maintain-project-index/index-builder.js";
import { saveIndexToGitHub } from "./maintain-project-index/github-save.js";
import { readLastRefresh, writeLastRefresh } from "./maintain-project-index/refresh-storage.js";
import { acquireRefreshLock, readRefreshLock, releaseRefreshLock } from "./maintain-project-index/refresh-lock.js";
import { dispatchScheduleUpdate, dispatchDiscoveryCompleted } from "./maintain-project-index/event-dispatcher.js";
import { createScheduler } from "./maintain-project-index/scheduler.js";

const ProjectFolderDiscovery = (() => {
    const results = createResults();
    let lastRefreshAt = readLastRefresh();
    let runningPromise = null;
    let scheduler;

    function scheduleStatus() { return scheduler.status(); }
    function getResults() { const snapshot = structuredClone(results); snapshot.schedule = scheduleStatus(); return snapshot; }

    async function runDiscovery(runType = "AUTOMATIC", saveMode = "COMPARE") {
        if (runningPromise) return runningPromise;
        runningPromise = (async () => {
            resetResults(results);
            results.isRunning = true;
            results.startedAt = new Date().toISOString();
            results.projectsDirectory = CONFIG.projectsDirectoryURL;
            results.projectsDirectoryPath = new URL(CONFIG.projectsDirectoryURL).pathname;
            results.github.saveReason = `${runType} refresh started. Waiting for local discovery and GitHub comparison.`;
            try {
                log(results, `REFRESH TYPE: ${runType}`);
                log(results, `PROJECTS DIRECTORY: ${results.projectsDirectory}`);
                log(results, "FOLDER RULE: A direct entry without a period is a folder; entries with a period are files.");
                log(results, "SCAN DEPTH: 1. RECURSIVE SCANNING: FALSE.");
                await discoverProjectFolders(results);
                await scanProjectFolders(results);
                buildProjectIndex(results);
                // Missing or invalid project.json files remain visible in the
                // generated index with jsonFiles: []. They do not block saving.
                await saveIndexToGitHub(results, { skipComparison: saveMode === "FORCE" });
            } catch (error) {
                results.github.error = error.message;
                if (!results.github.saveReason || results.github.saveReason.includes("refresh started")) results.github.saveReason = `NOT SAVED: ${error.message}`;
                recordError(results, "DISCOVERY OR GITHUB SAVE", error.message);
            } finally {
                results.isRunning = false;
                results.completed = true;
                results.completedAt = new Date().toISOString();
                lastRefreshAt = Date.now();
                writeLastRefresh(results, lastRefreshAt);
                log(results, "PROJECT INDEX CHECK COMPLETED.");
                log(results, `PROJECT FOLDERS: ${results.projectFolders.length}`);
                log(results, `VALID project.json FILES: ${results.discoveredJSONFiles.length}`);
                log(results, `PROJECTS IN INDEX: ${results.indexData?.projects?.length || 0}`);
                log(results, `GITHUB INDEX SAVED: ${results.github.saved ? "YES" : "NO"}`);
                log(results, `TOKEN REQUESTED: ${results.github.tokenRetrieved ? "YES" : "NO"}`);
                log(results, `SAVE RESULT: ${results.github.saveReason}`, results.github.saved ? "SUCCESS" : "WARNING");
                releaseRefreshLock();
                dispatchScheduleUpdate(scheduleStatus());
                dispatchDiscoveryCompleted(getResults());
                scheduler?.scheduleNext();
            }
            return getResults();
        })();
        try { return await runningPromise; }
        finally { runningPromise = null; }
    }

    async function checkIfRefreshIsDue(trigger = "AUTOMATIC VISIT CHECK") {
        if (runningPromise) return runningPromise;
        const stored = readLastRefresh();
        if (stored > lastRefreshAt) lastRefreshAt = stored;
        const schedule = scheduleStatus();
        if (!schedule.due) {
            results.github.scheduleReason = `Refresh not due. Last refresh: ${new Date(lastRefreshAt).toLocaleString()}. Next refresh: ${new Date(lastRefreshAt + CONFIG.schedule.intervalMinutes * 60000).toLocaleString()}.`;
            results.github.scheduleStatus = "WAITING";
            dispatchScheduleUpdate(schedule);
            scheduler?.scheduleNext();
            return getResults();
        }
        if (!acquireRefreshLock(results)) {
            const lock = readRefreshLock();
            results.github.scheduleStatus = "WAITING_FOR_OTHER_TAB";
            results.github.scheduleReason = `Refresh is due, but another tab owns the refresh lock${lock ? ` until ${new Date(lock.expiresAt).toLocaleString()}` : ""}.`;
            log(results, results.github.scheduleReason, "WARNING");
            dispatchScheduleUpdate(schedule);
            scheduler?.scheduleNext();
            return getResults();
        }
        const reason = schedule.firstVisit ? "No previous refresh timestamp exists. Refreshing on this page visit." : `Last completed check was ${schedule.elapsedMinutes} minutes ago; the 30-minute interval has elapsed.`;
        results.github.scheduleStatus = "DUE";
        results.github.scheduleReason = reason;
        log(results, `${trigger}: ${reason}`, "WARNING");
        return runDiscovery(trigger, "COMPARE");
    }

    function checkProjectIndexNow() {
        if (runningPromise) return runningPromise;
        if (!acquireRefreshLock(results)) {
            const lock = readRefreshLock();
            log(results, `MANUAL CHECK NOT STARTED: another tab owns the lock${lock ? ` until ${new Date(lock.expiresAt).toLocaleString()}` : ""}.`, "WARNING");
            return Promise.resolve(getResults());
        }
        return runDiscovery("MANUAL BUTTON", "COMPARE");
    }

    function saveWithoutGitHubComparisonNow() {
        if (runningPromise) return runningPromise.then(() => saveWithoutGitHubComparisonNow());
        if (!acquireRefreshLock(results)) {
            const lock = readRefreshLock();
            log(results, `FORCED SAVE NOT STARTED: another tab owns the lock${lock ? ` until ${new Date(lock.expiresAt).toLocaleString()}` : ""}.`, "WARNING");
            return Promise.resolve(getResults());
        }
        return runDiscovery("DEBUG FORCE SAVE BUTTON", "FORCE");
    }

    function downloadText(content, filename, mime) {
        const blob = new Blob([content], { type: `${mime};charset=utf-8` });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function generateReport() {
        const s = scheduleStatus();
        return ["PROJECT INDEX DISCOVERY REPORT", "========================================", `Generated: ${new Date().toLocaleString()}`, `Projects directory: ${results.projectsDirectory}`, `Folders discovered: ${results.projectFolders.length}`, `Successful scans: ${results.successfulFolders.length}`, `Failed scans: ${results.failedFolders.length}`, `Valid JSON files: ${results.discoveredJSONFiles.length}`, `Projects in index: ${results.indexData?.projects?.length || 0}`, `Refresh interval: ${s.intervalMinutes} minutes`, `Last refresh: ${s.lastRefreshAt || "NEVER"}`, `Next refresh: ${s.nextRefreshAt}`, `Refresh due: ${s.due ? "YES" : "NO"}`, `GitHub checked: ${results.github.fileChecked}`, `GitHub unchanged: ${results.github.unchanged}`, `Token retrieved: ${results.github.tokenRetrieved}`, `Saved: ${results.github.saved}`, `Save reason: ${results.github.saveReason}`, "", "ERRORS", ...results.errors.map((e, i) => `${i + 1}. ${e.location}: ${e.message}`)].join("\n");
    }

    function downloadReport() { downloadText(generateReport(), `project-index-report-${Date.now()}.txt`, "text/plain"); }
    function downloadIndex() { if (!results.indexData) throw new Error("No project index has been generated."); downloadText(JSON.stringify(results.indexData, null, 4), "project-index.json", "application/json"); }
    async function manualSave() {
        if (results.isRunning) throw new Error("Cannot manually save while discovery is running.");
        if (!results.indexData) throw new Error("Run a project index refresh before saving the index.");
        return saveIndexToGitHub(results);
    }

    scheduler = createScheduler({ getLastRefresh: () => lastRefreshAt, setLastRefresh: value => { lastRefreshAt = value; }, checkIfDue: checkIfRefreshIsDue, dispatchUpdate: dispatchScheduleUpdate });

    return {
        discover: checkProjectIndexNow, checkProjectIndexNow, startSchedule: scheduler.start, stopSchedule: scheduler.stop,
        getResults, getScheduleStatus: scheduleStatus,
        getDiscoveredFolders: () => structuredClone(results.projectFolders),
        getDiscoveredJSONFiles: () => structuredClone(results.discoveredJSONFiles),
        getProjectsDirectory: () => results.projectsDirectory,
        getErrors: () => structuredClone(results.errors),
        getScannedDirectories: () => structuredClone(results.scanAttempts),
        getIndexData: () => results.indexData ? structuredClone(results.indexData) : null,
        getConfiguration: () => structuredClone(CONFIG), saveIndexToGitHub: manualSave,
        saveWithoutGitHubComparisonNow,
        generateReport, downloadReport, downloadIndex
    };
})();

window.ProjectFolderDiscovery = ProjectFolderDiscovery;
ProjectFolderDiscovery.startSchedule();
