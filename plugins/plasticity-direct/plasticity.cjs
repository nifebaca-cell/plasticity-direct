#!/usr/bin/env node
'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {setTimeout:delay}=require('node:timers/promises');
const {request}=require('./transport.cjs');
const {launch,application,running,VERSION}=require('./launch.cjs');
const {catalog,preflight,invalid,isObject}=require('./catalog.cjs');
const {validateRequest,version}=require('./actions.cjs');
const {checkedPath,checkLinks}=require('./files.cjs');

async function status(){
    try{return await request({action:'status'},6500)}
    catch(e){
        if(!['NO_SESSION','ENOENT','ECONNREFUSED'].includes(e.code))throw e;
        let installed=false;
        try{installed=!!application()}catch{}
        return {connected:false,installed,version:VERSION,pluginVersion:version,ordinaryWindow:running(),windows:[]};
    }
}
async function start(){
    const prior=await status();
    if(prior.connected)return {...prior,reused:true};
    const started=await launch();
    const until=Date.now()+32000;
    let state;
    do{
        state=await status();
        if(state.connected&&state.windows.some(w=>w.ready))return {...state,reused:false};
        await delay(350);
    }while(Date.now()<until);
    return {...started,windows:state?.windows??[],note:'No ready document window. Check Plasticity, then run status.'};
}
async function call(action,args={}){
    if(!isObject(args)||Object.hasOwn(args,'action'))invalid('Use a JSON object of parameters without an action field');
    switch(action){
        case 'catalog':
            if(args.names!==undefined&&(!Array.isArray(args.names)||args.names.some(n=>typeof n!=='string')))invalid('names must be an array of operation names');
            return catalog(args.names);
        case 'preflight':return preflight(args.steps);
        case 'status':return status();
        case 'start':return start();
        case 'disconnect':return request({action});
    }
    const cmd={action,...args};
    validateRequest(cmd);
    return await request(cmd,285000);
}
function report(err){
    return {error:err.code??'ERROR',message:err.message,...(err.details?{details:err.details}:{})};
}
async function writeCapture(filename,frame){
    if(typeof filename!=='string')invalid('Supply an output PNG path using the path argument.');
    const {full}=checkedPath(path.resolve(filename),['.png'],true);
    await checkLinks(full,true);
    const pixels=Buffer.from(frame.image,'base64');
    if(pixels.readUInt32BE(0)!==0x89504e47||pixels.readUInt32BE(16)!==frame.width||pixels.readUInt32BE(20)!==frame.height)throw Error('PNG did not match declared dimensions');
    await fs.mkdir(path.dirname(full),{recursive:true});
    await fs.writeFile(full,pixels,{flag:'wx'});
    const {image,...rest}=frame;
    return {...rest,path:full,bytes:pixels.length};
}
async function cli(){
    const [action,raw,...rest]=process.argv.slice(2);
    if(!action||action==='help'||action==='--help'){
        console.log('Plasticity Direct '+version+'  |  Windows • Plasticity '+VERSION+'\n'+
          'node plasticity.cjs <action> [JSON | @request.json | -]\n'+
          'status  start  scene  topology  measure  distance  check  interference  catalog  preflight\n'+
          'apply  undo  redo  view  capture  save  import  open  new  disconnect  mcp\n'+
          'Use scene first. Writes require its revision. Dimensions in mm, angles in degrees.');
        return;
    }
    if(action==='mcp'){await require('./mcp.cjs').serve();return}
    if(rest.length)invalid('Expected one JSON argument or @file.json');
    let body=raw??'{}';
    if(body==='-'){
        body='';process.stdin.setEncoding('utf8');
        for await(const part of process.stdin){body+=part;if(body.length>1048576)invalid('Input too long')}
    }else if(body.startsWith('@'))body=await fs.readFile(body.slice(1),'utf8');
    const args=JSON.parse(body.replace(/^\uFEFF/,''));
    let result;
    if(action==='capture'){
        const {path:filename,...opts}=args;
        result=await writeCapture(filename,await call(action,opts));
    }else result=await call(action,args);
    console.log(JSON.stringify(result));
}
module.exports={call,report,writeCapture};
if(require.main===module)cli().catch(e=>{console.error(JSON.stringify(report(e)));process.exitCode=1});

