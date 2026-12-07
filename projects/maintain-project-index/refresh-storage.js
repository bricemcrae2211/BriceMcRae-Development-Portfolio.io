"use strict";

import { CONFIG } from "./config.js";
import { log } from "./logging.js";

export function readLastRefresh() {
    try { const n = Number(localStorage.getItem(CONFIG.storage.lastRefreshKey) || 0); return Number.isFinite(n) && n > 0 ? n : 0; }
    catch { return 0; }
}

export function writeLastRefresh(results, timestamp) {
    try { localStorage.setItem(CONFIG.storage.lastRefreshKey, String(timestamp)); return true; }
    catch (error) { log(results, `Could not persist last refresh timestamp: ${error.message}`, "WARNING"); return false; }
}
