// The protected desk owns source files. Only published number pairs leave it.
import {buildIndex,initIndex,publicationState,publish} from "./comparisons.mjs";
import {Commerce} from "./commerce.mjs";
import {alertStatus,configure,schedule} from "./notifications.mjs";
function requireValid(ok){
  if(!ok)throw Object.assign(Error("Check the selected comparison pack."),{status:400});
}
export function initPacks(db){
  initIndex(db);
  db.sql.exec("CREATE TABLE IF NOT EXISTS sb_packs(id TEXT PRIMARY KEY,name TEXT,n INTEGER,created INTEGER)");
  db.sql.exec("CREATE TABLE IF NOT EXISTS sb_pack_parts(id TEXT,n INTEGER,data TEXT,PRIMARY KEY(id,n))");
}
const manifest=db=>[...db.sql.exec("SELECT * FROM sb_packs ORDER BY created DESC,id")];
export async function savePack(db,{name,n,data}){
  requireValid(typeof name==="string"&&name.length<=100&&Number.isInteger(n)&&n>0&&n<=350000);
  requireValid(typeof data==="string"&&data.length<=8500000&&/^H4sI[A-Za-z0-9+/]+=*$/.test(data));
  const id=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(data))),v=>v.toString(16).padStart(2,"0")).join("");
  if(!db.one("SELECT id FROM sb_packs WHERE id=?",id)){
    db.storage.transactionSync(()=>{
      db.sql.exec("INSERT INTO sb_packs VALUES(?,?,?,?)",id,name,n,Date.now());
      for(let k=0;k<data.length;k+=600000)
        db.sql.exec("INSERT INTO sb_pack_parts VALUES(?,?,?)",id,k,data.slice(k,k+600000));
    });
  }
  return {id,list:manifest(db)};
}
export function readPack(db,id){
  requireValid(typeof id==="string"&&/^[a-f0-9]{64}$/.test(id)&&db.one("SELECT id FROM sb_packs WHERE id=?",id));
  return {data:Array.from(db.sql.exec("SELECT data FROM sb_pack_parts WHERE id=? ORDER BY n",id),r=>r.data).join("")};
}
export async function desk(obj,method,p){
  const db=obj.db,mail=obj.env.SB_ALERTS;
  const shop=()=>obj.shop??=new Commerce(db);
  if(method==="GET"){
    if(p.op==="deskSummary")return publicationState(shop(),manifest(db)).info;
    if(p.op==="deskStatus")return {list:manifest(db),alerts:alertStatus(db,mail)};
    if(p.op==="deskPack")return readPack(db,p.id);
  }else if(method==="POST"){
    if(p.op==="deskIndex"){
      const row=manifest(db).find(x=>x.id===p.data?.id);
      requireValid(row);
      if(obj.building)throw Object.assign(Error("Another comparison file is being indexed."),{status:409});
      obj.building=true;
      try{return await buildIndex(db,row.id,readPack(db,row.id).data,row.n)}
      finally{obj.building=false}
    }
    if(p.op==="deskApprove"||p.op==="deskUndo"){
      return publish(shop(),manifest(db),p.data,p.op==="deskUndo");
    }
    if(p.op==="deskStore")return savePack(db,p.data);
    if(p.op==="deskMail"){
      if(obj.configuring)throw Object.assign(Error("A test is already running."),{status:409});
      obj.configuring=true;
      try{
        const result=await configure(db,mail,p.data.to);
        await schedule(db);
        return result;
      }catch{
        throw Object.assign(Error("Email could not be activated. Check the sending domain, verified recipient and current settings."),{status:400});
      }finally{obj.configuring=false}
    }
  }
  throw Object.assign(Error("Unsupported operation."),{status:405});
}
