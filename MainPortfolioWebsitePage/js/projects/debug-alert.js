
"use strict";

/* =====================================================
   PROJECT LOADER DEBUG ALERT

   PURPOSE:
   01. Start project folder discovery.
   02. Display the projects folder link.
   03. Display every discovered project folder link.
   04. Display folder discovery counts.
   05. Display JSON file locations.
   06. Display directory listing diagnostics.
   07. Generate a complete copyable report.

   DOES NOT:
   - Read JSON contents.
   - Parse JSON.
   - Scan nested folders.
===================================================== */

window.ProjectLoaderDebugAlert = (() => {

    let hasStarted = false;


    /* =====================================================
       BUILD REPORT
    ===================================================== */

    function buildReport() {

        const loader = window.ProjectLoader;

        const folders = loader.getDiscoveredFolders();

        const files = loader.getDiscoveredProjectFiles();

        const diagnostics = loader.getDiagnostics();

        const rootURL = loader.getProjectFolderURL();

        const lines = [];

        lines.push("PROJECT FOLDER DISCOVERY REPORT");
        lines.push("==============================================");
        lines.push("");

        lines.push("PROJECTS FOLDER:");
        lines.push(rootURL);

        lines.push("");
        lines.push("PROJECTS FOLDER STATUS");
        lines.push("==============================================");

        lines.push(
            loader.getProjectsFolderFound()
                ? "YES - PROJECTS FOLDER FOUND."
                : "PROJECTS FOLDER NOT VERIFIED."
        );

        lines.push("");
        lines.push("DISCOVERY SUMMARY");
        lines.push("==============================================");

        lines.push("Project folders found: " +
            folders.filter(folder => folder.status === "YES - FOUND").length);

        lines.push("Project folder candidates: " +
            diagnostics.candidateFolderCount);

        lines.push("Directory links received: " +
            diagnostics.directoryLinkCount);

        lines.push("JSON files found: " + files.length);

        lines.push("");
        lines.push("DISCOVERED PROJECT FOLDERS");
        lines.push("==============================================");

        if (folders.length === 0) {
            lines.push(
                "NO PROJECT FOLDER LINKS WERE EXTRACTED FROM THE SERVER RESPONSE."
            );
        }

        folders.forEach((folder, index) => {

            lines.push("");
            lines.push("FOLDER " + (index + 1));
            lines.push("----------------------------------------------");

            lines.push("NAME: " + folder.name);
            lines.push("FULL PATH: " + folder.url);
            lines.push("STATUS: " + folder.status);
            lines.push("JSON FILE COUNT: " + folder.jsonCount);

            if (folder.error) {
                lines.push("ERROR: " + folder.error);
            }

        });

        lines.push("");
        lines.push("DISCOVERED JSON FILES");
        lines.push("==============================================");

        if (files.length === 0) {
            lines.push("NO JSON FILES DISCOVERED.");
        }

        files.forEach((file, index) => {

            lines.push("");
            lines.push("JSON FILE " + (index + 1));
            lines.push("FILENAME: " + file.filename);
            lines.push("PROJECT: " + file.folder);
            lines.push("FULL PATH: " + file.url);

        });

        lines.push("");
        lines.push("SERVER DIRECTORY LISTING DIAGNOSTICS");
        lines.push("==============================================");

        lines.push("PAGE TITLE: " + (diagnostics.pageTitle || "(empty)"));

        lines.push("DIRECTORY LINK COUNT: " +
            (diagnostics.directoryLinkCount ?? 0));

        lines.push("FOLDER CANDIDATE COUNT: " +
            (diagnostics.candidateFolderCount ?? 0));

        lines.push("");
        lines.push("RAW LINKS RECEIVED:");

        (diagnostics.links || []).forEach((link, index) => {
            lines.push(
                (index + 1) + ". " + link.text + " => " + link.href
            );
        });

        lines.push("");
        lines.push("==============================================");
        lines.push("END OF PROJECT FOLDER DISCOVERY REPORT");

        return lines.join("\n");

    }


    /* =====================================================
       CREATE BUTTON
    ===================================================== */

    function createButton(label, background, callback) {

        const button = document.createElement("button");

        button.type = "button";
        button.textContent = label;

        button.style.cssText = `
            width: 100%;
            padding: 13px;
            box-sizing: border-box;
            background: ${background};
            color: white;
            border: 1px solid #666;
            border-radius: 5px;
            font-weight: bold;
            cursor: pointer;
        `;

        button.addEventListener("click", callback);

        return button;

    }


    /* =====================================================
       CREATE CLICKABLE LINK
    ===================================================== */

    function createFolderLink(label, url) {

        const link = document.createElement("a");

        link.href = url;

        link.target = "_blank";

        link.rel = "noopener noreferrer";

        link.textContent = label;

        link.style.cssText = `
            display: block;
            width: 100%;
            padding: 10px 12px;
            box-sizing: border-box;
            background: #183b2b;
            color: #65ffad;
            border: 1px solid #347d57;
            border-radius: 5px;
            font-family: Consolas, monospace;
            font-size: 12px;
            text-decoration: underline;
            overflow-wrap: anywhere;
        `;

        return link;

    }


    /* =====================================================
       SHOW DEBUG POPUP
    ===================================================== */

    function show(report) {

        document.getElementById(
            "projectLoaderDebugAlert"
        )?.remove();

        const loader = window.ProjectLoader;

        const folders = loader
            ? loader.getDiscoveredFolders()
            : [];

        const rootURL = loader
            ? loader.getProjectFolderURL()
            : null;

        const overlay = document.createElement("div");

        overlay.id = "projectLoaderDebugAlert";

        overlay.style.cssText = `
            position: fixed;
            inset: 0;
            z-index: 999999;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: rgba(0, 0, 0, 0.88);
            box-sizing: border-box;
            overflow: auto;
        `;

        const panel = document.createElement("div");

        panel.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 12px;
            width: 100%;
            max-width: 950px;
            height: 90%;
            max-height: 950px;
            min-height: 300px;
            padding: 20px;
            box-sizing: border-box;
            background: #222;
            color: white;
            border: 1px solid #555;
            border-radius: 10px;
            font-family: Arial, sans-serif;
            overflow: hidden;
        `;

        const heading = document.createElement("h2");

        heading.textContent = "PROJECT FOLDER DISCOVERY";

        heading.style.cssText = `
            margin: 0;
            flex-shrink: 0;
        `;

        const description = document.createElement("p");

        description.textContent =
            "Open the projects directory and discovered project folders.";

        description.style.cssText = `
            margin: 0;
            color: #ccc;
            font-size: 13px;
            flex-shrink: 0;
        `;


        /* =============================================
           CLICKABLE FOLDER LINKS
        ============================================= */

        const linkPanel = document.createElement("div");

        linkPanel.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 7px;
            max-height: 190px;
            min-height: 0;
            flex-shrink: 0;
            overflow-y: auto;
            padding: 10px;
            background: #151515;
            border: 1px solid #555;
            border-radius: 5px;
        `;

        const linkHeading = document.createElement("strong");

        linkHeading.textContent = "DIRECTORY LINKS";

        linkPanel.appendChild(linkHeading);

        if (rootURL) {

            linkPanel.appendChild(
                createFolderLink(
                    "OPEN PROJECTS FOLDER: " + rootURL,
                    rootURL
                )
            );

        }

        folders.forEach(folder => {

            linkPanel.appendChild(
                createFolderLink(
                    "OPEN PROJECT: " + folder.name,
                    folder.url
                )
            );

        });

        if (folders.length === 0) {

            const note = document.createElement("p");

            note.textContent =
                "No project folder links extracted. Open the projects folder above to inspect its contents.";

            note.style.cssText = `
                margin: 4px 0;
                color: #ffcf70;
                font-size: 12px;
            `;

            linkPanel.appendChild(note);

        }


        /* =============================================
           REPORT TEXTAREA
        ============================================= */

        const output = document.createElement("textarea");

        output.id = "projectLoaderDebugReport";

        output.readOnly = true;

        output.value = report;

        output.style.cssText = `
            flex: 1;
            width: 100%;
            min-height: 0;
            padding: 14px;
            box-sizing: border-box;
            resize: none;
            overflow: auto;
            background: #111;
            color: #00ff90;
            border: 1px solid #555;
            border-radius: 5px;
            font-family: Consolas, monospace;
            font-size: 12px;
            line-height: 1.6;
            white-space: pre;
        `;


        /* =============================================
           COPY REPORT
        ============================================= */

        const copyButton = createButton(
            "COPY COMPLETE REPORT",
            "#168447",
            async () => {

                try {

                    if (navigator.clipboard?.writeText) {

                        await navigator.clipboard.writeText(
                            output.value
                        );

                    } else {

                        output.focus();

                        output.select();

                        if (!document.execCommand("copy")) {
                            throw new Error("Copy failed.");
                        }

                    }

                    copyButton.textContent = "REPORT COPIED";

                } catch (error) {

                    output.focus();

                    output.select();

                    copyButton.textContent =
                        "PRESS CTRL+C TO COPY";

                    console.error(error);

                }

            }
        );


        /* =============================================
           SELECT REPORT
        ============================================= */

        const selectButton = createButton(
            "SELECT COMPLETE REPORT",
            "#444",
            () => {

                output.focus();

                output.select();

            }
        );


        /* =============================================
           CLOSE
        ============================================= */

        const closeButton = createButton(
            "CLOSE",
            "#555",
            () => overlay.remove()
        );


        /* =============================================
           ASSEMBLE POPUP
        ============================================= */

        panel.append(
            heading,
            description,
            linkPanel,
            output,
            copyButton,
            selectButton,
            closeButton
        );

        overlay.appendChild(panel);

        document.body.appendChild(overlay);

    }


    /* =====================================================
       START DISCOVERY
    ===================================================== */

    async function run() {

        if (hasStarted) return;

        hasStarted = true;

        try {

            console.log(
                "[PROJECT DEBUG] Starting local project discovery."
            );

            if (!window.ProjectLoader) {
                throw new Error(
                    "ProjectLoader is undefined. project-loader.js did not load."
                );
            }

            await window.ProjectLoader.discoverProjectFiles();

            const report = buildReport();

            console.log(report);

            show(report);

        } catch (error) {

            console.error(
                "[PROJECT DEBUG] Discovery failed:",
                error
            );

            const report = [
                "PROJECT FOLDER DISCOVERY ERROR",
                "==============================================",
                "",
                error.message,
                "",
                "The projects folder URL is:",
                window.ProjectLoader
                    ? window.ProjectLoader.getProjectFolderURL()
                    : "ProjectLoader unavailable",
                "",
                "The directory listing diagnostics are included below.",
                "",
                JSON.stringify(
                    window.ProjectLoader?.getDiagnostics() || {},
                    null,
                    4
                )
            ].join("\n");

            show(report);

        }

    }


    /* =====================================================
       PUBLIC API
    ===================================================== */

    return Object.freeze({
        run,
        show,
        buildReport
    });

})();


/* =====================================================
   AUTOMATIC STARTUP
===================================================== */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        () => window.ProjectLoaderDebugAlert.run(),
        { once: true }
    );

} else {

    window.ProjectLoaderDebugAlert.run();

}
