"use strict";

(function () {

    function initialize() {

        const observer = new MutationObserver(function () {

            const button = document.getElementById("adminToggle");

            if (!button) return;

            if (button.dataset.adminControllerAttached === "true") {
                return;
            }

            button.dataset.adminControllerAttached = "true";

            function updateButton() {

                const account = window.AccountStatus;

                if (!account) {
                    button.textContent = "ERROR: ACCOUNT STATUS NOT FOUND";
                    return;
                }

                if (typeof account.isadmin !== "boolean") {
                    button.textContent = "ERROR: ISADMIN NOT FOUND";
                    return;
                }

                button.textContent = account.isadmin
                    ? "ADMIN: ON"
                    : "ADMIN: OFF";

            }

            button.addEventListener("click", function () {

                const account = window.AccountStatus;

                if (!account) {
                    updateButton();
                    return;
                }

                if (
                    account.isSignedIn !== true ||
                    account.isanadmin !== true
                ) {
                    updateButton();
                    return;
                }

                if (typeof account.setAdmin !== "function") {
                    button.textContent = "ERROR: SETADMIN NOT FOUND";
                    return;
                }

                account.setAdmin(!account.isadmin);

                updateButton();

            });

            window.addEventListener(
                "accountStatusChanged",
                updateButton
            );

            updateButton();

        });

        observer.observe(document.documentElement, {
            childList: true,
            subtree: true
        });

    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            { once: true }
        );

    } else {

        initialize();

    }

})();