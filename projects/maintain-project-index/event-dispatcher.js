"use strict";

export function dispatchScheduleUpdate(detail) {
    window.dispatchEvent(new CustomEvent("projectDiscoveryScheduleUpdated", { detail }));
}

export function dispatchDiscoveryCompleted(detail) {
    window.dispatchEvent(new CustomEvent("projectDiscoveryCompleted", { detail }));
}
