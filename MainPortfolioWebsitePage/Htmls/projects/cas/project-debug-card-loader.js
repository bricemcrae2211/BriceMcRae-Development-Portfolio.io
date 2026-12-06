"use strict";

/* =========================================
   PROJECT DEBUG CARD LOADER

   RESPONSIBILITIES:
   01. Find every existing project card.
   02. Fetch project-debug-card.html.
   03. Insert the debug component underneath each card.
   04. Prevent duplicate insertion.
   05. Detect newly loaded project cards.

   DOES NOT:
   - Load project cards.
   - Load project JSON.
   - Control global diagnostics.
========================================= */

(() => {
    const CONFIG = {
        containerId: "projectCardsContainer",
        cardSelector: "[data-project-card]",
        templateUrl: "project-debug-card.html",
        loadedAttribute: "data-project-debug-loaded"
    };

    let templateHTML = null;
    let templatePromise = null;
    const pendingCards = new WeakSet();

    async function loadTemplate() {
        if (templateHTML !== null) return templateHTML;

        if (!templatePromise) {
            templatePromise = fetch(CONFIG.templateUrl, { cache: "no-store" })
                .then(response => {
                    if (!response.ok) {
                        throw new Error(`HTTP ${response.status}: ${CONFIG.templateUrl}`);
                    }
                    return response.text();
                })
                .then(html => {
                    if (!html.trim()) throw new Error("Debug card HTML is empty.");
                    templateHTML = html;
                    return html;
                })
                .catch(error => {
                    templatePromise = null;
                    throw error;
                });
        }

        return templatePromise;
    }

    async function loadCard(card) {
        if (!card || !card.isConnected) return;
        if (card.hasAttribute(CONFIG.loadedAttribute)) return;
        if (pendingCards.has(card)) return;

        pendingCards.add(card);

        try {
            const html = await loadTemplate();
            if (!card.isConnected || card.hasAttribute(CONFIG.loadedAttribute)) return;

            const template = document.createElement("template");
            template.innerHTML = html;

            const fragment = template.content.cloneNode(true);
            const debugButton = fragment.querySelector("[data-project-debug-button]");
            const debugArea = fragment.querySelector("[data-project-debug-area]");

            if (!debugButton || !debugArea) {
                throw new Error("Debug card template is missing required elements.");
            }

            /* The debug area starts collapsed. When opened, CSS gives it
               a 100px minimum and lets it grow to its complete content. */
            debugArea.hidden = true;
            debugButton.setAttribute("aria-expanded", "false");

            const insertedNodes = Array.from(fragment.childNodes);
            card.after(fragment);
            card.setAttribute(CONFIG.loadedAttribute, "true");

            const insertedDebugArea = insertedNodes.find(node =>
                node.nodeType === Node.ELEMENT_NODE &&
                node.matches("[data-project-debug-area]")
            ) || card.nextElementSibling?.nextElementSibling || null;

            window.dispatchEvent(new CustomEvent("projectDebugCardLoaded", {
                detail: {
                    card,
                    debugArea: insertedDebugArea
                }
            }));
        } catch (error) {
            console.error("[PROJECT DEBUG CARD LOADER]", error);
        } finally {
            pendingCards.delete(card);
        }
    }

    async function loadAll() {
        const container = document.getElementById(CONFIG.containerId);
        if (!container) return;

        const cards = container.querySelectorAll(CONFIG.cardSelector);
        await Promise.all(Array.from(cards, loadCard));
    }

    function initialize() {
        const container = document.getElementById(CONFIG.containerId);

        if (!container) {
            console.error("[PROJECT DEBUG CARD LOADER] Project container not found.");
            return;
        }

        const observer = new MutationObserver(() => {
            loadAll();
        });

        observer.observe(container, { childList: true, subtree: true });
        loadAll();

        window.ProjectDebugCardLoader = {
            loadAll,
            loadCard
        };

        console.log("[PROJECT DEBUG CARD LOADER] Initialized.");
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initialize, { once: true });
    } else {
        initialize();
    }
})();
