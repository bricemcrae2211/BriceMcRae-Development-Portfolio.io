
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
       02. CONNECTION TEST
    ========================================= */

    async function checkFlareConnection() {

        console.log("[FLARE] Testing connection...");

        try {

            const controller = new AbortController();

            const timeout = setTimeout(
                () => controller.abort(),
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

                throw new Error(
                    "HTTP " + response.status
                );

            }

            const result = await response.json();

            console.log("[FLARE] GOOD - CONNECTED");

            console.log("[FLARE] Server response:", result);

            window.flareConnectionStatus = {
                connected: true,
                status: "GOOD",
                httpStatus: response.status,
                response: result
            };

            window.dispatchEvent(
                new CustomEvent(
                    "flareConnectionChanged",
                    {
                        detail: window.flareConnectionStatus
                    }
                )
            );

            return true;

        }
        catch (error) {

            console.error(
                "[FLARE] BAD - NOT CONNECTED",
                error
            );

            window.flareConnectionStatus = {
                connected: false,
                status: "BAD",
                reason: error.name === "AbortError"
                    ? "Connection timed out."
                    : error.message
            };

            window.dispatchEvent(
                new CustomEvent(
                    "flareConnectionChanged",
                    {
                        detail: window.flareConnectionStatus
                    }
                )
            );

            return false;

        }

    }


    /* =========================================
       03. PUBLIC FUNCTION
    ========================================= */

    window.checkFlareConnection =
        checkFlareConnection;


    /* =========================================
       04. AUTOMATIC CONNECTION TEST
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
