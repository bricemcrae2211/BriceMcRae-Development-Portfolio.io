
"use strict";

import { CONFIG } from "./config.js";
import { log } from "./logging.js";

const API_ROOT = "https://api.github.com";

function getFolderAPIURL(path) {

    const { owner, repository, branch } = CONFIG.github;

    const encodedPath = path
        .split("/")
        .filter(Boolean)
        .map(encodeURIComponent)
        .join("/");

    return `${API_ROOT}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`;
}

async function requestGitHubDirectory(url) {

    const response = await fetch(url, {
        method: "GET",
        headers: {
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28"
        },
        cache: "no-store"
    });

    if (!response.ok) {
        let message = "";

        try {
            const result = await response.json();
            message = result.message || "";
        } catch {}

        throw new Error(
            `GitHub directory scan failed: HTTP ${response.status}` +
            (message ? ` - ${message}` : "")
        );
    }

    const result = await response.json();

    if (!Array.isArray(result)) {
        throw new Error("GitHub returned invalid folder contents.");
    }

    return result;
}

async function readProjectJSON(file) {

    if (!file.download_url) {
        throw new Error("GitHub did not provide a project.json download URL.");
    }

    const response = await fetch(file.download_url, {
        method: "GET",
        cache: "no-store"
    });

    if (!response.ok) {
        throw new Error(
            `project.json download failed: HTTP ${response.status}`
        );
    }

    const parsed = await response.json();

    if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed)
    ) {
        throw new Error("project.json does not contain a valid JSON object.");
    }

    return parsed;
}

export async function scanProjectFolders(results) {

    for (const folder of results.projectFolders) {

        const attempt = {
            folder: folder.name,
            url: folder.url,
            status: "SCANNING",
            jsonFound: false,
            jsonURL: "",
            error: ""
        };

        results.scanAttempts.push(attempt);

        try {

            log(results, `SCANNING GITHUB FOLDER: ${folder.path}`);

            const apiURL = getFolderAPIURL(folder.path);
            const entries = await requestGitHubDirectory(apiURL);

            // Only direct files named project.json are accepted.
            const projectFile = entries.find(entry =>
                entry.type === "file" &&
                entry.name === CONFIG.requiredJSONFilename &&
                entry.path === `${folder.path}/${CONFIG.requiredJSONFilename}`
            );

            if (!projectFile) {

                attempt.status = "MISSING_JSON";
                attempt.error =
                    `${CONFIG.requiredJSONFilename} is missing directly inside this folder.`;

                results.failedFolders.push({
                    name: folder.name,
                    url: folder.url,
                    reason: attempt.error,
                    missingJSON: true
                });

                log(
                    results,
                    `MISSING JSON: ${folder.name}`,
                    "WARNING"
                );

                continue;
            }

            const parsed = await readProjectJSON(projectFile);

            results.discoveredJSONFiles.push({
                folder: folder.name,
                name: CONFIG.requiredJSONFilename,
                url: projectFile.download_url,
                path: projectFile.path,
                valid: true
            });

            const success = {
                name: folder.name,
                url: folder.url,
                jsonFound: true,
                jsonURL: projectFile.download_url
            };

            results.successfulFolders.push(success);

            attempt.status = "SUCCESS";
            attempt.jsonFound = true;
            attempt.jsonURL = projectFile.download_url;

            log(
                results,
                `SUCCESS: ${folder.name} contains valid project.json.`
            );

        } catch (error) {

            attempt.status = "FAILED";
            attempt.error = error.message;

            results.failedFolders.push({
                name: folder.name,
                url: folder.url,
                reason: error.message,
                missingJSON: false
            });

            log(
                results,
                `SCAN FAILED: ${folder.name}: ${error.message}`,
                "WARNING"
            );
        }
    }

    return results.scanAttempts;
}
