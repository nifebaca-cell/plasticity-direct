'use strict';
const {editors,LocalCAD}=require('./native.cjs');
const {serve}=require('./transport.cjs');
const {run,version,validateRequest,code}=require('./actions.cjs');
const {invalid,isObject}=require('./catalog.cjs');
const path=require('node:path');

// Called once by the bootstrap. The named pipe exposes CAD verbs only.
// No callback, method name or source text from IPC goes to the debugger.
async function install(e){
    if(process.type!=='browser'||e.app.getVersion()!=='26.1.3')throw Error('Unsupported Plasticity process');
    const states=new Map();
    let paused=false,disconnected=false,active=false,tray;
    function permitted(){
        if(paused||disconnected)throw code('PAUSED','The user paused or disconnected Plasticity Direct. Resume in the tray before sending further commands.');
    }
    const status=()=>{
        const windows=e.app.isReady()?editors(e):[];
        return {
            connected:true,paused,tray:!!tray,pluginVersion:version,application:e.app.getVersion(),pid:process.pid,
            windows:windows.map(w=>({windowId:w.id,title:w.getTitle(),ready:!w.webContents.isLoading(),focused:w.isFocused()}))
        };
    };
    function detach(){
        for(const s of states.values())try{s.detach()}catch{}
        states.clear();
    }
    function release(){
        if(disconnected)return;
        disconnected=true;
        if(!active)detach();
        stop();
        if(tray&&!tray.isDestroyed())tray.destroy();
    }
    function updateTray(){
        const label=paused?'Команды приостановлены':'Подключение активно';
        tray.setToolTip('Plasticity Direct · '+label);
        tray.setContextMenu(e.Menu.buildFromTemplate([
            {label:'Plasticity Direct  ·  Codex',enabled:false},
            {label,enabled:false},
            {type:'separator'},
            {label:paused?'Возобновить':'Приостановить после текущего шага',click:()=>{paused=!paused;updateTray()}},
            {label:'Отключить до перезапуска Plasticity',click:release}
        ]));
    }
    const stop=await serve(async a=>{
        if(!isObject(a))invalid('Expected a command object');
        if(a.action==='status')return status();
        if(a.action==='disconnect'){
            if(Object.keys(a).length!==1)invalid('Unexpected parameter');
            setImmediate(release);
            return {connected:false,windowKeptOpen:true};
        }
        permitted();
        validateRequest(a);
        const ws=editors(e);
        const matching=ws.filter(w=>a.windowId===undefined||a.windowId===w.id);
        if(matching.length!==1)throw code(ws.length?'WINDOW_REQUIRED':'NOT_READY',ws.length?'Pass the exact windowId from status':'No document visible yet. Wait for Plasticity to finish starting.',status());
        const win=matching[0];
        if(win.webContents.isLoading())throw code('NOT_READY','Plasticity is still loading.');
        let s=states.get(win.id);
        if(!s||s.stale||!s.attached){
            if(s){s.detach();states.delete(win.id)}
            try{
                s=await new LocalCAD(win).initialize();
            }catch(err){
                if(/command log handler is unavailable/i.test(err.message))throw code('NOT_READY','The document editor is not ready yet.');
                throw err;
            }
            states.set(win.id,s);
            win.once('closed',()=>{states.delete(win.id)});
        }
        s.permitted=permitted;
        active=true;
        try{permitted();return await run(s,a)}
        finally{active=false;if(disconnected)detach()}
    });
    e.app.once('will-quit',release);
    process.once('exit',stop);
    e.app.whenReady().then(()=>{
        if(disconnected)return;
        tray=new e.Tray(path.join(__dirname,'assets','tray.png'));
        updateTray();
        tray.on('click',()=>tray.popUpContextMenu());
    }).catch(()=>{try{tray?.destroy()}catch{}tray=undefined});
    return {pluginVersion:version,application:e.app.getVersion(),connected:true};
}
module.exports={install};

