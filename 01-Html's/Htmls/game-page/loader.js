
"use strict";

document.addEventListener("DOMContentLoaded", async () => {

    /* =========================================
       SETTINGS
    ========================================= */

    const CARD_PATH =
        "/01-Html's/Htmls/game-page/game-image-card.html";

    const SLOT =
        document.querySelector(".game-image-slot");


    /* =========================================
       LOAD COMPLETE CARD HTML
    ========================================= */

    async function loadCard() {

        if (!SLOT) {
            console.error("Game image card slot not found.");
            return;
        }

        try {

            const response = await fetch(CARD_PATH);

            if (!response.ok) {
                throw new Error(
                    `Card HTML loading failed: ${response.status}`
                );
            }

            // Get the complete HTML file.
            const html = await response.text();

            // Create a document from the complete HTML.
            const parser = new DOMParser();

            const cardDocument = parser.parseFromString(
                html,
                "text/html"
            );

            // Load the card's original CSS.
            const styles = Array.from(
                cardDocument.querySelectorAll("style")
            );

            styles.forEach(style => {

                const newStyle =
                    document.createElement("style");

                newStyle.textContent = style.textContent;

                document.head.appendChild(newStyle);

            });

            // Find the original card.
            const card =
                cardDocument.querySelector(".screenshot-card");

            if (!card) {
                throw new Error(
                    "Screenshot card not found in HTML."
                );
            }

            // Insert the complete card element.
            SLOT.replaceChildren(
                document.importNode(card, true)
            );

            console.log(
                "Complete game image card loaded successfully."
            );

        } catch (error) {

            console.error(
                "Game image card loader error:",
                error
            );

        }
    }


    /* =========================================
       START
    ========================================= */

    await loadCard();

});
