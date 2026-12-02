
"use strict";

(function () {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const CONTROL_SELECTOR =
        "[data-project-delete-controls]";

    const BUTTON_SELECTOR =
        "[data-delete-project-button]";

    /* =====================================================
       ACCOUNT STATUS
    ===================================================== */

    function getAccountStatus() {

        try {

            // Top portfolio is the main account source.
            if (window.top.AccountStatus) {
                return window.top.AccountStatus;
            }

            // Fallback to current window.
            if (window.AccountStatus) {
                return window.AccountStatus;
            }

            // Fallback to saved account state.
            const saved = window.top.localStorage.getItem(
                "bricePortfolioAccountState"
            );

            if (saved) {
                return JSON.parse(saved);
            }

        } catch (error) {

            console.error(
                "[DELETE VISIBILITY] Account error:",
                error
            );

        }

        return null;
    }

    /* =====================================================
       CHECK ADMIN MODE
    ===================================================== */

    function isAdminModeEnabled() {

        const account = getAccountStatus();

        if (!account) {
            return false;
        }

        const signedIn =
            account.isSignedIn === true ||
            account.signedIn === true;

        const isAdmin =
            account.isanadmin === true ||
            account.isAdmin === true;

        const adminMode =
            account.isadmin === true ||
            account.adminModeEnabled === true;

        return signedIn && isAdmin && adminMode;
    }

    /* =====================================================
       UPDATE BUTTON VISIBILITY
    ===================================================== */

    function updateControls() {

        const enabled = isAdminModeEnabled();

        document.querySelectorAll(CONTROL_SELECTOR)
            .forEach(function (container) {

                const button = container.querySelector(
                    BUTTON_SELECTOR
                );

                container.hidden = !enabled;

                if (button) {
                    button.hidden = !enabled;
                }

                if (enabled) {

                    container.style.setProperty(
                        "display",
                        "flex",
                        "important"
                    );

                    container.style.setProperty(
                        "visibility",
                        "visible",
                        "important"
                    );

                    container.style.setProperty(
                        "opacity",
                        "1",
                        "important"
                    );

                    container.style.setProperty(
                        "pointer-events",
                        "auto",
                        "important"
                    );

                } else {

                    container.style.setProperty(
                        "display",
                        "none",
                        "important"
                    );

                    container.style.setProperty(
                        "visibility",
                        "hidden",
                        "important"
                    );

                    container.style.setProperty(
                        "opacity",
                        "0",
                        "important"
                    );

                    container.style.setProperty(
                        "pointer-events",
                        "none",
                        "important"
                    );

                }

            });

        console.log(
            "[DELETE VISIBILITY]",
            enabled
                ? "ADMIN ON - DELETE VISIBLE"
                : "ADMIN OFF - DELETE HIDDEN"
        );
    }

    /* =====================================================
       ACCOUNT EVENTS
    ===================================================== */

    window.addEventListener(
        "accountStatusChanged",
        updateControls
    );

    window.addEventListener(
        "storage",
        updateControls
    );

    try {

        window.top.addEventListener(
            "accountStatusChanged",
            updateControls
        );

        window.top.addEventListener(
            "storage",
            updateControls
        );

    } catch (error) {

        console.error(
            "[DELETE VISIBILITY] Event connection failed:",
            error
        );

    }

    /* =====================================================
       WATCH FOR NEW PROJECT CARDS
    ===================================================== */

    const observer = new MutationObserver(function () {

        updateControls();

    });

    observer.observe(
        document.documentElement,
        {
            childList: true,
            subtree: true
        }
    );

    /* =====================================================
       CONTINUOUS ACCOUNT CHECK
    ===================================================== */

    setInterval(
        updateControls,
        500
    );

    /* =====================================================
       INITIALIZATION
    ===================================================== */

    function initialize() {

        updateControls();

        console.log(
            "[DELETE VISIBILITY] Initialized."
        );

    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize
        );

    } else {

        initialize();

    }

})();
