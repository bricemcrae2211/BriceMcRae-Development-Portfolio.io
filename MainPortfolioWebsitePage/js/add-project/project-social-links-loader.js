
"use strict";

(() => {

    const sectionSelector = "#socialMediaLinksSection";

    /* =====================================================
       PLATFORM CONFIGURATION
    ===================================================== */

    const platforms = [
        { id: "githubLinks", prefix: "github", name: "GitHub" },
        { id: "linkedinLinks", prefix: "linkedin", name: "LinkedIn" },
        { id: "steamLinks", prefix: "steam", name: "Steam" },
        { id: "facebookLinks", prefix: "facebook", name: "Facebook" },
        { id: "youtubeLinks", prefix: "youtube", name: "YouTube" },
        { id: "discordLinks", prefix: "discord", name: "Discord" },
        { id: "instagramLinks", prefix: "instagram", name: "Instagram" },
        { id: "twitterLinks", prefix: "twitter", name: "X / Twitter" },
        { id: "twitchLinks", prefix: "twitch", name: "Twitch" },
        { id: "redditLinks", prefix: "reddit", name: "Reddit" },
        { id: "itchioLinks", prefix: "itchio", name: "itch.io" },
        { id: "artstationLinks", prefix: "artstation", name: "ArtStation" },
        { id: "behanceLinks", prefix: "behance", name: "Behance" }
    ];

    /* =====================================================
       HELPERS
    ===================================================== */

    function getSection() {
        return document.querySelector(sectionSelector);
    }

    function getValues(data, key) {

        const value = data[key];

        if (value === undefined || value === null) {
            return [];
        }

        return Array.isArray(value) ? value : [value];
    }

    function getValue(data, key, index) {
        return String(getValues(data, key)[index] ?? "");
    }

    function createElement(tag, className, text) {

        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== undefined) {
            element.textContent = text;
        }

        return element;
    }

    function createButton(className, text) {

        const button = createElement(
            "button",
            className,
            text
        );

        button.type = "button";

        return button;
    }

    /* =====================================================
       NUMBERING
    ===================================================== */

    function updateNumbers(section) {

        if (typeof window.initializeSocialMediaLinks === "function") {
            // Existing section initialization is handled separately.
        }

        section.querySelectorAll(
            ".platform-links, #customLinksContainer"
        ).forEach(container => {

            Array.from(container.children).forEach((entry, index) => {

                let number = entry.querySelector(
                    ":scope > .link-entry-number"
                );

                if (!number) {
                    number = createElement(
                        "span",
                        "link-entry-number"
                    );

                    entry.insertBefore(number, entry.firstChild);
                }

                number.textContent = (index + 1) + ".";

            });

        });

        section.querySelectorAll(".custom-link-urls").forEach(container => {

            container.querySelectorAll(
                ":scope > .custom-link-url-entry"
            ).forEach((entry, index) => {

                let number = entry.querySelector(
                    ":scope > .custom-link-url-number"
                );

                if (!number) {
                    number = createElement(
                        "span",
                        "custom-link-url-number"
                    );

                    entry.insertBefore(number, entry.firstChild);
                }

                number.textContent = (index + 1) + ".";

            });

        });

    }

    /* =====================================================
       PLATFORM LINK CREATION
    ===================================================== */

    function createPlatformEntry(container, platform, title, url) {

        if (!container) return;

        const entry = createElement(
            "div",
            "form-group custom-link-entry"
        );

        const titleButton = createButton(
            "social-title-toggle",
            title ? "− Remove Title" : "+ Add Title"
        );

        titleButton.setAttribute(
            "aria-expanded",
            String(Boolean(title))
        );

        const titleWrapper = createElement(
            "div",
            "social-title-field"
        );

        titleWrapper.hidden = !title;

        const titleLabel = createElement(
            "label",
            "",
            platform.name + " Link Title"
        );

        const titleInput = createElement(
            "input",
            "custom-link-title"
        );

        titleInput.type = "text";
        titleInput.name = platform.prefix + "Title[]";
        titleInput.placeholder = "Enter " + platform.name + " title...";
        titleInput.value = title;

        titleWrapper.append(titleLabel, titleInput);

        const urlLabel = createElement(
            "label",
            "",
            platform.name + " URL"
        );

        const urlInput = createElement(
            "input",
            "custom-link-url"
        );

        urlInput.type = "url";
        urlInput.name = platform.prefix + "URL[]";
        urlInput.placeholder = "https://...";
        urlInput.value = url;

        const removeButton = createButton(
            "remove-custom-link",
            "Remove Link"
        );

        entry.append(
            titleButton,
            titleWrapper,
            urlLabel,
            urlInput,
            removeButton
        );

        container.appendChild(entry);
    }

    function loadPlatformLinks(section, data) {

        platforms.forEach(platform => {

            const container = section.querySelector(
                "#" + platform.id
            );

            if (!container) return;

            container.replaceChildren();

            const titles = getValues(
                data,
                platform.prefix + "Title[]"
            );

            const urls = getValues(
                data,
                platform.prefix + "URL[]"
            );

            const count = Math.max(
                titles.length,
                urls.length,
                1
            );

            for (let i = 0; i < count; i++) {

                createPlatformEntry(
                    container,
                    platform,
                    String(titles[i] ?? ""),
                    String(urls[i] ?? "")
                );

            }

        });

    }

    /* =====================================================
       CUSTOM URL CREATION
    ===================================================== */

    function createCustomURL(
        container,
        titleName,
        urlName,
        title,
        url
    ) {

        const entry = createElement(
            "div",
            "custom-link-url-entry"
        );

        const titleButton = createButton(
            "custom-url-title-toggle",
            title ? "− Remove Title" : "+ Add Title"
        );

        titleButton.setAttribute(
            "aria-expanded",
            String(Boolean(title))
        );

        const titleWrapper = createElement(
            "div",
            "custom-url-title-field"
        );

        titleWrapper.hidden = !title;

        const titleLabel = createElement(
            "label",
            "",
            "Link Title"
        );

        const titleInput = createElement(
            "input",
            "custom-link-url-title"
        );

        titleInput.type = "text";
        titleInput.name = titleName;
        titleInput.placeholder = "Enter link title...";
        titleInput.value = title;

        titleWrapper.append(titleLabel, titleInput);

        const urlLabel = createElement(
            "label",
            "",
            "Link URL"
        );

        const urlInput = createElement(
            "input",
            "custom-link-url"
        );

        urlInput.type = "url";
        urlInput.name = urlName;
        urlInput.placeholder = "https://...";
        urlInput.value = url;

        const removeButton = createButton(
            "remove-custom-url",
            "Remove URL"
        );

        entry.append(
            titleButton,
            titleWrapper,
            urlLabel,
            urlInput,
            removeButton
        );

        container.appendChild(entry);
    }

    /* =====================================================
       CUSTOM URL GROUP
    ===================================================== */

    function createURLGroup(
        titleName,
        urlName,
        heading,
        titles,
        urls
    ) {

        const group = createElement(
            "div",
            "custom-link-url-group"
        );

        if (heading) {
            group.appendChild(
                createElement("h5", "", heading)
            );
        }

        const container = createElement(
            "div",
            "custom-link-urls"
        );

        container.dataset.titleName = titleName;
        container.dataset.urlName = urlName;

        group.appendChild(container);

        const count = Math.max(
            titles.length,
            urls.length,
            1
        );

        for (let i = 0; i < count; i++) {

            createCustomURL(
                container,
                titleName,
                urlName,
                String(titles[i] ?? ""),
                String(urls[i] ?? "")
            );

        }

        group.appendChild(
            createButton("add-custom-url", "+ Add URL")
        );

        return group;
    }

    /* =====================================================
       LOAD CUSTOM LINK GROUPS
    ===================================================== */

    function loadCustomLinks(section, data) {

        const container = section.querySelector(
            "#customLinksContainer"
        );

        if (!container) return;

        container.replaceChildren();

        const mainTitles = getValues(
            data,
            "customLinkTitle[]"
        );

        const mainURLTitles = getValues(
            data,
            "customLinkURLTitle[]"
        );

        const mainURLs = getValues(
            data,
            "customLinkURL[]"
        );

        const secondTitles = getValues(
            data,
            "customLinkSecondTitle[]"
        );

        const secondURLTitles = getValues(
            data,
            "customLinkSecondURLTitle[]"
        );

        const secondURLs = getValues(
            data,
            "customLinkSecondURL[]"
        );

        const count = Math.max(
            mainTitles.length,
            mainURLTitles.length,
            mainURLs.length
        );

        for (let i = 0; i < count; i++) {

            const entry = createElement(
                "div",
                "form-group custom-link-entry custom-link-group"
            );

            const mainTitleLabel = createElement(
                "label",
                "",
                "Main Link Title"
            );

            const mainTitleInput = createElement(
                "input",
                "custom-link-title"
            );

            mainTitleInput.type = "text";
            mainTitleInput.name = "customLinkTitle[]";
            mainTitleInput.placeholder = "Enter main link title...";
            mainTitleInput.value = String(mainTitles[i] ?? "");

            const mainGroup = createURLGroup(
                "customLinkURLTitle[]",
                "customLinkURL[]",
                "Main Title URLs",
                [String(mainURLTitles[i] ?? "")],
                [String(mainURLs[i] ?? "")]
            );

            mainGroup.classList.add(
                "main-title-url-group"
            );

            const additionalContainer = createElement(
                "div",
                "custom-link-second-container"
            );

            const addTitleButton = createButton(
                "add-second-custom-title",
                "+ Add Title"
            );

            const removeButton = createButton(
                "remove-custom-link",
                "Remove Custom Link"
            );

            entry.append(
                mainTitleLabel,
                mainTitleInput,
                mainGroup,
                addTitleButton,
                additionalContainer,
                removeButton
            );

            container.appendChild(entry);

        }

        // Additional title groups are loaded below when
        // grouped data is available in the JSON structure.
    }

    /* =====================================================
       COLLECT FORM INFORMATION
    ===================================================== */

    function collect() {

        const output = {};
        const section = getSection();

        if (!section) return output;

        const fields = section.querySelectorAll(
            'input:not([type="file"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]), textarea, select'
        );

        fields.forEach((el, index) => {

            const key =
                el.name ||
                el.id ||
                el.dataset.name ||
                `unnamedField_${index}`;

            const value = String(el.value ?? "");

            if (!value.trim()) return;

            if (Object.prototype.hasOwnProperty.call(output, key)) {

                if (!Array.isArray(output[key])) {
                    output[key] = [output[key]];
                }

                output[key].push(value);

            } else {

                output[key] = value;

            }

        });

        return output;
    }

    /* =====================================================
       LOAD INFORMATION
    ===================================================== */

    function load(data) {

        const section = getSection();

        if (!section || !data || typeof data !== "object") {
            return false;
        }

        const normalized = { ...data };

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

        Object.entries(legacyPlatformKeys).forEach(([key, prefix]) => {
            if (!normalized[prefix + "URL[]"] && normalized[key]) {
                normalized[prefix + "URL[]"] = normalized[key];
            }
        });

        const externalLinks = Array.isArray(normalized.externalLinks)
            ? normalized.externalLinks
            : [];

        const customTitles = getValues(normalized, "customLinkTitle[]");
        const customURLs = getValues(normalized, "customLinkURL[]");

        externalLinks.forEach(link => {
            if (!link || typeof link !== "object" || !String(link.url || "").trim()) {
                return;
            }

            const name = String(link.name || link.title || "").trim();
            const lowerName = name.toLowerCase();
            let platformPrefix = null;

            platforms.forEach(platform => {
                if (
                    lowerName.includes(platform.name.toLowerCase()) ||
                    lowerName.includes(platform.prefix)
                ) {
                    platformPrefix = platform.prefix;
                }
            });

            if (platformPrefix) {
                normalized[platformPrefix + "URL[]"] =
                    getValues(normalized, platformPrefix + "URL[]").concat(link.url);

                if (link.title) {
                    normalized[platformPrefix + "Title[]"] =
                        getValues(normalized, platformPrefix + "Title[]").concat(link.title);
                }
            } else {
                customTitles.push(name || String(link.type || "External Link"));
                customURLs.push(String(link.url));
            }
        });

        if (customTitles.length || customURLs.length) {
            normalized["customLinkTitle[]"] = customTitles;
            normalized["customLinkURL[]"] = customURLs;
        }

        loadPlatformLinks(section, normalized);
        loadCustomLinks(section, normalized);
        updateNumbers(section);

        return true;
    }

    /* =====================================================
       PUBLIC LOADER
    ===================================================== */

    window.ProjectSocialMediaLinksLoader = Object.freeze({
        collect,
        load,
        initialize: load
    });

    console.log(
        "[SOCIAL MEDIA LINKS LOADER] Ready."
    );

})();
