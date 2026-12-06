"use strict";
(() => {
  const S=window.ProjectSystem;
  if(!S) throw new Error("Load project config first.");
  function findOriginal(video) {
    if(S.isFile(video?.file)) return video.file;
    if(S.isFile(video)) return video;
    const root=S.container(); if(!root) return null;
    const names=[video?.originalFileName,video?.fileName,video?.file?.name,video?.name,video?.title].filter(Boolean);
    const size=video?.file?.size??video?.size; let matches=[];
    for(const input of root.querySelectorAll('input[type="file"]')) {
      if(video?.inputId && input.id!==video.inputId) continue;
      if(video?.inputName && input.name!==video.inputName) continue;
      for(const file of Array.from(input.files||[]))
        if((!names.length||names.includes(file.name))&&(typeof size!=="number"||file.size===size)&&
          (file.type.startsWith("video/")||/\.(mp4|webm|mov|avi|mkv|m4v|wmv)$/i.test(file.name))) matches.push(file);
    }
    if(matches.length===1) return matches[0];
    if(video?.inputId||video?.inputName) {
      matches=[];
      for(const input of root.querySelectorAll('input[type="file"]')) for(const file of Array.from(input.files||[]))
        if((!names.length||names.includes(file.name))&&(typeof size!=="number"||file.size===size)&&
          (file.type.startsWith("video/")||/\.(mp4|webm|mov|avi|mkv|m4v|wmv)$/i.test(file.name))) matches.push(file);
    }
    return matches.length===1?matches[0]:null;
  }
  function collect(collected,report) {
    const structure=collected.videos?.structure;
    if(!structure) { S.report.skip(report,"VIDEO","Video structure","Video structure was unavailable."); return []; }
    const result=[];
    for(const video of structure.allVideos||[]) {
      const file=findOriginal(video), name=video.file?.name||video.originalFileName||video.fileName||video.name||video.title||"Unknown video";
      if(!file) { S.report.skip(report,"VIDEO",name,"Original video file could not be found."); continue; }
      const path=S.str(video.exportFullPath);
      if(!path.startsWith("videos/")) { S.report.skip(report,"VIDEO",file.name,"Video export path was missing or invalid."); continue; }
      result.push({file,path,videoRecord:video,videoTag:video.videoTag||"",videoCategory:video.videoCategory||"",
        sourceKey:video.sourceKey||"",isMainVideo:Boolean(video.isMainVideo),isAdditional:Boolean(video.isAdditional)});
    }
    report.totals.videosFound=(structure.allVideos||[]).length;
    return result;
  }
  S.videos={findOriginal,collect};
})();