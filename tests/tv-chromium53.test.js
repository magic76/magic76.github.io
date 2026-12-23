const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const path=require("node:path");
const {rolldown}=require("rolldown");

const compiled=rolldown({
 input:path.join(__dirname,"../web-spa/src/tv/legacy53.ts"),
 transform:{target:"chrome53"}
}).then(async bundle=>{
 const {output}=await bundle.generate({format:"iife",minify:true});
 await bundle.close();
 return output[0].code;
});

function fixture(code,{embedded=true,modules=false,paired=true}={}){
 const parent={},events={},nodes={},sent=[],sessions=[];
 const makeNode=()=>({value:"",textContent:"",placeholder:"",disabled:false,children:[],addEventListener(name,fn){this[name]=fn},focus(){},appendChild(node){this.children.push(node)},get childNodes(){return this.children}});
 const document={getElementById(id){return nodes[id]||(nodes[id]=makeNode())},createElement(tag){return tag==="script"&&modules?{noModule:true}:makeNode()}};
 const window={parent,location:{pathname:"/tv/app/",search:paired?"?lgMic="+"a".repeat(32):""},addEventListener(name,fn){(events[name]||(events[name]=[])).push(fn)}};
 if(!embedded)window.parent=window;
 const storage={getItem(){return null}};
 const context=vm.createContext({window,document,localStorage:storage,sessionStorage:storage,URLSearchParams,ArrayBuffer,DataView,Float32Array,console,setTimeout,clearTimeout});
 vm.runInContext("delete Promise.prototype.finally; delete Array.prototype.flatMap;",context);
 vm.runInContext(code,context);
 return {window,events,nodes,sent,sessions,context,handshake(){
  const port={postMessage(message){sent.push(message.type)},close(){}};
  for(const fn of events.message||[])fn({source:parent,origin:"file://com.example.hellotv",data:{type:"koolo-lg-mic-v1",nonce:"a".repeat(32)},ports:[port]});
  return port;
 }};
}

test("classic Chrome 53 bundle mounts only in opted-in embedded mode",async()=>{
 const code=await compiled;
 new vm.Script(code);
 for(const settings of [{embedded:false},{modules:true},{paired:false}]){
  const f=fixture(code,settings);
  assert.equal(f.nodes.root.innerHTML,undefined);
 }
 const f=fixture(code);
 assert.match(f.nodes.root.innerHTML,/Emma 老師/);
 assert.equal(typeof f.window.CrewLive.Session,"function");
 assert.equal(vm.runInContext("typeof Promise.prototype.finally",f.context),"function");
 assert.equal(vm.runInContext("[1,2].flatMap(x=>[x,x]).join(',')",f.context),"1,1,2,2");
 assert.equal(await vm.runInContext("Promise.resolve(42).finally(()=>{})",f.context),42);
 f.handshake();
 assert.deepEqual(f.sent,["bridge_ready"]);
});

test("classic teacher requires explicit own key and user start, then closes remote capture",async()=>{
 const f=fixture(await compiled);
 let options;
 f.window.CrewLive.Session=class{
  constructor(config){options=config;f.sessions.push(this)}
  start(){this.release=options.remoteMic.subscribe({start:()=>true,frame:()=>{},end:()=>{}});this.ready=true;return Promise.resolve()}
  stop(){this.release();options.onTerminal();return Promise.resolve()}
 };
 const start=f.nodes["tv53-start"],stop=f.nodes["tv53-stop"],key=f.nodes["tv53-key"];
 f.handshake();
 start.click();
 assert.equal(f.sessions.length,0);
 assert.match(f.nodes["tv53-status"].textContent,/API key/);
 key.value="local-test-credential";
 start.click();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.sessions.length,1);
 assert.equal(options.deps.getKey(),"local-test-credential");
 assert.equal(key.value,"");
 assert.equal(options.voice,"Sulafat");
 assert.equal(options.protectOpening,true);
 assert.equal(start.disabled,true);
 assert.deepEqual(f.sent,["bridge_ready","session_available"]);
 stop.click();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(start.disabled,false);
 assert.equal(f.sent.at(-1),"session_closed");
});
