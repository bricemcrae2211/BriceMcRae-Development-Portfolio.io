// "use strict";

// (() => {
//     const OWNER = "bricemcrae2211";
//     const REPOSITORY = "BriceMcRae-Development-Portfolio.io";
//     const BRANCH = "main";

//     const DATA_FOLDER = "444  ENCdssata";
//     const FILE_PATH = DATA_FOLDER + "/github-token.enc";

//     const API =
//         "https://api.github.com/repos/" +
//         OWNER + "/" + REPOSITORY;

//     const FILE_API = API + "/contents/" + FILE_PATH;
//     const ITERATIONS = 310000;

//     let decryptedToken = null;
//     let unlockingPromise = null;

//     function headers(token) {
//         return {
//             Accept: "application/vnd.github+json",
//             Authorization: "Bearer " + token,
//             "X-GitHub-Api-Version": "2022-11-28"
//         };
//     }

//     function decodeBase64(value) {
//         const binary = atob(value.replace(/\s/g, ""));
//         const bytes = new Uint8Array(binary.length);

//         for (let i = 0; i < binary.length; i++) {
//             bytes[i] = binary.charCodeAt(i);
//         }

//         return bytes;
//     }

//     function passwordInput(message) {
//         return new Promise((resolve, reject) => {
//             const overlay = document.createElement("div");

//             overlay.style.cssText = [
//                 "position:fixed",
//                 "inset:0",
//                 "z-index:999999",
//                 "background:rgba(0,0,0,.8)",
//                 "display:flex",
//                 "align-items:center",
//                 "justify-content:center",
//                 "padding:20px"
//             ].join(";");

//             const panel = document.createElement("form");

//             panel.style.cssText = [
//                 "background:white",
//                 "color:#111",
//                 "padding:24px",
//                 "border-radius:12px",
//                 "width:100%",
//                 "max-width:380px",
//                 "font-family:Arial"
//             ].join(";");

//             const title = document.createElement("h3");
//             title.textContent = message;

//             const input = document.createElement("input");
//             input.type = "password";
//             input.autocomplete = "current-password";
//             input.required = true;
//             input.style.cssText =
//                 "width:100%;padding:12px;box-sizing:border-box;margin:12px 0";

//             const submit = document.createElement("button");
//             submit.type = "submit";
//             submit.textContent = "Unlock";

//             const cancel = document.createElement("button");
//             cancel.type = "button";
//             cancel.textContent = "Cancel";
//             cancel.style.marginLeft = "10px";

//             panel.append(title, input, submit, cancel);
//             overlay.appendChild(panel);
//             document.body.appendChild(overlay);

//             function cleanup() {
//                 input.value = "";
//                 overlay.remove();
//             }

//             panel.addEventListener("submit", event => {
//                 event.preventDefault();

//                 if (!input.value) return;

//                 const value = input.value;
//                 cleanup();
//                 resolve(value);
//             });

//             cancel.addEventListener("click", () => {
//                 cleanup();
//                 reject(new Error("Password entry cancelled."));
//             });

//             input.focus();
//         });
//     }

//     async function downloadEncryptedFile() {
//         const response = await fetch(
//             FILE_API + "?ref=" + encodeURIComponent(BRANCH),
//             {
//                 headers: {
//                     Accept: "application/vnd.github+json",
//                     "X-GitHub-Api-Version": "2022-11-28"
//                 },
//                 cache: "no-store"
//             }
//         );

//         const result = await response.json().catch(() => ({}));

//         if (!response.ok) {
//             throw new Error(
//                 result.message ||
//                 "Could not download encrypted token file. HTTP " +
//                 response.status
//             );
//         }

//         if (!result.content) {
//             throw new Error(
//                 "Encrypted token file has no readable content."
//             );
//         }

//         if (result.path !== FILE_PATH) {
//             throw new Error(
//                 "Downloaded encrypted file path does not match."
//             );
//         }

//         return result;
//     }

//     async function deriveKey(password, salt) {
//         const imported = await crypto.subtle.importKey(
//             "raw",
//             new TextEncoder().encode(password),
//             "PBKDF2",
//             false,
//             ["deriveKey"]
//         );

//         return crypto.subtle.deriveKey(
//             {
//                 name: "PBKDF2",
//                 salt,
//                 iterations: ITERATIONS,
//                 hash: "SHA-256"
//             },
//             imported,
//             {
//                 name: "AES-GCM",
//                 length: 256
//             },
//             false,
//             ["decrypt"]
//         );
//     }

//     async function decryptToken(encryptedFile, password) {
//         const jsonText = new TextDecoder().decode(
//             decodeBase64(encryptedFile.content)
//         );

//         const data = JSON.parse(jsonText);

//         if (
//             data.version !== 1 ||
//             data.algorithm !== "AES-256-GCM" ||
//             data.kdf !== "PBKDF2-SHA256" ||
//             data.iterations !== ITERATIONS
//         ) {
//             throw new Error(
//                 "Encrypted token format is invalid or unsupported."
//             );
//         }

//         if (!data.salt || !data.iv || !data.ciphertext) {
//             throw new Error(
//                 "Encrypted token file is missing required data."
//             );
//         }

//         const key = await deriveKey(
//             password,
//             decodeBase64(data.salt)
//         );

//         let plaintext;

//         try {
//             plaintext = await crypto.subtle.decrypt(
//                 {
//                     name: "AES-GCM",
//                     iv: decodeBase64(data.iv)
//                 },
//                 key,
//                 decodeBase64(data.ciphertext)
//             );
//         } catch {
//             throw new Error(
//                 "Incorrect encryption password or damaged encrypted file."
//             );
//         }

//         const token = new TextDecoder().decode(plaintext);

//         if (!token.trim()) {
//             throw new Error(
//                 "Decrypted GitHub token is empty."
//             );
//         }

//         return token.trim();
//     }

//     async function verifyToken(token) {
//         const response = await fetch(API, {
//             headers: headers(token),
//             cache: "no-store"
//         });

//         const result = await response.json().catch(() => ({}));

//         if (!response.ok) {
//             if (response.status === 401 || response.status === 403) {
//                 throw new Error(
//                     "The decrypted GitHub token is invalid or does not have permission to access this repository."
//                 );
//             }

//             throw new Error(
//                 result.message ||
//                 "GitHub token verification failed. HTTP " +
//                 response.status
//             );
//         }

//         return result;
//     }

//     async function unlockInternal() {
//         if (!window.isSecureContext || !crypto.subtle) {
//             throw new Error(
//                 "HTTPS is required for token decryption."
//             );
//         }

//         const encryptedFile = await downloadEncryptedFile();

//         const password = await passwordInput(
//             "Enter your GitHub encryption password"
//         );

//         let token = "";

//         try {
//             token = await decryptToken(
//                 encryptedFile,
//                 password
//             );

//             // Do not expose the token until GitHub verifies it.
//             await verifyToken(token);

//             decryptedToken = token;

//             console.log(
//                 "[GITHUB DECRYPTION] TOKEN UNLOCKED AND VERIFIED"
//             );

//             return true;

//         } catch (error) {
//             token = "";
//             decryptedToken = null;
//             throw error;

//         } finally {
//             // JavaScript strings cannot be securely overwritten.
//             // Drop references as soon as possible.
//         }
//     }

//     async function unlockForSave() {
//         if (decryptedToken) {
//             return true;
//         }

//         if (unlockingPromise) {
//             return unlockingPromise;
//         }

//         unlockingPromise = unlockInternal();

//         try {
//             return await unlockingPromise;
//         } finally {
//             unlockingPromise = null;
//         }
//     }

//     function getToken() {
//         if (!decryptedToken) {
//             throw new Error(
//                 "GitHub token is locked. Unlock it before requesting the token."
//             );
//         }

//         return decryptedToken;
//     }

//     function lock() {
//         decryptedToken = null;
//         unlockingPromise = null;

//         console.log("[GITHUB DECRYPTION] TOKEN LOCKED");
//     }

//     function isUnlocked() {
//         return Boolean(decryptedToken);
//     }

//     function isUnlocking() {
//         return Boolean(unlockingPromise);
//     }

//     window.GitHubDecryption = Object.freeze({
//         unlockForSave,
//         getToken,
//         lock,
//         downloadEncryptedFile,
//         decryptToken,
//         isUnlocked,
//         isUnlocking
//     });

//     console.log("[GITHUB DECRYPTION] READY");
// })();