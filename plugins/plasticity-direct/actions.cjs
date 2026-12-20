'use strict';
const {createHash}=require('node:crypto');
const {invalid,bodySummary,preflight,reg,resolveStep,assign,delta,isObject,id}=require('./catalog.cjs');
const files=require('./files.cjs');
const version='1.0.0';
const targets=['front','back','left','right','top','bottom','isometric'];
const commands=new Map([
    ['scene',['offset','limit','details']],['topology',['id','kind','offset','limit']],
    ['measure',['ids']],['check',['ids']],['interference',['ids']],['distance',['first','second','kind']],
    ['apply',['steps']],['undo',[]],['redo',[]],
    ['save',['ids','path','tolerance','angle','activate']],['import',['path','unit']],
    ['open',['path']],['new',[]],['view',['orientation','fit']],['capture',[]]
]);
function code(name,message,details){return Object.assign(Error(message),{code:name,details})}
function validateRequest(a){
    if(!isObject(a)||!commands.has(a.action))invalid('Unknown command');
    const keys=['action','windowId','revision',...commands.get(a.action)];
    for(const k of Object.keys(a))if(!keys.includes(k))invalid('Unknown parameter '+k);
    if(a.windowId!==undefined&&!id(a.windowId))invalid('Window id must be a positive integer');
    if(a.revision!==undefined&&(typeof a.revision!=='string'||!/^[0-9a-f]{24}$/.test(a.revision)))invalid('Use the exact revision returned by scene');
    if(!['scene','topology','measure','check','capture','interference'].includes(a.action)&&!a.revision)throw code('NO_REVISION','Inspect the scene first and supply its revision.');
    if(a.action==='distance'){
        if(!['planes','lines','vertices','clearance'].includes(a.kind))invalid('Use planes, lines, vertices or clearance.');
        for(const x of [a.first,a.second]){
            if(!isObject(x)||!id(x.bodyId)||Object.keys(x).length!==2)invalid('Give two topology references with bodyId.');
            const key=a.kind==='lines'?'edgeId':a.kind==='vertices'?'vertexId':'faceId';
            const correct=key==='vertexId'?Number.isSafeInteger(x[key]):typeof x[key]==='string'&&x[key].length>0&&x[key].length<150;
            if(!correct)invalid('Expected '+key+' from topology.');
        }
    }
    if(a.offset!==undefined&&(!Number.isSafeInteger(a.offset)||a.offset<0))invalid('Invalid offset');
    if(a.limit!==undefined&&(!id(a.limit)||a.limit>256))invalid('limit must be 1..256');
    if(a.details!==undefined&&typeof a.details!=='boolean')invalid('details must be boolean');
    if(a.action==='view'&&(!targets.includes(a.orientation)||a.fit!==undefined&&typeof a.fit!=='boolean'))invalid('Use a supported orientation and a boolean fit.');
    if(a.action==='apply')preflight(a.steps);
}
function revision(s,state,info){
    const stamp=[s.key,state.revision,info.file,info.unsaved,state.bodies.map(b=>[b.id,b.name,b.versionId,b.locked,b.visible])];
    return createHash('sha256').update(JSON.stringify(stamp)).digest('hex').slice(0,24);
}
function expect(s,state,info,wanted) {
    const current=revision(s,state,info);
    if(wanted!==undefined&&current!==wanted)throw code('STALE_SCENE','Document or model revision changed. Read scene and rebuild references before editing.',{revision:current,windowId:s.window.id});
    return current;
}
function page(items,args){
    const offset=args.offset??0,end=offset+(args.limit??50);
    return {offset,total:items.length,nextOffset:end<items.length?end:null,items:items.slice(offset,end)};
}
function onlyPayload(obj){
    const {revision,documentToken,sessionId,...payload}=obj;
    return payload;
}
function identity(s,state,info){
    return {windowId:s.window.id,revision:revision(s,state,info),title:info.title,file:info.file,unsaved:info.unsaved,undo:state.undoDepth,redo:state.redoDepth,bodyCount:state.bodies.length};
}
async function inspect(s,state,info,args){
    const {items,...pagination}=page(state.bodies,args);
    const selection=onlyPayload(await s.ops.selection());
    const detail=args.details?{
        groups:state.groups,activeGroupId:state.activeGroupId,materials:state.materials,regions:state.regions,
        instances:state.instances,meshes:state.referenceMeshes,dimensions:state.measurements,planes:state.construction?.planes
    }:{};
    return {...identity(s,state,info),busy:info.busy,units:'mm',displayUnits:info.displayUnits,selection,regionCount:state.regions?.length,groupCount:state.groups?.length,referenceMeshCount:state.referenceMeshes?.length,instanceCount:state.instances?.length,bodies:items.map(bodySummary),pagination,...detail};
}
async function batch(s,start,args){
    let before=start;
    let initialInfo=await s.info();
    let expected=args.revision;
    const aliases=new Map(),reports=[];
    for(const [index,raw] of args.steps.entries()){
        let dispatched=false,done=false;
        try{
            if(index>0)before=await s.ops.state();
            const info=index?await s.info():initialInfo;
            s.permitted?.();
            expect(s,before,info,expected);
            if(info.busy)throw code('BUSY','Finish the active command in Plasticity first.');
            const step=resolveStep(raw,before,aliases);
            const definition=reg.get(step.op);
            dispatched=true;
            const result=await definition.run(s.ops,step,before.revision);
            const after=result?.bodies?result:await s.ops.state();
            const afterInfo=await s.info();
            const change=delta(before,after);
            const report={step:index+1,op:step.op,...change,undoDelta:after.undoDepth-before.undoDepth};
            if(step.edges)report.edgeCount=step.edges.length;
            if(step.faces)report.faceCount=step.faces.length;
            reports.push(report);
            done=true;
            if(after.documentToken!==before.documentToken || info.file!==afterInfo.file)throw code('DOCUMENT_CHANGED','The active document changed during the operation.');
            assign(step,change,aliases,after);
            expected=revision(s,after,afterInfo);
            before=after;
        }catch(e){
            const detail={step:index+1,operation:raw.op,completed:reports.length,reports,aliases:Object.fromEntries(aliases),outcome:done?'committed':dispatched?'check-current-scene':'not-sent'};
            try {
                const state=await s.ops.state();
                detail.current=identity(s,state,await s.info());
            }catch{}
            throw code(e.code||'BATCH_STOPPED','Step '+(index+1)+' ('+raw.op+'): '+e.message+'. Read scene. Do not retry the whole batch.',detail);
        }
    }
    const ids=new Set(reports.flatMap(r=>[...r.created,...r.changed]));
    const surviving=[...aliases].filter(([,n])=>before.bodies.some(b=>b.id===n));
    return {...identity(s,before,await s.info()),aliases:Object.fromEntries(surviving),reports,affected:before.bodies.filter(b=>ids.has(b.id)).slice(0,64).map(bodySummary)};
}
async function run(s,a){
    validateRequest(a);
    const state=await s.ops.state();
    const info=await s.info();
    s.permitted?.();
    const key=expect(s,state,info,a.revision);
    const base=identity(s,state,info);
    if(a.action==='scene')return inspect(s,state,info,a);
    if(info.busy)throw code('BUSY','Finish the active command in Plasticity first.');
    const ids=()=>files.requireIds(a.ids,state);
    switch(a.action){
        case 'topology':{
            const body=state.bodies.find(b=>b.id===a.id);
            if(!body)invalid('Choose a body ID from scene.');
            const kind=a.kind??'all';
            if(!['all','faces','edges','vertices'].includes(kind))invalid('Use all, faces, edges or vertices');
            const data={...base,body:bodySummary(body)};
            for(const k of ['faces','edges','vertices'])if(kind==='all'||kind===k)data[k]=page(body[k]??[],a);
            return data;
        }
        case 'measure':
            return {...base,...onlyPayload(await s.ops.measureSolidProperties(ids(),state.revision))};
        case 'distance':{
            const method={planes:'measurePlanarFaces',lines:'measureLinearEdges',vertices:'measurePointDistance',clearance:'measureParallelPlanarFaceClearance'}[a.kind];
            const ref=p=>a.kind==='vertices'?{type:'vertex',...p}:p;
            return {...base,...onlyPayload(await s.ops[method](ref(a.first),ref(a.second),state.revision))};
        }
        case 'check':
            return {...base,...onlyPayload(await s.ops.validateBodies(ids(),state.revision))};
        case 'interference':{
            if(ids().length!==2)invalid('Give exactly two different body IDs');
            return {...base,...onlyPayload(await s.ops.checkInterference([{firstBodyId:a.ids[0],secondBodyId:a.ids[1]}],state.revision))};
        }
        case 'apply':return batch(s,state,a);
        case 'save':{
            const output=await files.save(s,state,a);
            return {...identity(s,await s.ops.state(),await s.info()),output};
        }
        case 'capture':{
            const shot=await s.capture();
            if(!shot?.freshFrame||!shot.data?.startsWith('iVBOR'))throw Error('Fresh Plasticity viewport unavailable.');
            return {...base,image:shot.data,width:shot.width,height:shot.height,mimeType:'image/png'};
        }
        case 'view':
            await s.ops.setView(a.orientation,a.fit??true);
            return {...base,orientation:a.orientation,fit:a.fit??true};
        case 'undo':case 'redo':{
            if(state[a.action+'Depth']<1)invalid('There is nothing to '+a.action);
            await s.ops[a.action](state.revision);
            break;
        }
        case 'new':case 'open':await files.document(s,a);break;
        case 'import':await files.importFile(s,state,a);break;
        default:invalid('Unknown command');
    }
    const next=await s.ops.state(),newInfo=await s.info();
    const result={...identity(s,next,newInfo),...delta(state,next)};
    if(key===result.revision&&['undo','redo'].includes(a.action))throw Error('History did not move. Read the scene before continuing.');
    return result;
}
module.exports={targets,run,revision,validateRequest,version,code};

