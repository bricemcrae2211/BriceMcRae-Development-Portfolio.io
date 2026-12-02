
"use strict";

(function () {

    /* =========================================
       01. CONFIGURATION
    ========================================= */

    const FLARE_URL =
        "https://github-encryption-worker.brice-mcrae1.workers.dev";

    const CONNECTION_ENDPOINT =
        FLARE_URL + "/status";

    const REQUEST_TIMEOUT = 15000;


    /* =========================================
       02. CONNECTION POPUP
    ========================================= */

    function showConnectionPopup(connected, message) {

        const existing = document.getElementById(
            "flareConnectionPopup"
        );

        if (existing) {
            existing.remove();
        }

        const popup = document.createElement("div");

        popup.id = "flareConnectionPopup";

        popup.style.cssText = `
            position: fixed;
            inset: 0;
            z-index: 999999;
            display: flex;
            align-items: center;
            justify-content: center;
            background: rgba(0, 0, 0, 0.75);
            font-family: Arial, sans-serif;
        `;

        const box = document.createElement("div");

        box.style.cssText = `
            width: 90%;
            max-width: 400px;
            padding: 30px;
            box-sizing: border-box;
            text-align: center;
            background: #171b22;
            border: 1px solid ${connected ? "#24b46b" : "#dc4545"};
            border-radius: 12px;
            color: white;
            box-shadow: 0 15px 50px rgba(0,0,0,.5);
        `;

        const title = document.createElement("h2");

        title.textContent = connected
            ? "GOOD - CONNECTED"
            : "BAD - NOT CONNECTED";

        title.style.cssText = `
            margin: 0 0 15px;
            font-size: 22px;
            color: ${connected ? "#24d17b" : "#ff5555"};
        `;

        const description = document.createElement("p");

        description.textContent = connected
            ? "Flare web service connection successful."
            : "Unable to connect to the Flare web service.\n" + message;

        description.style.cssText = `
            margin: 0;
            font-size: 14px;
            line-height: 1.6;
            color: #d0d5dd;
            overflow-wrap: anywhere;
            white-space: pre-wrap;
        `;

        const closeButton = document.createElement("button");

        closeButton.textContent = "Close";

        closeButton.style.cssText = `
            margin-top: 22px;
            padding: 10px 25px;
            border: none;
            border-radius: 6px;
            background: #353d49;
            color: white;
            font-weight: bold;
            cursor: pointer;
        `;

        closeButton.addEventListener("click", function () {
            popup.remove();
        });

        box.appendChild(title);
        box.appendChild(description);
        box.appendChild(closeButton);

        popup.appendChild(box);

        document.body.appendChild(popup);

    }


    /* =========================================
       03. TEST CONNECTION
    ========================================= */

    async function checkFlareConnection() {

        console.log("[FLARE] Testing connection...");

        try {

            const controller = new AbortController();

            const timeout = setTimeout(
                function () {
                    controller.abort();
                },
                REQUEST_TIMEOUT
            );

            let response;

            try {

                response = await fetch(
                    CONNECTION_ENDPOINT,
                    {
                        method: "GET",
                        cache: "no-store",
                        headers: {
                            "Accept": "application/json"
                        },
                        signal: controller.signal
                    }
                );

            }
            finally {

                clearTimeout(timeout);

            }

            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }

            const result = await response.json();

            console.log("[FLARE] GOOD - CONNECTED", result);

            window.flareConnectionStatus = {
                connected: true,
                status: "GOOD",
                httpStatus: response.status,
                response: result
            };

            window.dispatchEvent(
                new CustomEvent("flareConnectionChanged", {
                    detail: window.flareConnectionStatus
                })
            );

            showConnectionPopup(true, "");

            return true;

        }
        catch (error) {

            console.error(
                "[FLARE] BAD - NOT CONNECTED",
                error
            );

            const reason = error.name === "AbortError"
                ? "Connection timed out."
                : error.message;

            window.flareConnectionStatus = {
                connected: false,
                status: "BAD",
                reason: reason
            };

            window.dispatchEvent(
                new CustomEvent("flareConnectionChanged", {
                    detail: window.flareConnectionStatus
                })
            );

            showConnectionPopup(false, reason);

            return false;

        }

    }


    /* =========================================
       04. PUBLIC FUNCTION
    ========================================= */

    window.checkFlareConnection =
        checkFlareConnection;


    /* =========================================
       05. AUTOMATIC STARTUP
    ========================================= */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            checkFlareConnection,
            { once: true }
        );

    }
    else {

        checkFlareConnection();

    }

})();
