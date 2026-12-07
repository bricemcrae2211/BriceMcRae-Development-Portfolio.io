"use strict";

import { CONFIG } from "./config.js";

function tabID() {
    if (!window.__projectIndexTabID) window.__projectIndexTabID = `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return window.__projectIndexTabID;
}

export function readRefreshLock() {
    try {
        const lock = JSON.parse(localStorage.getItem(CONFIG.storage.lockKey) || "null");
        if (!lock || !Number.isFinite(Number(lock.expiresAt)) || Number(lock.expiresAt) <= Date.now()) return null;
        return lock;
    } catch { return null; }
}

export function acquireRefreshLock(results) {
    const existing = readRefreshLock();
    if (existing && existing.owner !== tabID()) return false;
    const lock = { owner: tabID(), startedAt: Date.now(), expiresAt: Date.now() + CONFIG.storage.lockDurationMs };
    try {
        localStorage.setItem(CONFIG.storage.lockKey, JSON.stringify(lock));
        const confirmed = readRefreshLock();
        return Boolean(confirmed && confirmed.owner === lock.owner);
    } catch (error) {
        results.events.push({ time: new Date().toISOString(), type: "WARNING", message: `Refresh lock unavailable: ${error.message}` });
        return true;
    }
}

export function releaseRefreshLock() {
    try { const lock = readRefreshLock(); if (lock?.owner === tabID()) localStorage.removeItem(CONFIG.storage.lockKey); }
    catch { /* Storage may be unavailable. */ }
}
