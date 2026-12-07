
"use strict";

import { CONFIG } from "./config.js";
import { log } from "./logging.js";

const API_ROOT = "https://api.github.com";

function getProjectsAPIURL() {
    const { owner, repository, branch } = CONFIG.github;

    const path = (CONFIG.github.projectsPath || "projects")
        .split("/")
        .filter(Boolean)
        .map(encodeURIComponent)
        .join("/");

    return `${API_ROOT}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}/contents/${path}?ref=${encodeURIComponent(branch)}`;
}

async function getGitHubDirectory(url) {
    const response = await fetch(url, {
        method: "GET",
        headers: {
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28"
        },
        cache: "no-store"
    });

    if (!response.ok) {
        let details = "";

        try {
            const result = await response.json();
            details = result.message || "";
        } catch {}

        throw new Error(
            `GitHub projects directory request failed: HTTP ${response.status}` +
            (details ? ` - ${details}` : "")
        );
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
        throw new Error("GitHub returned an invalid projects directory listing.");
    }

    return data;
}

export async function discoverProjectFolders(results) {

    const rootURL = getProjectsAPIURL();

    log(results, "CONNECTING TO GITHUB REST API.");
    log(results, `GITHUB PROJECTS DIRECTORY: ${rootURL}`);

    const entries = await getGitHubDirectory(rootURL);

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
        .sort((a, b) => a.name.localeCompare(b.name));

    results.projectFolders = folders;

    log(results, `GITHUB DIRECTORY ENTRIES: ${entries.length}`);
    log(results, `DIRECT PROJECT FOLDERS DISCOVERED: ${folders.length}`);

    if (!folders.length) {
        log(results, "NO PROJECT DIRECTORIES WERE FOUND.", "WARNING");
    }

    return folders;
}
