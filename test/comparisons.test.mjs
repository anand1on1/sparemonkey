import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {gzipSync} from "node:zlib";
import {initPacks,savePack,desk} from "../worker/desk.mjs";
import {ShopDB} from "../worker/shop-store.mjs";
import {refKey} from "../client/shop/lib/common.js";
const pairs=[
  ["Tata Motors","00-12","Example","0056A",[[0,2]],'brackets and quotes ]"[,',false],
  ["Tata Motors","0012","Maker","AA/101",[[0,3]],"PRIVATE",true],
  ["Brand","00-12","Third","AA/200",[[0,3]],"PRIVATE",false],
  ["Tata Motors","0012","Excluded","AA/102",[[0,1]],"PRIVATE",false],
];
const links=[["Original","0012","1234567",1,"LEGACY","T"],["Excluded","0012","AA/102",1,"EXCLUDED","T"]];
function setup(){
 const sql=new DatabaseSync(":memory:");
 const db=new ShopDB({sql:{exec:(q,...a)=>sql.prepare(q).all(...a)},transactionSync(f){
  sql.exec("BEGIN");try{const v=f();sql.exec("COMMIT");return v}catch(e){sql.exec("ROLLBACK");throw e}
 }});
 initPacks(db);
 const config={decisions:{[refKey(links[1])]:"Rejected","Tata row 1":"Pending"},offers:{},brands:[]};
 sql.exec("CREATE TABLE shop(id INTEGER PRIMARY KEY,base TEXT,live TEXT,revision INTEGER,data TEXT)");
 db.sql.exec("INSERT INTO shop VALUES(1,'base','live',10,?)",JSON.stringify(config));
 const records={"catalogue/summary":{starts:["T~0012"],size:64,brands:{T:1},vehicles:{}},
 "catalogue/reviewSource":{links:structuredClone(links)},"parts/0":[["T~0012","T","0012","Test part",2,20000,1000,"","0012"]]};
 db.record=(g,k)=>records[k]??null; db.find=()=>({list:[],more:false});
 const obj={db,env:{}};
 const call=(op,data)=>desk(obj,data?"POST":"GET",{op,data});
 const read=payload=>obj.shop.execute({method:"GET",payload});
 const save=(list=pairs,n=list.length)=>savePack(db,{name:"demo",n,data:gzipSync(JSON.stringify({version:1,name:"demo",docs:["PRIVATE"],pairs:list})).toString("base64")});
 return {db,call,read,save};
}
test("approve and undo packs and older queue entries, preserving rejections and flagged status",async()=>{
 const {call,save,read,db}=setup();
 const {id}=await save();
 const before=await call("deskSummary");
 assert.equal(before.added,4);assert.equal(before.pending,1);assert.equal(before.rejected,1);
 await assert.rejects(call("deskApprove",before));
 await call("deskIndex",{id});await call("deskIndex",{id});
 const part=()=>read({op:"one",id:"T~0012"}).item;
 assert.deepEqual(part().links,[]);
 const after=await call("deskApprove",before);
 assert.equal(after.live,4);assert.equal(after.flagged,1);assert.equal(after.pending,0);assert.equal(after.approved,1);
 await assert.rejects(call("deskApprove",before));await assert.rejects(call("deskApprove",after));
 assert.equal(part().links.length,3);assert.equal(part().mrp,200);
 assert.deepEqual(part().links.find(r=>r.b==="Original"),{b:"Original",pn:"1234567"});
 assert.equal(part().links.find(r=>r.pn==="AA/101").check,true);
 assert.equal(part().links.some(r=>r.b==="Excluded"),false);
 assert.equal(read({q:"AA101"}).comparisons[0].pn,"0012");
 assert.equal(read({q:"Example 0056A"}).comparisons[0].number,"0056A");
 assert.equal(read({q:"00-12"}).comparisons.length,4);
 assert.ok(!read({q:"AA"}).comparisons);
 assert.doesNotMatch(JSON.stringify([part(),read({q:"0012"})]),/PRIVATE|EXCLUDED|LEGACY/);
 assert.equal(JSON.parse(db.one("SELECT data FROM shop").data).decisions["Tata row 1"],"Pending");
 const restored=await call("deskUndo",after);
 assert.equal(restored.live,0);assert.equal(restored.pending,1);assert.deepEqual(part().links,[]);
 assert.equal((await call("deskApprove",restored)).live,4);
});
test("a bad count or a new file cannot accidentally publish an incomplete batch",async()=>{
 const {db,call,save}=setup();
 const {id}=await save(pairs,5);
 const state=await call("deskSummary");
 await assert.rejects(call("deskIndex",{id}));
 assert.equal(db.one("SELECT COUNT(*) n FROM sb_cross_ready").n,0);
 await save([pairs[1]]);
 await assert.rejects(call("deskApprove",state));
 assert.equal((await call("deskSummary")).live,0);
});
