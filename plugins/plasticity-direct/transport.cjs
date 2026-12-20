'use strict';
// A single request per local pipe connection. Neither side accepts script text.
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const net=require('node:net');
const {randomBytes,createHmac,timingSafeEqual}=require('node:crypto');
const dir=path.join(os.homedir(),'AppData','Local','PlasticityDirect');
const descriptor=path.join(dir,'session-v1.json');
const nonce=()=>randomBytes(32).toString('hex');
const isNonce=s=>typeof s==='string' && /^[a-f0-9]{64}$/.test(s);
function mac(key,stage,challenge,data){
    return createHmac('sha256',Buffer.from(key,'hex')).update(stage+'\n'+challenge+'\n').update(data).digest('hex');
}
function sign(key,stage,challenge,obj){
    const data=JSON.stringify(obj);
    return mac(key,stage,challenge,data)+' '+data+'\n';
}
function readSigned(key,stage,challenge,line){
    if(line[64]!==' ' || !isNonce(line.slice(0,64))) throw Error('Invalid pipe header');
    const data=line.slice(65);
    if(!timingSafeEqual(Buffer.from(line.slice(0,64)),Buffer.from(mac(key,stage,challenge,data))))throw Error('Plasticity session changed. Read the scene again.');
    return JSON.parse(data);
}
function pipeName(id){
    if(!isNonce(id))throw Error('Invalid local pipe name');
    return '\\\\.\\pipe\\PlasticityDirect-'+id;
}
function session(){
    let raw;
    try{raw=fs.readFileSync(descriptor,'utf8')}catch(e){if(e.code==='ENOENT')return null;throw e}
    const current=JSON.parse(raw);
    if(!isNonce(current.key)||!isNonce(current.id)||!Number.isSafeInteger(current.pid)) throw Error('Invalid Plasticity descriptor');
    return current;
}
function receive(socket,max,callback) {
    let line='',done=false;
    socket.setEncoding('utf8');
    socket.on('data',data=>{
        if(done)return;
        line+=data;
        if(line.length>max){socket.destroy();return;}
        const i=line.indexOf('\n');
        if(i<0)return;
        const message=line.slice(0,i);
        line=line.slice(i+1);
        done=callback(message)!==false;
    });
}
function request(command,timeout=115000) {
    return new Promise((resolve,reject)=>{
        const local=session();
        if(!local)return reject(Object.assign(Error('No Plasticity Direct session'),{code:'NO_SESSION'}));
        const socket=net.createConnection(pipeName(local.id));
        let challenge,settled=false;
        function finish(err,value){
            if(settled)return;
            settled=true;clearTimeout(timer);socket.destroy();
            if(err)reject(err);else resolve(value);
        }
        const timer=setTimeout(()=>finish(Error('No complete response from Plasticity. Read the scene before trying any edit again.')),timeout);
        socket.on('error',e=>{
            if(['EACCES','EPERM'].includes(e.code)){
                finish(Object.assign(Error('Windows denied access to the local Plasticity channel. Run the installed client as the same desktop user.'),{code:e.code}));
            }else finish(Object.assign(Error('Local Plasticity connection failed ('+e.code+').'),{code:e.code}));
        });
        socket.on('close',()=>finish(Error('The connection ended. The operation may have completed. Read the scene before retrying.')));
        receive(socket,40*1024*1024,line=>{
            try{
                if(!challenge){
                    const [n,signature]=line.split(' ');
                    if(!isNonce(n)||!isNonce(signature)||!timingSafeEqual(Buffer.from(signature),Buffer.from(mac(local.key,'hello',n,local.id)))) throw Error('Unverified Plasticity session');
                    challenge=n;
                    const signed=sign(local.key,'request',challenge,command);
                    if(signed.length>1024*1024)throw Error('Command is too large');
                    socket.write(signed);return false;
                }
                const res=readSigned(local.key,'response',challenge,line);
                if(!res.ok){
                    const e=new Error(res.message||'Plasticity command failed');
                    e.code=res.code||'CAD_ERROR';
                    if(res.details)e.details=res.details;
                    finish(e);
                }else finish(null,res.result);
            }catch(e){finish(e)}
        });
    });
}

async function serve(handler){
    const current={id:nonce(),key:nonce(),pid:process.pid};
    let busy=false;
    const server=net.createServer(socket=>{
        const challenge=nonce();
        socket.on('error',()=>socket.destroy());
        socket.setTimeout(5000,()=>socket.destroy());
        socket.write(challenge+' '+mac(current.key,'hello',challenge,current.id)+'\n');
        receive(socket,1024*1024,line=>{
            let command;
            try{command=readSigned(current.key,'request',challenge,line)}catch{socket.destroy();return}
            socket.setTimeout(0);
            const respond=reply=>{
                if(socket.destroyed)return;
                try {
                    const data=sign(current.key,'response',challenge,reply);
                    if(data.length>39*1024*1024)throw Error('Requested data is too large. Request fewer objects or smaller pages.');
                    socket.end(data);
                }catch(e){socket.end(sign(current.key,'response',challenge,{ok:false,message:e.message}))}
            };
            if(busy){respond({ok:false,code:'BUSY',message:'An operation is already running. Inspect the scene after it finishes.'});return}
            busy=true;
            Promise.resolve().then(()=>handler(command)).then(result=>respond({ok:true,result})).catch(e=>{
                respond({ok:false,code:e.code||'CAD_ERROR',message:String(e.message||e).slice(0,1600),details:e.details});
            }).finally(()=>{busy=false});
        });
    });
    server.maxConnections=6;
    await new Promise((resolve,reject)=>{
        server.once('error',reject);server.listen(pipeName(current.id),resolve);
    });
    server.unref();
    function stop(){
        if(server.listening)server.close();
        try {if(session()?.id===current.id)fs.unlinkSync(descriptor)}catch{}
    }
    try{
        fs.mkdirSync(dir,{recursive:true});
        const tmp=descriptor+'.'+current.id.slice(0,14)+'.tmp';
        fs.writeFileSync(tmp,JSON.stringify(current),{flag:'wx',mode:0o600});
        fs.renameSync(tmp,descriptor);
    }catch(e){stop();throw e}
    return stop;
}
module.exports={request,serve};

