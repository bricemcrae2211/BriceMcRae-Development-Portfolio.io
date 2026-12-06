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

                if (
                    !account ||
                    typeof account.isadmin !== "boolean"
                ) {
                    button.hidden = true;
                    button.textContent = "ADMIN: OFF";
                    button.setAttribute("aria-pressed", "false");
                    return;
                }

                const hasAdminAccess =
                    account.isSignedIn === true &&
                    account.isanadmin === true;

                button.hidden = !hasAdminAccess;
                button.textContent = account.isadmin
                    ? "ADMIN: ON"
                    : "ADMIN: OFF";
                button.setAttribute(
                    "aria-pressed",
                    String(hasAdminAccess && account.isadmin)
                );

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