"use strict";

import { CONFIG } from "./config.js";
import { readLastRefresh } from "./refresh-storage.js";

export function createScheduler({ getLastRefresh, setLastRefresh, checkIfDue, dispatchUpdate }) {
    const intervalMs = (Number(CONFIG.schedule.intervalMinutes) || 30) * 60000;
    let timer = null;
    let started = false;

    function status() {
        const last = getLastRefresh();
        const elapsed = last ? Date.now() - last : null;
        return {
            intervalMinutes: intervalMs / 60000,
            lastRefreshAt: last ? new Date(last).toISOString() : "",
            nextRefreshAt: new Date(last ? last + intervalMs : Date.now()).toISOString(),
            elapsedMinutes: elapsed === null ? null : Math.floor(elapsed / 60000),
            remainingMilliseconds: last ? Math.max(0, intervalMs - elapsed) : 0,
            due: !last || elapsed >= intervalMs,
            firstVisit: !last
        };
    }

    function scheduleNext() {
        if (!started) return;
        if (timer) clearTimeout(timer);
        const stored = readLastRefresh();
        if (stored > getLastRefresh()) setLastRefresh(stored);
        const last = getLastRefresh();
        timer = setTimeout(() => checkIfDue("AUTOMATIC 30-MINUTE REFRESH"), Math.max(0, (last ? last + intervalMs : Date.now()) - Date.now()));
    }

    function start() { if (started) return; started = true; checkIfDue("PAGE VISIT"); scheduleNext(); }
    function stop() { if (timer) clearTimeout(timer); timer = null; started = false; }
    function refreshTimer() { scheduleNext(); }
    window.addEventListener("storage", event => {
        if (event.key === CONFIG.storage.lastRefreshKey) {
            const updated = Number(event.newValue || 0);
            if (updated > getLastRefresh()) { setLastRefresh(updated); dispatchUpdate(status()); scheduleNext(); }
        }
    });
    return { start, stop, status, scheduleNext: refreshTimer };
}
