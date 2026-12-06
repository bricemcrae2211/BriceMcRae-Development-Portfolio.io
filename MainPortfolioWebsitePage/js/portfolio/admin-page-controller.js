
"use strict";

/* =========================================
   ADMIN PAGE CONTROLLER

   CONTROLS:
   - Admin toolbar
   - Debug panel
   - Add project section
   - Demo reel upload section

   DOES NOT CONTROL:
   - Admin button click handling

   ADMIN OFF:
   - Hides all admin sections
      - Disables Admin Mode if administrator access is lost
   - Notifies other controllers
========================================= */

(function () {

    function initialize() {

        const AccountStatus = window.AccountStatus;

        const adminToolbar =
            document.getElementById("adminToolbar");

        const adminDebugPanel =
            document.getElementById("adminDebugPanel");

        const debugButton =
            document.getElementById("toolbarDebugButton");

        const globalDebugButton =
            document.getElementById("toggleGlobalDebugMode");

        const addProjectButton =
            document.getElementById("toolbarAddProjectButton");

        const uploadVideoButton =
            document.getElementById("toolbarUploadVideoButton");

        const manageAdsButton =
            document.getElementById("toolbarManageAdsButton");

        const debugDisableButton =
            document.getElementById("debugDisableButton");

        if (!AccountStatus || !adminToolbar) {
            return;
        }

        /* =====================================
           ACCESS CHECK
        ===================================== */

        function hasAdminAccess() {

            return (
                AccountStatus.isSignedIn === true &&
                AccountStatus.isanadmin === true
            );

        }

        /* =====================================
           ADMIN MODE CHECK
        ===================================== */

        function isAdminEnabled() {

            return (
                hasAdminAccess() &&
                AccountStatus.isadmin === true
            );

        }

        function getAddProjectContainer() {

            return document.getElementById("addProjectContainer");

        }

        function getDemoReelUploadContainer() {

            return document.getElementById("demoReelUploadContainer");

        }

        function updateAdminActionButtons() {

            const enabled = isAdminEnabled();
            if (addProjectButton) {
                addProjectButton.disabled = !enabled;
            }

            if (uploadVideoButton) {
                uploadVideoButton.disabled = !enabled;
            }

            if (manageAdsButton) {
                manageAdsButton.disabled = !enabled;
            }

        }

        function setSectionVisibility(
            container,
            button,
            visible
        ) {

            if (!container) {
                return;
            }

            container.hidden = !visible;

            if (button) {
                button.setAttribute(
                    "aria-expanded",
                    String(visible)
                );
            }

            if (visible) {
                container.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });
            }

        }

        function updateGlobalDebugButton() {

            if (!globalDebugButton) {
                return;
            }

            const debugEnabled =
                window.DebugMode?.isEnabled?.() === true;

            globalDebugButton.textContent =
                "Debug Mode: " +
                (debugEnabled ? "ON" : "OFF");

            globalDebugButton.setAttribute(
                "aria-pressed",
                String(debugEnabled)
            );

            globalDebugButton.disabled =
                !isAdminEnabled() ||
                typeof window.DebugMode?.setEnabled !== "function";

        }

        /* =====================================
           NOTIFY OTHER CONTROLLERS
        ===================================== */

        function notifyAdminModeChanged() {

            window.dispatchEvent(
                new CustomEvent("adminModeChanged", {
                    detail: {
                        enabled: isAdminEnabled()
                    }
                })
            );

        }

        /* =====================================
           HIDE ALL ADMIN SECTIONS
        ===================================== */

        function hideAdminSections() {

            window.DebugMode?.setEnabled?.(false);

            if (adminDebugPanel) {
                adminDebugPanel.hidden = true;
            }

            setSectionVisibility(
                getAddProjectContainer(),
                addProjectButton,
                false
            );

            setSectionVisibility(
                getDemoReelUploadContainer(),
                uploadVideoButton,
                false
            );

            if (debugButton) {
                debugButton.setAttribute(
                    "aria-expanded",
                    "false"
                );
            }

            if (addProjectButton) {
                addProjectButton.setAttribute(
                    "aria-expanded",
                    "false"
                );
            }

            if (uploadVideoButton) {
                uploadVideoButton.setAttribute(
                    "aria-expanded",
                    "false"
                );
            }

        }

        /* =====================================
           UPDATE ADMIN PAGE
        ===================================== */

        function updatePage() {

            /* FORCE ADMIN OFF IF ACCESS IS LOST */

            if (
                !hasAdminAccess() &&
                AccountStatus.isadmin === true
            ) {

                if (typeof AccountStatus.setAdmin !== "function") {
                    console.error(
                        "[ADMIN PAGE] Account status cannot disable admin mode."
                    );
                    return;
                }

                AccountStatus.setAdmin(false);
                return;

            }

            const enabled = isAdminEnabled();
            adminToolbar.hidden = !enabled;
            updateGlobalDebugButton();
            updateAdminActionButtons();

            if (!enabled) {

                hideAdminSections();

            }

        }

        /* =====================================
           DEBUG PANEL
        ===================================== */

        if (debugButton && adminDebugPanel) {

            debugButton.addEventListener(
                "click",
                function () {

                    if (!isAdminEnabled()) {
                        return;
                    }

                    adminDebugPanel.hidden =
                        !adminDebugPanel.hidden;

                    debugButton.setAttribute(
                        "aria-expanded",
                        String(!adminDebugPanel.hidden)
                    );

                }
            );

        }

        if (globalDebugButton) {

            globalDebugButton.addEventListener(
                "click",
                function () {

                    if (!isAdminEnabled()) {
                        return;
                    }

                    window.DebugMode?.setEnabled(
                        window.DebugMode.isEnabled() !== true
                    );

                    updateGlobalDebugButton();

                }
            );

            window.addEventListener(
                "debugModeChanged",
                updateGlobalDebugButton
            );

        }

        /* =====================================
           ADD PROJECT
        ===================================== */

        if (addProjectButton) {

            addProjectButton.addEventListener(
                "click",
                function () {

                    if (!isAdminEnabled()) {
                        return;
                    }

                    const addProjectContainer =
                        getAddProjectContainer();

                    if (!addProjectContainer) {
                        console.error(
                            "[ADMIN PAGE] Add-project form is not loaded."
                        );
                        return;
                    }

                    const shouldShow =
                        addProjectContainer.hidden;

                    setSectionVisibility(
                        getDemoReelUploadContainer(),
                        uploadVideoButton,
                        false
                    );

                    setSectionVisibility(
                        addProjectContainer,
                        addProjectButton,
                        shouldShow
                    );

                }
            );

        }

        window.addEventListener(
            "projectAddCancelled",
            function () {

                setSectionVisibility(
                    getAddProjectContainer(),
                    addProjectButton,
                    false
                );

                window.scrollTo({
                    top: 0,
                    behavior: "smooth"
                });

            }
        );

        /* =====================================
           VIDEO UPLOAD
        ===================================== */

        if (
            uploadVideoButton
        ) {

            uploadVideoButton.addEventListener(
                "click",
                function () {

                    if (!isAdminEnabled()) {
                        return;
                    }

                    const demoReelUploadContainer =
                        getDemoReelUploadContainer();

                    if (!demoReelUploadContainer) {
                        console.error(
                            "[ADMIN PAGE] Video-upload section is not loaded."
                        );
                        return;
                    }

                    const shouldShow =
                        demoReelUploadContainer.hidden;

                    setSectionVisibility(
                        getAddProjectContainer(),
                        addProjectButton,
                        false
                    );

                    setSectionVisibility(
                        demoReelUploadContainer,
                        uploadVideoButton,
                        shouldShow
                    );

                }
            );

        }

        if (manageAdsButton) {
            manageAdsButton.addEventListener(
                "click",
                function () {
                    if (!isAdminEnabled()) {
                        return;
                    }

                    window.location.href =
                        "../portfoliomain/ads.html";
                }
            );
        }

        /* =====================================
           DISABLE ADMIN MODE
        ===================================== */

        if (debugDisableButton) {

            debugDisableButton.addEventListener(
                "click",
                function () {

                    if (typeof AccountStatus.setAdmin !== "function") {
                        console.error(
                            "[ADMIN PAGE] Account status cannot disable admin mode."
                        );
                        return;
                    }

                    AccountStatus.setAdmin(false);

                }
            );

        }

        /* =====================================
           LISTEN FOR ADMIN MODE CHANGES
        ===================================== */

        window.addEventListener(
            "adminModeChanged",
            function () {
                updatePage();
                updateGlobalDebugButton();
            }
        );

        /* =====================================
           LISTEN FOR ACCOUNT STATUS CHANGES
        ===================================== */

        window.addEventListener(
            "accountStatusChanged",
            function () {

                updatePage();

                notifyAdminModeChanged();

            }
        );

        document.addEventListener(
            "portfolioSectionsLoaded",
            updateAdminActionButtons
        );

        /* =====================================
           INITIALIZE
        ===================================== */

        updatePage();

        notifyAdminModeChanged();

    }

    /* =====================================
       DOCUMENT READY
    ===================================== */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize
        );

    } else {

        initialize();

    }

})();
