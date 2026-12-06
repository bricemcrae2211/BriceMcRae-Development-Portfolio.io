
// "use strict";

// /* =========================================
//    FORCE ALL PROJECT DEBUG WINDOWS OFF
// ========================================= */

// (() => {

//     const DEBUG_SELECTORS = [
//         ".projectJsonOutput",
//         ".debugWindow",
//         ".projectDebug",
//         ".project-debug",
//         ".project-debug-window",
//         ".project-debug-panel",
//         ".debug-panel",
//         ".debug-output",
//         ".debug-information",
//         ".project-diagnostics",
//         ".json-debug",
//         ".json-debug-panel",
//         ".json-debug-output",
//         "[data-project-debug]",

//         "#projectStatusPanel",
//         "#debugControls",
//         "#analyzeButton",
//         "#debugAndInformation",
//         "#projectDiagnostics",
//         "#debugWindow",
//         "#allProjectInformation",
//         "#projectInformationSearchContainer",
//         "#allProjectInformationContent",
//         "#allProjectInformationHeader",
//         "#jsonDebugPanel",
//         "#jsonDebugOutput",
//         "#projectDataDebugPanel",
//         "#projectDebugPanel"
//     ];

//     function turnEverythingOff() {

//         document.querySelectorAll(
//             DEBUG_SELECTORS.join(",")
//         ).forEach(element => {

//             element.hidden = true;

//             element.style.setProperty(
//                 "display",
//                 "none",
//                 "important"
//             );

//         });

//     }

//     turnEverythingOff();

//     document.addEventListener(
//         "DOMContentLoaded",
//         turnEverythingOff
//     );

//     const observer = new MutationObserver(turnEverythingOff);

//     function startObserver() {

//         if (!document.body) {
//             return;
//         }

//         observer.observe(document.body, {
//             childList: true,
//             subtree: true
//         });

//         turnEverythingOff();

//     }

//     if (document.body) {
//         startObserver();
//     } else {
//         document.addEventListener(
//             "DOMContentLoaded",
//             startObserver,
//             { once: true }
//         );
//     }

// })();
