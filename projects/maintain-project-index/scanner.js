"use strict";

import { CONFIG } from "./config.js";
import { log } from "./logging.js";

function safeDecode(value) {
    try { return decodeURIComponent(value); }
    catch { return value; }
}

function isDirectRequiredJSON(anchor, folderURL) {
    const href = anchor.getAttribute("href") || "";
    if (!href || href.startsWith("?") || href.startsWith("#")) return false;

    let url;
    try { url = new URL(href, folderURL); }
    catch { return false; }

    const folder = new URL(folderURL);
    if (url.origin !== folder.origin) return false;
    if (!url.pathname.startsWith(folder.pathname)) return false;

    const relative = url.pathname.slice(folder.pathname.length);
    if (!relative || relative.includes("/")) return false;

    return safeDecode(relative) === CONFIG.requiredJSONFilename;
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
            const response = await fetch(folder.url, { cache: "no-store" });
            if (!response.ok) throw new Error(`Folder request failed: HTTP ${response.status}`);

            const html = await response.text();
            const doc = new DOMParser().parseFromString(html, "text/html");
            const target = [...doc.querySelectorAll("a[href]")].find(anchor =>
                isDirectRequiredJSON(anchor, folder.url)
            );

            if (!target) {
                attempt.status = "MISSING_JSON";
                attempt.error = `${CONFIG.requiredJSONFilename} is missing directly inside this folder.`;
                results.failedFolders.push({
                    name: folder.name,
                    url: folder.url,
                    reason: attempt.error,
                    missingJSON: true
                });
                log(results, `MISSING JSON ${folder.name}: ${attempt.error}`, "WARNING");
                continue;
            }

            const jsonURL = new URL(target.getAttribute("href"), folder.url).href;
            const jsonResponse = await fetch(jsonURL, { cache: "no-store" });
            if (!jsonResponse.ok) throw new Error(`${CONFIG.requiredJSONFilename} request failed: HTTP ${jsonResponse.status}`);

            const parsed = await jsonResponse.json();
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
                throw new Error(`${CONFIG.requiredJSONFilename} does not contain a valid JSON object.`);
            }

            results.discoveredJSONFiles.push({
                folder: folder.name,
                name: CONFIG.requiredJSONFilename,
                url: jsonURL,
                valid: true
            });

            const success = {
                name: folder.name,
                url: folder.url,
                jsonFound: true,
                jsonURL
            };
            results.successfulFolders.push(success);

            attempt.status = "SUCCESS";
            attempt.jsonFound = true;
            attempt.jsonURL = jsonURL;
            log(results, `SCANNED ${folder.name}: valid ${CONFIG.requiredJSONFilename} found.`);
        } catch (error) {
            attempt.status = "FAILED";
            attempt.error = error.message;
            results.failedFolders.push({
                name: folder.name,
                url: folder.url,
                reason: error.message,
                missingJSON: false
            });
            log(results, `SCAN FAILED ${folder.name}: ${error.message}`, "WARNING");
        }
    }

    return results.scanAttempts;
}
