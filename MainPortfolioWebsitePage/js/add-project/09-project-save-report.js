 "use strict";
(() => {
  const S=window.ProjectSystem, state=S.state;
  if(!S) throw new Error("Load project config first.");
  function create() {
    return {status:"IN PROGRESS",startedAt:new Date().toISOString(),completedAt:null,project:state.projectTitle,
      projectJSON:{attempted:false,saved:false,path:"",error:""},
      totals:{imagesFound:0,imagesUploaded:0,videosFound:0,videosUploaded:0,downloadsFound:0,downloadsUploaded:0,skipped:0,failed:0},
      uploaded:[],skipped:[],failed:[],warnings:[]};
  }
  function skip(report,type,name,reason,path="") {
    const item={type,name:S.str(name)||"Unknown file",reason,path};
    report.skipped.push(item); report.totals.skipped++; console.warn("[PROJECT SYSTEM] FILE SKIPPED:",item);
  }
  function fail(report,type,name,error,path="") {
    const item={type,name:S.str(name)||"Unknown file",reason:S.errorMessage(error),path};
    report.failed.push(item); report.totals.failed++; console.error("[PROJECT SYSTEM] FILE FAILED:",item);
  }
  function finish() {
    state.report.completedAt=new Date().toISOString();
    if(state.report.projectJSON.saved) state.report.status=(state.report.totals.failed||state.report.totals.skipped)?"SAVED WITH SOME FILES MISSING":"FULLY SAVED";
    else state.report.status="PROJECT JSON COULD NOT BE SAVED";
    window.ProjectLastSave={success:state.report.projectJSON.saved,complete:state.report.status==="FULLY SAVED",report:state.report,uploadedFiles:[...state.uploadedFiles]};
    window.ProjectLastSaveReport=state.report;
  }
  function show() {
    const r=state.report, lines=["PROJECT SAVE REPORT","==============================",`Status: ${r.status}`,`Project: ${r.project}`,"",
      "PROJECT INFORMATION",`Text fields collected: ${state.information?.totals?.textFields||0}`,
      `Project JSON saved: ${r.projectJSON.saved?"YES":"NO"}`,`JSON path: ${r.projectJSON.path||"Not saved"}`,"",
      "IMAGES",`Found: ${r.totals.imagesFound}`,`Uploaded: ${r.totals.imagesUploaded}`,"",
      "VIDEOS",`Found: ${r.totals.videosFound}`,`Uploaded: ${r.totals.videosUploaded}`,"",
      "DOWNLOADS AND ARCHIVES",`Found: ${r.totals.downloadsFound}`,`Uploaded: ${r.totals.downloadsUploaded}`,"",
      "FILES SKIPPED",`Total: ${r.totals.skipped}`,"","UPLOAD FAILURES",`Total: ${r.totals.failed}`,"","=============================="];
    if(r.skipped.length) { lines.push("","SKIPPED FILE DETAILS"); r.skipped.forEach((x,i)=>lines.push(`${i+1}. [${x.type}] ${x.name}`,`   Reason: ${x.reason}`,`   Path: ${x.path||"Not assigned"}`)); }
    if(r.failed.length) { lines.push("","FAILED FILE DETAILS"); r.failed.forEach((x,i)=>lines.push(`${i+1}. [${x.type}] ${x.name}`,`   Reason: ${x.reason}`,`   Path: ${x.path||"Not assigned"}`)); }
    if(r.warnings.length) { lines.push("","WARNINGS"); r.warnings.forEach((x,i)=>lines.push(`${i+1}. ${x}`)); }
    if(r.projectJSON.error) lines.push("","PROJECT JSON ERROR",r.projectJSON.error);
    lines.push("","Complete report: window.ProjectLastSaveReport");
    console.log("[PROJECT SYSTEM]",lines.join("\n"),r); alert(lines.join("\n"));
  }
  S.report={create,skip:(...a)=>skip(...a),fail:(...a)=>fail(...a),finish,show};
})();