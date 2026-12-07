
"use strict";

import { CONFIG } from "./config.js";

const API_ROOT = CONFIG.github.apiRoot;

function headers(token = "") {

    const value = {

        Accept: "application/vnd.github+json",

        "X-GitHub-Api-Version": "2022-11-28"

    };

    if (token) {
        value.Authorization = `Bearer ${token}`;
    }

    return value;
}

function getFileAPIURL() {

    const github = CONFIG.github;

    const encodedPath = github.filePath
        .split("/")
        .filter(Boolean)
        .map(encodeURIComponent)
        .join("/");

    return (
        `${API_ROOT}/repos/` +
        `${encodeURIComponent(github.owner)}/` +
        `${encodeURIComponent(github.repository)}/contents/` +
        `${encodedPath}?ref=${encodeURIComponent(github.branch)}`
    );
}

export function getGitHubFileAPI() {

    return getFileAPIURL();

}

export async function readGitHubIndex(token = "") {

    const response = await fetch(
        getFileAPIURL(),
        {
            method: "GET",
            headers: headers(token),
            cache: "no-store"
        }
    );

    if (response.status === 404) {

        return {

            exists: false,

            sha: "",

            data: null,

            url: ""

        };

    }

    if (!response.ok) {

        let message = "";

        try {
            const result = await response.json();
            message = result.message || "";
        } catch {}

        throw new Error(
            `GitHub index read failed: HTTP ${response.status}` +
            (message ? ` - ${message}` : "")
        );

    }

    const file = await response.json();

    const decoded = atob(
        (file.content || "").replace(/\s/g, "")
    );

    const bytes = Uint8Array.from(
        decoded,
        character => character.charCodeAt(0)
    );

    const content = new TextDecoder().decode(bytes);

    let data;

    try {

        data = JSON.parse(content);

    } catch {

        throw new Error(
            "The existing GitHub project-index.json contains invalid JSON."
        );

    }

    return {

        exists: true,

        sha: file.sha || "",

        data,

        url: file.html_url || ""

    };
}

export async function writeGitHubIndex({

    token,

    sha,

    content,

    message

}) {

    if (!token) {
        throw new Error("A GitHub token is required to save the index.");
    }

    const github = CONFIG.github;

    const encodedPath = github.filePath
        .split("/")
        .filter(Boolean)
        .map(encodeURIComponent)
        .join("/");

    const url =
        `${API_ROOT}/repos/` +
        `${encodeURIComponent(github.owner)}/` +
        `${encodeURIComponent(github.repository)}/contents/` +
        encodedPath;

    const body = {

        message,

        content: btoa(
            unescape(
                encodeURIComponent(content)
            )
        ),

        branch: github.branch

    };

    if (sha) {
        body.sha = sha;
    }

    const response = await fetch(url, {

        method: "PUT",

        headers: {

            ...headers(token),

            "Content-Type": "application/json"

        },

        body: JSON.stringify(body)

    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {

        throw new Error(
            result.message ||
            `GitHub index save failed: HTTP ${response.status}`
        );

    }

    return {

        fileURL: result.content?.html_url || "",

        commitURL: result.commit?.html_url || ""

    };
}
