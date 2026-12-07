"use strict";

function safeDecode(value) {
    try { return decodeURIComponent(value); }
    catch { return value; }
}

export function normalizeEntryName(value) {
    const clean = String(value || "").split(/[?#]/)[0].replace(/\/+$/, "");
    const last = clean.split("/").pop() || "";
    return safeDecode(last);
}

export function isDirectoryEntry(name, href = "") {
    const clean = normalizeEntryName(name);
    if (!clean || clean === "." || clean === "..") return false;

    // Directory listings normally identify directories with a trailing slash.
    // Keep the existing no-extension rule as a fallback, but apply it only to
    // the URL-derived basename, never to the full row/link text.
    const path = String(href || "").split(/[?#]/)[0];
    if (path.endsWith("/")) return true;
    return !clean.includes(".");
}

export function resolveDirectoryURL(rootURL, href) {
    const url = new URL(href, rootURL);
    if (!url.pathname.endsWith("/")) url.pathname += "/";
    url.search = "";
    url.hash = "";
    return url.href;
}

export function extractDirectoryEntries(html, rootURL) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const root = new URL(rootURL);
    const rootPath = root.pathname.endsWith("/") ? root.pathname : `${root.pathname}/`;
    const entries = [];
    const seen = new Set();

    for (const anchor of doc.querySelectorAll("a[href]")) {
        const href = anchor.getAttribute("href") || "";
        if (!href || href.startsWith("?") || href.startsWith("#")) continue;

        let absolute;
        try { absolute = new URL(href, rootURL); }
        catch { continue; }

        if (absolute.origin !== root.origin) continue;
        if (!absolute.pathname.startsWith(rootPath)) continue;

        const relativePath = absolute.pathname.slice(rootPath.length);
        const segments = relativePath.split("/").filter(Boolean);
        // Only direct child entries are considered. Nested paths are ignored.
        if (segments.length !== 1) continue;

        const name = safeDecode(segments[0]);
        if (!isDirectoryEntry(name, href)) continue;

        const url = resolveDirectoryURL(rootURL, href);
        if (url === root.href || seen.has(url)) continue;

        seen.add(url);
        entries.push({ name, url, discoveredFromListing: true });
    }

    return entries;
}
