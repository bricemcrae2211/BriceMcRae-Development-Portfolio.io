 "use strict";
(() => {
  const S=window.ProjectSystem, state=S.state;
  if(!S) throw new Error("Load project config first.");
  function titleOf(collected) {
    const p=collected.projectInformation||{}, f=p.formInformation||{}, fields=collected.formFields||{};
    const value=f.projectTitle||fields.projectTitle||fields.projectName||p.projectTitle||p.title||p.name;
    if(!value) state.report.warnings.push("Project title was missing. Folder name set to Untitled Project.");
    return S.safeName(value||"Untitled Project");
  }
  function fallbackCollection() {
    return {projectInformation:{},formFields:{},images:{files:[]},videos:{structure:{allVideos:[],mainVideo:[],total:0}},
      archives:{files:[]},downloads:{files:[],links:[]},totals:{}};
  }
  async function saveProject() {
    if(state.saving) { alert("A project save is already running."); return {success:false,error:"A project save is already running."}; }
    state.saving=true; state.uploadedFiles.length=0; state.report=S.report.create();
    let collected=null, projectJSON=null, token=null;
    try {
      S.debug("STARTING PARTIAL PROJECT SAVE");
      clearTimeout(state.timer); state.timer=null;
      collected=window.ProjectInformationCollector?.refresh?.()||null;
      if(!collected) { try { collected=window.ProjectInformationCollector?.collect?.()||null; } catch(error) { state.report.warnings.push("Collector failed: "+S.errorMessage(error)); } }
      if(!collected) { collected=fallbackCollection(); state.report.warnings.push("Normal collector failed. Fallback collection used."); }
      state.information=collected; window.ProjectCollectedInformation=collected;
      state.projectTitle=titleOf(collected); state.report.project=state.projectTitle;
      token=S.github.getToken();
      if(!token) {
        state.report.projectJSON.error="GitHub token was not provided.";
        state.report.warnings.push("Save stopped because no GitHub token was supplied. Collection remains in window.ProjectCollectedInformation.");
        S.report.finish(); S.report.show(); return {success:false,report:state.report,collected};
      }
      let imageFiles=[],videoFiles=[],downloadFiles=[];
      try { imageFiles=S.images.collect(collected,state.report); } catch(e) { S.report.fail(state.report,"IMAGE COLLECTION","Image collection",e); }
      try { videoFiles=S.videos.collect(collected,state.report); } catch(e) { S.report.fail(state.report,"VIDEO COLLECTION","Video collection",e); }
      try { downloadFiles=S.downloads.collect(collected,state.report); } catch(e) { S.report.fail(state.report,"DOWNLOAD COLLECTION","Download collection",e); }
      S.log("Files ready",{images:imageFiles.length,videos:videoFiles.length,downloads:downloadFiles.length});
      const uploadedImages=await S.github.uploadList(imageFiles,"IMAGE",token);
      const uploadedVideos=await S.github.uploadList(videoFiles,"VIDEO",token);
      const uploadedDownloads=await S.github.uploadList(downloadFiles,"DOWNLOAD / ARCHIVE",token);
      const media={uploadedImages,uploadedVideos,uploadedDownloads,imageFiles,videoFiles,downloadFiles};
      projectJSON=S.jsonBuilder.build(collected,media);
      state.report.projectJSON.attempted=true;
      projectJSON.saveReport=S.jsonBuilder.clean(state.report);
      try { await S.github.uploadJSON(projectJSON,token); S.debug("PROJECT JSON SAVED",state.report.projectJSON); }
      catch(error) {
        state.report.projectJSON={attempted:true,saved:false,path:`${S.config.ROOT_FOLDER}/${state.projectTitle}/${S.config.FILE_NAME}`,error:S.errorMessage(error)};
        S.report.fail(state.report,"PROJECT JSON",S.config.FILE_NAME,error,state.report.projectJSON.path);
      }
      S.report.finish();
      window.ProjectLastSave={success:state.report.projectJSON.saved,complete:state.report.status==="FULLY SAVED",report:state.report,projectJSON,
        uploaded:{images:uploadedImages,videos:uploadedVideos,downloads:uploadedDownloads}};
      window.ProjectLastSaveReport=state.report;
      S.debug("PROJECT SAVE FINISHED",state.report); S.report.show();
      return {success:state.report.projectJSON.saved,complete:state.report.status==="FULLY SAVED",report:state.report,projectJSON,
        uploaded:{images:uploadedImages,videos:uploadedVideos,downloads:uploadedDownloads}};
    } catch(error) {
      S.error("PROJECT SAVE SYSTEM ERROR",error);
      state.report.warnings.push("Unexpected save system error: "+S.errorMessage(error));
      state.report.projectJSON.error=state.report.projectJSON.error||S.errorMessage(error);
      S.report.finish();
      window.ProjectLastSave={success:false,report:state.report,error:S.errorMessage(error)};
      window.ProjectLastSaveReport=state.report; S.report.show();
      return {success:false,error:S.errorMessage(error),report:state.report};
    } finally { state.saving=false; }
  }
  window.ProjectSave=Object.freeze({
    saveProject,collectInformation:()=>window.ProjectInformationCollector?.refresh?.(),
    buildProjectJSON:S.jsonBuilder.build,collectImages:S.images.collect,collectVideos:S.videos.collect,
    collectDownloads:S.downloads.collect,isSaving:()=>state.saving,getUploadedFiles:()=>[...state.uploadedFiles],
    getSaveReport:()=>state.report,getConfig:()=>({...S.config})
  });
  window.saveProject=()=>saveProject();
  S.saveProject=saveProject;
})();