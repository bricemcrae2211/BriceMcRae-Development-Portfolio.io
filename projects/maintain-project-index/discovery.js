"use strict";

import { CONFIG } from "./config.js";
import { extractDirectoryEntries } from "./directory-utils.js";
import { log, recordError } from "./logging.js";

export async function discoverProjectFolders(results) {
    const rootURL = CONFIG.projectsDirectoryURL;
    log(results, `Reading direct project folders from ${rootURL}`);
    const response = await fetch(rootURL, { cache: "no-store" });
    if (!response.ok) throw new Error(`Projects directory request failed: HTTP ${response.status}`);
    const html = await response.text();
    const folders = extractDirectoryEntries(html, rootURL);
    results.projectFolders = folders.sort((a, b) => a.name.localeCompare(b.name));
    log(results, `DIRECT PROJECT FOLDERS DISCOVERED: ${results.projectFolders.length}`);
    if (!folders.length) {
        recordError(results, "FOLDER DISCOVERY", "No direct project folders were found in the server directory listing.");
    }
    return results.projectFolders;
}
