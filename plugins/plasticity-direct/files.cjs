'use strict';
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {id,many,unique,invalid}=require('./catalog.cjs');

const root=path.join(os.homedir(),'Documents','Codex');
const saveFormats=['.plasticity','.step','.stp','.x_t','.x_b','.stl','.obj','.3mf','.svg'];
const sourceUnits=['millimeter','centimeter','meter','inch','foot'];
const badPart=s=>!s || /[<>:"|?*\x00-\x1f]/.test(s) || /[. ]$/.test(s)|| /^(con|nul|prn|aux|com[0-9]|lpt[0-9])(\..*)?$/i.test(s);
function checkedPath(filename,allowed,output=false){
    if(typeof filename!=='string'||filename.length>235||!/^[a-zA-Z]:[\\/]/.test(filename)||
       filename.slice(3).split(/[\\/]/).some(badPart))invalid('Use an absolute local path, e.g. C:\\...\\part.step. No network paths, device or traversal names.');
    const full=path.resolve(filename);
    const ext=path.extname(full).toLowerCase();
    if(!allowed.includes(ext))invalid('File extension must be '+allowed.join(', '));
    if(output){
        const rel=path.relative(root,full);
        if(!rel||rel.startsWith('..')||path.isAbsolute(rel))invalid('Write only new files under '+root);
    }
    return {full,ext};
}
async function checkLinks(full,output){
    const parts=full.slice(3).split(path.sep);
    let at=full.slice(0,3);
    for(const part of parts){
        at=path.join(at,part);
        let stats;
        try {stats=await fs.lstat(at)}catch(e){if(output&&e.code==='ENOENT')return;throw e}
        if(stats.isSymbolicLink())invalid('Symlinks and junctions are not allowed for CAD file operations.');
        if(at===full){
            if(output)throw Object.assign(Error('Refusing to overwrite '+full),{code:'FILE_EXISTS'});
            if(!stats.isFile()||!stats.size)invalid('Expected a non-empty local CAD file.');
        }
    }
}
function requireIds(data,state){
    if(!many(data,id)||!unique(data)||data.some(i=>!state.bodies.some(b=>b.id===i)))invalid('Choose 1–256 distinct, current body IDs.');
    return data;
}
async function save(s,state,args){
    const {full,ext}=checkedPath(args.path,saveFormats,true);
    if(args.activate!==undefined&&(typeof args.activate!=='boolean'||ext!=='.plasticity'))invalid('activate is a boolean for native documents only.');
    await checkLinks(full,true);
    if(/[^\x00-\x7f]/.test(path.dirname(full)))invalid('Use a folder with an ASCII path for this build of Plasticity. Filenames may use Cyrillic.');
    if(ext==='.plasticity'){
        if(args.ids!==undefined)invalid('A .plasticity copy contains the entire document. Omit ids.');
        if(args.activate&&/[^\x00-\x7f]/.test(full))invalid('Use an ASCII path for an active document in this version.');
        const output=await s.ops.saveCopy(full);
        if(!args.activate)return output;
        // The only path we bind here is a verified new copy created by this request.
        // Preserve the original and refuse to advance after a concurrent modification.
        const now=await s.ops.state();
        if(now.revision!==state.revision)throw Error('Document changed while saving. A separate copy exists at '+full);
        try {
            await s.runtime.mutate('async function(file){if(this.executor.isBusy)throw Error("Plasticity is busy");this.document.filename=file;await this.save();}',[],[full]);
            const info=await s.info();
            if(!info.file||path.resolve(info.file).toLowerCase()!==full.toLowerCase()||info.unsaved)throw Error('The active document is not confirmed.');
            return {...output,bytes:(await fs.stat(full)).size,active:true};
        }catch(e){throw Error('A new copy was written to '+full+'. Check the current document before continuing. '+e.message)}
    }
    const ids=requireIds(args.ids,state);
    const params=[ids,full,state.revision];
    if(['.step','.stp'].includes(ext))return s.ops.exportStep(...params);
    if(['.x_t','.x_b'].includes(ext))return s.ops.exportParasolid(...params);
    if(ext==='.svg')return s.ops.exportSvg(...params);
    const tol=args.tolerance??0.05,angle=args.angle??10;
    if(typeof tol!=='number'||!(tol>=0.001&&tol<=10)||typeof angle!=='number'||!(angle>=1&&angle<=90))invalid('Use tolerance 0.001–10 mm and angle 1–90 degrees.');
    const method={'.stl':'exportStl','.3mf':'export3mf','.obj':'exportObj'}[ext];
    return s.ops[method](...params,tol,angle);
}
async function importFile(s,state,args){
    const {full,ext}=checkedPath(args.path,saveFormats.filter(ext=>ext!=='.plasticity'));
    await checkLinks(full,false);
    if(/[^\x00-\x7f]/.test(full))invalid('Import this file from an ASCII-only local working path. Make a separate copy first.');
    const unit=args.unit??'millimeter';
    if(!sourceUnits.includes(unit))invalid('Unsupported source unit');
    if(['.step','.stp'].includes(ext))return s.ops.importStep(full,state.revision);
    if(['.x_t','.x_b'].includes(ext))return s.ops.importParasolid(full,state.revision);
    if(ext==='.svg')return s.ops.importSvg(full,unit,state.revision);
    if(ext==='.3mf')return s.ops.importReference3mf(full,state.revision);
    return s.ops.importReferenceMesh(full,unit,state.revision);
}
async function document(s,args){
    const open=args.action==='open';
    let full=null;
    if(open){
        full=checkedPath(args.path,['.plasticity']).full;
        await checkLinks(full,false);
        if(/[^\x00-\x7f]/.test(full))invalid('Open from a local ASCII path. Use a separate working copy for names with Cyrillic letters.');
        const handle=await fs.open(full,'r');
        try {
            const header=Buffer.alloc(10);
            await handle.read(header,0,10,0);
            if(header.toString('ascii')!=='plasticity')invalid('Invalid Plasticity header');
        }finally{await handle.close()}
    }
    const info=await s.info();
    if(info.busy||info.unsaved)throw Object.assign(Error('The current document is busy or has unsaved changes. Nothing was replaced.'),{code:'UNSAVED'});
    await s.runtime.mutate('async function(file){if(this.executor.isBusy||this.hasUnsavedChanges) throw new Error("Document is busy or has unsaved edits"); if(file===null) await this.loadStartup();else await this.open(file);}',[],[full]);
    const now=await s.info();
    if(open&&path.resolve(now.file??'.').toLowerCase()!==full.toLowerCase()||!open&&now.file)throw Error('The active document could not be verified. Inspect the scene.');
    s.key=require('node:crypto').randomUUID();
}
module.exports={save,importFile,document,requireIds,checkedPath,checkLinks,root,saveFormats,sourceUnits};

