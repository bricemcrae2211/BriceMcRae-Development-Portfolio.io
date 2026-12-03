
"use strict";

/* =====================================================
   GITHUB ENCRYPTION CONTROLLER

   RESPONSIBILITIES:
   - Connect to the private Cloudflare Worker.
   - Check GitHub repository connectivity.
   - Check encrypted storage.
   - Display detailed debugging alerts.
   - Provide a COPY button on every alert.
   - Request protected storage repair.
   - Notify other website scripts.

   SECURITY:
   - Never contains the GitHub token.
   - Never contains the encryption key.
   - Never decrypts credentials.
   - Never sends credentials directly to GitHub.
===================================================== */

(function () {

    /* =====================================================
       01. CONFIGURATION
    ===================================================== */

    const WORKER_URL =
        "https://github-encryption-worker.brice-mcrae1.workers.dev";

    const STATUS_ENDPOINT =
        WORKER_URL + "/status";

    const REPAIR_ENDPOINT =
        WORKER_URL + "/admin/repair";

    const REQUEST_TIMEOUT = 20000;

    const DEBUG_MESSAGES = true;

    const SHOW_ALERTS = true;

    const ALERT_ON_SUCCESS = false;


    /* =====================================================
       02. CONTROLLER STATE
    ===================================================== */

    let encryptionReady = false;

    let statusCheckRunning = false;

    let alertOverlay = null;

    let alertCopyText = "";

    let currentStatus = {
        success: false,
        repositoryConnected: false,
        fileExists: false,
        storageValid: false,
        reason: "not_checked",
        format: null
    };


    /* =====================================================
       03. DEBUG OUTPUT
    ===================================================== */

    function debug(message, data) {

        if (!DEBUG_MESSAGES) {
            return;
        }

        console.log(
            "[GitHub Encryption] " + message,
            typeof data !== "undefined"
                ? data
                : ""
        );

    }


    /* =====================================================
       04. CREATE ALERT STYLES
    ===================================================== */

    function createAlertStyles() {

        if (
            document.getElementById(
                "githubEncryptionAlertStyles"
            )
        ) {
            return;
        }

        const style = document.createElement("style");

        style.id = "githubEncryptionAlertStyles";

        style.textContent = `

            #githubEncryptionAlertOverlay {

                position: fixed;
                inset: 0;
                z-index: 999999;

                display: none;

                align-items: center;
                justify-content: center;

                padding: 20px;

                background: rgba(0, 0, 0, 0.75);

                box-sizing: border-box;

            }

            #githubEncryptionAlertOverlay.open {

                display: flex;

            }

            #githubEncryptionAlertBox {

                width: 100%;
                max-width: 550px;

                max-height: 85vh;

                overflow: hidden;

                display: flex;
                flex-direction: column;

                background: #171b22;

                color: #f1f1f1;

                border: 1px solid #414957;

                border-radius: 12px;

                box-shadow:
                    0 15px 60px rgba(0, 0, 0, 0.65);

                font-family:
                    Arial,
                    Helvetica,
                    sans-serif;

            }

            #githubEncryptionAlertHeader {

                padding: 18px 22px;

                border-bottom: 1px solid #343b46;

            }

            #githubEncryptionAlertTitle {

                margin: 0;

                font-size: 18px;

                font-weight: 700;

                line-height: 1.4;

                color: #ffffff;

                overflow-wrap: anywhere;

            }

            #githubEncryptionAlertContent {

                padding: 20px 22px;

                overflow-y: auto;

                flex: 1;

            }

            #githubEncryptionAlertMessage {

                margin: 0;

                font-size: 14px;

                line-height: 1.7;

                color: #d0d5dd;

                white-space: pre-wrap;

                overflow-wrap: anywhere;

                user-select: text;

            }

            #githubEncryptionAlertFooter {

                display: flex;

                align-items: center;

                justify-content: space-between;

                gap: 12px;

                padding: 16px 22px;

                border-top: 1px solid #343b46;

                background: #12161c;

            }

            #githubEncryptionAlertCopyStatus {

                font-size: 12px;

                color: #aeb7c4;

                flex: 1;

            }

            .github-encryption-alert-button {

                border: none;

                border-radius: 6px;

                padding: 10px 17px;

                font-size: 13px;

                font-weight: 700;

                cursor: pointer;

                transition:
                    background 0.2s,
                    transform 0.15s;

            }

            .github-encryption-alert-button:hover {

                transform: translateY(-1px);

            }

            #githubEncryptionAlertCopy {

                background: #2878d0;

                color: #ffffff;

            }

            #githubEncryptionAlertCopy:hover {

                background: #358ce9;

            }

            #githubEncryptionAlertClose {

                background: #353d49;

                color: #ffffff;

            }

            #githubEncryptionAlertClose:hover {

                background: #465160;

            }

            @media (max-width: 500px) {

                #githubEncryptionAlertFooter {

                    flex-wrap: wrap;

                }

                #githubEncryptionAlertCopyStatus {

                    flex-basis: 100%;

                    order: 3;

                }

                .github-encryption-alert-button {

                    flex: 1;

                }

            }

        `;

        document.head.appendChild(style);

    }


    /* =====================================================
       05. CREATE ALERT WINDOW
    ===================================================== */

    function createAlertWindow() {

        if (alertOverlay) {
            return;
        }

        createAlertStyles();

        alertOverlay =
            document.createElement("div");

        alertOverlay.id =
            "githubEncryptionAlertOverlay";

        const alertBox =
            document.createElement("div");

        alertBox.id =
            "githubEncryptionAlertBox";

        alertBox.setAttribute(
            "role",
            "alertdialog"
        );

        alertBox.setAttribute(
            "aria-modal",
            "true"
        );

        alertBox.setAttribute(
            "aria-labelledby",
            "githubEncryptionAlertTitle"
        );

        alertBox.setAttribute(
            "aria-describedby",
            "githubEncryptionAlertMessage"
        );


        /* HEADER */

        const header =
            document.createElement("div");

        header.id =
            "githubEncryptionAlertHeader";

        const title =
            document.createElement("h2");

        title.id =
            "githubEncryptionAlertTitle";

        header.appendChild(title);


        /* CONTENT */

        const content =
            document.createElement("div");

        content.id =
            "githubEncryptionAlertContent";

        const message =
            document.createElement("p");

        message.id =
            "githubEncryptionAlertMessage";

        content.appendChild(message);


        /* FOOTER */

        const footer =
            document.createElement("div");

        footer.id =
            "githubEncryptionAlertFooter";

        const copyStatus =
            document.createElement("span");

        copyStatus.id =
            "githubEncryptionAlertCopyStatus";

        copyStatus.textContent =
            "You can copy this entire alert.";

        const copyButton =
            document.createElement("button");

        copyButton.id =
            "githubEncryptionAlertCopy";

        copyButton.className =
            "github-encryption-alert-button";

        copyButton.type = "button";

        copyButton.textContent =
            "Copy";

        const closeButton =
            document.createElement("button");

        closeButton.id =
            "githubEncryptionAlertClose";

        closeButton.className =
            "github-encryption-alert-button";

        closeButton.type = "button";

        closeButton.textContent =
            "Close";


        /* ASSEMBLE */

        footer.appendChild(copyStatus);

        footer.appendChild(copyButton);

        footer.appendChild(closeButton);

        alertBox.appendChild(header);

        alertBox.appendChild(content);

        alertBox.appendChild(footer);

        alertOverlay.appendChild(alertBox);

        document.body.appendChild(alertOverlay);


        /* BUTTON EVENTS */

        copyButton.addEventListener(
            "click",
            copyCurrentAlert
        );

        closeButton.addEventListener(
            "click",
            closeAlert
        );


        /* ESCAPE KEY */

        alertOverlay.addEventListener(
            "keydown",
            function (event) {

                if (event.key === "Escape") {

                    closeAlert();

                }

            }
        );


        /* BACKGROUND CLICK */

        alertOverlay.addEventListener(
            "click",
            function (event) {

                if (event.target === alertOverlay) {

                    closeAlert();

                }

            }
        );

    }


    /* =====================================================
       06. COPY ALERT CONTENT
    ===================================================== */

    async function copyCurrentAlert() {

        const copyStatus =
            document.getElementById(
                "githubEncryptionAlertCopyStatus"
            );

        try {

            if (
                navigator.clipboard &&
                window.isSecureContext
            ) {

                await navigator.clipboard.writeText(
                    alertCopyText
                );

            }
            else {

                const temporary =
                    document.createElement("textarea");

                temporary.value =
                    alertCopyText;

                temporary.setAttribute(
                    "readonly",
                    ""
                );

                temporary.style.position =
                    "fixed";

                temporary.style.left =
                    "-9999px";

                temporary.style.top =
                    "0";

                document.body.appendChild(
                    temporary
                );

                temporary.focus();

                temporary.select();

                const copied =
                    document.execCommand("copy");

                temporary.remove();

                if (!copied) {

                    throw new Error(
                        "Browser clipboard access was denied."
                    );

                }

            }

            copyStatus.textContent =
                "Copied successfully!";

            debug("Alert copied to clipboard.");

        }
        catch (error) {

            copyStatus.textContent =
                "Copy failed. Select and copy the alert text manually.";

            debug(
                "Unable to copy alert.",
                error
            );

        }

    }


    /* =====================================================
       07. CLOSE ALERT
    ===================================================== */

    function closeAlert() {

        if (!alertOverlay) {
            return;
        }

        alertOverlay.classList.remove("open");

    }


    /* =====================================================
       08. DISPLAY ALERT
    ===================================================== */

    function showAlert(title, message) {

        if (!SHOW_ALERTS) {
            return;
        }

        createAlertWindow();

        const titleElement =
            document.getElementById(
                "githubEncryptionAlertTitle"
            );

        const messageElement =
            document.getElementById(
                "githubEncryptionAlertMessage"
            );

        const copyStatus =
            document.getElementById(
                "githubEncryptionAlertCopyStatus"
            );

        titleElement.textContent =
            String(title || "GITHUB ENCRYPTION");

        messageElement.textContent =
            String(message || "");

        alertCopyText =
            "GITHUB ENCRYPTION\n\n" +
            String(title || "") +
            "\n\n" +
            String(message || "");

        copyStatus.textContent =
            "You can copy this entire alert.";

        alertOverlay.classList.add("open");

        const closeButton =
            document.getElementById(
                "githubEncryptionAlertClose"
            );

        closeButton.focus();

        debug("Alert displayed.", {
            title: title,
            message: message
        });

    }


    /* =====================================================
       09. CHECK WORKER URL
    ===================================================== */

    function validateWorkerURL() {

        if (
            !WORKER_URL ||
            WORKER_URL.includes("YOUR-WORKER-NAME") ||
            WORKER_URL.includes("YOUR-SUBDOMAIN")
        ) {

            debug("Worker URL has not been configured.");

            showAlert(
                "WORKER URL MISSING",
                "Replace the placeholder WORKER_URL in " +
                "github-encryption-controller.js with your " +
                "actual Cloudflare Worker URL."
            );

            return false;

        }

        try {

            const parsed =
                new URL(WORKER_URL);

            if (
                parsed.protocol !== "https:" ||
                !parsed.hostname.endsWith(".workers.dev")
            ) {

                showAlert(
                    "WORKER URL INVALID",
                    "Your Worker URL must be an HTTPS Cloudflare " +
                    "Workers URL, or you must update this validation " +
                    "for your custom Worker domain."
                );

                return false;

            }

            return true;

        }
        catch (error) {

            showAlert(
                "WORKER URL INVALID",
                "The configured Worker URL is not a valid URL."
            );

            return false;

        }

    }


    /* =====================================================
       10. UPDATE GLOBAL STATUS
    ===================================================== */

    function updateStatus(status) {

        currentStatus = {
            success: status.success === true,

            repositoryConnected:
                status.repositoryConnected === true,

            fileExists:
                status.fileExists === true,

            storageValid:
                status.storageValid === true,

            reason:
                status.reason || "unknown",

            format:
                status.format || null
        };

        encryptionReady =
            currentStatus.success &&
            currentStatus.repositoryConnected &&
            currentStatus.fileExists &&
            currentStatus.storageValid;

        window.githubEncryptionReady =
            encryptionReady;

        window.githubEncryptionStatus =
            Object.assign({}, currentStatus);

        window.dispatchEvent(
            new CustomEvent(
                "githubEncryptionStatusChanged",
                {
                    detail: {
                        ready: encryptionReady,
                        status: Object.assign(
                            {},
                            currentStatus
                        )
                    }
                }
            )
        );

        debug(
            "Updated encryption status.",
            currentStatus
        );

    }


    /* =====================================================
       11. INTERPRET WORKER STATUS
    ===================================================== */

    function interpretStatus(status) {

        if (!status.success) {

            return {
                title: "WORKER ERROR",
                message:
                    "The Worker could not complete its status check.\n" +
                    "Reason: " + status.reason
            };

        }

        if (!status.repositoryConnected) {

            return {
                title: "GITHUB REPOSITORY CONNECTION FAILED",
                message:
                    "Check the following:\n\n" +
                    "- GITHUB_TOKEN Worker secret exists.\n" +
                    "- The token has repository access.\n" +
                    "- The repository name is correct.\n" +
                    "- The token has Contents read permission."
            };

        }

        if (!status.fileExists) {

            return {
                title: "ENCRYPTED FILE MISSING",
                message:
                    "The repository is connected, but this file " +
                    "does not exist:\n\n" +
                    "4ENCdata/github-token.enc\n\n" +
                    "Your administrator must run the protected " +
                    "storage repair operation."
            };

        }

        if (
            status.reason ===
            "legacy_format_requires_migration"
        ) {

            return {
                title: "OLD ENCRYPTION FORMAT",
                message:
                    "Your existing encrypted file uses the old " +
                    "browser-based format.\n\n" +
                    "It needs to be migrated to the new Worker " +
                    "encryption format."
            };

        }

        if (!status.storageValid) {

            return {
                title: "ENCRYPTED STORAGE INVALID",
                message:
                    "The encrypted storage file exists, but the " +
                    "Worker could not verify it.\n\n" +
                    "Check STORAGE_ENCRYPTION_KEY and the stored file."
            };

        }

        return {
            title: "ENCRYPTION READY",
            message:
                "The repository is connected and encrypted storage " +
                "has been successfully verified."
        };

    }


    /* =====================================================
       12. REQUEST WITH TIMEOUT
    ===================================================== */

    async function request(url, options) {

        const controller =
            new AbortController();

        const timeout =
            setTimeout(
                function () {
                    controller.abort();
                },
                REQUEST_TIMEOUT
            );

        try {

            debug("Sending request.", {
                endpoint: url,
                method:
                    options && options.method
                        ? options.method
                        : "GET"
            });

            const response = await fetch(
                url,
                Object.assign(
                    {
                        method: "GET",
                        cache: "no-store",
                        credentials: "include",

                        headers: {
                            "Accept": "application/json"
                        },

                        signal: controller.signal
                    },
                    options || {}
                )
            );

            const responseText =
                await response.text();

            let result;

            try {

                result =
                    JSON.parse(responseText);

            }
            catch (error) {

                debug(
                    "Worker returned non-JSON content.",
                    {
                        httpStatus: response.status,
                        responsePreview:
                            responseText.substring(0, 300)
                    }
                );

                if (
                    response.status === 401 ||
                    response.status === 403 ||
                    response.redirected
                ) {

                    throw new Error(
                        "Authentication or origin validation may be " +
                        "blocking this request. Check the Worker " +
                        "authentication and CORS configuration."
                    );

                }

                throw new Error(
                    "Worker returned invalid JSON. HTTP " +
                    response.status
                );

            }

            if (!response.ok) {

                throw new Error(
                    result.message ||
                    "Worker request failed. HTTP " +
                    response.status
                );

            }

            debug("Worker response received.", result);

            return result;

        }
        catch (error) {

            if (error.name === "AbortError") {

                throw new Error(
                    "Worker request timed out after " +
                    REQUEST_TIMEOUT / 1000 +
                    " seconds."
                );

            }

            throw error;

        }
        finally {

            clearTimeout(timeout);

        }

    }


    /* =====================================================
       13. CHECK ENCRYPTION STORAGE
    ===================================================== */

    async function checkGitHubEncryptionFile() {

        if (statusCheckRunning) {

            debug("A status check is already running.");

            return Object.assign({}, currentStatus);

        }

        if (!validateWorkerURL()) {
            return Object.assign({}, currentStatus);
        }

        statusCheckRunning = true;

        try {

            debug("Starting Worker connection test.");

            const result = await request(
                STATUS_ENDPOINT
            );

            updateStatus(result);

            const diagnosis =
                interpretStatus(result);

            debug(
                diagnosis.title,
                diagnosis.message
            );

            if (!encryptionReady) {

                showAlert(
                    diagnosis.title,
                    diagnosis.message
                );

            }
            else if (ALERT_ON_SUCCESS) {

                showAlert(
                    diagnosis.title,
                    diagnosis.message
                );

            }

            return Object.assign({}, currentStatus);

        }
        catch (error) {

            debug(
                "Worker connection failed.",
                error
            );

            updateStatus({
                success: false,
                repositoryConnected: false,
                fileExists: false,
                storageValid: false,
                reason: "worker_connection_failed",
                format: null
            });

            showAlert(
                "CONNECTION FAILED",
                error.message +
                "\n\nCheck:\n" +
                "- Worker URL\n" +
                "- Cloudflare deployment\n" +
                "- SITE_ORIGIN\n" +
                "- CORS configuration\n" +
                "- Current Worker authentication configuration"
            );

            return Object.assign({}, currentStatus);

        }
        finally {

            statusCheckRunning = false;

        }

    }


    /* =====================================================
       14. REPAIR ENCRYPTED STORAGE
    ===================================================== */

    async function repairGitHubEncryptionStorage() {

        if (!validateWorkerURL()) {
            return false;
        }

        try {

            debug("Starting protected repair request.");

            const result = await request(
                REPAIR_ENDPOINT,
                {
                    method: "POST",

                    headers: {
                        "Accept": "application/json",
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        action: "repair"
                    })
                }
            );

            if (result.success !== true) {

                throw new Error(
                    result.message ||
                    "Storage repair failed."
                );

            }

            debug(
                "Storage repair succeeded.",
                result
            );

            showAlert(
                "REPAIR SUCCESSFUL",
                "The Worker created and verified the encrypted " +
                "storage file."
            );

            await checkGitHubEncryptionFile();

            return true;

        }
        catch (error) {

            debug(
                "Storage repair failed.",
                error
            );

            showAlert(
                "REPAIR FAILED",
                error.message +
                "\n\nCheck:\n" +
                "- Worker administrator authentication\n" +
                "- Administrator authorization\n" +
                "- GitHub OAuth configuration, if enabled\n" +
                "- GITHUB_TOKEN permissions\n" +
                "- STORAGE_ENCRYPTION_KEY"
            );

            return false;

        }

    }


    /* =====================================================
       15. GET CURRENT STATUS
    ===================================================== */

    function getGitHubEncryptionStatus() {

        return Object.assign({}, currentStatus);

    }


    /* =====================================================
       16. GET READY STATE
    ===================================================== */

    function isGitHubEncryptionReady() {

        return encryptionReady;

    }


    /* =====================================================
       17. EXPORT PUBLIC FUNCTIONS
    ===================================================== */

    window.checkGitHubEncryptionFile =
        checkGitHubEncryptionFile;

    window.repairGitHubEncryptionStorage =
        repairGitHubEncryptionStorage;

    window.getGitHubEncryptionStatus =
        getGitHubEncryptionStatus;

    window.isGitHubEncryptionReady =
        isGitHubEncryptionReady;


    /* =====================================================
       18. AUTOMATIC STARTUP
    ===================================================== */

    async function initialize() {

        debug("====================================");

        debug("GITHUB ENCRYPTION INITIALIZATION");

        debug("====================================");

        await checkGitHubEncryptionFile();

    }


    /* =====================================================
       19. START WHEN PAGE IS READY
    ===================================================== */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            { once: true }
        );

    }
    else {

        initialize();

    }

})();
