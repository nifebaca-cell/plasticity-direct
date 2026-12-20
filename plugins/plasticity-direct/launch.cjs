'use strict';
// A single local bootstrap of a new, version-checked Plasticity process.
// No attempt to connect to, restart or close a pre-existing CAD session.
const os = require('node:os');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const {spawn,execFileSync} = require('node:child_process');
const {setTimeout: delay} = require('node:timers/promises');
const VERSION = '26.1.3';
const system = path.join(process.env.SystemRoot || 'C:\\Windows','System32');
function application() {
    if(process.platform !== 'win32') throw Error('This build of Plasticity Direct requires Windows.');
    const locations = [
       process.env.PLASTICITY_HOME, path.join(process.env.ProgramFiles || 'C:\\Program Files','Plasticity'),
       path.join(process.env.LOCALAPPDATA || path.join(os.homedir(),'AppData','Local'),'Plasticity')
    ];
    const exe = locations.filter(Boolean).map(root=>path.join(root,'app-'+VERSION,'Plasticity.exe')).find(f=>fs.existsSync(f));
    if(!exe) throw Error('Plasticity '+VERSION+' was not found. See the supported installation folders in launch.cjs.');
    const pkg = JSON.parse(fs.readFileSync(path.join(path.dirname(exe),'resources/app/package.json'),'utf8'));
    if(pkg.version!==VERSION || pkg.productName!=='Plasticity') throw Error('Unsupported Plasticity build');
    return exe;
}
function running() {
    if(process.platform!=='win32') return false;
    const out=execFileSync(path.join(system,'WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-NonInteractive','-Command','[System.Diagnostics.Process]::GetProcessesByName("Plasticity").Length'],{encoding:'utf8',timeout:8000,windowsHide:true});
    if(!/^\d+$/.test(out.trim()))throw Error('Could not check running CAD sessions.');
    return Number(out)>0;
}
async function freshPort() {
    const s = net.createServer();
    return new Promise((resolve,reject)=>{
        s.once('error',reject);
        s.listen({host:'127.0.0.1',port:0,exclusive:true},()=>{
            const port = s.address().port;
            s.close(e=>e?reject(e):resolve(port));
        });
    });
}
async function inspectorUrl(port,child) {
    const limit=Date.now()+15000;
    while(Date.now()<limit){
        if(child.exitCode!==null) throw Error('Plasticity exited before startup. Check the application window.');
        try {
            const res = await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(750),redirect:'error'});
            const list = await res.json();
            const u = new URL(list[0].webSocketDebuggerUrl);
            if(list.length===1 && list[0].type==='node' && u.protocol==='ws:' && u.hostname==='127.0.0.1' && +u.port===port && /^\/[a-f0-9-]+$/i.test(u.pathname)) return u.href;
        }catch{}
        await delay(110);
    }
    throw Error('Plasticity did not start its local development interface. Close only the newly opened test window when convenient.');
}
async function connect(url) {
    const socket=new WebSocket(url);
    await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{socket.close();reject(Error('Local bootstrap timeout'))},4500);
        socket.addEventListener('open',()=>{clearTimeout(timer);resolve()},{once:true});
        socket.addEventListener('error',()=>{clearTimeout(timer);reject(Error('Local bootstrap failed'))},{once:true});
    });
    let count=0;
    async function evaluate(expression,timeout=20000) {
        const id=++count;
        return new Promise((resolve,reject)=>{
            const cleanup=()=>{clearTimeout(timer);socket.removeEventListener('message',onMessage);socket.removeEventListener('close',closed);};
            const closed=()=>{cleanup();reject(Error('Plasticity closed the local bootstrap. Check its window.'))};
            const onMessage=({data})=>{
                let reply;
                try {reply=JSON.parse(data);}catch{return;}
                if(reply.id!==id)return;
                cleanup();
                const error=reply.error?.message||reply.result?.exceptionDetails?.exception?.description||reply.result?.exceptionDetails?.text;
                if(error) reject(Error(error)); else resolve(reply.result?.result?.value);
            };
            const timer=setTimeout(()=>{cleanup();reject(Error('Bootstrap timed out'))},timeout);
            socket.addEventListener('message',onMessage);
            socket.addEventListener('close',closed);
            socket.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}}));
        });
    }
    return {evaluate,close:()=>socket.close()};
}
async function listenerClosed(port) {
    for(let i=0;i<24;i++){
        await delay(120);
        const accepts = await new Promise(resolve=>{
            const s=net.connect(port,'127.0.0.1');
            s.setTimeout(500);
            s.once('connect',()=>{s.destroy();resolve(true)});
            s.once('timeout',()=>{s.destroy();resolve(true)});
            s.once('error',()=>resolve(false));
        });
        if(!accepts) return true;
    }
    return false;
}
async function launch() {
    const exe=application();
    if(running()) throw Error('PLASTICITY_ALREADY_RUNNING. Save and close the ordinary Plasticity window first. No process was closed.');
    const port=await freshPort();
    const child=spawn(exe,['--inspect=127.0.0.1:'+port],{cwd:path.dirname(exe),detached:true,stdio:'ignore'});
    await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject)});
    child.unref();
    const inspector=await connect(await inspectorUrl(port,child));
    let owned=false;
    try{
        const details=await inspector.evaluate('({pid:process.pid,exe:process.execPath,browser:process.type,version:process.versions.electron})');
        if(details?.pid!==child.pid || details?.browser!=='browser' || details.exe.toLowerCase()!==exe.toLowerCase()) throw Error('Unexpected process identity. Connection refused.');
        owned=true;
        const entry=path.join(__dirname,'host.cjs');
        const expression='(async()=>{const req=process.mainModule.require.bind(process.mainModule);const e=req("electron");if(e.app.getVersion()!== '+JSON.stringify(VERSION)+')throw Error("Unsupported application");return await req('+JSON.stringify(entry)+').install(e);})()';
        const installed=await inspector.evaluate(expression,35000);
        return {...installed,pid:child.pid};
    } finally {
        if(owned){
            await inspector.evaluate('(()=>{const api=process.mainModule.require("node:inspector");setTimeout(()=>api.close(),200);return true;})()',2500).catch(()=>{});
        }
        inspector.close();
        if(owned && !(await listenerClosed(port))) throw Error('Bootstrap listener has not stopped. Please close the newly launched Plasticity window to end that session.');
    }
}
module.exports={application,launch,running,VERSION};


