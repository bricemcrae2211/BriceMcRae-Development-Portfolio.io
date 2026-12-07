"use strict";

export function log(results, message, type = "INFO") {
    const event = { time: new Date().toISOString(), type, message: String(message) };
    results.events.push(event);
    const method = type === "ERROR" ? "error" : type === "WARNING" ? "warn" : "log";
    console[method](`[PROJECT INDEX] ${message}`);
}

export function recordError(results, location, message) {
    const error = { location: String(location), message: String(message), time: new Date().toISOString() };
    results.errors.push(error);
    log(results, `${error.location}: ${error.message}`, "ERROR");
}
