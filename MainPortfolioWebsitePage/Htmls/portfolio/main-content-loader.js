
"use strict";

/* =========================================================
   COMPLETE HTML DOCUMENT LOADER

   01. Find host main.
   02. Fetch the complete HTML document.
   03. Load ALL document CSS.
   04. Load ALL document HTML into host main.
   05. Execute ALL document JavaScript.
   06. Preserve original header, main and footer.
========================================================= */

(async function () {

    const HOST_MAIN_ID = "mainContent";
    const HTML_FILE = new URL("./main-content.html", document.baseURI);

    const hostMain = document.getElementById(HOST_MAIN_ID);

    if (!hostMain) {
        console.error("[LOADER] HOST MAIN NOT FOUND:", HOST_MAIN_ID);
        return;
    }

    function reportError(message) {

        console.error("[LOADER ERROR]", message);

        hostMain.replaceChildren();

        const error = document.createElement("pre");

        error.style.cssText = `
            padding: 25px;
            background: #351818;
            color: #ff7777;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
        `;

        error.textContent = "[HTML LOADER FAILED]\n\n" + message;

        hostMain.appendChild(error);

    }

    try {

        console.log("[LOADER] STARTING");
        console.log("[LOADER] REQUEST:", HTML_FILE.href);

        const response = await fetch(HTML_FILE.href, {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error(
                `HTTP ${response.status}: ${response.statusText}\n${HTML_FILE.href}`
            );
        }

        const html = await response.text();

        if (!html.trim()) {
            throw new Error("The HTML document is empty.");
        }

        const parser = new DOMParser();

        const loadedDocument = parser.parseFromString(
            html,
            "text/html"
        );

        if (loadedDocument.querySelector("parsererror")) {
            throw new Error("The HTML document could not be parsed.");
        }

        // -------------------------------------------------
        // 1. LOAD ALL STYLESHEETS
        // -------------------------------------------------

        const styles = Array.from(
            loadedDocument.querySelectorAll(
                "style, link[rel~='stylesheet']"
            )
        );

        for (const oldStyle of styles) {

            const style = document.createElement(
                oldStyle.tagName.toLowerCase()
            );

            Array.from(oldStyle.attributes).forEach(attribute => {

                style.setAttribute(
                    attribute.name,
                    attribute.value
                );

            });

            if (oldStyle.tagName === "STYLE") {
                style.textContent = oldStyle.textContent;
            }

            if (oldStyle.tagName === "LINK") {

                const href = oldStyle.getAttribute("href");

                if (href) {
                    style.href = new URL(href, response.url).href;
                }

            }

            document.head.appendChild(style);

            if (
                style.tagName === "LINK" &&
                style.rel.split(/\s+/).includes("stylesheet")
            ) {

                await new Promise((resolve, reject) => {

                    if (style.sheet) {
                        resolve();
                        return;
                    }

                    style.onload = resolve;

                    style.onerror = () => reject(
                        new Error("CSS failed to load: " + style.href)
                    );

                });

            }

        }

        // -------------------------------------------------
        // 2. LOAD COMPLETE BODY CONTENT INTO HOST MAIN
        // -------------------------------------------------

        const bodyNodes = Array.from(
            loadedDocument.body.childNodes
        );

        const scripts = Array.from(
            loadedDocument.querySelectorAll("script")
        );

        const fragment = document.createDocumentFragment();

        bodyNodes.forEach(node => {

            if (
                node.nodeType === Node.ELEMENT_NODE &&
                node.tagName === "SCRIPT"
            ) {
                return;
            }

            fragment.appendChild(
                document.importNode(node, true)
            );

        });

        hostMain.replaceChildren(fragment);

        // -------------------------------------------------
        // 3. EXECUTE ALL JAVASCRIPT IN DOCUMENT ORDER
        // -------------------------------------------------

        for (const oldScript of scripts) {

            const script = document.createElement("script");

            Array.from(oldScript.attributes).forEach(attribute => {

                script.setAttribute(
                    attribute.name,
                    attribute.value
                );

            });

            if (oldScript.src) {

                script.src = new URL(
                    oldScript.getAttribute("src"),
                    response.url
                ).href;

                await new Promise((resolve, reject) => {

                    script.onload = resolve;

                    script.onerror = () => reject(
                        new Error("JavaScript failed to load: " + script.src)
                    );

                    hostMain.appendChild(script);

                });

            } else {

                script.textContent = oldScript.textContent;

                hostMain.appendChild(script);

            }

        }

        console.log("[LOADER] COMPLETE HTML DOCUMENT LOADED.");
        console.log("[LOADER] CSS:", styles.length);
        console.log("[LOADER] JAVASCRIPT:", scripts.length);
        console.log("[LOADER] HTML:", bodyNodes.length, "body nodes");

    } catch (error) {

        reportError(error.message);

    }

})();
