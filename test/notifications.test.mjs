import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {initAlerts,enqueue,schedule,deliver,configure,notification,alertStatus} from "../worker/notifications.mjs";
function setup(){
  const sql=new DatabaseSync(":memory:");
  let alarm=null;
  const db={sql:{exec:(q,...a)=>sql.prepare(q).all(...a)},one:(q,...a)=>sql.prepare(q).get(...a),
    storage:{setAlarm:async v=>{alarm=v},getAlarm:async()=>alarm}};
  db.sql.exec("CREATE TABLE tickets(id TEXT PRIMARY KEY,data TEXT)");
  initAlerts(db);
  return db;
}
const t={id:"SB-DEMO",message:"SECRET",who:{mobile:"PRIVATE"},at:Date.now(),lines:[{qty:2}],history:[["Enquiry received",1]]};
test("confirmed enquiries and purchase requests send to the verified desk only",async()=>{
  const db=setup(),calls=[],mail={send:async message=>calls.push(message)};
  db.sql.exec("INSERT INTO tickets VALUES(?,?)",t.id,JSON.stringify(t));
  enqueue(db,t.id,t.at);enqueue(db,t.id,t.at);
  await schedule(db);assert.equal(await db.storage.getAlarm(),null);
  await configure(db,mail,"desk@example.com");
  await assert.rejects(configure(db,mail,"other@example.com"));
  await schedule(db);assert.ok(await db.storage.getAlarm());
  await deliver(db,mail);await deliver(db,mail);
  assert.equal(calls.length,2);assert.equal(calls[1].to,"desk@example.com");
  assert.match(calls[1].subject,/Customer enquiry/);
  assert.match(notification({...t,history:[["Order placed",1]]},"desk@example.com").subject,/Purchase request/);
  assert.doesNotMatch(JSON.stringify(calls),/PRIVATE|SECRET/);
  assert.equal(alertStatus(db,mail).pending,0);
});
test("failed verification does not activate, mail failures keep the ticket queued for retry",async()=>{
  const db=setup(),mail={send:async()=>{throw Error("email unavailable")}};
  await assert.rejects(configure(db,mail,"demo@example.com"));
  assert.equal(alertStatus(db,mail).recipient,"");
  await configure(db,{send:async()=>{}},"demo@example.com");
  db.sql.exec("INSERT INTO tickets VALUES(?,?)",t.id,JSON.stringify(t));
  enqueue(db,t.id,1);
  await deliver(db,mail);
  assert.equal(alertStatus(db,mail).pending,1);
  assert.ok(await db.storage.getAlarm()>Date.now());
});

import {Commerce} from "../worker/commerce.mjs";
import {ShopDB} from "../worker/shop-store.mjs";
test("a quote refresh and later acceptance notify separately even with a queued enquiry",async()=>{
  const sql=new DatabaseSync(":memory:");
  const store=new ShopDB({sql:{exec:(q,...a)=>sql.prepare(q).all(...a)},
    transactionSync(fn){
      sql.exec("BEGIN");
      try{const result=fn();sql.exec("COMMIT");return result}
      catch(e){sql.exec("ROLLBACK");throw e}
    },getAlarm:async()=>null,setAlarm:async()=>{}});
  sql.exec("CREATE TABLE shop(id INTEGER PRIMARY KEY,base TEXT,live TEXT,revision INTEGER,data TEXT);" +
    "INSERT INTO shop VALUES(1,'base','live',1,'{}')");
  store.record=(gen,k)=>({"catalogue/summary":{starts:[],size:64,brands:{},vehicles:{}},
    "catalogue/reviewSource":{links:[]}}[k]??null);
  store.manifest=()=>({kind:"base"});
  const shop=new Commerce(store),user="0".repeat(64),calls=[];
  const mail={send:async m=>calls.push(m)};
  const post=(admin,op,data)=>{
    const context={admin,user:admin?undefined:user,region:"Bihar",client:"test"};
    const {v}=shop.execute({...context,method:"GET",payload:{op:"version"}});
    return shop.execute({...context,method:"POST",payload:{op,version:v,data}});
  };
  await configure(store,mail,"desk@example.com");
  const enquiry={name:"Sample",mobile:"9000000000",pin:"800001",region:"Bihar",mode:"enquiry",lines:[{pn:"001-DEMO",qty:2}]};
  assert.throws(()=>post(false,"create",{...enquiry,pin:""}));
  assert.equal(alertStatus(store,mail).pending,0);
  post(false,"create",enquiry);
  const {id}=store.one("SELECT id FROM tickets");
  const quote={id,status:"Quote ready",total:100,cost:25,expires:"2099-01-01",vendor:"demo",terms:"demo"};
  post(true,"update",quote);
  post(false,"update",{id,status:"Checking stock"});
  post(true,"update",quote);
  post(false,"update",{id,status:"Order placed",address:"Sample address"});
  assert.equal(alertStatus(store,mail).pending,3);
  await deliver(store,mail);
  assert.equal(alertStatus(store,mail).pending,0);
  assert.equal(calls.length,4);
  for(const kind of ["Customer enquiry","Fresh quote request","Purchase request"])
    assert.ok(calls.some(m=>m.subject.endsWith(kind+" | "+id)));
  assert.doesNotMatch(JSON.stringify(calls),/9000000000|Sample address/);
});
