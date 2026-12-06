

"use strict";

(function () {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const MAX_ATTEMPTS = 400;
    const CHECK_INTERVAL = 50;

    const LINKS_SECTION_ID = "links";

    let writerStarted = false;
    let waitInterval = null;
    let attempts = 0;


    /* =====================================================
       GET PROJECT INFORMATION

       USES:
       window.ProjectInformationLoader.get()

       FALLBACK:
       window.SelectedProjectInformation
    ===================================================== */

    function getProjectInformation() {

        if (
            window.ProjectInformationLoader &&
            typeof window.ProjectInformationLoader.get === "function"
        ) {

            return window.ProjectInformationLoader.get();

        }

        if (window.SelectedProjectInformation) {

            return window.SelectedProjectInformation;

        }

        return null;

    }


    /* =====================================================
       GET PROJECT JSON

       USES THE EXACT FIELD CREATED BY
       YOUR PROJECT INFORMATION LOADER.
    ===================================================== */

    function getProjectData() {

        const information = getProjectInformation();

        if (!information) {

            console.warn(
                "Game Links Writer: Project information was not received."
            );

            return null;

        }


        if (information.success === false) {

            console.warn(
                "Game Links Writer: Project information loading failed."
            );

            return null;

        }


        /* ---------------------------------------------
           PRIMARY PROJECT JSON
        --------------------------------------------- */

        let project = information.projectJSON;


        /* ---------------------------------------------
           FALLBACK TO COMPLETE SAVED RECORD
        --------------------------------------------- */

        if (
            (
                project === null ||
                project === undefined
            ) &&
            information.completeSavedRecord
        ) {

            const savedRecord =
                information.completeSavedRecord;

            project =
                savedRecord.project ??
                savedRecord.projectJSON ??
                savedRecord.json ??
                savedRecord.data ??
                null;

        }


        /* ---------------------------------------------
           PARSE JSON STRING IF NECESSARY
        --------------------------------------------- */

        if (typeof project === "string") {

            try {

                project = JSON.parse(project);

            } catch (error) {

                console.error(
                    "Game Links Writer: Project JSON could not be parsed.",
                    error
                );

                return null;

            }

        }


        /* ---------------------------------------------
           VALIDATE PROJECT JSON
        --------------------------------------------- */

        if (
            !project ||
            typeof project !== "object" ||
            Array.isArray(project)
        ) {

            console.warn(
                "Game Links Writer: No valid project JSON was received.",
                information.jsonStatus || "NO PROJECT JSON"
            );

            return null;

        }


        if (Object.keys(project).length === 0) {

            console.warn(
                "Game Links Writer: Project JSON is empty."
            );

            return null;

        }


        return project;

    }


    /* =====================================================
       CHECK VALID URL
    ===================================================== */

    function normalizeURL(value) {
        if (typeof value !== "string" || !value.trim()) {
            return null;
        }

        try {
            const url = new URL(value.trim());

            if (
                (url.protocol !== "http:" && url.protocol !== "https:") ||
                !url.hostname
            ) {
                return null;
            }

            return url.href;
        } catch {
            return null;
        }
    }

    function getValues(source, key) {
        const value = source?.[key];

        if (value === undefined || value === null) {
            return [];
        }

        return Array.isArray(value) ? value : [value];
    }


    /* =====================================================
       FIND LINKS FROM THE PROJECT'S LINK FIELDS ONLY
    ===================================================== */

    function findProjectLinks(project) {
        const linkGroups = [];
        const groupLookup = new Map();
        const seenLinks = new Set();
        const platforms = [
            ["github", "GitHub"],
            ["linkedin", "LinkedIn"],
            ["steam", "Steam"],
            ["facebook", "Facebook"],
            ["youtube", "YouTube"],
            ["discord", "Discord"],
            ["instagram", "Instagram"],
            ["twitter", "X / Twitter"],
            ["twitch", "Twitch"],
            ["reddit", "Reddit"],
            ["itchio", "itch.io"],
            ["artstation", "ArtStation"],
            ["behance", "Behance"]
        ];
        const legacyPlatformKeys = {
            githubLink: "github",
            storeLink: "itchio",
            steamLink: "steam",
            facebookLink: "facebook",
            youtubeLink: "youtube",
            discordLink: "discord",
            instagramLink: "instagram",
            twitterLink: "twitter",
            twitchLink: "twitch",
            redditLink: "reddit",
            itchioLink: "itchio",
            artstationLink: "artstation",
            behanceLink: "behance",
            linkedinLink: "linkedin"
        };

        function addLink(groupTitle, linkTitle, value) {
            const url = normalizeURL(value);

            if (!url) {
                return;
            }

            let title = String(linkTitle || "").trim();

            if (!title) {
                try {
                    title = new URL(url).hostname.replace(/^www\./i, "");
                } catch {
                    return;
                }
            }

            const key = `${url}\u0000${title.toLocaleLowerCase()}`;

            if (seenLinks.has(key)) {
                return;
            }

            seenLinks.add(key);

            const groupName = String(groupTitle || title).trim() || title;
            let group = groupLookup.get(groupName);

            if (!group) {
                group = { title: groupName, links: [] };
                groupLookup.set(groupName, group);
                linkGroups.push(group);
            }

            group.links.push({ title, url });
        }

        function addSource(source) {
            if (!source || typeof source !== "object" || Array.isArray(source)) {
                return;
            }

            platforms.forEach(([prefix, platformTitle]) => {
                const titles = getValues(source, `${prefix}Title[]`)
                    .concat(getValues(source, `${prefix}Title`));
                const urls = getValues(source, `${prefix}URL[]`)
                    .concat(getValues(source, `${prefix}URL`));

                Object.entries(legacyPlatformKeys).forEach(([key, legacyPrefix]) => {
                    if (legacyPrefix === prefix) {
                        urls.push(...getValues(source, key));
                    }
                });

                urls.forEach((url, index) => {
                    addLink(
                        platformTitle,
                        titles[index] || platformTitle,
                        url
                    );
                });
            });

            const mainTitles = getValues(source, "customLinkTitle[]");
            const mainURLTitles = getValues(source, "customLinkURLTitle[]");
            const mainURLs = getValues(source, "customLinkURL[]");

            mainURLs.forEach((url, index) => {
                const groupTitle = mainTitles[index] || "Custom Links";
                addLink(
                    groupTitle,
                    mainURLTitles[index] || groupTitle,
                    url
                );
            });

            const additionalTitles = getValues(
                source,
                "customLinkSecondTitle[]"
            );
            const additionalURLTitles = getValues(
                source,
                "customLinkSecondURLTitle[]"
            );
            const additionalURLs = getValues(
                source,
                "customLinkSecondURL[]"
            );

            additionalURLs.forEach((url, index) => {
                const groupTitle =
                    additionalTitles[index] ||
                    mainTitles[index] ||
                    "Custom Links";
                addLink(
                    groupTitle,
                    additionalURLTitles[index] || groupTitle,
                    url
                );
            });

            const externalLinks = Array.isArray(source.externalLinks)
                ? source.externalLinks
                : [];

            externalLinks.forEach(link => {
                if (!link || typeof link !== "object") {
                    return;
                }

                const title = String(
                    link.title ||
                    link.name ||
                    link.type ||
                    ""
                ).trim();
                addLink(title || "External Links", title, link.url);
            });

            const namedURLFields = [
                ["websiteURL[]", "Website"],
                ["websiteURL", "Website"],
                ["projectURL[]", "Project Website"],
                ["projectURL", "Project Website"],
                ["gameURL[]", "Game Website"],
                ["gameURL", "Game Website"]
            ];

            namedURLFields.forEach(([key, title]) => {
                getValues(source, key).forEach(url => {
                    addLink(title, title, url);
                });
            });
        }

        addSource(project);
        addSource(project.formFields);

        return linkGroups;
    }


    /* =====================================================
       GET LINKS SECTION
    ===================================================== */

    function getLinksSection() {

        return document.getElementById(
            LINKS_SECTION_ID
        );

    }


    /* =====================================================
       GET OR CREATE LINKS CONTAINER
    ===================================================== */

    function getLinksContainer(section) {

        let container = section.querySelector(
            '[data-generated-project-links="true"]'
        );


        if (!container) {

            container = document.createElement("div");

            container.className =
                "generated-project-links";

            container.setAttribute(
                "data-generated-project-links",
                "true"
            );

            section.appendChild(container);

        }


        return container;

    }


    /* =====================================================
       WRITE LINK GROUP
    ===================================================== */

    function writeLinkGroup(container, group) {

        const groupElement =
            document.createElement("div");

        groupElement.className =
            "project-link-group";

        groupElement.dataset.linkGroup =
            group.title;


        /* ---------------------------------------------
           GROUP TITLE
        --------------------------------------------- */

        const heading =
            document.createElement("h3");

        heading.textContent =
            group.title;

        groupElement.appendChild(heading);


        /* ---------------------------------------------
           LINKS LIST
        --------------------------------------------- */

        const list =
            document.createElement("ul");

        list.className =
            "project-link-list";


        group.links.forEach(item => {

            const listItem =
                document.createElement("li");

            const link =
                document.createElement("a");


            link.href = item.url;
            link.textContent = item.title;
            link.title = item.title;

            link.target = "_blank";

            link.rel =
                "noopener noreferrer";


            listItem.appendChild(link);

            list.appendChild(listItem);

        });


        groupElement.appendChild(list);

        container.appendChild(groupElement);

    }


    /* =====================================================
       WRITE ALL PROJECT LINKS
    ===================================================== */

    function writeAllProjectLinks() {

        const project = getProjectData();

        if (!project) {

            return false;

        }


        const section = getLinksSection();

        if (!section) {

            return false;

        }


        const container =
            getLinksContainer(section);


        /* ---------------------------------------------
           CLEAR OLD GENERATED CONTENT
        --------------------------------------------- */

        container.innerHTML = "";


        /* ---------------------------------------------
           FIND LINKS
        --------------------------------------------- */

        const linkGroups =
            findProjectLinks(project);


        /* ---------------------------------------------
           NO LINKS FOUND
        --------------------------------------------- */

        if (linkGroups.length === 0) {

            const message =
                document.createElement("p");

            message.textContent =
                "No project links have been provided.";

            container.appendChild(message);


            console.log(
                "Game Links Writer: No project URLs found."
            );

            return true;

        }


        /* ---------------------------------------------
           WRITE ALL GROUPS
        --------------------------------------------- */

        let totalLinks = 0;


        linkGroups.forEach(group => {

            writeLinkGroup(
                container,
                group
            );

            totalLinks += group.links.length;

        });


        console.log(
            "Game Links Writer: Displayed " +
            totalLinks +
            " URLs in " +
            linkGroups.length +
            " property groups."
        );


        return true;

    }


    /* =====================================================
       CHECK LINKS SECTION
    ===================================================== */

    function isLinksSectionLoaded() {

        return Boolean(
            getLinksSection()
        );

    }


    /* =====================================================
       WAIT FOR PROJECT INFORMATION AND HTML
    ===================================================== */

    function waitForInformation() {

        const information =
            getProjectInformation();

        const sectionLoaded =
            isLinksSectionLoaded();


        if (
            information &&
            sectionLoaded &&
            writeAllProjectLinks()
        ) {

            if (waitInterval !== null) {

                clearInterval(waitInterval);

                waitInterval = null;

            }


            console.log(
                "Game Links Writer: Project links loaded successfully."
            );

            return true;

        }


        attempts++;


        if (attempts >= MAX_ATTEMPTS) {

            if (waitInterval !== null) {

                clearInterval(waitInterval);

                waitInterval = null;

            }


            console.warn(
                "Game Links Writer: Maximum loading attempts reached."
            );

            return false;

        }


        return false;

    }


    /* =====================================================
       INITIALIZE WRITER
    ===================================================== */

    function initializeWriter() {

        if (writerStarted) {

            return;

        }

        writerStarted = true;


        console.log(
            "Game Links Writer: Initializing."
        );


        if (waitForInformation()) {

            return;

        }


        if (waitInterval === null) {

            waitInterval = setInterval(

                waitForInformation,

                CHECK_INTERVAL

            );

        }

    }


    /* =====================================================
       GAME SECTIONS LOADED EVENT
    ===================================================== */

    window.addEventListener(
        "gameSectionsLoaded",
        function () {

            attempts = 0;


            if (waitInterval === null) {

                waitInterval = setInterval(

                    waitForInformation,

                    CHECK_INTERVAL

                );

            }


            waitForInformation();

        }
    );


    /* =====================================================
       PROJECT INFORMATION UPDATED EVENT
    ===================================================== */

    window.addEventListener(
        "projectInformationUpdated",
        function () {

            attempts = 0;


            if (waitInterval === null) {

                waitInterval = setInterval(

                    waitForInformation,

                    CHECK_INTERVAL

                );

            }


            waitForInformation();

        }
    );


    /* =====================================================
       PAGE INITIALIZATION
    ===================================================== */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initializeWriter
        );

    } else {

        initializeWriter();

    }


    /* =====================================================
       PUBLIC API
    ===================================================== */

    window.GameLinksWriter = Object.freeze({

        writeAllProjectLinks,

        getProjectData,

        findProjectLinks

    });


})();
