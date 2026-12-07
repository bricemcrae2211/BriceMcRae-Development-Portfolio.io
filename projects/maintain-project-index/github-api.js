    "use strict";

    import { CONFIG } from "./config.js";

    const API_ROOT = "https://api.github.com";

    function headers(token = "") {
        const value = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
        if (token) value.Authorization = `Bearer ${token}`;
        return value;
    }

    export function getGitHubFileAPI() {
        const { owner, repository, filePath, branch } = CONFIG.github;
        return `${API_ROOT}/repos/${owner}/${repository}/contents/${filePath.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(branch)}`;
    }

    export async function readGitHubIndex(token = "") {
        // When a save is required, use the existing GitHub token for the metadata read.
        // This is necessary for private repositories and avoids the unauthenticated
        // HTTP 403 that prevented forced saves from obtaining the current file SHA.
        // Passing a token does not mean the remote JSON is compared.
        const response = await fetch(getGitHubFileAPI(), { headers: headers(token), cache: "no-store" });
        if (response.status === 404) return { exists: false, sha: "", data: null, url: "" };
        if (!response.ok) throw new Error(`GitHub index read failed: HTTP ${response.status}`);
        const file = await response.json();
        const decoded = atob((file.content || "").replace(/\s/g, ""));
        const bytes = Uint8Array.from(decoded, c => c.charCodeAt(0));
        const content = new TextDecoder().decode(bytes);
        return { exists: true, sha: file.sha || "", data: JSON.parse(content), url: file.html_url || "" };
    }

    export async function writeGitHubIndex({ token, sha, content, message }) {
        const { owner, repository, filePath, branch } = CONFIG.github;
        const url = `${API_ROOT}/repos/${owner}/${repository}/contents/${filePath.split("/").map(encodeURIComponent).join("/")}`;
        const body = { message, content: btoa(unescape(encodeURIComponent(content))), branch };
        if (sha) body.sha = sha;
        const response = await fetch(url, { method: "PUT", headers: { ...headers(token), "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.message || `GitHub save failed: HTTP ${response.status}`);
        return { fileURL: result.content?.html_url || "", commitURL: result.commit?.html_url || "" };
    }
