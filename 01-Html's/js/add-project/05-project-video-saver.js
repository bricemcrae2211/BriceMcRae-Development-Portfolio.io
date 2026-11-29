 "use strict";
(() => {
  const S=window.ProjectSystem;
  if(!S) throw new Error("Load project config first.");
  function updatePaths(project,uploaded) {
    const map=new Map();
    for(const item of uploaded) {
      const v=item.videoRecord, f=item.record?.file||v?.file;
      for(const name of [item.name,f?.name,v?.originalFileName,v?.fileName,v?.name,v?.title].filter(Boolean))
        map.set(`${name}|${f?.size||item.size||""}`,item.path);
    }
    function walk(value) {
      if(!value||typeof value!=="object") return;
      if(Array.isArray(value)) { value.forEach(walk); return; }
      const names=[value.originalFileName,value.fileName,value.name,value.title,typeof value.file==="string"?value.file:value.file?.name].filter(Boolean);
      let found=null;
      for(const name of names) {
        const key=`${name}|${value.file?.size||value.size||""}`;
        if(map.has(key)) { found=map.get(key); break; }
        for(const [identity,path] of map) if(identity.startsWith(`${name}|`)) { found=path; break; }
        if(found) break;
      }
      if(found) { value.path=found; value.exportFullPath=found; if("url" in value)value.url=found; if("src" in value)value.src=found; }
      Object.values(value).forEach(walk);
    }
    walk(project); return project;
  }
  S.videoSaver={updatePaths};
})();