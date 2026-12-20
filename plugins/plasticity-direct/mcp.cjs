'use strict';
const readline=require('node:readline');
const {call,report}=require('./plasticity.cjs');
const {targets,version}=require('./actions.cjs');
const {isObject,reg}=require('./catalog.cjs');
const {sourceUnits}=require('./files.cjs');

const int={type:'integer',minimum:1},str={type:'string',minLength:1};
const windowId={...int,description:'Required when several Plasticity windows exist.'};
const revision={type:'string',pattern:'^[a-f0-9]{24}$',description:'Use the last scene revision for this exact window. Refresh after any change.'};
const ids={type:'array',items:int,uniqueItems:true,minItems:1,maxItems:256};
const page={offset:{type:'integer',minimum:0},limit:{...int,maximum:256}};
const coords={windowId,revision};
const steps={type:'array',minItems:1,maxItems:64,description:'Ordered CAD commands. See catalog for each operation. Dimensions in mm, angles in degrees. A single-result step can set as and later use "$alias".',items:{type:'object',properties:{op:{type:'string',enum:[...reg.keys()]},as:{type:'string',pattern:'^[A-Za-z][A-Za-z_0-9]{0,39}$'}},required:['op'],additionalProperties:true}};
const tools=[];
function tool(name,description,props={},required=[],kind='read'){
    tools.push({name,description,inputSchema:{type:'object',properties:props,required,additionalProperties:false},
        annotations:{readOnlyHint:kind==='read',destructiveHint:kind==='edit',idempotentHint:kind==='read'||kind==='view',openWorldHint:false}});
}
tool('status','List local Plasticity windows without starting the app.');
tool('start','Launch Plasticity 26.1.3 in local CAD mode or reuse the existing connected instance. Never restarts a regular application.',{},[],'start');
tool('catalog','List available modelling operations with required and optional arguments. Filter by exact names.',{names:{type:'array',items:str}});
tool('preflight','Validate batch syntax locally. No scene needed. Does not test geometric feasibility.',{steps},['steps']);
tool('scene','Read scene, body IDs, millimetre bounds, selection, history and current revision. Set details for materials, groups and sketch regions.',{...coords,...page,details:{type:'boolean'}});
tool('topology','Read B-rep faces, edges or vertices. IDs are valid for this revision only.',{...coords,...page,id:int,kind:{type:'string',enum:['all','faces','edges','vertices']}},['id']);
tool('measure','Measure true solid volume, surface area and volume centroid in millimetre units. Totals are sums, including any overlaps.',{...coords,ids},['ids']);
const ref={type:'object',properties:{bodyId:int,faceId:str,edgeId:str,vertexId:{type:'integer'}},additionalProperties:false,required:['bodyId']};
tool('distance','Measure planar face separation and angle, parallel trimmed face clearance, distance between straight edges or vertices. Give bodyId and faceId, edgeId or vertexId from fresh topology.',{...coords,kind:{type:'string',enum:['planes','clearance','lines','vertices']},first:ref,second:ref},['revision','kind','first','second']);
tool('check','Validate bodies using the Plasticity kernel and check for open boundaries.',{...coords,ids},['ids']);
tool('interference','Check for volumetric interference of two solids using their temporary intersection.',{...coords,ids:{...ids,minItems:2,maxItems:2}},['ids']);
tool('apply','Edit the current document with typed commands. Call catalog to see fields. Successive committed operations may create separate Undo entries. On failure inspect the returned progress and scene.',{...coords,steps},['revision','steps'],'edit');
tool('undo','Undo one native operation in the checked scene.',coords,['revision'],'edit');
tool('redo','Redo one native operation in the checked scene.',coords,['revision'],'edit');
tool('view','Orient the viewport. Fit model bounds by default.',{...coords,orientation:{type:'string',enum:targets},fit:{type:'boolean'}},['revision','orientation'],'view');
tool('capture','Read a fresh PNG directly from the Plasticity viewport. No other windows or desktop content.',coords);
tool('save','Save the full document to a new .plasticity copy. Set activate=true only for Save As when the new copy should become the open document. Or export specific ids as STEP, X_T, X_B, STL, OBJ, 3MF or SVG. Use an absolute new path under Documents\\Codex. For a native copy omit ids.',{...coords,path:str,ids,activate:{type:'boolean'},tolerance:{type:'number',minimum:0.001,maximum:10},angle:{type:'number',minimum:1,maximum:90}},['path','revision'],'save');
tool('import','Add geometry from a local STEP, X_T, X_B or SVG file. STL, OBJ and 3MF import as reference meshes. Use an ASCII path.',{...coords,path:str,unit:{type:'string',enum:sourceUnits}},['path','revision'],'edit');
tool('open','Open a local .plasticity file at an ASCII path. Refuses unsaved changes in this window.',{...coords,path:str},['revision','path'],'edit');
tool('new','Load the Plasticity startup document. Refuses unsaved changes. This template may include a default cube.',coords,['revision'],'edit');
tool('disconnect','End direct control and leave Plasticity open. Reconnecting requires a new application launch.',{},[],'edit');

const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
function protocolError(code,message){return {error:{code,message}}}
async function rpc(msg,env){
    if(!isObject(msg)||msg.jsonrpc!=='2.0'||typeof msg.method!=='string')return protocolError(-32600,'Invalid request');
    if(msg.method==='ping')return {result:{}};
    if(msg.method==='initialize'){
        const v=msg.params?.protocolVersion;
        env.initialized=true;
        return {result:{
            protocolVersion:versions.includes(v)?v:versions[0],
            serverInfo:{name:'plasticity-direct',version},
            capabilities:{tools:{listChanged:false}},
            instructions:'Windows Plasticity CAD. Read status first. For requested live CAD work, start when disconnected, then read scene. All inputs in mm and degrees. Catalog describes the CAD steps. Use current revision, explicit IDs and native validation. Never repeat an uncertain edit. A save copy leaves the original open and its unsaved indicator unchanged.'
        }};
    }
    if(!env.initialized)return protocolError(-32002,'Initialize first');
    if(msg.method==='tools/list')return {result:{tools}};
    if(msg.method!=='tools/call')return protocolError(-32601,'Unknown method');
    const args=msg.params?.arguments??{};
    const entry=tools.find(t=>t.name===msg.params?.name);
    if(!entry||!isObject(args))return protocolError(-32602,'Unknown tool or invalid arguments');
    if(Object.keys(args).some(k=>!Object.hasOwn(entry.inputSchema.properties,k))||entry.inputSchema.required.some(k=>!Object.hasOwn(args,k)))return protocolError(-32602,'Unexpected or missing tool arguments');
    try{
        const result=await call(entry.name,args);
        const {image,...data}=result;
        const content=[{type:'text',text:JSON.stringify(data)}];
        if(image)content.push({type:'image',mimeType:'image/png',data:image});
        return {result:{content}};
    }catch(err){
        return {result:{isError:true,content:[{type:'text',text:JSON.stringify(report(err))}]}};
    }
}
async function serve(){
    const env={initialized:false};
    const lines=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
    function send(id,reply){process.stdout.write(JSON.stringify({jsonrpc:'2.0',id,...reply})+'\n')}
    for await(const line of lines){
        if(!line.trim())continue;
        if(line.length>1100000){send(null,protocolError(-32600,'Request too large'));continue}
        let msg;
        try{msg=JSON.parse(line)}catch{send(null,protocolError(-32700,'Parse error'));continue}
        if(isObject(msg)&&msg.jsonrpc==='2.0'&&!Object.hasOwn(msg,'id')&&typeof msg.method==='string')continue;
        if(!isObject(msg)||!(typeof msg.id==='string'||Number.isSafeInteger(msg.id))){send(null,protocolError(-32600,'Invalid request'));continue}
        try{send(msg.id,await rpc(msg,env))}catch{send(msg.id,protocolError(-32603,'Internal error'))}
    }
}
module.exports={serve,rpc,tools};

