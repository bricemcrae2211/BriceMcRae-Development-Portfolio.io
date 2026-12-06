"use strict";

(() => {

    let enabled = false;
    const panelMessages = new Map();

    function hasAdminMode() {

        const account = window.AccountStatus;

        return (
            account?.isSignedIn === true &&
            account?.isanadmin === true &&
            account?.isadmin === true
        );

    }

    function renderPanelMessages() {

        const list =
            document.getElementById("adminDebugMessages");

        if (!list) {
            return;
        }

        list.replaceChildren();

        panelMessages.forEach(item => {

            const entry = document.createElement("div");

            entry.className =
                `admin-debug-message ${item.isGood ? "good" : "bad"}`;

            entry.textContent = item.message;
            list.appendChild(entry);

        });

    }

    function appendPanelMessage(key, message, isGood) {

        panelMessages.set(key, {
            message,
            isGood
        });

        while (panelMessages.size > 50) {
            panelMessages.delete(
                panelMessages.keys().next().value
            );
        }

        renderPanelMessages();

    }

    function report(source, message, isGood = true, key = source) {

        if (!enabled) {
            return false;
        }

        const formattedMessage =
            `${source}: ${String(message)}`;

        const detail = {
            key: String(key || source),
            message: formattedMessage,
            isGood: isGood === true
        };

        if (window.ProjectAnalysis?.addDebugMessage) {
            window.ProjectAnalysis.addDebugMessage(
                detail.message,
                detail.isGood,
                detail.key
            );
        } else {
            window.dispatchEvent(
                new CustomEvent("projectDebugMessage", {
                    detail
                })
            );
        }

        appendPanelMessage(
            detail.key,
            detail.message,
            detail.isGood
        );

        return true;

    }

    function setEnabled(requested) {

        const nextEnabled =
            requested === true &&
            hasAdminMode();

        if (enabled === nextEnabled) {
            return enabled;
        }

        enabled = nextEnabled;

        document.documentElement.dataset.debugMode =
            enabled ? "on" : "off";

        window.dispatchEvent(
            new CustomEvent("debugModeChanged", {
                detail: {
                    enabled
                }
            })
        );

        if (enabled) {

            const account = window.AccountStatus;

            report(
                "ACCOUNT STATUS",
                String(account.isSignedIn),
                account.isSignedIn === true,
                "account-status"
            );

            report(
                "ADMINISTRATOR ACCOUNT",
                String(account.isanadmin),
                account.isanadmin === true,
                "administrator-account"
            );

            report(
                "ADMIN MODE",
                account.isadmin === true ? "ON" : "OFF",
                account.isadmin === true,
                "admin-mode"
            );

            report(
                "DEBUG MODE",
                "ON",
                true,
                "debug-mode"
            );

        } else {

            panelMessages.clear();
            renderPanelMessages();

        }

        return enabled;

    }

    function synchronizeAdminMode() {

        if (!hasAdminMode()) {
            setEnabled(false);
        }

    }

    window.DebugMode = Object.freeze({
        isEnabled: () => enabled,
        isAdminMode: hasAdminMode,
        setEnabled,
        report,
        alert: (message, isGood = true, key = message) =>
            report("ALERT", message, isGood, key),
        log: (...args) => {
            if (enabled) {
                console.debug("[DEBUG MODE]", ...args);
            }
        }
    });

    window.addEventListener(
        "accountStatusChanged",
        synchronizeAdminMode
    );

    window.addEventListener(
        "adminModeChanged",
        synchronizeAdminMode
    );

})();
