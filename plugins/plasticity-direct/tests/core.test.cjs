'use strict';
// Standard library only. Never starts Plasticity or touches an open document.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {catalog,preflight,reg,resolveStep,assign,bodySummary}=require('../catalog.cjs');
const {revision,run,validateRequest}=require('../actions.cjs');
const {checkedPath,saveFormats,root,document:openDocument}=require('../files.cjs');
const {rpc,tools}=require('../mcp.cjs');
const {PlasticityOperations}=require('../vendor/geometry.cjs');
const block={op:'box',as:'base',min:[-10,-20,0],size:[20,40,4],name:'Основание'};
const fillet={op:'fillet',id:'$base',edgeAxis:'z',expected:4,radius:2};
const info={title:'Untitled',file:null,busy:false,unsaved:false};
const base={revision:'fresh',documentToken:'one',undoDepth:0,redoDepth:0,bodies:[]};
const fresh=()=>({window:{id:5},key:'instance',ops:{state:async()=>base},info:async()=>info});
const key=revision(fresh(),base,info);
function blockBody(id=4){
    return {id,type:'Solid',name:'Test',versionId:1,edges:['a','b','c','d'].map(id=>({id,line:true,tangent:[0,0,1]})),
        faces:[0,4].map(z=>({id:'f'+z,planar:true,normal:[0,0,z?1:-1],centerMm:[0,0,z],boundsMm:{min:[-10,-20,z],max:[10,20,z]}})),
        boundsMm:{min:[-10,-20,0],max:[10,20,4]},boundsMethod:'native-box'};
}
test('all catalog entries resolve to bundled geometry methods',()=>{
    for(const entry of reg.values()){
        const method=entry.run.toString().match(/=>o\.([A-Za-z0-9]+)/)?.[1];
        assert.equal(typeof PlasticityOperations.prototype[method],'function',entry.name);
    }
    assert.equal(catalog().count,56);
    assert.deepEqual(catalog(['box','fillet']).operations.map(o=>o.op),['box','fillet']);
});
test('preflight recognizes prior aliases, not forward or duplicate aliases',()=>{
    assert.deepEqual(preflight([block,fillet]).aliases,['base']);
    assert.throws(()=>preflight([fillet,block]),/alias/);
    assert.throws(()=>preflight([block,block]),/alias/);
    assert.throws(()=>preflight([block,{...fillet,id:'$typo'}]),/alias/);
});
test('reject invalid modelling input before any operation',()=>{
    for(const bad of [
        {...block,size:[10,1,0]}, {...block,min:[5,6,NaN]}, {...block,evil:true},
        {...block,as:'__proto__'}, {op:'constructor'}, {op:'eval',code:'none'},
        {op:'cylinder',base:[0,0,0],radius:1,height:10,axis:[0,0,0]},
        {op:'boolean',targets:[1],tools:[1],mode:'union'},
        {op:'boolean',targets:[1],tools:[2],mode:'reset'},
        {op:'move',ids:[1,1],by:[1,2,3]}, {op:'sphere',center:[0,0,0],radius:'3'},
        {op:'rectangle',center:[1,2,3],width:1,height:2,xDir:[0,0,1]},
        {op:'grid',ids:[1],count:100,count2:99,spacing:10,axis:[1,0,0]},
        {op:'fillet',id:1,radius:1}, {op:'move_faces',id:1,faceSide:'all',by:[1,2,3]},
        {op:'polyline',points:[[0,0,0],[1,0,0],[0,0,0]],closed:true}
    ])assert.throws(()=>preflight([bad]),{code:'INVALID_COMMAND'});
    assert.throws(()=>preflight([]));assert.throws(()=>preflight(Array(65).fill(block)));
});
test('selectors use current topology and enforce edge counts',()=>{
    const b=blockBody(),state={bodies:[b]},map=new Map([['base',4]]);
    assert.equal(resolveStep(fillet,state,map).edges.length,4);
    b.edges.push({id:'e',line:true,tangent:[0,0,-1]});
    assert.throws(()=>resolveStep(fillet,state,map),/Matched 5/);
    assert.deepEqual(resolveStep({op:'offset_faces',id:4,faceSide:'z+',distance:3},state,map).faces,['f4']);
    assert.throws(()=>resolveStep({...fillet,edges:['old']},state,map));
    b.locked=true;
    assert.throws(()=>resolveStep(fillet,state,map),/locked/);
});
test('helper Wire does not steal the result alias',()=>{
    const map=new Map();
    assign({op:'cone',as:'tip'},{created:[9,10],removed:[],changed:[]},map,{bodies:[{type:'Wire',id:9},{type:'Solid',id:10}]});
    assert.equal(map.get('tip'),10);
    assign({op:'boolean',targets:[10]},{created:[11],removed:[10],changed:[]},map,{bodies:[{type:'Solid',id:11}]});
    assert.equal(map.get('tip'),11);
});
test('supporting planes and padded native boxes stay separate',()=>{
    const b=blockBody();b.boundsMm.max[2]=4.2;
    const hint=bodySummary(b);
    assert.equal(hint.planarSpansMm[2],4);
    assert.equal(hint.sizeMm[2],4.2);
    assert.match(hint.sizeNote,/differ/);
});
test('model, window session, name and file changes invalidate revision',()=>{
    for(const token of [
      revision({...fresh(),key:'other'},base,info),
      revision(fresh(),{...base,revision:'edited'},info),
      revision(fresh(),base,{...info,file:'opened.plasticity'}),
      revision(fresh(),{...base,bodies:[blockBody()]},info)
    ])assert.notEqual(token,key);
    assert.equal(revision(fresh(),base,info),key);
});
test('preflight and guarded stale scene cannot dispatch edits',async()=>{
    let calls=0;const s=fresh();
    s.ops.createBox=async()=>{calls++};
    await assert.rejects(run(s,{action:'apply',steps:[block]}),{code:'NO_REVISION'});
    await assert.rejects(run(s,{action:'apply',steps:[block],revision:'0'.repeat(24)}),{code:'STALE_SCENE'});
    await assert.rejects(run(s,{action:'apply',steps:[block,{op:'unknown'}],revision:key}),{code:'INVALID_COMMAND'});
    await assert.rejects(run(s,{action:'apply',steps:[block],revision:key,code:'anything'}),{code:'INVALID_COMMAND'});
    assert.equal(calls,0);
});
test('a later failure reports the committed step and never retries',async()=>{
    const s=fresh();
    let state=base,calls=0;
    s.ops.state=async()=>state;
    s.ops.createBox=async()=>{calls++;return state={...base,revision:'created',undoDepth:1,bodies:[blockBody()]}};
    s.ops.fillet=async()=>{calls++;throw Error('Rejected by kernel')};
    await assert.rejects(run(s,{action:'apply',steps:[block,fillet],revision:key}),e=>
        e.details.step===2&&e.details.completed===1&&e.details.current.undo===1&&e.details.aliases.base===4);
    assert.equal(calls,2);
});
test('refuse replacement of a dirty document',async()=>{
    const s=fresh();s.info=async()=>({...info,unsaved:true});
    await assert.rejects(openDocument(s,{action:'new'}),{code:'UNSAVED'});
    assert.throws(()=>validateRequest({action:'new',revision:key,discard:true}));
});
test('local file policy rejects unsafe or unrelated targets',()=>{
    for(const f of ['relative.step','Z:\\share\\outside.step','\\\\server\\share\\file.step','C:\\Windows\\a.step',root+'\\..\\oops.step',root+'\\con.step',root+'\\b.step:stream.step',root+'\\a.js']){
        assert.throws(()=>checkedPath(f,saveFormats,true),{code:'INVALID_COMMAND'});
    }
    if(process.platform==='win32'){
        const f=path.join(root,'demo','model.plasticity');
        assert.equal(checkedPath(f,saveFormats,true).full,f);
    }
});
test('MCP initialization, tool list, safe offline preflight and runtime rejection',async()=>{
    const env={};
    const msg=(method,params={})=>rpc({jsonrpc:'2.0',id:5,method,params},env);
    assert((await msg('tools/list')).error);
    const v='2025-06-18';
    assert.equal((await msg('initialize',{protocolVersion:v})).result.protocolVersion,v);
    const inventory=(await msg('tools/list')).result.tools;
    assert.equal(inventory.length,new Set(tools.map(t=>t.name)).size);
    assert(inventory.find(t=>t.name==='scene').annotations.readOnlyHint);
    assert(inventory.find(t=>t.name==='apply').annotations.destructiveHint);
    assert((await msg('tools/call',{name:'eval',arguments:{}})).error);
    assert((await msg('tools/call',{name:'apply',arguments:{steps:[block]}})).error);
    const trial=await msg('tools/call',{name:'preflight',arguments:{steps:[block,fillet]}});
    assert.equal(JSON.parse(trial.result.content[0].text).checked,2);
    const bad=await msg('tools/call',{name:'preflight',arguments:{steps:[fillet]}});
    assert(bad.result.isError);
});

