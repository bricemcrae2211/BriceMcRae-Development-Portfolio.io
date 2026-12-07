
"use strict";

/* One debug controller.
   All discovery, scheduling, scanning and GitHub work remains
   in maintain-project-index.js and its modules.

   DEBUG WINDOW:
   Only visible while window.DebugMode.isEnabled() === true.
*/

const ProjectFolderDiscoveryDebug = (() => {

    const CONFIG = {
        showReport: true,
        showConsoleReport: true,
        reportWindowID: "project-folder-discovery-debug-window",
        refreshInterval: 500,
        waitTimeout: 30000
    };

    let reportWindow = null;
    let refreshTimer = null;
    let initialized = false;
    let keyboardHandler = null;

    function discovery() {
        return window.ProjectFolderDiscovery || null;
    }

    function isDebugEnabled() {
        return window.DebugMode?.isEnabled?.() === true;
    }

    function getResults() {
        try {
            return discovery()?.getResults?.() || null;
        } catch (error) {
            console.error("[PROJECT DEBUG] Could not retrieve results.", error);
            return null;
        }
    }

    function arr(value) {
        return Array.isArray(value) ? value : [];
    }

    function val(value) {
        return value === null || value === undefined ? "" : String(value);
    }

    function yes(value) {
        return value ? "YES" : "NO";
    }

    function section(name) {
        return `\n==================================================\n${name}\n==================================================`;
    }

    function folderStatus(folder, data) {

        const ok = arr(data.successfulFolders).find(
            x => x.url === folder.url || x.name === folder.name
        );

        const bad = arr(data.failedFolders).find(
            x => x.url === folder.url || x.name === folder.name
        );

        if (ok) {
            return {
                status: "SUCCESSFUL",
                jsonFound: !!ok.jsonFound,
                jsonURL: ok.jsonURL || "",
                reason: ""
            };
        }

        if (bad) {
            return {
                status: "FAILED",
                jsonFound: false,
                jsonURL: "",
                reason: bad.reason || "Unknown failure"
            };
        }

        return {
            status: data.completed ? "NOT SCANNED" : "PENDING",
            jsonFound: false,
            jsonURL: "",
            reason: ""
        };
    }

    function buildReport() {

        const d = getResults();

        if (!d) {
            return "PROJECT INDEX DEBUG REPORT\n==========================\nPROJECT FOLDER DISCOVERY MANAGER NOT FOUND.\nLoad maintain-project-index.js before this debug script.";
        }

        const folders = arr(d.projectFolders);
        const json = arr(d.discoveredJSONFiles);
        const success = arr(d.successfulFolders);
        const failed = arr(d.failedFolders);
        const attempts = arr(d.scanAttempts);
        const ignored = arr(d.ignoredEntries);
        const errors = arr(d.errors);
        const events = arr(d.events);
        const gh = d.github || {};
        const projects = arr(d.indexData?.projects);
        const schedule = d.schedule || {};

        const lines = [
            "PROJECT FOLDER DISCOVERY DEBUG REPORT",
            "======================================",
            `REPORT GENERATED: ${new Date().toLocaleString()}`,
            `DEBUG MODE: ${yes(isDebugEnabled())}`,
            `DISCOVERY STARTED: ${val(d.startedAt)}`,
            `DISCOVERY COMPLETED: ${val(d.completedAt)}`,
            `DISCOVERY RUNNING: ${yes(d.isRunning)}`,
            `DISCOVERY COMPLETE: ${yes(d.completed)}`
        ];

        lines.push(
            section("01. DISCOVERY CONFIGURATION"),
            "SCAN DEPTH: 1",
            "RECURSIVE SCANNING: FALSE",
            "REQUIRED JSON FILENAME: project.json",
            "JSON SEARCH LOCATION: DIRECTLY INSIDE EACH PROJECT FOLDER",
            "NESTED SUBFOLDERS SCANNED: FALSE",
            "FOLDER CLASSIFICATION: URL-DERIVED DIRECT CHILD DIRECTORY ENTRY",
            "JSON PROCESSING: project.json ONLY; OTHER FILES ARE IGNORED",
            "PAGE VISIT: REFRESH ONLY IF NO PRIOR CHECK OR 30 MINUTES HAVE ELAPSED",
            "OPEN PAGE: ROLLING 30-MINUTE TIMER",
            "MANUAL BUTTON: ProjectFolderDiscovery.checkProjectIndexNow()"
        );

        lines.push(
            section("02. PROJECT DIRECTORY"),
            `PROJECTS DIRECTORY: ${val(d.projectsDirectory)}`,
            `PROJECTS DIRECTORY PATH: ${val(d.projectsDirectoryPath)}`
        );

        lines.push(
            section("03. DISCOVERY SUMMARY"),
            `TOTAL PROJECT FOLDERS: ${folders.length}`,
            `TOTAL VALID project.json FILES: ${json.length}`,
            `TOTAL SUCCESSFUL SCANS: ${success.length}`,
            `TOTAL FAILED SCANS: ${failed.length}`,
            `TOTAL MISSING project.json: ${failed.filter(x => x.missingJSON).length}`,
            `TOTAL SCAN ATTEMPTS: ${attempts.length}`,
            `TOTAL ERRORS: ${errors.length}`,
            `TOTAL IGNORED ENTRIES: ${ignored.length}`,
            `PROJECTS IN GENERATED INDEX: ${projects.length}`
        );

        lines.push(section("04. ALL REQUIRED PROJECT FOLDERS"));

        if (!folders.length) {
            lines.push("NO PROJECT FOLDERS FOUND.");
        }

        folders.forEach((folder, i) => {

            const s = folderStatus(folder, d);

            lines.push(
                `${i + 1}. ${val(folder.name)}/`,
                "   REQUIRED: YES",
                `   STATUS: ${s.status}`,
                `   PROJECT.JSON: ${s.jsonFound ? "FOUND" : "NOT FOUND OR NOT VALIDATED"}`,
                `   JSON URL: ${s.jsonURL || "NONE"}`,
                `   FOLDER URL: ${val(folder.url)}`,
                `   DISCOVERED FROM ROOT LISTING: ${yes(folder.discoveredFromListing)}`
            );

            if (s.reason) {
                lines.push(`   REASON: ${s.reason}`);
            }

            lines.push("");
        });

        lines.push(section("05. VALID PROJECT.JSON FILES"));

        if (!json.length) {
            lines.push("NO VALID project.json FILES FOUND.");
        }

        json.forEach((f, i) => {
            lines.push(
                `${i + 1}. ${val(f.folder)}/${val(f.name)}`,
                `   URL: ${val(f.url)}`,
                `   VALID: ${yes(f.valid)}`
            );
        });

        lines.push(section("06. PROJECT FOLDER SCAN ATTEMPTS"));

        if (!attempts.length) {
            lines.push("NO SCAN ATTEMPTS RECORDED.");
        }

        attempts.forEach((a, i) => {
            lines.push(
                `${i + 1}. ${val(a.folder)}/`,
                `   STATUS: ${val(a.status)}`,
                `   JSON FOUND: ${yes(a.jsonFound)}`,
                `   JSON URL: ${val(a.jsonURL) || "NONE"}`,
                `   ERROR: ${val(a.error) || "NONE"}`
            );
        });

        lines.push(section("07. SUCCESSFUL PROJECT SCANS"));

        if (!success.length) {
            lines.push("NO SUCCESSFUL PROJECT SCANS.");
        }

        success.forEach((f, i) => {
            lines.push(
                `${i + 1}. ${val(f.name)}/`,
                `   PROJECT.JSON FOUND: ${yes(f.jsonFound)}`,
                `   URL: ${val(f.url)}`,
                `   JSON URL: ${val(f.jsonURL) || "NONE"}`
            );
        });

        lines.push(section("08. FAILED PROJECT SCANS"));

        if (!failed.length) {
            lines.push("NO FAILED PROJECT SCANS.");
        }

        failed.forEach((f, i) => {
            lines.push(
                `${i + 1}. ${val(f.name)}/`,
                `   URL: ${val(f.url)}`,
                `   REASON: ${val(f.reason)}`
            );
        });

        lines.push(section("09. IGNORED ENTRIES"));

        if (!ignored.length) {
            lines.push("NO IGNORED ENTRIES.");
        }

        ignored.forEach((e, i) => {
            lines.push(
                `${i + 1}. ${val(e.entry)}`,
                `   PARENT: ${val(e.parent)}`,
                `   REASON: ${val(e.reason)}`
            );
        });

        lines.push(section("10. GENERATED INDEX CONTENT"));

        if (!projects.length) {
            lines.push("NO PROJECTS IN GENERATED INDEX.");
        }

        projects.forEach((x, i) => {
            lines.push(
                `${i + 1}. ${val(x.name)}`,
                `   FOLDER: ${val(x.folder)}`,
                `   JSON FILES: ${arr(x.jsonFiles).join(", ")}`
            );
        });

        lines.push(
            section("11. GITHUB INDEX CHECK AND SAVE"),
            `TARGET FILE: ${val(gh.filePath) || "projects/project-index.json"}`,
            `FILE CHECKED: ${yes(gh.fileChecked)}`,
            `GITHUB COMPARISON SKIPPED: ${yes(gh.comparisonSkipped)}`,
            `FILE EXISTED: ${yes(gh.fileExisted)}`,
            `UPDATE REQUIRED: ${yes(gh.updateRequired)}`,
            `UNCHANGED: ${yes(gh.unchanged)}`,
            `TOKEN RETRIEVED: ${yes(gh.tokenRetrieved)}`,
            `FILE CREATED: ${yes(gh.fileCreated)}`,
            `FILE UPDATED: ${yes(gh.fileUpdated)}`,
            `SAVED: ${yes(gh.saved)}`,
            `FILE URL: ${val(gh.fileURL) || "NONE"}`,
            `COMMIT URL: ${val(gh.commitURL) || "NONE"}`,
            `GITHUB ERROR: ${val(gh.error) || "NONE"}`
        );

        lines.push(
            section("12. WHY THE INDEX DID OR DID NOT SAVE"),
            `SAVE RESULT: ${val(gh.saveReason) || "No save result recorded."}`,
            `TOKEN REQUESTED: ${yes(gh.tokenRetrieved)}`,
            `COMMIT CREATED: ${yes(gh.saved)}`,
            gh.saved
                ? "FINAL STATUS: GITHUB CONFIRMED THE SAVE."
                : gh.unchanged
                    ? "FINAL STATUS: NO SAVE WAS NEEDED; REMOTE INDEX MATCHED."
                    : d.isRunning
                        ? "FINAL STATUS: CHECK IS STILL RUNNING."
                        : "FINAL STATUS: INDEX WAS NOT SAVED. READ THE SAVE RESULT AND ERRORS."
        );

        lines.push(
            section("13. REFRESH SCHEDULE"),
            `INTERVAL MINUTES: ${val(schedule.intervalMinutes)}`,
            `LAST REFRESH: ${val(schedule.lastRefreshAt) || "NEVER"}`,
            `NEXT REFRESH: ${val(schedule.nextRefreshAt)}`,
            `ELAPSED MINUTES: ${val(schedule.elapsedMinutes)}`,
            `REMAINING MS: ${val(schedule.remainingMilliseconds)}`,
            `REFRESH DUE: ${yes(schedule.due)}`,
            `SCHEDULE STATUS: ${val(gh.scheduleStatus)}`,
            `SCHEDULE REASON: ${val(gh.scheduleReason)}`
        );

        lines.push(section("14. ERRORS"));

        if (!errors.length) {
            lines.push("NO ERRORS.");
        }

        errors.forEach((e, i) => {
            lines.push(
                `${i + 1}. ${val(e.location)}`,
                `   MESSAGE: ${val(e.message)}`,
                `   TIME: ${val(e.time)}`
            );
        });

        lines.push(section("15. COMPLETE EVENT LOG"));

        if (!events.length) {
            lines.push("NO EVENTS RECORDED.");
        }

        events.forEach((e, i) => {
            lines.push(
                `${i + 1}. [${val(e.time)}] [${val(e.type)}] ${val(e.message)}`
            );
        });

        lines.push(
            section("16. FINAL RESULT"),
            `PROJECT FOLDERS FOUND: ${folders.length}`,
            `VALID project.json FILES: ${json.length}`,
            `PROJECTS IN INDEX: ${projects.length}`,
            `SUCCESSFUL SCANS: ${success.length}`,
            `FAILED SCANS: ${failed.length}`,
            `ERRORS: ${errors.length}`,
            `GITHUB INDEX SAVED: ${yes(gh.saved)}`,
            `TOKEN REQUESTED: ${yes(gh.tokenRetrieved)}`,
            `SAVE REASON: ${val(gh.saveReason)}`,
            `DISCOVERY COMPLETE: ${yes(d.completed)}`,
            "",
            "END OF REPORT"
        );

        return lines.join("\n");
    }

    function displayConsoleReport() {

        if (!isDebugEnabled()) {
            return null;
        }

        const report = buildReport();

        console.log(
            "%cPROJECT FOLDER DISCOVERY DEBUG REPORT",
            "font-size:16px;font-weight:bold;"
        );

        console.log(report);

        return report;
    }

    function addStyles() {

        if (document.getElementById("project-discovery-debug-styles")) {
            return;
        }

        const style = document.createElement("style");

        style.id = "project-discovery-debug-styles";

        style.textContent = `
            #${CONFIG.reportWindowID}{
                position:fixed;
                inset:3%;
                z-index:999999;
                display:flex;
                flex-direction:column;
                background:#111827;
                color:#f9fafb;
                border:1px solid #64748b;
                border-radius:10px;
                box-shadow:0 15px 60px rgba(0,0,0,.65);
                font-family:Consolas,monospace;
                overflow:hidden
            }

            #${CONFIG.reportWindowID} .pfd-header{
                display:flex;
                align-items:center;
                justify-content:space-between;
                gap:12px;
                padding:14px;
                background:#1f2937;
                border-bottom:1px solid #475569
            }

            #${CONFIG.reportWindowID} .pfd-title{
                font-size:15px;
                font-weight:bold
            }

            #${CONFIG.reportWindowID} .pfd-actions{
                display:flex;
                flex-wrap:wrap;
                gap:8px
            }

            #${CONFIG.reportWindowID} button{
                padding:8px 12px;
                border:1px solid #64748b;
                border-radius:5px;
                background:#374151;
                color:white;
                cursor:pointer;
                font-weight:bold
            }

            #${CONFIG.reportWindowID} button:hover{
                background:#4b5563
            }

            #${CONFIG.reportWindowID} button:disabled{
                opacity:.55;
                cursor:wait
            }

            #${CONFIG.reportWindowID} .pfd-report{
                flex:1;
                width:100%;
                min-height:0;
                box-sizing:border-box;
                resize:none;
                border:0;
                outline:0;
                padding:16px;
                background:#030712;
                color:#e5e7eb;
                font:12px/1.55 Consolas,monospace;
                white-space:pre;
                overflow:auto
            }

            #${CONFIG.reportWindowID} .pfd-footer{
                padding:9px 14px;
                background:#1f2937;
                border-top:1px solid #475569;
                font-size:11px
            }

            @media(max-width:700px){
                #${CONFIG.reportWindowID}{
                    inset:1%
                }

                #${CONFIG.reportWindowID} .pfd-header{
                    align-items:flex-start;
                    flex-direction:column
                }

                #${CONFIG.reportWindowID} .pfd-actions{
                    width:100%
                }
            }
        `;

        document.head.appendChild(style);
    }

    function closeReport() {

        if (refreshTimer) {
            clearInterval(refreshTimer);
        }

        refreshTimer = null;

        reportWindow?.remove();
        reportWindow = null;

        if (keyboardHandler) {
            document.removeEventListener("keydown", keyboardHandler);
        }

        keyboardHandler = null;
    }

    function onKey(event) {

        if (event.key === "Escape") {
            closeReport();
        }
    }

    async function copyReport(button) {

        if (!isDebugEnabled()) {
            return;
        }

        const report = buildReport();

        try {

            await navigator.clipboard.writeText(report);
            button.textContent = "COPIED";

        } catch {

            const area = reportWindow?.querySelector(".pfd-report");

            if (area) {
                area.focus();
                area.select();

                button.textContent =
                    document.execCommand("copy")
                        ? "COPIED"
                        : "COPY FAILED";

            } else {
                button.textContent = "COPY FAILED";
            }
        }

        setTimeout(() => {
            if (button.isConnected) {
                button.textContent = "COPY REPORT";
            }
        }, 1500);
    }

    async function runManualCheck(button) {

        if (!isDebugEnabled()) {
            return;
        }

        const api = discovery();

        if (!api?.checkProjectIndexNow) {
            button.textContent = "CHECK UNAVAILABLE";
            return;
        }

        button.disabled = true;
        button.textContent = "CHECKING...";

        try {

            await api.checkProjectIndexNow();

            refreshDebugReport();
            button.textContent = "CHECK COMPLETE";

        } catch (error) {

            button.textContent = "CHECK FAILED";

            console.error(
                "[PROJECT DEBUG] Manual check failed.",
                error
            );

        } finally {

            setTimeout(() => {

                if (button.isConnected) {
                    button.disabled = false;
                    button.textContent = "RE-CHECK NOW";
                }

            }, 1800);
        }
    }

    async function runForcedSave(button) {

        if (!isDebugEnabled()) {
            return;
        }

        const api = discovery();

        if (!api?.saveWithoutGitHubComparisonNow) {
            button.textContent = "SAVE UNAVAILABLE";
            return;
        }

        button.disabled = true;
        button.textContent = "FORCING SAVE...";

        try {

            const result =
                await api.saveWithoutGitHubComparisonNow();

            refreshDebugReport();

            const saved = !!result?.github?.saved;

            button.textContent = saved ? "SAVED" : "SAVE FAILED";

            if (!saved) {
                console.error(
                    "[PROJECT DEBUG] Forced save did not complete.",
                    result?.github?.error || result?.github?.saveReason
                );
            }

        } catch (error) {

            button.textContent = "SAVE FAILED";

            console.error(
                "[PROJECT DEBUG] Forced save failed.",
                error
            );

        } finally {

            setTimeout(() => {

                if (button.isConnected) {
                    button.disabled = false;
                    button.textContent = "SAVE WITHOUT GITHUB CHECK";
                }

            }, 2200);
        }
    }

    function refreshDebugReport(button) {

        if (!isDebugEnabled()) {
            closeReport();
            return null;
        }

        const area = reportWindow?.querySelector(".pfd-report");

        if (area) {
            const scroll = area.scrollTop;
            area.value = buildReport();
            area.scrollTop = scroll;
        }

        if (CONFIG.showConsoleReport) {
            displayConsoleReport();
        }

        if (button) {

            button.textContent = "REFRESHED";

            setTimeout(() => {

                if (button.isConnected) {
                    button.textContent = "REFRESH DEBUG";
                }

            }, 1200);
        }

        return buildReport();
    }

    function displayReport() {

        if (!isDebugEnabled()) {
            closeReport();
            return null;
        }

        if (!CONFIG.showReport || !document.body) {
            return null;
        }

        addStyles();
        closeReport();

        reportWindow = document.createElement("section");
        reportWindow.id = CONFIG.reportWindowID;

        const header = document.createElement("div");
        header.className = "pfd-header";

        const title = document.createElement("div");
        title.className = "pfd-title";
        title.textContent = "PROJECT FOLDER DISCOVERY DEBUG REPORT";

        const actions = document.createElement("div");
        actions.className = "pfd-actions";

        const makeButton = (label, handler, tooltip = "") => {

            const b = document.createElement("button");

            b.type = "button";
            b.textContent = label;
            b.title = tooltip;

            b.addEventListener("click", () => {

                if (!isDebugEnabled()) {
                    closeReport();
                    return;
                }

                handler(b);
            });

            return b;
        };

        actions.append(

            makeButton(
                "RE-CHECK NOW",
                runManualCheck,
                "Run folder discovery and compare the GitHub JSON index now"
            ),

            makeButton(
                "SAVE WITHOUT GITHUB CHECK",
                runForcedSave,
                "Rediscover JSON files and force a GitHub save without comparing remote JSON content"
            ),

            makeButton(
                "REFRESH DEBUG",
                refreshDebugReport
            ),

            makeButton(
                "COPY REPORT",
                copyReport
            ),

            makeButton(
                "SELECT ALL",
                () => {
                    const a = reportWindow?.querySelector(".pfd-report");

                    if (a) {
                        a.focus();
                        a.select();
                    }
                }
            ),

            makeButton(
                "CLOSE",
                closeReport
            )
        );

        header.append(title, actions);

        const area = document.createElement("textarea");

        area.className = "pfd-report";
        area.readOnly = true;
        area.spellcheck = false;
        area.value = buildReport();

        const footer = document.createElement("div");

        footer.className = "pfd-footer";

        footer.textContent =
            "Direct folders only | project.json only | missing project.json is recorded as jsonFiles: [] and does not block saving | forced save skips remote content comparison";

        reportWindow.append(header, area, footer);

        document.body.appendChild(reportWindow);

        keyboardHandler = onKey;

        document.addEventListener("keydown", keyboardHandler);

        refreshTimer = setInterval(() => {

            if (!isDebugEnabled()) {
                closeReport();
                return;
            }

            if (area.isConnected) {

                const scroll = area.scrollTop;

                area.value = buildReport();

                area.scrollTop = scroll;
            }

        }, CONFIG.refreshInterval);

        return reportWindow;
    }

    function waitFor(predicate, timeout, label) {

        return new Promise((resolve, reject) => {

            const start = Date.now();

            const timer = setInterval(() => {

                if (predicate()) {

                    clearInterval(timer);
                    resolve();

                } else if (Date.now() - start >= timeout) {

                    clearInterval(timer);

                    reject(
                        new Error(`${label} was not available.`)
                    );
                }

            }, 50);
        });
    }

    function synchronizeDebugWindow() {

        if (!isDebugEnabled()) {
            closeReport();
            return;
        }

        if (CONFIG.showConsoleReport) {
            displayConsoleReport();
        }

        if (CONFIG.showReport && !reportWindow) {
            displayReport();
        } else {
            refreshDebugReport();
        }
    }

    async function initialize() {

        if (initialized) {
            return;
        }

        initialized = true;

        try {

            await Promise.all([

                waitFor(
                    () => discovery(),
                    CONFIG.waitTimeout,
                    "ProjectFolderDiscovery"
                ),

                document.body
                    ? Promise.resolve()
                    : new Promise(resolve => {
                        document.addEventListener(
                            "DOMContentLoaded",
                            resolve,
                            { once: true }
                        );
                    })

            ]);

            window.addEventListener(
                "debugModeChanged",
                synchronizeDebugWindow
            );

            window.addEventListener(
                "projectDiscoveryCompleted",
                () => {

                    if (!isDebugEnabled()) {
                        closeReport();
                        return;
                    }

                    if (CONFIG.showConsoleReport) {
                        displayConsoleReport();
                    }

                    const area =
                        reportWindow?.querySelector(".pfd-report");

                    if (area) {
                        area.value = buildReport();
                    }
                }
            );

            // Initial opening is allowed ONLY if debug mode is already ON.
            synchronizeDebugWindow();

        } catch (error) {

            initialized = false;

            console.error(
                "[PROJECT DISCOVERY DEBUG ERROR]",
                error
            );
        }
    }

    return {
        initialize,
        buildReport,
        displayReport,
        displayConsoleReport,
        refreshDebugReport,
        closeReport,
        getResults
    };

})();

window.ProjectFolderDiscoveryDebug =
    ProjectFolderDiscoveryDebug;

ProjectFolderDiscoveryDebug.initialize();
