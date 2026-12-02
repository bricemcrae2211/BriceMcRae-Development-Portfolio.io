
"use strict";

(function () {

    /* =========================================
       SETTINGS
    ========================================= */

    const SERVER_API =
        "http://127.0.0.1:3001/api/github-token";

    let checking = false;
    let saving = false;
    let modalCreated = false;

    /* =========================================
       CREATE LOCKED TOKEN PANEL
    ========================================= */

    function createTokenPanel() {

        if (modalCreated) return;

        modalCreated = true;

        const overlay = document.createElement("div");

        overlay.id = "githubTokenLockScreen";

        overlay.innerHTML = `
            <div id="githubTokenBox">

                <h2>GITHUB TOKEN</h2>

                <p id="githubTokenStatus">
                    Checking token storage...
                </p>

                <input
                    id="githubTokenInput"
                    type="password"
                    autocomplete="new-password"
                    placeholder="Enter GitHub token"
                >

                <button id="githubTokenSaveButton">
                    SAVE & ENCRYPT TOKEN
                </button>

            </div>
        `;

        const style = document.createElement("style");

        style.id = "githubTokenStyles";

        style.textContent = `

            #githubTokenLockScreen {
                position: fixed;
                inset: 0;
                z-index: 2147483647;

                display: flex;
                align-items: flex-start;
                justify-content: center;

                padding: 10vh 20px 30px;

                box-sizing: border-box;
                overflow-y: auto;

                background: rgba(0, 0, 0, 0.80);

                backdrop-filter: blur(3px);
                -webkit-backdrop-filter: blur(3px);
            }

            #githubTokenBox {
                width: 100%;
                max-width: 420px;

                box-sizing: border-box;

                padding: 24px;

                color: white;

                background: rgba(20, 20, 20, 0.96);

                border: 1px solid #444;
                border-radius: 9px;

                font-family: Arial, sans-serif;

                box-shadow: 0 15px 45px rgba(0,0,0,.6);
            }

            #githubTokenBox h2 {
                margin: 0 0 15px;

                text-align: center;

                font-size: 21px;
                letter-spacing: 1px;
            }

            #githubTokenStatus {
                min-height: 20px;

                margin: 10px 0 16px;

                text-align: center;

                font-size: 13px;
                line-height: 1.5;

                overflow-wrap: anywhere;
            }

            #githubTokenInput {
                display: block;

                width: 100%;

                box-sizing: border-box;

                padding: 14px;

                color: white;
                background: #292929;

                border: 1px solid #555;
                border-radius: 5px;

                font-size: 14px;
            }

            #githubTokenInput:focus {
                outline: none;
                border-color: #438bce;
            }

            #githubTokenSaveButton {
                display: block;

                width: 100%;

                margin-top: 14px;
                padding: 14px;

                color: white;
                background: #176b3a;

                border: none;
                border-radius: 5px;

                font-size: 13px;
                font-weight: bold;

                cursor: pointer;
            }

            #githubTokenSaveButton:hover {
                background: #21864b;
            }

            #githubTokenSaveButton:disabled {
                opacity: .5;
                cursor: wait;
            }

            @media(max-width: 500px) {
                #githubTokenLockScreen {
                    padding-top: 7vh;
                }

                #githubTokenBox {
                    padding: 20px;
                }
            }

        `;

        document.head.appendChild(style);
        document.body.appendChild(overlay);

        // Stop background scrolling while locked.
        document.documentElement.dataset.githubTokenOverflow =
            document.documentElement.style.overflow;

        document.body.dataset.githubTokenOverflow =
            document.body.style.overflow;

        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";

        document.getElementById(
            "githubTokenSaveButton"
        ).addEventListener("click", saveToken);

        document.getElementById(
            "githubTokenInput"
        ).addEventListener("keydown", function (event) {

            if (event.key === "Enter") {
                saveToken();
            }

        });

    }

    /* =========================================
       STATUS MESSAGE
    ========================================= */

    function updateStatus(message) {

        const element = document.getElementById(
            "githubTokenStatus"
        );

        if (element) {
            element.textContent = message;
        }

    }

    /* =========================================
       UNLOCK WEBSITE
    ========================================= */

    function unlockWebsite() {

        const overlay = document.getElementById(
            "githubTokenLockScreen"
        );

        if (overlay) {
            overlay.remove();
        }

        document.documentElement.style.overflow =
            document.documentElement.dataset.githubTokenOverflow || "";

        document.body.style.overflow =
            document.body.dataset.githubTokenOverflow || "";

        delete document.documentElement.dataset.githubTokenOverflow;
        delete document.body.dataset.githubTokenOverflow;

        const style = document.getElementById(
            "githubTokenStyles"
        );

        if (style) {
            style.remove();
        }

        modalCreated = false;

    }

    /* =========================================
       CHECK TOKEN EVERY PAGE OPEN
    ========================================= */

    async function checkGitHubToken() {

        if (checking) return;

        checking = true;

        createTokenPanel();

        try {

            updateStatus("CHECKING ENCRYPTED TOKEN...");

            const response = await fetch(
                SERVER_API + "/status",
                {
                    method: "GET",
                    cache: "no-store"
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Token server unavailable."
                );
            }

            if (
                result.saved === true &&
                result.encrypted === true &&
                result.githubFileExists === true
            ) {

                unlockWebsite();

                return;

            }

            updateStatus(
                "ENTER YOUR GITHUB TOKEN TO SAVE IT."
            );

        } catch (error) {

            updateStatus(
                "TOKEN SERVER CONNECTION FAILED: " +
                error.message
            );

            console.error(error);

        } finally {

            checking = false;

        }

    }

    /* =========================================
       SAVE TOKEN
    ========================================= */

    async function saveToken() {

        if (saving) return;

        const input = document.getElementById(
            "githubTokenInput"
        );

        const button = document.getElementById(
            "githubTokenSaveButton"
        );

        if (!input || !button) return;

        const token = input.value.trim();

        if (!token) {

            updateStatus("ENTER YOUR GITHUB TOKEN.");

            return;

        }

        saving = true;

        button.disabled = true;

        updateStatus(
            "VERIFYING GITHUB ACCESS..."
        );

        try {

            const response = await fetch(
                SERVER_API + "/save",
                {

                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        token: token
                    })

                }
            );

            const result = await response.json();

            if (!response.ok || result.success !== true) {

                throw new Error(
                    result.message || "Token save failed."
                );

            }

            if (
                result.saved !== true ||
                result.encrypted !== true ||
                result.githubFileExists !== true
            ) {

                throw new Error(
                    "Encrypted GitHub storage was not confirmed."
                );

            }

            input.value = "";

            updateStatus(
                "TOKEN SAVED AND ENCRYPTED."
            );

            unlockWebsite();

        } catch (error) {

            updateStatus(
                "SAVE FAILED: " + error.message
            );

            console.error(error);

        } finally {

            saving = false;

            if (button.isConnected) {
                button.disabled = false;
            }

        }

    }

    /* =========================================
       START
    ========================================= */

    function start() {

        checkGitHubToken();

    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            start
        );

    } else {

        start();

    }

    window.checkGitHubToken = checkGitHubToken;

})();
