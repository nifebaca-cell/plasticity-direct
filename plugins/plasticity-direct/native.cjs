'use strict';
const { PlasticityRuntime,PlasticityOperations,NATIVE_VIEWPORT_CAPTURE }=require('./vendor/geometry.cjs');
const {randomUUID}=require('node:crypto');

function editors(electron) {
    return electron.BrowserWindow.getAllWindows().filter(win=>{
        const url=win.webContents.getURL();
        return !win.isDestroyed() && /^file:\/\//i.test(url) && /\/renderer\/app_window\/index\.html(?:[?#]|$)/i.test(url);
    });
}
class LocalCAD {
    constructor(win) {
        this.window=win;
        this.contents=win.webContents;
        this.attached=false;
        this.key=randomUUID();
        this.stale=false;
        this.onDetach=()=>{this.stale=true; this.attached=false;};
    }
    async initialize(){
        const wc=this.contents;
        if(wc.debugger.isAttached())throw Error('The Plasticity window already has a debugger. Close DevTools and try again.');
        wc.debugger.attach('1.3');
        this.attached=true;
        wc.debugger.once('detach',this.onDetach);
        const client={
            send:(method,params)=>wc.debugger.sendCommand(method,params??{}),
            close:()=>this.detach()
        };
        try {
            await client.send('Runtime.enable');
            this.runtime=new PlasticityRuntime(client,{id:String(wc.id),title:wc.getTitle()},'');
            await this.runtime.refreshNativeReferences();
            this.ops=new PlasticityOperations(this.runtime,this.key);
            // Reading a scene should never replace existing dimension overlays.
            this.ops.state=()=>this.runtime.getState();
            this.contents.once('did-start-loading',()=>{this.stale=true});
            return this;
        }catch(e){this.detach();throw e;}
    }
    detach(){
        if(this.attached && !this.contents.isDestroyed()){
            this.contents.debugger.removeListener('detach',this.onDetach);
            if(this.contents.debugger.isAttached())this.contents.debugger.detach();
        }
        this.attached=false;
    }
    async info(){
        return this.runtime.read('function(){return {file:this.document?._filename??this.document?.filename??null, unsaved:!!this.hasUnsavedChanges, busy:!!this.executor?.isBusy, title:document.title, displayUnits:this.document?.settings?.Unit?.length, viewportCount:this.viewports?.size}}');
    }
    async capture(){
        return await this.runtime.read(NATIVE_VIEWPORT_CAPTURE);
    }
}
module.exports={editors,LocalCAD};

