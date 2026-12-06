
// "use strict";

// (function () {

//     /* =====================================================
//        01. CONFIGURATION
//     ===================================================== */

//     const OWNER = "bricemcrae2211";

//     const REPOSITORY =
//         "BriceMcRae-Development-Portfolio.io";

//     const BRANCH = "main";

//     const API =
//         "https://api.github.com/repos/" +
//         OWNER + "/" + REPOSITORY;

//     const GITHUB_BASE =
//         "https://github.com/" +
//         OWNER + "/" +
//         REPOSITORY +
//         "/tree/" + BRANCH + "/";

//     const FILE_PATH =
//         "4ENCdata/github-token.enc";

//     const RAW_FILE_URL =
//         "https://raw.githubusercontent.com/" +
//         OWNER + "/" +
//         REPOSITORY + "/" +
//         BRANCH + "/" +
//         FILE_PATH;


//     /* =====================================================
//        02. ENCRYPTION SETTINGS
//     ===================================================== */

//     const ITERATIONS = 310000;

//     const KEY_LENGTH = 32;
//     const SALT_LENGTH = 16;
//     const IV_LENGTH = 12;
//     const GCM_TAG_LENGTH = 16;


//     /* =====================================================
//        03. INDEXEDDB SETTINGS
//     ===================================================== */

//     const DATABASE_NAME =
//         "GitHubEncryptionDatabase";

//     const DATABASE_VERSION = 1;

//     const OBJECT_STORE =
//         "encryptionKeys";

//     const DEVICE_KEY_NAME =
//         "github-password-device-key";


//     /* =====================================================
//        04. GENERAL HELPERS
//     ===================================================== */

//     function encodeGitHubPath(path) {

//         return path
//             .split("/")
//             .map(encodeURIComponent)
//             .join("/");

//     }

//     function sleep(milliseconds) {

//         return new Promise(function (resolve) {
//             setTimeout(resolve, milliseconds);
//         });

//     }

//     function createError(message, status) {

//         const error = new Error(message);

//         error.status = status || 0;

//         return error;

//     }


//     /* =====================================================
//        05. GITHUB REQUEST
//     ===================================================== */

//     async function githubRequest(
//         url,
//         token,
//         options = {},
//         operation = "GitHub request"
//     ) {

//         let response;

//         try {

//             response = await fetch(url, {

//                 ...options,

//                 headers: {

//                     "Authorization": "Bearer " + token,

//                     "Accept":
//                         "application/vnd.github+json",

//                     "X-GitHub-Api-Version":
//                         "2022-11-28",

//                     "Content-Type":
//                         "application/json"

//                 }

//             });

//         } catch (error) {

//             throw createError(
//                 operation + ": " + error.message
//             );

//         }

//         const responseText =
//             await response.text();

//         let data = {};

//         try {

//             data = responseText
//                 ? JSON.parse(responseText)
//                 : {};

//         } catch {

//             data = {
//                 message: responseText
//             };

//         }

//         if (!response.ok) {

//             throw createError(

//                 operation +
//                 "\nHTTP: " + response.status +
//                 "\nGitHub: " +
//                 (data.message || response.statusText) +
//                 "\nDetails: " +
//                 JSON.stringify(data.errors || []),

//                 response.status

//             );

//         }

//         return data;

//     }


//     /* =====================================================
//        06. BASE64 DECODING
//     ===================================================== */

//     function decodeBase64(value) {

//         if (
//             typeof value !== "string" ||
//             !value ||
//             value.length % 4 !== 0 ||
//             !/^[A-Za-z0-9+/]*={0,2}$/.test(value)
//         ) {

//             throw new Error(
//                 "Invalid Base64 encryption data."
//             );

//         }

//         const binary = atob(value);

//         const bytes =
//             new Uint8Array(binary.length);

//         for (let i = 0; i < binary.length; i++) {

//             bytes[i] = binary.charCodeAt(i);

//         }

//         return bytes;

//     }


//     /* =====================================================
//        07. BASE64 ENCODING
//     ===================================================== */

//     function encodeBase64(bytes) {

//         let binary = "";

//         for (const byte of bytes) {

//             binary += String.fromCharCode(byte);

//         }

//         return btoa(binary);

//     }


//     /* =====================================================
//        08. OPEN INDEXEDDB
//     ===================================================== */

//     function openDeviceDatabase() {

//         return new Promise(function (resolve, reject) {

//             const request = indexedDB.open(
//                 DATABASE_NAME,
//                 DATABASE_VERSION
//             );

//             request.onupgradeneeded = function () {

//                 const database = request.result;

//                 if (
//                     !database.objectStoreNames.contains(
//                         OBJECT_STORE
//                     )
//                 ) {

//                     database.createObjectStore(
//                         OBJECT_STORE
//                     );

//                 }

//             };

//             request.onsuccess = function () {

//                 resolve(request.result);

//             };

//             request.onerror = function () {

//                 reject(request.error);

//             };

//         });

//     }


//     /* =====================================================
//        09. GET SAVED DEVICE RECOVERY KEY
//     ===================================================== */

//     async function getDeviceKey() {

//         const database =
//             await openDeviceDatabase();

//         return new Promise(function (resolve, reject) {

//             const transaction =
//                 database.transaction(
//                     OBJECT_STORE,
//                     "readonly"
//                 );

//             const request = transaction
//                 .objectStore(OBJECT_STORE)
//                 .get(DEVICE_KEY_NAME);

//             request.onsuccess = function () {

//                 const key = request.result || null;

//                 database.close();

//                 if (!key) {

//                     reject(
//                         new Error(
//                             "Saved IndexedDB recovery key not found. " +
//                             "The encryption controller must first " +
//                             "save the recovery key in this browser origin."
//                         )
//                     );

//                     return;

//                 }

//                 resolve(key);

//             };

//             request.onerror = function () {

//                 database.close();

//                 reject(request.error);

//             };

//         });

//     }


//     /* =====================================================
//        10. DOWNLOAD ENCRYPTED GITHUB CREDENTIALS
//     ===================================================== */

//     async function loadEncryptedStorage() {

//         const response = await fetch(
//             RAW_FILE_URL,
//             {
//                 method: "GET",
//                 cache: "no-store"
//             }
//         );

//         if (!response.ok) {

//             throw new Error(
//                 "Could not load encrypted credential file.\n" +
//                 "File: " + FILE_PATH +
//                 "\nHTTP: " + response.status
//             );

//         }

//         const storage = await response.json();

//         if (
//             !storage ||
//             typeof storage !== "object" ||
//             Array.isArray(storage)
//         ) {

//             throw new Error(
//                 "Encrypted credential JSON is invalid."
//             );

//         }

//         return storage;

//     }


//     /* =====================================================
//        11. VALIDATE ENCRYPTED STORAGE
//     ===================================================== */

//     function validateStorage(storage) {

//         const requiredFields = [

//             "version",
//             "algorithm",
//             "kdf",
//             "iterations",
//             "encryptedPassword",
//             "encryptedKey",
//             "encryptedToken",
//             "createdAt"

//         ];

//         for (const field of requiredFields) {

//             if (
//                 !Object.prototype.hasOwnProperty.call(
//                     storage,
//                     field
//                 )
//             ) {

//                 throw new Error(
//                     "Missing encrypted credential field: " +
//                     field
//                 );

//             }

//         }

//         if (
//             storage.version !== 2 ||
//             storage.algorithm !== "AES-256-GCM" ||
//             storage.kdf !== "PBKDF2-SHA256" ||
//             storage.iterations !== ITERATIONS
//         ) {

//             throw new Error(
//                 "Unsupported encryption configuration."
//             );

//         }

//         const encryptedPassword =
//             storage.encryptedPassword;

//         const encryptedKey =
//             storage.encryptedKey;

//         const encryptedToken =
//             storage.encryptedToken;

//         if (
//             !encryptedPassword ||
//             encryptedPassword.algorithm !== "AES-256-GCM"
//         ) {

//             throw new Error(
//                 "Encrypted password information is invalid."
//             );

//         }

//         if (
//             !encryptedKey ||
//             encryptedKey.algorithm !== "AES-256-GCM" ||
//             encryptedKey.kdf !== "PBKDF2-SHA256" ||
//             encryptedKey.iterations !== ITERATIONS
//         ) {

//             throw new Error(
//                 "Encrypted AES key information is invalid."
//             );

//         }

//         if (
//             !encryptedToken ||
//             encryptedToken.algorithm !== "AES-256-GCM"
//         ) {

//             throw new Error(
//                 "Encrypted GitHub token information is invalid."
//             );

//         }

//         const passwordIV =
//             decodeBase64(encryptedPassword.iv);

//         const passwordCiphertext =
//             decodeBase64(encryptedPassword.ciphertext);

//         const salt =
//             decodeBase64(encryptedKey.salt);

//         const keyIV =
//             decodeBase64(encryptedKey.iv);

//         const keyCiphertext =
//             decodeBase64(encryptedKey.ciphertext);

//         const tokenIV =
//             decodeBase64(encryptedToken.iv);

//         const tokenCiphertext =
//             decodeBase64(encryptedToken.ciphertext);

//         if (
//             passwordIV.length !== IV_LENGTH ||
//             passwordCiphertext.length <= GCM_TAG_LENGTH
//         ) {

//             throw new Error(
//                 "Invalid encrypted password lengths."
//             );

//         }

//         if (
//             salt.length !== SALT_LENGTH ||
//             keyIV.length !== IV_LENGTH ||
//             keyCiphertext.length !==
//                 KEY_LENGTH + GCM_TAG_LENGTH
//         ) {

//             throw new Error(
//                 "Invalid encrypted AES key lengths."
//             );

//         }

//         if (
//             tokenIV.length !== IV_LENGTH ||
//             tokenCiphertext.length <= GCM_TAG_LENGTH
//         ) {

//             throw new Error(
//                 "Invalid encrypted token lengths."
//             );

//         }

//         return true;

//     }


//     /* =====================================================
//        12. DECRYPT SAVED ENCRYPTION PASSWORD
//     ===================================================== */

//     async function decryptPassword(
//         encryptedPassword,
//         deviceKey
//     ) {

//         const decrypted =
//             await crypto.subtle.decrypt(

//                 {
//                     name: "AES-GCM",

//                     iv: decodeBase64(
//                         encryptedPassword.iv
//                     )
//                 },

//                 deviceKey,

//                 decodeBase64(
//                     encryptedPassword.ciphertext
//                 )

//             );

//         return new TextDecoder().decode(
//             decrypted
//         );

//     }


//     /* =====================================================
//        13. DERIVE PASSWORD KEY
//     ===================================================== */

//     async function derivePasswordKey(
//         password,
//         salt
//     ) {

//         const material =
//             await crypto.subtle.importKey(

//                 "raw",

//                 new TextEncoder().encode(password),

//                 "PBKDF2",

//                 false,

//                 ["deriveKey"]

//             );

//         return crypto.subtle.deriveKey(

//             {
//                 name: "PBKDF2",

//                 salt: salt,

//                 iterations: ITERATIONS,

//                 hash: "SHA-256"
//             },

//             material,

//             {
//                 name: "AES-GCM",

//                 length: 256
//             },

//             false,

//             ["decrypt"]

//         );

//     }


//     /* =====================================================
//        14. DECRYPT AES-256 KEY
//     ===================================================== */

//     async function decryptAESKey(
//         encryptedKey,
//         password
//     ) {

//         const passwordKey =
//             await derivePasswordKey(

//                 password,

//                 decodeBase64(
//                     encryptedKey.salt
//                 )

//             );

//         const decrypted =
//             await crypto.subtle.decrypt(

//                 {
//                     name: "AES-GCM",

//                     iv: decodeBase64(
//                         encryptedKey.iv
//                     )
//                 },

//                 passwordKey,

//                 decodeBase64(
//                     encryptedKey.ciphertext
//                 )

//             );

//         const keyBytes =
//             new Uint8Array(decrypted);

//         if (keyBytes.length !== KEY_LENGTH) {

//             throw new Error(
//                 "Decrypted AES-256 key has an invalid length."
//             );

//         }

//         return keyBytes;

//     }


//     /* =====================================================
//        15. DECRYPT GITHUB TOKEN
//     ===================================================== */

//     async function decryptGitHubToken(
//         encryptedToken,
//         aesKeyBytes
//     ) {

//         const aesKey =
//             await crypto.subtle.importKey(

//                 "raw",

//                 aesKeyBytes,

//                 {
//                     name: "AES-GCM"
//                 },

//                 false,

//                 ["decrypt"]

//             );

//         const decrypted =
//             await crypto.subtle.decrypt(

//                 {
//                     name: "AES-GCM",

//                     iv: decodeBase64(
//                         encryptedToken.iv
//                     )
//                 },

//                 aesKey,

//                 decodeBase64(
//                     encryptedToken.ciphertext
//                 )

//             );

//         return new TextDecoder().decode(
//             decrypted
//         );

//     }


//     /* =====================================================
//        16. AUTOMATIC CREDENTIAL DECRYPTION

//        PASSWORD:
//        Retrieved through IndexedDB recovery key.

//        AES KEY:
//        Decrypted using recovered password.

//        TOKEN:
//        Decrypted using AES-256 key.
//     ===================================================== */

//     async function getGitHubToken() {

//         const storage =
//             await loadEncryptedStorage();

//         validateStorage(storage);

//         const deviceKey =
//             await getDeviceKey();

//         const password =
//             await decryptPassword(
//                 storage.encryptedPassword,
//                 deviceKey
//             );

//         if (!password) {

//             throw new Error(
//                 "Recovered encryption password is empty."
//             );

//         }

//         const aesKey =
//             await decryptAESKey(
//                 storage.encryptedKey,
//                 password
//             );

//         const token =
//             await decryptGitHubToken(
//                 storage.encryptedToken,
//                 aesKey
//             );

//         if (!token || !token.trim()) {

//             throw new Error(
//                 "Decrypted GitHub token is empty."
//             );

//         }

//         return token.trim();

//     }


//     /* =====================================================
//        17. GET PROJECT FILES

//        Traverses Git trees without recursive tree limits.
//     ===================================================== */

//     async function getProjectFiles(folderPath, token) {

//         const branch = await githubRequest(

//             API + "/git/ref/heads/" +
//             encodeURIComponent(BRANCH),

//             token,

//             {},

//             "READ BRANCH"

//         );

//         const commit = await githubRequest(

//             API + "/git/commits/" +
//             branch.object.sha,

//             token,

//             {},

//             "READ LATEST COMMIT"

//         );

//         const segments =
//             folderPath.split("/");

//         let currentTreeSHA =
//             commit.tree.sha;

//         // Navigate to the requested project directory.

//         for (const segment of segments) {

//             const currentTree =
//                 await githubRequest(

//                     API + "/git/trees/" +
//                     currentTreeSHA,

//                     token,

//                     {},

//                     "FIND PROJECT DIRECTORY: " + segment

//                 );

//             const directory =
//                 currentTree.tree.find(function (item) {

//                     return (
//                         item.type === "tree" &&
//                         item.path === segment
//                     );

//                 });

//             if (!directory) {

//                 throw new Error(
//                     "PROJECT DIRECTORY NOT FOUND:\n" +
//                     folderPath
//                 );

//             }

//             currentTreeSHA = directory.sha;

//         }

//         // Recursively collect all files.

//         const files = [];

//         async function collectFiles(treeSHA, currentPath) {

//             const tree =
//                 await githubRequest(

//                     API + "/git/trees/" + treeSHA,

//                     token,

//                     {},

//                     "READ PROJECT SUBDIRECTORY: " +
//                     currentPath

//                 );

//             if (tree.truncated) {

//                 throw new Error(
//                     "GitHub returned an incomplete directory tree:\n" +
//                     currentPath
//                 );

//             }

//             for (const item of tree.tree) {

//                 const itemPath =
//                     currentPath + "/" + item.path;

//                 if (item.type === "blob") {

//                     files.push({
//                         path: itemPath
//                     });

//                 } else if (item.type === "tree") {

//                     await collectFiles(
//                         item.sha,
//                         itemPath
//                     );

//                 } else if (item.type === "commit") {

//                     throw new Error(
//                         "Project contains a Git submodule that " +
//                         "cannot be deleted as an ordinary file:\n" +
//                         itemPath
//                     );

//                 }

//             }

//         }

//         await collectFiles(
//             currentTreeSHA,
//             folderPath
//         );

//         if (files.length === 0) {

//             throw new Error(
//                 "No files were found inside:\n" +
//                 folderPath
//             );

//         }

//         return files;

//     }


//     /* =====================================================
//        18. GET CURRENT FILE SHA
//     ===================================================== */

//     async function getCurrentFileSHA(
//         filePath,
//         token
//     ) {

//         return githubRequest(

//             API + "/contents/" +
//             encodeGitHubPath(filePath) +
//             "?ref=" + encodeURIComponent(BRANCH),

//             token,

//             {},

//             "READ FILE SHA: " + filePath

//         );

//     }


//     /* =====================================================
//        19. DELETE INDIVIDUAL FILE
//     ===================================================== */

//     async function deleteFile(file, token) {

//         let lastError = null;

//         for (let attempt = 1; attempt <= 3; attempt++) {

//             try {

//                 // Always retrieve the latest SHA.

//                 const currentFile =
//                     await getCurrentFileSHA(
//                         file.path,
//                         token
//                     );

//                 if (!currentFile.sha) {

//                     throw new Error(
//                         "GitHub did not return the file SHA."
//                     );

//                 }

//                 await githubRequest(

//                     API + "/contents/" +
//                     encodeGitHubPath(file.path),

//                     token,

//                     {
//                         method: "DELETE",

//                         body: JSON.stringify({

//                             message:
//                                 "Delete project file: " +
//                                 file.path,

//                             sha: currentFile.sha,

//                             branch: BRANCH

//                         })
//                     },

//                     "DELETE FILE: " + file.path

//                 );

//                 return true;

//             } catch (error) {

//                 lastError = error;

//                 // Check whether the file was already deleted.

//                 if (error.status === 404) {
//                     return true;
//                 }

//                 // Check whether a failed request nevertheless
//                 // resulted in the file being removed.

//                 try {

//                     await getCurrentFileSHA(
//                         file.path,
//                         token
//                     );

//                 } catch (checkError) {

//                     if (checkError.status === 404) {
//                         return true;
//                     }

//                 }

//                 if (attempt < 3) {

//                     await sleep(500 * attempt);

//                 }

//             }

//         }

//         throw new Error(
//             file.path +
//             "\n" +
//             (lastError?.message ||
//                 "GitHub could not delete this file.")
//         );

//     }


//     /* =====================================================
//        20. DELETE COMPLETE PROJECT FOLDER
//     ===================================================== */

//     async function deleteProjectFolder(
//         folderPath,
//         token
//     ) {

//         const files =
//             await getProjectFiles(
//                 folderPath,
//                 token
//             );

//         let deletedCount = 0;

//         const failedFiles = [];

//         for (const file of files) {

//             try {

//                 await deleteFile(
//                     file,
//                     token
//                 );

//                 deletedCount++;

//                 console.log(
//                     "[PROJECT DELETE] Deleted:",
//                     file.path
//                 );

//             } catch (error) {

//                 failedFiles.push({

//                     path: file.path,

//                     reason: error.message

//                 });

//                 console.error(
//                     "[PROJECT DELETE] Failed:",
//                     file.path,
//                     error
//                 );

//             }

//         }

//         return {

//             deletedCount: deletedCount,

//             totalFiles: files.length,

//             failedFiles: failedFiles

//         };

//     }


//     /* =====================================================
//        21. OPEN GITHUB WEBSITE
//     ===================================================== */

//     function openProjectFolder(
//         folderPath,
//         fallbackTab
//     ) {

//         const url =
//             GITHUB_BASE +
//             encodeGitHubPath(folderPath);

//         try {

//             if (fallbackTab && !fallbackTab.closed) {

//                 fallbackTab.location.replace(url);

//                 return {
//                     success: true,
//                     url: url
//                 };

//             }

//             const opened =
//                 window.open(url, "_blank");

//             if (opened) {

//                 return {
//                     success: true,
//                     url: url
//                 };

//             }

//             return {

//                 success: false,

//                 reason:
//                     "The browser blocked the GitHub website tab.",

//                 url: url

//             };

//         } catch (error) {

//             return {

//                 success: false,

//                 reason: error.message,

//                 url: url

//             };

//         }

//     }


//     /* =====================================================
//        22. FAILURE REPORT
//     ===================================================== */

//     function showFailure(
//         folderPath,
//         result,
//         opening
//     ) {

//         let message =

//             "PROJECT DELETION INCOMPLETE\n\n" +

//             "FOLDER:\n" +
//             folderPath +

//             "\n\nFILES DELETED:\n" +
//             result.deletedCount +
//             " / " +
//             result.totalFiles +

//             "\n\nFAILED FILES:\n";

//         result.failedFiles.forEach(function (file, index) {

//             message +=

//                 "\n" +
//                 (index + 1) +
//                 ". " +
//                 file.path +

//                 "\nREASON:\n" +
//                 file.reason +

//                 "\n";

//         });

//         if (opening.success) {

//             message +=
//                 "\nGitHub project folder opened in a new tab.";

//         } else {

//             message +=

//                 "\nCOULD NOT OPEN GITHUB WEBSITE:\n" +
//                 opening.reason +

//                 "\n\nOPEN THIS URL MANUALLY:\n" +
//                 opening.url;

//         }

//         alert(message);

//     }


//     /* =====================================================
//        23. INITIALIZE DELETE BUTTON
//     ===================================================== */

//     function initialize() {

//         document.addEventListener(
//             "click",
//             async function (event) {

//                 const button =
//                     event.target.closest(
//                         "[data-delete-project-button]"
//                     );

//                 if (!button) return;

//                 const projectGroup =
//                     window.frameElement?.closest(
//                         ".projectGroup"
//                     );

//                 if (!projectGroup) {

//                     alert(
//                         "PROJECT CARD NOT FOUND.\n\n" +
//                         "Could not identify the clicked project."
//                     );

//                     return;

//                 }

//                 const jsonPath =
//                     projectGroup.dataset.projectPath;

//                 if (!jsonPath) {

//                     alert(
//                         "PROJECT PATH NOT FOUND.\n\n" +
//                         "Missing data-project-path."
//                     );

//                     return;

//                 }

//                 const path = jsonPath
//                     .trim()
//                     .replace(/\\/g, "/")
//                     .replace(/^\/+/, "")
//                     .replace(/\/+/g, "/");

//                 if (
//                     !path.startsWith("projects/") ||
//                     !path.toLowerCase().endsWith(".json")
//                 ) {

//                     alert(
//                         "INVALID PROJECT PATH:\n\n" +
//                         path
//                     );

//                     return;

//                 }

//                 // Remove the JSON filename to get its folder.

//                 const pathParts =
//                     path.split("/");

//                 pathParts.pop();

//                 const folderPath =
//                     pathParts.join("/");

//                 const folderURL =
//                     GITHUB_BASE +
//                     encodeGitHubPath(folderPath);


//                 /* =========================================
//                    ONE DELETION CONFIRMATION
//                 ========================================= */

//                 if (!confirm(

//                     "ARE YOU SURE YOU WANT TO DELETE THIS PROJECT?\n\n" +

//                     folderPath +

//                     "\n\nALL FILES AND SUBFOLDERS WILL BE DELETED."

//                 )) {

//                     return;

//                 }


//                 /* =========================================
//                    PREPARE FALLBACK WEBSITE TAB

//                    Open before asynchronous operations.
//                 ========================================= */

//                 let fallbackTab = null;

//                 try {

//                     fallbackTab =
//                         window.open("about:blank", "_blank");

//                     if (fallbackTab) {

//                         fallbackTab.document.title =
//                             "Project deletion";

//                         fallbackTab.document.body.textContent =
//                             "Processing project deletion...";

//                     }

//                 } catch (error) {

//                     console.warn(
//                         "[PROJECT DELETE] Popup:",
//                         error
//                     );

//                 }


//                 button.disabled = true;


//                 try {

//                     /* =====================================
//                        AUTOMATIC CREDENTIAL DECRYPTION
//                     ===================================== */

//                     const token =
//                         await getGitHubToken();


//                     /* =====================================
//                        DELETE PROJECT FILES
//                     ===================================== */

//                     const result =
//                         await deleteProjectFolder(
//                             folderPath,
//                             token
//                         );


//                     /* =====================================
//                        CHECK DELETION RESULT
//                     ===================================== */

//                     if (result.failedFiles.length > 0) {

//                         const opening =
//                             openProjectFolder(
//                                 folderPath,
//                                 fallbackTab
//                             );

//                         showFailure(
//                             folderPath,
//                             result,
//                             opening
//                         );

//                         return;

//                     }


//                     /* =====================================
//                        SUCCESS
//                     ===================================== */

//                     if (
//                         fallbackTab &&
//                         !fallbackTab.closed
//                     ) {

//                         fallbackTab.close();

//                     }

//                     console.log(
//                         "[PROJECT DELETE] SUCCESS:",
//                         folderPath,
//                         result.deletedCount,
//                         "files deleted."
//                     );

//                     projectGroup.remove();


//                 } catch (error) {

//                     console.error(
//                         "[PROJECT DELETE FAILURE]",
//                         error
//                     );

//                     const opening =
//                         openProjectFolder(
//                             folderPath,
//                             fallbackTab
//                         );

//                     let message =

//                         "PROJECT DELETION FAILED\n\n" +

//                         "FOLDER:\n" +
//                         folderPath +

//                         "\n\nREASON:\n" +
//                         error.message +

//                         "\n\nGITHUB WEBSITE:\n" +
//                         folderURL;

//                     if (opening.success) {

//                         message +=
//                             "\n\nGitHub folder opened.";

//                     } else {

//                         message +=

//                             "\n\nCOULD NOT OPEN WEBSITE:\n" +
//                             opening.reason +

//                             "\n\nOPEN THIS URL MANUALLY:\n" +
//                             opening.url;

//                     }

//                     alert(message);

//                 } finally {

//                     button.disabled = false;

//                 }

//             }
//         );

//         console.log(
//             "[PROJECT DELETE] Automatic encrypted credential " +
//             "decryption and folder deletion initialized."
//         );

//     }


//     /* =====================================================
//        24. START
//     ===================================================== */

//     if (!window.crypto || !crypto.subtle) {

//         console.error(
//             "[PROJECT DELETE] Web Crypto unavailable. " +
//             "Use HTTPS or localhost."
//         );

//         return;

//     }

//     if (document.readyState === "loading") {

//         document.addEventListener(
//             "DOMContentLoaded",
//             initialize,
//             { once: true }
//         );

//     } else {

//         initialize();

//     }

// })();
