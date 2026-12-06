
"use strict";

/* =========================================
   ADMIN SIGNUP PASSWORD CHECK
========================================= */

const ADMIN_PASSWORD_CONFIG = {
    owner: "bricemcrae2211",
    repository: "BriceMcRae-Development-Portfolio.io",
    branch: "main",
    passwordFile: "data/admin-password-encrypted.json"
};

const ADMIN_PASSWORD_API =
    `https://api.github.com/repos/${ADMIN_PASSWORD_CONFIG.owner}/${ADMIN_PASSWORD_CONFIG.repository}/contents/${ADMIN_PASSWORD_CONFIG.passwordFile}?ref=${ADMIN_PASSWORD_CONFIG.branch}`;


/* =========================================
   LOAD SAVED PASSWORD FILE
========================================= */

async function loadAdminPasswordFile() {

    const response = await fetch(ADMIN_PASSWORD_API, {
        method: "GET",
        cache: "no-store",
        headers: {
            Accept: "application/vnd.github+json"
        }
    });

    if (response.status === 404) {
        return null;
    }

    if (!response.ok) {
        throw new Error(`GitHub request failed: HTTP ${response.status}`);
    }

    const file = await response.json();

    if (!file.content) {
        throw new Error("The password file has no content.");
    }

    const decoded = atob(file.content.replace(/\s/g, ""));
    const bytes = Uint8Array.from(decoded, character =>
        character.charCodeAt(0)
    );

    return JSON.parse(new TextDecoder().decode(bytes));
}


/* =========================================
   VERIFY PASSWORD
========================================= */

async function verifyAdminSetupPassword(password, savedData) {

    const savedPassword = savedData?.password;

    if (
        savedData?.version !== 1 ||
        savedPassword?.algorithm !== "PBKDF2-SHA256" ||
        !Array.isArray(savedPassword.salt) ||
        !Array.isArray(savedPassword.hash) ||
        !Number.isInteger(savedPassword.iterations)
    ) {
        throw new Error("The saved password file has an invalid format.");
    }

    const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(password),
        "PBKDF2",
        false,
        ["deriveBits"]
    );

    const result = await crypto.subtle.deriveBits(
        {
            name: "PBKDF2",
            salt: new Uint8Array(savedPassword.salt),
            iterations: savedPassword.iterations,
            hash: "SHA-256"
        },
        key,
        256
    );

    const calculatedHash = new Uint8Array(result);
    const expectedHash = new Uint8Array(savedPassword.hash);

    if (calculatedHash.length !== expectedHash.length) {
        return false;
    }

    let difference = 0;

    for (let i = 0; i < calculatedHash.length; i++) {
        difference |= calculatedHash[i] ^ expectedHash[i];
    }

    return difference === 0;
}


/* =========================================
   CONNECT CREATE ADMIN ACCOUNT BUTTON
========================================= */

function initializeAdminPasswordButton() {

    const button = document.getElementById("createAdminAccountButton");
    const passwordInput = document.getElementById("adminSetupPassword");

    if (!button || !passwordInput) {
        console.error(
            "Admin signup button or password input was not found in account.html."
        );
        return;
    }

    button.addEventListener("click", async function () {

        const password = passwordInput.value;

        if (!password.trim()) {
            alert("No admin setup password entered.");
            return;
        }

        button.disabled = true;

        try {

            const savedData = await loadAdminPasswordFile();

            if (!savedData) {
                alert("No admin password file was found.");
                return;
            }

            const matches = await verifyAdminSetupPassword(
                password,
                savedData
            );

            if (matches) {
                alert("TRUE: Admin setup password matches.");
            } else {
                alert("FALSE: Admin setup password does not match.");
            }

        } catch (error) {

            alert("Admin password verification error: " + error.message);

        } finally {

            button.disabled = false;

        }

    });

}


/* =========================================
   START
========================================= */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeAdminPasswordButton
    );

} else {

    initializeAdminPasswordButton();

}
