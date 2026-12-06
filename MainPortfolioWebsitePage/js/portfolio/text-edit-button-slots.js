
"use strict";

(function () {

    /* =====================================================
       CONFIGURATION
    ===================================================== */

    const TARGET_SELECTOR = [
        "h1", "h2", "h3", "h4", "h5", "h6",
        "p", "span", "strong", "b", "em", "i",
        "small", "label", "legend", "li", "a",
        "figcaption", "blockquote",
        "dt", "dd", "th", "td", "caption",
        "summary", "div", "article", "section"
    ].join(",");

    const EXCLUDED_SELECTOR = [
        "script", "style", "noscript", "svg", "path",
        "iframe", "template", "textarea", "input",
        "select", "option",

        /* Existing text-edit controls */
        "[data-text-edit-slot]",
        "[data-text-edit-control]",

        /* Active text editors */
        "[data-text-edit-editor]",
        "[data-text-editor]",
        '[contenteditable="true"]',

        /* User-controlled exclusion */
        "[data-text-edit-ignore]"
    ].join(",");

    const SLOT_ATTRIBUTE = "data-text-edit-slot";

    const SLOT_SIZE = "14px";
    const SLOT_GAP = "3px";

    /*
       HTML file is located beside this JavaScript file.
    */

    const SCRIPT_URL =
        document.currentScript?.src;

    const BUTTON_HTML_URL = SCRIPT_URL
        ? new URL(
            "text-edit-slot-button.html",
            SCRIPT_URL
        ).href
        : null;

    let observer = null;

    let initialized = false;

    let buttonTemplatePromise = null;


    /* =====================================================
       CHECK TEXT EDIT MODE
    ===================================================== */

    function isEditModeEnabled() {

        return (
            window.TextEditMode?.isEnabled() === true
        );

    }


    /* =====================================================
       CHECK EXCLUDED ELEMENTS

       data-text-edit-ignore excludes:
       - The element carrying the attribute.
       - All of its descendants.
    ===================================================== */

    function isExcluded(element) {

        if (!(element instanceof HTMLElement)) {

            return true;

        }

        return (
            element.matches(EXCLUDED_SELECTOR) ||
            element.closest(EXCLUDED_SELECTOR) !== null
        );

    }


    /* =====================================================
       LOAD BUTTON HTML
    ===================================================== */

    function loadButtonHTML() {

        if (buttonTemplatePromise) {

            return buttonTemplatePromise;

        }

        if (!BUTTON_HTML_URL) {

            console.error(
                "[Text Edit Slots] Could not determine the JavaScript file location."
            );

            return Promise.resolve(null);

        }

        buttonTemplatePromise =
            fetch(BUTTON_HTML_URL)

                .then(response => {

                    if (!response.ok) {

                        throw new Error(
                            `HTTP ${response.status}: ${response.statusText}`
                        );

                    }

                    return response.text();

                })

                .then(html => {

                    const parser =
                        new DOMParser();

                    const parsedDocument =
                        parser.parseFromString(
                            html,
                            "text/html"
                        );

                    const button =
                        parsedDocument.querySelector(
                            'button[data-text-edit-control="true"]'
                        );

                    if (!button) {

                        throw new Error(
                            "The HTML file does not contain the expected text-edit button."
                        );

                    }

                    /*
                       Install the HTML file's CSS only once.
                    */

                    parsedDocument
                        .querySelectorAll("style")
                        .forEach(style => {

                            const styleKey =
                                "data-text-edit-button-style";

                            if (
                                document.head.querySelector(
                                    `[${styleKey}="true"]`
                                )
                            ) {

                                return;

                            }

                            const copiedStyle =
                                document.createElement("style");

                            copiedStyle.setAttribute(
                                styleKey,
                                "true"
                            );

                            copiedStyle.textContent =
                                style.textContent;

                            document.head.appendChild(
                                copiedStyle
                            );

                        });

                    const template =
                        document.createElement("template");

                    template.content.appendChild(
                        button.cloneNode(true)
                    );

                    return template;

                })

                .catch(error => {

                    console.error(
                        "[Text Edit Slots] Failed to load button HTML:",
                        error
                    );

                    buttonTemplatePromise = null;

                    return null;

                });

        return buttonTemplatePromise;

    }


    /* =====================================================
       FILL SLOT WITH BUTTON HTML
    ===================================================== */

    async function fillSlot(slot) {

        if (!isEditModeEnabled()) {

            return;

        }

        if (!slot?.isConnected) {

            return;

        }

        /*
           Do not fill slots inside excluded areas.
        */

        if (isExcluded(slot.parentElement)) {

            return;

        }

        if (
            slot.dataset.textEditButtonLoading === "true"
        ) {

            return;

        }

        if (
            slot.querySelector(
                '[data-text-edit-control="true"]'
            )
        ) {

            return;

        }

        slot.dataset.textEditButtonLoading =
            "true";

        const template =
            await loadButtonHTML();

        delete slot.dataset.textEditButtonLoading;

        /*
           Check again after the asynchronous fetch.
           The element may have been excluded while loading.
        */

        if (
            !template ||
            !isEditModeEnabled() ||
            !slot.isConnected ||
            isExcluded(slot.parentElement)
        ) {

            return;

        }

        if (
            slot.querySelector(
                '[data-text-edit-control="true"]'
            )
        ) {

            return;

        }

        const button =
            template.content.firstElementChild.cloneNode(true);

        slot.appendChild(button);

    }


    /* =====================================================
       GET UNIQUE TEXT SELECTOR
    ===================================================== */

    function getUniqueTextSelector(element) {

        if (element.id) {

            return `#${CSS.escape(element.id)}`;

        }

        const parts = [];

        let current = element;

        while (
            current &&
            current instanceof HTMLElement &&
            current !== document.body
        ) {

            const tag =
                current.tagName.toLowerCase();

            let index = 1;

            let sibling =
                current.previousElementSibling;

            while (sibling) {

                if (
                    sibling.tagName === current.tagName
                ) {

                    index++;

                }

                sibling =
                    sibling.previousElementSibling;

            }

            parts.unshift(
                `${tag}:nth-of-type(${index})`
            );

            current =
                current.parentElement;

            if (current?.id) {

                parts.unshift(
                    `#${CSS.escape(current.id)}`
                );

                break;

            }

        }

        return parts.join(" > ");

    }


    /* =====================================================
       FIND FIRST TEXT NODE
    ===================================================== */

    function findFirstTextNode(element) {

        const walker =
            document.createTreeWalker(
                element,
                NodeFilter.SHOW_TEXT,
                {

                    acceptNode(node) {

                        if (
                            !node.textContent.trim()
                        ) {

                            return NodeFilter.FILTER_REJECT;

                        }

                        if (
                            node.parentElement &&
                            isExcluded(node.parentElement)
                        ) {

                            return NodeFilter.FILTER_REJECT;

                        }

                        return NodeFilter.FILTER_ACCEPT;

                    }

                }
            );

        return walker.nextNode();

    }


    /* =====================================================
       CREATE SLOT
    ===================================================== */

    function createSlot(element, textNode) {

        if (isExcluded(element)) {

            return;

        }

        if (
            textNode.parentElement &&
            isExcluded(textNode.parentElement)
        ) {

            return;

        }

        const slot =
            document.createElement("span");

        slot.className =
            "text-edit-button-slot";

        slot.setAttribute(
            SLOT_ATTRIBUTE,
            "true"
        );

        slot.dataset.textEditTarget =
            getUniqueTextSelector(element);

        slot.style.display =
            "inline-block";

        slot.style.width =
            SLOT_SIZE;

        slot.style.height =
            SLOT_SIZE;

        slot.style.minWidth =
            SLOT_SIZE;

        slot.style.minHeight =
            SLOT_SIZE;

        slot.style.margin =
            "0";

        slot.style.marginRight =
            SLOT_GAP;

        slot.style.padding =
            "0";

        slot.style.verticalAlign =
            "middle";

        slot.style.boxSizing =
            "border-box";

        slot.style.border =
            "none";

        slot.style.borderRadius =
            "3px";

        slot.style.flexShrink =
            "0";

        textNode.parentNode.insertBefore(
            slot,
            textNode
        );

        fillSlot(slot);

    }


    /* =====================================================
       FIND EXISTING SLOT
    ===================================================== */

    function hasExistingSlot(textNode) {

        return (
            textNode.previousSibling instanceof HTMLElement &&
            textNode.previousSibling.hasAttribute(
                SLOT_ATTRIBUTE
            )
        );

    }


    /* =====================================================
       PROCESS ONE ELEMENT
    ===================================================== */

    function processElement(element) {

        if (!isEditModeEnabled()) {

            return;

        }

        if (!(element instanceof HTMLElement)) {

            return;

        }

        if (!element.isConnected) {

            return;

        }

        /*
           IMPORTANT:
           An element carrying data-text-edit-ignore
           and everything inside it will be skipped.
        */

        if (isExcluded(element)) {

            return;

        }

        const textNode =
            findFirstTextNode(element);

        if (
            !textNode ||
            hasExistingSlot(textNode)
        ) {

            return;

        }

        createSlot(
            element,
            textNode
        );

    }


    /* =====================================================
       SCAN PAGE
    ===================================================== */

    function scanPage(root = document) {

        if (!isEditModeEnabled()) {

            return;

        }

        const elements = [];

        if (
            root instanceof HTMLElement &&
            root.matches(TARGET_SELECTOR) &&
            !isExcluded(root)
        ) {

            elements.push(root);

        }

        if (
            typeof root.querySelectorAll === "function"
        ) {

            elements.push(
                ...root.querySelectorAll(
                    TARGET_SELECTOR
                )
            );

        }

        elements.forEach(processElement);

    }


    /* =====================================================
       REMOVE ALL SLOTS
    ===================================================== */

    function removeAllSlots() {

        document
            .querySelectorAll(
                `[${SLOT_ATTRIBUTE}="true"]`
            )
            .forEach(slot => {

                slot.remove();

            });

    }


    /* =====================================================
       REMOVE SLOTS FROM IGNORED AREAS

       Handles elements that receive
       data-text-edit-ignore after initialization.
    ===================================================== */

    function removeIgnoredSlots(root = document) {

        if (
            root instanceof HTMLElement &&
            root.matches("[data-text-edit-ignore]")
        ) {

            root.querySelectorAll(
                `[${SLOT_ATTRIBUTE}="true"]`
            ).forEach(slot => {

                slot.remove();

            });

        }

        if (
            typeof root.querySelectorAll === "function"
        ) {

            root.querySelectorAll(
                "[data-text-edit-ignore]"
            ).forEach(ignoredElement => {

                ignoredElement
                    .querySelectorAll(
                        `[${SLOT_ATTRIBUTE}="true"]`
                    )
                    .forEach(slot => {

                        slot.remove();

                    });

            });

        }

    }


    /* =====================================================
       DYNAMIC CONTENT
    ===================================================== */

    function startObserver() {

        if (
            observer ||
            !isEditModeEnabled()
        ) {

            return;

        }

        observer =
            new MutationObserver(records => {

                if (!isEditModeEnabled()) {

                    return;

                }

                records.forEach(record => {

                    /*
                       Handle attributes added or removed
                       after the page has initialized.
                    */

                    if (
                        record.type === "attributes"
                    ) {

                        const target =
                            record.target;

                        if (
                            target instanceof HTMLElement &&
                            target.matches(
                                "[data-text-edit-ignore]"
                            )
                        ) {

                            removeIgnoredSlots(target);

                        } else if (
                            target instanceof HTMLElement
                        ) {

                            scanPage(target);

                        }

                        return;

                    }

                    record.addedNodes.forEach(node => {

                        if (!isEditModeEnabled()) {

                            return;

                        }

                        if (
                            node.nodeType === Node.ELEMENT_NODE
                        ) {

                            if (isExcluded(node)) {

                                return;

                            }

                            scanPage(node);

                        } else if (
                            node.nodeType === Node.TEXT_NODE
                        ) {

                            const parent =
                                node.parentElement;

                            if (
                                !parent ||
                                isExcluded(parent)
                            ) {

                                return;

                            }

                            scanPage(parent);

                        }

                    });

                });

            });

        observer.observe(
            document.body,
            {

                childList: true,

                subtree: true,

                attributes: true,

                attributeFilter: [
                    "data-text-edit-ignore"
                ]

            }
        );

    }


    /* =====================================================
       STOP OBSERVER
    ===================================================== */

    function stopObserver() {

        if (!observer) {

            return;

        }

        observer.disconnect();

        observer = null;

    }


    /* =====================================================
       TEXT EDIT MODE CHANGED
    ===================================================== */

    function handleModeChanged(event) {

        const enabled =
            event.detail?.enabled === true;

        if (!enabled) {

            stopObserver();

            removeAllSlots();

            return;

        }

        scanPage();

        startObserver();

    }


    /* =====================================================
       INITIALIZE
    ===================================================== */

    function initialize() {

        if (initialized) {

            return;

        }

        initialized = true;

        window.addEventListener(
            "editTextModeChanged",
            handleModeChanged
        );

        if (isEditModeEnabled()) {

            scanPage();

            startObserver();

        } else {

            removeAllSlots();

        }

    }


    /* =====================================================
       START
    ===================================================== */

    if (
        document.readyState === "loading"
    ) {

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            { once: true }
        );

    } else {

        initialize();

    }

})();
