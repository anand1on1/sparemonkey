import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {Commerce} from "../worker/commerce.mjs";
import {ShopDB} from "../worker/shop-store.mjs";

function demo() {
  const db = new DatabaseSync(":memory:");
  const store = new ShopDB({
    sql:{exec:(q,...a)=>db.prepare(q).all(...a)},
    transactionSync:fn=>{db.exec("BEGIN");try{const r=fn();db.exec("COMMIT");return r;}
      catch(e){db.exec("ROLLBACK");throw e;}},
  });
  db.exec("CREATE TABLE shop(id INTEGER PRIMARY KEY,base TEXT,live TEXT,revision INTEGER,data TEXT);" +
    "INSERT INTO shop VALUES(1,'base','live',1,'{}')");
  const main = "T~0000001";
  const records = {
    "catalogue/summary":{starts:[main],size:64,brands:{T:1},vehicles:{}},
    "parts/0":[[main,"T","0000001","Original",2,2300,1450,"","0000001"]],
    "catalogue/reviewSource":{links:[]},
  };
  store.record = (gen,k) => records[k] ?? null;
  store.manifest = () => ({kind:"base"});
  const shop = new Commerce(store);
  const get = (payload,admin=false) => shop.execute({method:"GET",admin,payload});
  const commit = (data,admin=true) => shop.execute({method:"POST",admin,
    payload:{op:"publishTata",version:get({op:"tataStatus"},true).version,data}});
  return {db,get,commit,shop};
}
const data = {version:1,models:[["Demo","Truck","demo"],["Trial","Test","trial"]],
  groups:[["Gearbox",2,"gearbox"]],sections:[[0,0,"Input",2010,3,"X",""],[1,0,"Output",2011,4,"Y",""]],
  parts:[["0000001","Test ring",[0,1]],["0000002","Demo clip",[1]],["0000003","Hidden",[0]]]};
test("LCV release is admin-only, validated, atomic and preserves visible existing pages",()=>{
  const {db,get,commit} = demo();
  assert.equal(get({op:"tataLCV"}),null);
  assert.throws(()=>get({op:"tataStatus"}));
  assert.throws(()=>commit(data,false));
  assert.throws(()=>commit({...data,parts:[["0000002","Invalid",[999]]]}));
  db.exec(`INSERT INTO edits VALUES('T~0000003','manual','{"id":"T~0000003","b":"T","hidden":true}')`);
  db.exec("UPDATE shop SET revision=revision+1");
  const release=commit(data);
  assert.equal(release.added,1);
  assert.equal(release.hidden,1);
  assert.throws(()=>commit(data));
  const getPart=id=>get({op:"one",id}).item;
  assert.equal(getPart("T~0000001").mrp,23);
  assert.equal(getPart("T~0000001").manual.list.length,2);
  assert.equal(getPart("T~0000002").name,"Demo clip");
  assert.equal(getPart("T~0000003"),null);
  assert.equal(get({op:"brands"}).counts.T,2);
  assert.deepEqual(get({op:"map",page:1}).ids,["T~0000001"]);
  assert.deepEqual(get({op:"tataLCV"}).ids,["T~0000002"]);
  assert.equal(get({op:"tataLCV",model:"trial",category:"gearbox",q:"output"}).rows.length,2);
  assert.equal(get({op:"tataLCV",model:"demo",category:"gearbox"}).rows.length,1);
  assert.equal(get({op:"tataLCV",model:"unknown"}),null);
  assert.equal(get({q:"0000002"}).list[0].pn,"0000002");
});

test("each public model gets its own details, scoped search, visible examples and full list",()=>{
  const {get,commit,db}=demo();
  const dataset=structuredClone(data);
  dataset.models=[["Demo 100 A","Truck","demo"],["Trial 100 B","Bus","trial"],["Demo 100 C","Cab","cab"]];
  dataset.sections.push([2,0,"Secret table",2013,5,"Z",""]);
  dataset.parts[2][2]=[2];
  db.exec(`INSERT INTO edits VALUES('T~0000003','manual','{"id":"T~0000003","b":"T","hidden":true}')`);
  commit(dataset);
  const browse=(model,extra={})=>get({op:"tataLCV",model,...extra});
  assert.deepEqual(get({op:"brands"}).tataModels,[["Demo 100 A","demo",1],["Trial 100 B","trial",2]]);
  const landing=browse("demo");
  assert.equal(landing.profile.tables,1);
  assert.deepEqual(landing.profile.years,[2010]);
  assert.deepEqual(landing.profile.samples,[["0000001","Test ring","Gearbox","Input"]]);
  assert.deepEqual(landing.profile.related,[["Trial 100 B","trial"]]);
  assert.equal(browse("demo",{q:"trial"}).total,0);
  assert.equal(browse("demo",{q:"output"}).total,0);
  assert.equal(browse("demo",{q:"input"}).total,1);
  assert.deepEqual(browse("trial",{view:"parts"}).rows.map(r=>r[0]),["0000001","0000002"]);
  assert.equal(browse("cab"),null);
  assert.equal(browse("demo",{view:"parts",page:2}),null);
  const paths=get({op:"tataLCV"}).paths;
  assert.equal(paths.length,5);
  assert.ok(paths.every(path=>!path.includes("cab")));
});
