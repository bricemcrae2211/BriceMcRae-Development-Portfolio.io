
"use strict";

/* =========================================
   ACCOUNT BUTTON
========================================= */

document.addEventListener("DOMContentLoaded", function () {

    const accountButton =
        document.getElementById("accountButton");

    if (!accountButton) {
        console.error("[ACCOUNT BUTTON] Button not found.");
        return;
    }

    function updateAccountButton() {

        const accountStatus =
            window.AccountStatus;

        if (!accountStatus) {
            console.error("[ACCOUNT BUTTON] Account status is unavailable.");
            accountButton.textContent = "Sign In";
            return;
        }

        const isSignedIn =
            accountStatus.isSignedIn === true;

        accountButton.textContent =
            isSignedIn ? "Sign Out" : "Sign In";

        accountButton.setAttribute(
            "aria-label",
            isSignedIn
                ? "Sign out of your account"
                : "Sign in to your account"
        );

    }

    accountButton.addEventListener("click", function () {

        const accountStatus =
            window.AccountStatus;

        if (!accountStatus) {
            console.error("[ACCOUNT BUTTON] Account status is unavailable.");
            return;
        }

        if (accountStatus.isSignedIn === true) {

            if (typeof accountStatus.clearAccount !== "function") {
                console.error("[ACCOUNT BUTTON] Account sign-out is unavailable.");
                return;
            }

            accountStatus.clearAccount();

            if (
                window.SaveAccountStatus &&
                typeof window.SaveAccountStatus.clear === "function"
            ) {
                window.SaveAccountStatus.clear();
            }

            if (typeof window.closeAccountOverlay === "function") {
                window.closeAccountOverlay();
            }

            console.log("[ACCOUNT BUTTON] Signed out.");
            return;
        }

        if (typeof window.openAccountOverlay !== "function") {
            console.error("[ACCOUNT BUTTON] Account sign-in is unavailable.");
            return;
        }

        window.openAccountOverlay();

        console.log("[ACCOUNT BUTTON] Opening sign-in.");

    });

    window.addEventListener(
        "accountStatusChanged",
        updateAccountButton
    );

    updateAccountButton();

});
