// This index contains only both brand / number fields and a source-check flag.
// Uploaded documents, notes and page references stay in the private pack.
import {names,norm,refKey} from "../client/shop/lib/common.js";

function requireOK(ok,message="Check the saved comparison data."){
  if(!ok)throw Object.assign(new Error(message),{status:409});
}
export function initIndex(db){
  db.sql.exec("CREATE TABLE IF NOT EXISTS sb_cross_parts(id TEXT,slot INTEGER,seq INTEGER,content TEXT,PRIMARY KEY(id,slot,seq)) WITHOUT ROWID");
  db.sql.exec("CREATE TABLE IF NOT EXISTS sb_cross_ready(id TEXT PRIMARY KEY,n INTEGER,flagged INTEGER)");
  db.sql.exec("CREATE TABLE IF NOT EXISTS sb_cross_undo(id INTEGER PRIMARY KEY,data TEXT)");
}
function bucket(code){
  let h=0;
  for(let i=0;i<code.length;i++)h=Math.imul(h,31)+code.charCodeAt(i)|0;
  return h&1023;
}
function field(v,limit){
  return typeof v==="string"&&v.trim()&&v.length<=limit&&!/[\u0000-\u001f\u007f]/.test(v);
}
// Parse one top-level pair at a time so large catalogues need no whole-pack JSON tree.
export async function buildIndex(db,id,base64,expected){
  const ready=db.one("SELECT * FROM sb_cross_ready WHERE id=?",id);
  if(ready&&ready.n===expected)return ready;
  requireOK(!ready);
  const raw=atob(base64),bytes=new Uint8Array(raw.length);
  for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
  const stream=new Response(bytes).body.pipeThrough(new DecompressionStream("gzip"));
  const decoder=new TextDecoder("utf-8",{fatal:true});
  const slots=new Array(1024).fill(""),seq=new Uint16Array(1024);
  db.sql.exec("DELETE FROM sb_cross_parts WHERE id=?",id);
  let count=0,flagged=0,size=0,started=false,ended=false,text="",pos=0;
  let begin=-1,depth=0,quoted=false,escaped=false,comma=false;
  function flush(slot){
    if(!slots[slot])return;
    db.sql.exec("INSERT INTO sb_cross_parts VALUES(?,?,?,?)",id,slot,seq[slot]++,slots[slot]);
    slots[slot]="";
  }
  function add(b,p,alt,q,flag){
    const code=norm(p);
    requireOK(code);
    const slot=bucket(code);
    slots[slot]+=[code,b,p,alt,q,flag?"1\n":"0\n"].join("\t");
    if(slots[slot].length>=4600)flush(slot);
  }
  function indexRow(r){
    requireOK(Array.isArray(r)&&r.length===7&&field(r[0],50)&&field(r[2],50)&&
      field(r[1],80)&&field(r[3],80)&&typeof r[6]==="boolean"&&++count<=expected);
    if(r[6])flagged++;
    add(r[0],r[1],r[2],r[3],r[6]);add(r[2],r[3],r[0],r[1],r[6]);
  }
  for await(const chunk of stream){
    size+=chunk.byteLength;
    requireOK(size<=48000000);
    text+=decoder.decode(chunk,{stream:true});
    if(!started){
      const m=/"pairs"\s*:\s*\[/.exec(text);
      if(!m){requireOK(text.length<2000000);continue}
      started=true;pos=m.index+m[0].length;
    }
    for(;pos<text.length&&!ended;pos++){
      const c=text[pos];
      if(depth===0){
        if(/\s/.test(c))continue;
        if(c==="]"&&comma){ended=true;break}
        if(comma){requireOK(c===",");comma=false;continue}
        requireOK(c==="[");begin=pos;depth=1;continue;
      }
      if(quoted){
        if(escaped)escaped=false;
        else if(c==="\\")escaped=true;
        else if(c==='"')quoted=false;
      }else if(c==='"')quoted=true;
      else if(c==="[")depth++;
      else if(c==="]"&&--depth===0){
        indexRow(JSON.parse(text.slice(begin,pos+1)));
        begin=-1;comma=true;
      }
    }
    const cut=begin>=0?begin:pos;
    text=text.slice(cut);pos-=cut;
    if(begin>=0)begin=0;
    requireOK(text.length<2000000);
  }
  decoder.decode();
  requireOK(ended&&count===expected&&/^\]\s*\}\s*$/.test(text));
  // Nothing is visible until the separate, atomic approval transaction.
  db.storage.transactionSync(()=>{
    for(let i=0;i<slots.length;i++)flush(i);
    db.sql.exec("INSERT INTO sb_cross_ready VALUES(?,?,?)",id,count,flagged);
  });
  return {id,n:count,flagged};
}

export function publicationState(shop,packs){
  const db=shop.store;
  shop.setup("",true);
  const pending=[],decisions=shop.db.decisions;
  let approved=0,rejected=0;
  for(const edge of shop.getReview().links){
    const key=refKey(edge),decision=decisions[key];
    if(decision==="Approved")approved++;
    else if(decision==="Rejected")rejected++;
    else pending.push(key);
  }
  const active=shop.db.comparisonPacks||[];
  const todo=packs.filter(p=>!active.some(a=>a.id===p.id));
  const previous=db.one("SELECT data FROM sb_cross_undo WHERE id=1");
  const release=previous?JSON.parse(previous.data):null;
  return {pending,active,todo,info:{
    revision:shop.rev,ids:todo.map(p=>p.id),pending:pending.length,approved,rejected,
    live:active.reduce((n,r)=>n+r.n,0),flagged:active.reduce((n,r)=>n+r.flagged,0),
    added:todo.reduce((n,r)=>n+r.n,0),undo:release?.at||0,
    undoCount:release?.count||0,liveIds:active.map(x=>x.id)
  }};
}
export function publish(shop,packs,request,undo=false){
  const db=shop.store;
  const {pending,active,todo,info}=publicationState(shop,packs);
  requireOK(request?.revision===info.revision&&request.pending===info.pending&&
    request.undo===info.undo&&JSON.stringify(request.ids)===JSON.stringify(info.ids),
    "The comparison list changed. Refresh the page and check the new counts.");
  const state=JSON.parse(db.one("SELECT data FROM shop WHERE id=1").data);
  if(!state.decisions||Array.isArray(state.decisions))state.decisions={};
  db.storage.transactionSync(()=>{
    if(undo){
      requireOK(info.undo);
      const last=JSON.parse(db.one("SELECT data FROM sb_cross_undo WHERE id=1").data);
      state.comparisonPacks=active.filter(p=>!last.ids.includes(p.id));
      for(const [key,old] of last.keys){
        if(state.decisions[key]!=="Approved")continue;
        if(old==null)delete state.decisions[key];else state.decisions[key]=old;
      }
      db.sql.exec("DELETE FROM sb_cross_undo WHERE id=1");
    }else{
      requireOK(todo.length||pending.length,"No new comparisons to approve.");
      const next=todo.map(({id,n})=>{
        const row=db.one("SELECT id,n,flagged FROM sb_cross_ready WHERE id=?",id);
        requireOK(row?.n===n,"Prepare all comparison packs before approval.");
        return row;
      });
      const keys=pending.map(k=>[k,state.decisions[k]??null]);
      for(const k of pending)state.decisions[k]="Approved";
      state.comparisonPacks=[...active,...next];
      db.sql.exec("INSERT OR REPLACE INTO sb_cross_undo VALUES(1,?)",
        JSON.stringify({ids:info.ids,keys,count:info.added+pending.length,at:Date.now()}));
    }
    const data=JSON.stringify(state);
    requireOK(data.length<1200000,"Shop configuration is full. No changes were made.");
    db.sql.exec("UPDATE shop SET revision=revision+1,data=? WHERE id=1",data);
  });
  shop.catalogueCache=null;
  return publicationState(shop,packs).info;
}
function canonical(b){
  const key=norm(names(b));
  return key==="FLEETGUARD"||key==="FLEETGUARDFILTERS"?"FG":key==="TATA"?"TATAMOTORS":key;
}
function edgeKey(b,p,c,q){
  return [canonical(b)+"|"+norm(p),canonical(c)+"|"+norm(q)].sort().join("~");
}
// Comparisons are direct, never transitively inferred. A manual rejection takes precedence.
export function comparisons(shop,pn,brand=""){
  const code=norm(pn);
  if(!code)return [];
  const allowed=new Map(),blocked=new Set(),wanted=canonical(brand);
  function take(b,number,alt,other,flag){
    if(wanted&&canonical(b)!==wanted)return;
    const key=edgeKey(b,number,alt,other);
    if(blocked.has(key))return;
    const r={from:b,number,b:alt,pn:other,check:!!flag};
    const prior=allowed.get(key);
    if(!prior||flag&&!prior.check)allowed.set(key,r);
  }
  for(const row of shop.getReview().links){
    const [alt,p,q,,,base="T"]=row;
    if(norm(p)!==code&&norm(q)!==code)continue;
    const state=shop.db.decisions[refKey(row)];
    const b=names(base||"T");
    if(state==="Rejected"||state==="Pending"){
      const k=edgeKey(b,p,alt,q);blocked.add(k);allowed.delete(k);
    }else if(state==="Approved"){
      if(norm(p)===code)take(b,p,alt,q,false);
      if(norm(q)===code)take(alt,q,b,p,false);
    }
  }
  for(const pack of shop.db.comparisonPacks||[]){
    for(const {content} of shop.sql.exec("SELECT content FROM sb_cross_parts WHERE id=? AND slot=? ORDER BY seq",pack.id,bucket(code))){
      for(const line of content.split("\n")){
        if(!line.startsWith(code+"\t"))continue;
        const [,b,p,c,q,f]=line.split("\t");
        take(b,p,c,q,f==="1");
      }
    }
  }
  return Array.from(allowed.values()).sort((x,y)=>Number(x.check)-Number(y.check));
}
