 "use strict";
(() => {
  const S=window.ProjectSystem;
  if(!S) throw new Error("Load project config first.");
  function collect(collected,report) {
    const records=[...(collected.archives?.files||[]),...(collected.downloads?.files||[])], result=[], seen=new Set(), paths=new Set();
    for(const record of records) {
    const file=S.isFile(record?.file)
      ? record.file
      : S.files?.findOriginal?.(record) || null;
      if(!file) { S.report.skip(report,"DOWNLOAD / ARCHIVE",record.name,"Original download or archive file could not be found."); continue; }
      const id=[file.name,file.size,file.lastModified,file.type].join("|");
      if(seen.has(id)) continue; seen.add(id);
      let filename=S.safeName(file.name), path=`downloads/${filename}`, ext=S.extension(filename), n=2;
      while(paths.has(path.toLowerCase())) { const base=ext?filename.slice(0,-ext.length):filename; filename=`${base}_${n++}${ext}`; path=`downloads/${filename}`; }
      paths.add(path.toLowerCase()); result.push({file,record,path});
    }
    report.totals.downloadsFound=records.length; return result;
  }
  function build(uploaded) { return uploaded.map(file=>({name:file.name,path:file.path,size:file.size,type:file.mimeType||""})); }
  S.downloads={collect,build};
})();