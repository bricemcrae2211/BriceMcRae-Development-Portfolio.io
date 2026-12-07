
"use strict";

import { CONFIG } from "./config.js";
import { log } from "./logging.js";

/* =========================================================
   PROJECT FOLDER DISCOVERY

   Reads direct project folders from GitHub.

   DOES NOT USE:
   - GitHub Pages directory listings
   - Apache directory listings
   - Local Node server
   - Recursive folder scanning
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
            `GitHub projects directory request failed: HTTP ${response.status}` +
            (message ? ` - ${message}` : "")
        );
    }

    const entries = await response.json();

    if (!Array.isArray(entries)) {
        throw new Error(
            "GitHub did not return a valid directory listing."
        );
    }

    return entries;
}

export async function discoverProjectFolders(results) {

    const apiURL = CONFIG.projectsDirectoryURL;

    results.projectsDirectory = apiURL;
    results.projectsDirectoryPath =
        CONFIG.projectsDirectoryPath;

    log(results, "PROJECT DISCOVERY METHOD: GITHUB REST API");
    log(results, `GITHUB PROJECTS API: ${apiURL}`);

    log(
        results,
        "READING DIRECT PROJECT FOLDERS FROM GITHUB."
    );

    const entries = await requestGitHubDirectory(apiURL);

    const folders = entries
        .filter(entry =>
            entry.type === "dir" &&
            typeof entry.name === "string" &&
            typeof entry.path === "string"
        )
        .map(entry => ({

            name: entry.name,

            path: entry.path,

            url: entry.html_url || "",

            apiURL: entry.url || "",

            discoveredFromListing: true

        }))
        .sort((a, b) =>
            a.name.localeCompare(b.name)
        );

    results.projectFolders = folders;

    log(results, `TOTAL GITHUB ENTRIES: ${entries.length}`);

    log(
        results,
        `DIRECT PROJECT FOLDERS FOUND: ${folders.length}`
    );

    for (const folder of folders) {

        log(
            results,
            `PROJECT FOLDER FOUND: ${folder.name}`
        );

    }

    if (!folders.length) {

        log(
            results,
            "NO DIRECT PROJECT FOLDERS FOUND.",
            "WARNING"
        );

    }

    return folders;
}
