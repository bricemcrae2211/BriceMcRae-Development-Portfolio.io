"use strict";
(() => {
  window.ProjectSystem = window.ProjectSystem || {};
  const S = window.ProjectSystem;
  S.config = Object.freeze({
    OWNER: "bricemcrae2211",
    REPOSITORY: "BriceMcRae-Development-Portfolio.io",
    BRANCH: "main",
    ROOT_FOLDER: "projects",
    FILE_NAME: "project.json",
    API: "https://api.github.com",
    MAX_FILE_SIZE: 100 * 1024 * 1024,
    MAX_IMAGES: 10000,
    COLLECTION_DELAY: 5000
  });
  S.state = S.state || {
    initialized: false, saving: false, timer: null, information: null,
    collectionCount: 0, lastJSON: "", projectTitle: "", token: "",
    report: null, uploadedFiles: []
  };
  S.log = (...args) => console.log("[PROJECT SYSTEM]", ...args);
  S.error = (...args) => console.error("[PROJECT SYSTEM]", ...args);
  S.isFile = value => typeof File !== "undefined" && value instanceof File;
  S.str = value => value == null ? "" : String(value);
  S.safeName = value => S.str(value || "Untitled").trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "").replace(/\s+/g, " ")
    .replace(/\.+$/g, "").trim() || "Untitled";
  S.safeFolder = (value, fallback = "uncategorized") => S.str(value).trim()
    .toLowerCase().replace(/[<>:"/\\|?*\x00-\x1F]/g, "-")
    .replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || fallback;
  S.extension = name => (S.str(name).match(/\.([a-z0-9]+)$/i) || [])[0]?.toLowerCase() || "";
  S.mimeExtension = type => ({
    "image/jpeg":".jpg","image/png":".png","image/webp":".webp","image/gif":".gif",
    "image/svg+xml":".svg","image/bmp":".bmp","image/avif":".avif",
    "video/mp4":".mp4","video/webm":".webm","video/quicktime":".mov",
    "video/x-msvideo":".avi","video/x-matroska":".mkv","video/x-m4v":".m4v",
    "video/x-ms-wmv":".wmv","application/pdf":".pdf","application/zip":".zip",
    "application/x-zip-compressed":".zip","application/x-7z-compressed":".7z",
    "application/x-rar-compressed":".rar"
  })[S.str(type).toLowerCase()] || "";
  S.container = () => document.querySelector("#projectSections");
  S.errorMessage = error => error?.message || S.str(error) || "Unknown error";
  S.debug = (message, data) => {
    if (window.ProjectExportUtils?.debug) window.ProjectExportUtils.debug(message, data);
    else S.log(message, data ?? "");
  };
})();