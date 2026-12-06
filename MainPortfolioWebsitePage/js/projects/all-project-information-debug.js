
"use strict";

/* =========================================================
   ALL PROJECT INFORMATION

   COMPLETELY INDEPENDENT PROJECT JSON VIEWER

   DOES:
   01. Locate the projects directory.
   02. Scan direct project folders.
   03. Find JSON files.
   04. Fetch JSON contents.
   05. Display complete JSON information.
   06. Search project information.
   07. Display file counts.
   08. Refresh the information display.

   DOES NOT:
   - Call ProjectLoader.discoverProjectFiles().
   - Read ProjectLoader.getDiscoveredProjectFiles().
   - Read ProjectSlots.
   - Read ProjectSlotsReady.
   - Read ProjectSlotMaker.
   - Read or modify projectCardsContainer.
   - Create project cards.
   - Modify project card iframes.
   - Listen for card-loading events.
   - Change project card counters.
   - Change the projects empty message.

   ONLY MODIFIES:
   - allProjectInformation
   - allProjectInformationContent
   - allProjectInformationCount
========================================================= */

window.AllProjectInformationDebug = (() => {

    /* =====================================================
       01. SETTINGS
    ===================================================== */

    const SETTINGS = Object.freeze({

        PANEL_ID: "allProjectInformation",

        CONTENT_ID: "allProjectInformationContent",

        COUNT_ID: "allProjectInformationCount",

        SEARCH_ID: "projectInformationSearch",

        TOGGLE_ID: "allProjectInformationToggle",

        REFRESH_ID: "allProjectInformationRefresh",

        GITHUB_OWNER: "bricemcrae2211",

        GITHUB_REPOSITORY:
            "BriceMcRae-Development-Portfolio.io",

        GITHUB_BRANCH: "main",

        PROJECT_FOLDER: "projects"

    });


    /* =====================================================
       02. PRIVATE STATE
    ===================================================== */

    let panel = null;

    let content = null;

    let count = null;

    let search = null;

    let toggle = null;

    let refreshButton = null;

    let information = [];

    let loading = false;

    let initialized = false;

    let searchText = "";

    let refreshVersion = 0;


    /* =====================================================
       03. ELEMENT HELPERS
    ===================================================== */

    function element(tag, className, text) {

        const node = document.createElement(tag);

        if (className) {
            node.className = className;
        }

        if (text !== undefined) {
            node.textContent = String(text);
        }

        return node;

    }


    /* =====================================================
       04. INITIALIZE ELEMENT REFERENCES

       ONLY THE INFORMATION AREA.
    ===================================================== */

    function initializeElements() {

        panel = document.getElementById(
            SETTINGS.PANEL_ID
        );

        content = document.getElementById(
            SETTINGS.CONTENT_ID
        );

        count = document.getElementById(
            SETTINGS.COUNT_ID
        );

        search = document.getElementById(
            SETTINGS.SEARCH_ID
        );

        toggle = document.getElementById(
            SETTINGS.TOGGLE_ID
        );

        refreshButton = document.getElementById(
            SETTINGS.REFRESH_ID
        );


        if (!panel || !content || !count) {

            console.error(
                "[ALL PROJECT INFORMATION] Required HTML elements are missing.",
                {
                    panel: !!panel,
                    content: !!content,
                    count: !!count
                }
            );

            return false;

        }

        return true;

    }


    /* =====================================================
       05. GET PROJECT DIRECTORY URL

       READ-ONLY ACCESS TO THE EXISTING LOCATOR.

       Does not start its discovery process.
    ===================================================== */

    function getProjectDirectoryURL() {

        if (
            !window.ProjectLoader ||
            typeof window.ProjectLoader.getProjectFolderURL
                !== "function"
        ) {

            throw new Error(
                "ProjectLoader.getProjectFolderURL() is unavailable."
            );

        }

        return new URL(
            window.ProjectLoader.getProjectFolderURL(),
            document.baseURI
        );

    }


    /* =====================================================
       06. FETCH URL
    ===================================================== */

    async function fetchText(url) {

        const response = await fetch(url, {

            method: "GET",

            cache: "no-store",

            redirect: "follow"

        });

        if (!response.ok) {

            throw new Error(
                `HTTP ${response.status}: ${url}`
            );

        }

        return response;

    }


    /* =====================================================
       07. PARSE HTML DIRECTORY LISTING
    ===================================================== */

    function parseHTML(html) {

        return new DOMParser().parseFromString(
            html,
            "text/html"
        );

    }


    /* =====================================================
       08. GET DIRECT PROJECT FOLDERS

       Only immediate folders inside /projects/.
    ===================================================== */

    function getDirectFolders(html, directoryURL) {

        const parsed = parseHTML(html);

        const links = parsed.querySelectorAll("a[href]");

        const folders = new Map();

        const root = new URL(directoryURL);


        for (const link of links) {

            const href = link.getAttribute("href");

            if (!href) continue;

            let url;

            try {

                url = new URL(href, root);

            } catch {

                continue;

            }


            if (url.origin !== root.origin) continue;

            if (url.search || url.hash) continue;

            if (!url.pathname.startsWith(root.pathname)) {
                continue;
            }

            if (!url.pathname.endsWith("/")) continue;


            const relative = decodeURIComponent(
                url.pathname.slice(root.pathname.length)
            ).replace(/\/+$/, "");


            if (!relative) continue;

            if (relative.includes("/")) continue;

            if (relative === "." || relative === "..") {
                continue;
            }


            folders.set(url.href, {

                name: relative,

                url

            });

        }


        return Array.from(folders.values());

    }


    /* =====================================================
       09. GET JSON FILES INSIDE A PROJECT FOLDER

       Only direct JSON files.
    ===================================================== */

    function getJSONFiles(html, folderURL) {

        const parsed = parseHTML(html);

        const links = parsed.querySelectorAll("a[href]");

        const files = new Map();

        const root = new URL(folderURL);


        for (const link of links) {

            const href = link.getAttribute("href");

            if (!href) continue;

            let url;

            try {

                url = new URL(href, root);

            } catch {

                continue;

            }


            if (url.origin !== root.origin) continue;

            if (url.search || url.hash) continue;

            if (!url.pathname.startsWith(root.pathname)) {
                continue;
            }

            if (url.pathname.endsWith("/")) continue;


            const relative = decodeURIComponent(
                url.pathname.slice(root.pathname.length)
            );


            if (!relative) continue;

            if (relative.includes("/")) continue;

            if (!/\.json$/i.test(relative)) continue;


            files.set(url.href, {

                filename: relative,

                folder: root.href,

                url: url.href

            });

        }


        return Array.from(files.values());

    }


    /* =====================================================
       10. INDEPENDENT LOCAL DIRECTORY SCAN

       Does not call ProjectLoader discovery.
    ===================================================== */

    async function scanLocalDirectory() {

        const rootURL = getProjectDirectoryURL();


        const rootResponse = await fetchText(
            rootURL.href
        );


        const contentType =
            rootResponse.headers.get("content-type") || "";


        if (
            !contentType.includes("text/html") &&
            !contentType.includes("application/xhtml+xml")
        ) {

            throw new Error(
                "Project directory did not return an HTML listing."
            );

        }


        const rootHTML = await rootResponse.text();


        const folders = getDirectFolders(
            rootHTML,
            rootURL.href
        );


        const discovered = [];


        for (const folder of folders) {

            try {

                const response = await fetchText(
                    folder.url.href
                );


                const folderHTML = await response.text();


                const jsonFiles = getJSONFiles(
                    folderHTML,
                    folder.url.href
                );


                discovered.push(...jsonFiles);


            } catch (error) {

                console.warn(
                    "[ALL PROJECT INFORMATION] Could not scan folder:",
                    folder.name,
                    error
                );

            }

        }


        return discovered;

    }


    /* =====================================================
       11. INDEPENDENT GITHUB FALLBACK

       Uses the repository API directly.

       Does not use the ProjectLoader scanner.
    ===================================================== */

    function getGitHubContentsURL(path) {

        const encodedPath = path
            .split("/")
            .map(encodeURIComponent)
            .join("/");


        return (
            "https://api.github.com/repos/" +
            SETTINGS.GITHUB_OWNER + "/" +
            SETTINGS.GITHUB_REPOSITORY +
            "/contents/" + encodedPath +
            "?ref=" +
            encodeURIComponent(SETTINGS.GITHUB_BRANCH)
        );

    }


    async function getGitHubContents(path) {

        const response = await fetchText(
            getGitHubContentsURL(path)
        );


        const entries = await response.json();


        if (!Array.isArray(entries)) {

            throw new Error(
                "GitHub returned an invalid directory listing."
            );

        }


        return entries;

    }


    async function scanGitHubDirectory() {

        const projectFolders = await getGitHubContents(
            SETTINGS.PROJECT_FOLDER
        );


        const folders = projectFolders.filter(entry =>

            entry &&
            entry.type === "dir" &&
            entry.path

        );


        const discovered = [];


        const results = await Promise.all(

            folders.map(async folder => {

                try {

                    const entries = await getGitHubContents(
                        folder.path
                    );


                    return entries
                        .filter(file =>

                            file &&
                            file.type === "file" &&
                            file.path &&
                            /\.json$/i.test(file.name || "")

                        )
                        .map(file => ({

                            filename: file.name,

                            folder: folder.path,

                            url: new URL(
                                file.path
                                    .split("/")
                                    .map(encodeURIComponent)
                                    .join("/"),
                                getProjectDirectoryURL().origin + "/"
                            ).href,

                            downloadURL: file.download_url || null

                        }));


                } catch (error) {

                    console.warn(
                        "[ALL PROJECT INFORMATION] GitHub folder failed:",
                        folder.path,
                        error
                    );

                    return [];

                }

            })

        );


        results.forEach(files => {
            discovered.push(...files);
        });


        return discovered;

    }


    /* =====================================================
       12. DISCOVER FILES

       LOCAL DIRECTORY FIRST.
       GITHUB FALLBACK SECOND.

       No card loader calls.
    ===================================================== */

    async function discoverFiles() {

        let files = [];

        let localError = null;


        try {

            files = await scanLocalDirectory();

        } catch (error) {

            localError = error;

            console.warn(
                "[ALL PROJECT INFORMATION] Local directory scan failed:",
                error
            );

        }


        if (files.length === 0) {

            try {

                files = await scanGitHubDirectory();

            } catch (error) {

                if (localError) {

                    throw new Error(
                        "Local scan failed: " +
                        localError.message +
                        " | GitHub scan failed: " +
                        error.message
                    );

                }

                throw error;

            }

        }


        const unique = new Map();


        files.forEach(file => {

            if (!file.url) return;

            if (!unique.has(file.url)) {

                unique.set(file.url, file);

            }

        });


        return Array.from(unique.values());

    }


    /* =====================================================
       13. FETCH AND PARSE JSON

       Each JSON file is fetched independently.
    ===================================================== */

    async function fetchJSON(file) {

        const result = {

            filename: file.filename,

            folder: file.folder,

            url: file.url,

            success: false,

            information: null,

            error: null

        };


        try {

            let response;


            if (file.downloadURL) {

                response = await fetchText(
                    file.downloadURL
                );

            } else {

                response = await fetchText(
                    file.url
                );

            }


            const rawText = await response.text();


            if (!rawText.trim()) {

                throw new Error(
                    "The JSON file is empty."
                );

            }


            try {

                result.information = JSON.parse(
                    rawText
                );

            } catch (error) {

                throw new Error(
                    "Invalid JSON: " + error.message
                );

            }


            result.success = true;


        } catch (error) {

            result.error = error.message;

            console.error(
                "[ALL PROJECT INFORMATION] JSON fetch failed:",
                file.url,
                error
            );

        }


        return result;

    }


    /* =====================================================
       14. UPDATE FILE COUNTS
    ===================================================== */

    function updateCounts() {

        if (!count) return;


        const successful = information.filter(
            item => item.success
        ).length;


        const failed = information.filter(
            item => !item.success
        ).length;


        count.textContent =
            `${information.length} files | ` +
            `${successful} successful | ` +
            `${failed} failed`;

    }


    /* =====================================================
       15. VALUE TYPE
    ===================================================== */

    function getType(value) {

        if (value === null) return "null";

        if (Array.isArray(value)) {
            return `Array [${value.length}]`;
        }

        if (typeof value === "object") {
            return `Object [${Object.keys(value).length}]`;
        }

        return typeof value;

    }


    /* =====================================================
       16. RENDER COMPLETE JSON VALUES
    ===================================================== */

    function renderJSON(value, parent, depth = 0) {

        if (
            value === null ||
            typeof value !== "object"
        ) {

            parent.appendChild(
                element(
                    "div",
                    "all-project-json-value",
                    typeof value === "string"
                        ? JSON.stringify(value)
                        : String(value)
                )
            );

            return;

        }


        const entries = Array.isArray(value)

            ? value.map((item, index) => [index, item])

            : Object.entries(value);


        if (entries.length === 0) {

            parent.appendChild(
                element(
                    "div",
                    "all-project-json-empty",
                    Array.isArray(value)
                        ? "[] EMPTY ARRAY"
                        : "{} EMPTY OBJECT"
                )
            );

            return;

        }


        entries.forEach(([key, childValue]) => {

            const details = element(
                "details",
                "all-project-json-entry"
            );


            details.open = depth === 0;


            const summary = element(
                "summary",
                "all-project-json-summary"
            );


            summary.appendChild(
                element(
                    "span",
                    "all-project-json-key",
                    Array.isArray(value)
                        ? `[${key}]`
                        : key
                )
            );


            summary.appendChild(
                element(
                    "span",
                    "all-project-json-type",
                    getType(childValue)
                )
            );


            details.appendChild(summary);


            const child = element(
                "div",
                "all-project-json-child"
            );


            renderJSON(
                childValue,
                child,
                depth + 1
            );


            details.appendChild(child);

            parent.appendChild(details);

        });

    }


    /* =====================================================
       17. CREATE FILE DISPLAY
    ===================================================== */

    function createFileDisplay(file, index) {

        const section = element(
            "section",
            "all-project-information-file"
        );


        const details = element(
            "details",
            "all-project-information-details"
        );


        const summary = element(
            "summary",
            "all-project-information-header"
        );


        summary.appendChild(
            element(
                "strong",
                "all-project-information-filename",
                `${index + 1}. ${file.filename}`
            )
        );


        summary.appendChild(
            element(
                "span",
                file.success
                    ? "all-project-information-success"
                    : "all-project-information-failure",
                file.success ? "SUCCESS" : "FAILED"
            )
        );


        details.appendChild(summary);


        const metadata = element(
            "div",
            "all-project-information-metadata"
        );


        [
            ["Filename", file.filename],
            ["Folder", file.folder],
            ["URL", file.url]
        ].forEach(([label, value]) => {

            const row = element(
                "div",
                "all-project-information-metadata-row"
            );


            row.appendChild(
                element("strong", "", label + ": ")
            );


            row.appendChild(
                element("span", "", value || "Not supplied")
            );


            metadata.appendChild(row);

        });


        details.appendChild(metadata);


        if (!file.success) {

            details.appendChild(
                element(
                    "div",
                    "all-project-information-error",
                    "ERROR: " + file.error
                )
            );

        } else {

            details.appendChild(
                element(
                    "h3",
                    "all-project-information-json-title",
                    "Complete JSON Information"
                )
            );


            const json = element(
                "div",
                "all-project-information-json"
            );


            renderJSON(
                file.information,
                json
            );


            details.appendChild(json);

        }


        section.appendChild(details);

        return section;

    }


    /* =====================================================
       18. SEARCH
    ===================================================== */

    function matchesSearch(file) {

        if (!searchText) return true;


        let jsonText = "";


        try {

            jsonText = JSON.stringify(
                file.information
            );

        } catch {

            jsonText = "";

        }


        const searchable = [

            file.filename,

            file.folder,

            file.url,

            file.error,

            jsonText

        ].join(" ").toLowerCase();


        return searchable.includes(
            searchText.toLowerCase()
        );

    }


    /* =====================================================
       19. DISPLAY MESSAGE
    ===================================================== */

    function showMessage(message, className = "") {

        content.replaceChildren();

        content.appendChild(
            element(
                "div",
                "all-project-information-status " + className,
                message
            )
        );

        updateCounts();

    }


    /* =====================================================
       20. RENDER INFORMATION AREA

       Only modifies allProjectInformationContent.
    ===================================================== */

    function render() {

        if (!content) return;


        if (loading) {

            showMessage(
                "Searching the project directory for JSON files..."
            );

            return;

        }


        if (information.length === 0) {

            showMessage(
                "No project JSON files were found in the projects directory."
            );

            return;

        }


        const filtered = information.filter(
            matchesSearch
        );


        content.replaceChildren();

        updateCounts();


        if (filtered.length === 0) {

            showMessage(
                "No project information matches your search."
            );

            return;

        }


        filtered.forEach(file => {

            content.appendChild(
                createFileDisplay(
                    file,
                    information.indexOf(file)
                )
            );

        });

    }


    /* =====================================================
       21. LOAD ALL INFORMATION

       Completely independent scan and fetch.
    ===================================================== */

    async function loadAll() {

        if (loading) return;


        const currentVersion = ++refreshVersion;

        loading = true;

        information = [];

        render();


        try {

            /* FIND JSON FILES */

            const files = await discoverFiles();


            if (currentVersion !== refreshVersion) {
                return;
            }


            if (files.length === 0) {

                information = [];

                loading = false;

                render();

                return;

            }


            /* FETCH ALL JSON FILES */

            const results = await Promise.all(

                files.map(file =>
                    fetchJSON(file)
                )

            );


            if (currentVersion !== refreshVersion) {
                return;
            }


            information = results;

            loading = false;


            console.log(
                "[ALL PROJECT INFORMATION] COMPLETE",
                {
                    filesFound: files.length,

                    successful: results.filter(
                        file => file.success
                    ).length,

                    failed: results.filter(
                        file => !file.success
                    ).length
                }
            );


            render();


        } catch (error) {

            if (currentVersion !== refreshVersion) {
                return;
            }


            information = [];

            loading = false;


            console.error(
                "[ALL PROJECT INFORMATION] FAILED:",
                error
            );


            showMessage(
                "Could not load project information: " +
                error.message,
                "error"
            );

        }

    }


    /* =====================================================
       22. SEARCH EVENT
    ===================================================== */

    function initializeSearch() {

        if (!search) return;


        search.addEventListener(
            "input",
            () => {

                searchText = search.value;

                render();

            }
        );

    }


    /* =====================================================
       23. VISIBILITY TOGGLE
    ===================================================== */

    function initializeToggle() {

        if (!toggle) return;


        toggle.setAttribute(
            "aria-expanded",
            String(!panel.hidden)
        );


        toggle.addEventListener(
            "click",
            () => {

                panel.hidden = !panel.hidden;

                toggle.setAttribute(
                    "aria-expanded",
                    String(!panel.hidden)
                );

            }
        );

    }


    /* =====================================================
       24. REFRESH BUTTON
    ===================================================== */

    function initializeRefresh() {

        if (!refreshButton) return;


        refreshButton.addEventListener(
            "click",
            () => {

                if (loading) return;

                loadAll();

            }
        );

    }


    /* =====================================================
       25. INITIALIZE
    ===================================================== */

    function initialize() {

        if (initialized) return;


        if (!initializeElements()) {
            return;
        }


        initialized = true;


        initializeSearch();

        initializeToggle();

        initializeRefresh();


        loadAll();


        console.log(
            "[ALL PROJECT INFORMATION] Initialized independently."
        );

    }


    /* =====================================================
       26. PUBLIC API
    ===================================================== */

    return Object.freeze({

        initialize,

        loadAll,

        refresh: loadAll,

        render,

        getInformation() {
            return information.slice();
        },

        getTotalFiles() {
            return information.length;
        },

        isLoading() {
            return loading;
        }

    });

})();


/* =========================================================
   27. START INFORMATION VIEWER

   Waits only for its own HTML component.

   Does not wait for project card slots.
========================================================= */

function startAllProjectInformation() {

    if (
        document.getElementById(
            "allProjectInformation"
        )
    ) {

        window.AllProjectInformationDebug.initialize();

        return;

    }


    window.addEventListener(
        "allProjectInformationLoaded",
        () => {

            window.AllProjectInformationDebug.initialize();

        },
        { once: true }
    );

}


if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        startAllProjectInformation,
        { once: true }
    );

} else {

    startAllProjectInformation();

}
