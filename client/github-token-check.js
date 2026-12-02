
"use strict";

(function () {

    const FLARE_URL =
        "https://github-encryption-worker.brice-mcrae1.workers.dev";

    const CONNECTION_ENDPOINT =
        FLARE_URL + "/status";

    const REQUEST_TIMEOUT = 15000;

    async function checkFlareConnection() {

        let connected = false;
        let reason = "";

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

            await response.json();

            connected = true;

        }
        catch (error) {

            reason = error.name === "AbortError"
                ? "Connection timed out."
                : error.message;

        }

        const message = connected
            ? "GOOD - CONNECTED"
            : "BAD - NOT CONNECTED\n\n" + reason;

        window.flareConnectionStatus = {
            connected: connected,
            status: connected ? "GOOD" : "BAD",
            reason: reason
        };

        window.dispatchEvent(
            new CustomEvent("flareConnectionChanged", {
                detail: window.flareConnectionStatus
            })
        );

        console.log("[FLARE] " + message);

        /* DISPLAY 10 SEPARATE ALERTS */

        for (let i = 1; i <= 10; i++) {

            alert(
                "FLARE CONNECTION TEST " + i + " OF 10\n\n" +
                message
            );

        }

        return connected;

    }

    window.checkFlareConnection = checkFlareConnection;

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
