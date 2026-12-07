
"use strict";

import { CONFIG } from "./config.js";
import { log } from "./logging.js";

/* =========================================================
   PROJECT FOLDER SCANNER

   SCAN DEPTH: 1

   Looks for project.json directly inside each
   project directory.

   Other files and nested folders are ignored.
========================================================= */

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
            `GitHub folder request failed: HTTP ${response.status}` +
            (message ? ` - ${message}` : "")
        );
    }

    const entries = await response.json();

    if (!Array.isArray(entries)) {
        throw new Error(
            "GitHub returned invalid folder contents."
        );
    }

    return entries;
}

function getFolderAPIURL(path) {

    const github = CONFIG.github;

    const encodedPath = path
        .split("/")
        .filter(Boolean)
        .map(encodeURIComponent)
        .join("/");

    return (
        `${github.apiRoot}/repos/` +
        `${encodeURIComponent(github.owner)}/` +
        `${encodeURIComponent(github.repository)}/contents/` +
        `${encodedPath}?ref=${encodeURIComponent(github.branch)}`
    );
}

async function readProjectJSON(file) {

    if (!file.download_url) {

        throw new Error(
            "GitHub did not provide a project.json download URL."
        );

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

        throw new Error(
            "project.json does not contain a valid JSON object."
        );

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

            log(
                results,
                `SCANNING PROJECT: ${folder.name}`
            );

            const apiURL = getFolderAPIURL(folder.path);

            const entries =
                await requestGitHubDirectory(apiURL);

            log(
                results,
                `GITHUB FILES FOUND IN ${folder.name}: ${entries.length}`
            );

            const projectFile = entries.find(entry =>

                entry.type === "file" &&

                entry.name === CONFIG.requiredJSONFilename &&

                entry.path ===
                    `${folder.path}/${CONFIG.requiredJSONFilename}`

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
                    `MISSING PROJECT JSON: ${folder.name}`,
                    "WARNING"
                );

                continue;
            }

            await readProjectJSON(projectFile);

            results.discoveredJSONFiles.push({

                folder: folder.name,

                name: CONFIG.requiredJSONFilename,

                url: projectFile.download_url,

                path: projectFile.path,

                valid: true

            });

            results.successfulFolders.push({

                name: folder.name,

                url: folder.url,

                jsonFound: true,

                jsonURL: projectFile.download_url

            });

            attempt.status = "SUCCESS";

            attempt.jsonFound = true;

            attempt.jsonURL = projectFile.download_url;

            log(
                results,
                `SUCCESS: VALID project.json FOUND IN ${folder.name}.`,
                "SUCCESS"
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
                `PROJECT SCAN FAILED: ${folder.name}: ${error.message}`,
                "ERROR"
            );

        }

    }

    return results.scanAttempts;
}
