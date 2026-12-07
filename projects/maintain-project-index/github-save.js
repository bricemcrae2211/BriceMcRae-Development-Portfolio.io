
"use strict";

import { CONFIG } from "./config.js";
import {
    readGitHubIndex,
    writeGitHubIndex
} from "./github-api.js";

import { log } from "./logging.js";

/* =========================================================
   GITHUB PROJECT INDEX SAVE

   01. Compare existing GitHub index.
   02. Skip save when unchanged.
   03. Retrieve encrypted-token system token.
   04. Read current SHA.
   05. Create or update project-index.json.
========================================================= */

function normalize(value) {

    if (Array.isArray(value)) {

        return `[${value.map(normalize).join(",")}]`;

    }

    if (value && typeof value === "object") {

        return `{${Object.keys(value)
            .sort()
            .map(key =>
                `${JSON.stringify(key)}:${normalize(value[key])}`
            )
            .join(",")}}`;

    }

    return JSON.stringify(value);
}

async function retrieveToken() {

    const module = await import(
        CONFIG.github.tokenRetrieverURL
    );

    if (
        typeof module.requestGitHubToken !== "function"
    ) {

        throw new Error(
            "requestGitHubToken() was not exported by signup-token-retriever.js."
        );

    }

    const result = await module.requestGitHubToken();

    const token = typeof result === "string"
        ? result
        : result?.token ||
          result?.accessToken ||
          result?.githubToken ||
          "";

    if (!token) {

        throw new Error(
            "The GitHub token retriever did not return a usable token."
        );

    }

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

    github.fileCreated = false;

    github.fileUpdated = false;

    github.fileURL = "";

    github.commitURL = "";

    github.error = "";

    github.saveReason = "";

}

export async function saveIndexToGitHub(results, options = {}) {

    const github = results.github;

    const skipComparison =
        options.skipComparison === true;

    resetGitHubStatus(github, skipComparison);

    if (
        !results.indexData ||
        !Array.isArray(results.indexData.projects)
    ) {

        throw new Error(
            "No generated project JSON index is available to save."
        );

    }

    const localContent = JSON.stringify(
        results.indexData,
        null,
        4
    );

    try {

        let remote;

        /* =====================================
           NORMAL COMPARISON
        ===================================== */

        if (!skipComparison) {

            remote = await readGitHubIndex();

            github.fileChecked = true;

            github.fileExisted = remote.exists;

            github.fileURL = remote.url;

            const remoteMatches =
                remote.exists &&
                normalize(remote.data) ===
                normalize(results.indexData);

            if (remoteMatches) {

                github.unchanged = true;

                github.saveReason =
                    "NOT SAVED: GitHub index already matches local discovery. No token was requested.";

                log(results, github.saveReason);

                return {
                    saved: false,
                    unchanged: true
                };

            }

            github.updateRequired = true;

            log(
                results,
                remote.exists
                    ? "GITHUB INDEX DIFFERS. TOKEN REQUIRED FOR UPDATE."
                    : "GITHUB INDEX DOES NOT EXIST. TOKEN REQUIRED FOR CREATION.",
                "WARNING"
            );

        } else {

            github.updateRequired = true;

            github.saveReason =
                "FORCED SAVE: GitHub comparison skipped.";

            log(
                results,
                github.saveReason,
                "WARNING"
            );

        }

        /* =====================================
           RETRIEVE TOKEN
        ===================================== */

        const token = await retrieveToken();

        github.tokenRetrieved = true;

        log(
            results,
            "GITHUB TOKEN RETRIEVED SUCCESSFULLY."
        );

        /* =====================================
           READ CURRENT SHA
        ===================================== */

        const latest = await readGitHubIndex(token);

        github.fileChecked = true;

        github.fileExisted = latest.exists;

        github.fileURL = latest.url;

        if (
            !skipComparison &&
            latest.exists &&
            normalize(latest.data) ===
                normalize(results.indexData)
        ) {

            github.unchanged = true;

            github.updateRequired = false;

            github.saveReason =
                "NOT SAVED: GitHub index was updated by another process.";

            log(results, github.saveReason);

            return {
                saved: false,
                unchanged: true
            };

        }

        /* =====================================
           SAVE TO GITHUB
        ===================================== */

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
            ? "SAVED: Existing GitHub project index updated."
            : "SAVED: New GitHub project index created.";

        log(
            results,
            github.saveReason,
            "SUCCESS"
        );

        return saved;

    } catch (error) {

        github.error = error.message;

        github.saveReason =
            `NOT SAVED: ${error.message}`;

        log(
            results,
            github.saveReason,
            "ERROR"
        );

        throw error;

    }
}
