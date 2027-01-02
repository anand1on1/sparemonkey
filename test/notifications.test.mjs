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
