"use strict";

import { CONFIG } from "./config.js";
import { readGitHubIndex, writeGitHubIndex } from "./github-api.js";
import { log } from "./logging.js";

function normalize(value) {
    if (Array.isArray(value)) return `[${value.map(normalize).join(",")}]`;
    if (value && typeof value === "object") {
        return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${normalize(value[key])}`).join(",")}}`;
    }
    return JSON.stringify(value);
}

async function retrieveToken() {
    const module = await import(CONFIG.github.tokenRetrieverURL);
    if (typeof module.requestGitHubToken !== "function") {
        throw new Error("requestGitHubToken() was not exported by signup-token-retriever.js.");
    }

    const result = await module.requestGitHubToken();
    const token = typeof result === "string"
        ? result
        : result?.token || result?.accessToken || result?.githubToken || "";

    if (!token) throw new Error("The existing GitHub token retriever did not return a usable token.");
    return token;
}

function resetGitHubStatus(github, skipComparison) {
    github.filePath = CONFIG.github.filePath;
    github.fileChecked = false;
    github.fileExisted = false;
    github.unchanged = false;
    github.updateRequired = false;
    github.tokenRetrieved = false;
    github.saved = false;
    github.comparisonSkipped = !!skipComparison;
    github.error = "";
    github.saveReason = "";
}

export async function saveIndexToGitHub(results, options = {}) {
    const github = results.github;
    const skipComparison = options.skipComparison === true;
    resetGitHubStatus(github, skipComparison);

    if (!results.indexData || !Array.isArray(results.indexData.projects)) {
        throw new Error("No generated project JSON index is available to save.");
    }

    const localContent = JSON.stringify(results.indexData, null, 4);

    try {
        let remote;

        if (!skipComparison) {
            remote = await readGitHubIndex();
            github.fileChecked = true;
            github.fileExisted = remote.exists;
            github.fileURL = remote.url;

            const remoteMatches = remote.exists && normalize(remote.data) === normalize(results.indexData);
            if (remoteMatches) {
                github.unchanged = true;
                github.saveReason = "NOT SAVED: the local JSON index exactly matches GitHub. No token was requested.";
                log(results, github.saveReason);
                return { saved: false, unchanged: true };
            }

            github.updateRequired = true;
            log(results, remote.exists
                ? "GitHub JSON index differs from local discovery. A token is now required."
                : "GitHub JSON index does not exist. A token is now required.");
        } else {
            github.updateRequired = true;
            github.saveReason = "FORCED SAVE: GitHub content comparison was skipped by the debug button.";
            log(results, github.saveReason, "WARNING");
        }

        // A token is deliberately requested for a forced save even when the
        // local index might already match the remote index.
        const token = await retrieveToken();
        github.tokenRetrieved = true;

        // GitHub's Contents API requires the current SHA when replacing an
        // existing file. In forced mode this is a metadata read only: the
        // remote JSON is not compared with the local JSON.
        const latest = await readGitHubIndex(token);
        github.fileChecked = true;
        github.fileExisted = latest.exists;
        github.fileURL = latest.url;

        if (!skipComparison && latest.exists && normalize(latest.data) === normalize(results.indexData)) {
            github.unchanged = true;
            github.updateRequired = false;
            github.saveReason = "NOT SAVED: GitHub was updated by another process before the write. No commit was needed.";
            log(results, github.saveReason);
            return { saved: false, unchanged: true };
        }

        const saved = await writeGitHubIndex({
            token,
            sha: latest.sha,
            content: localContent,
            message: skipComparison
                ? "Force save project JSON index"
                : "Update project JSON index"
        });

        github.saved = true;
        github.fileCreated = !latest.exists;
        github.fileUpdated = latest.exists;
        github.fileURL = saved.fileURL;
        github.commitURL = saved.commitURL;
        github.saveReason = latest.exists
            ? (skipComparison
                ? "SAVED: Forced GitHub JSON index update completed without comparing remote content."
                : "SAVED: GitHub JSON index was updated because its contents differed.")
            : "SAVED: GitHub JSON index was created.";

        log(results, github.saveReason, "SUCCESS");
        return saved;
    } catch (error) {
        github.error = error.message;
        github.saveReason = `NOT SAVED: ${error.message}`;
        log(results, github.saveReason, "ERROR");
        throw error;
    }
}
