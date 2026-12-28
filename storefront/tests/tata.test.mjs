import test from "node:test";
import assert from "node:assert/strict";
import worker from "../server.mjs";
import {readFileSync} from "node:fs";
const base="/brands/tata-motors/lcv", origin="https://sparebucket.in";
const cat=base+"/demo/brakes";
const api = { map:{pages:1,tataLCV:true},brands:{list:[{b:"T"}],counts:{T:1}},
  one:{item:{id:"T~0000001",b:"T",pn:"0000001",name:"Trial",cat:1,cost:"PRIVATE",
    manual:{vendor:"PRIVATE",name:"Test ring",list:[["Demo","Brakes",cat,"Control",2011,41,"Test",""]]}}}};
const env={ASSETS:{fetch:()=>new Response(readFileSync("dist/index.html"))},
  SHOP:{fetch:target=>{
    const p=new URL(target).searchParams,op=p.get("op");
    if (op!=="tataLCV")return Response.json(api[op]);
    if (!p.has("page"))return Response.json({paths:[base,base+"/demo",cat],ids:["T~0000001"]});
    return Response.json({model:"Demo",category:"Brakes",page:1,cards:[],total:1,rows:[["0000001","Test ring","Control"]]});
  }}};
const page=async path=>(await worker.fetch(new Request(origin+path),env)).text();
test("LCV routes link canonical products, cite assemblies and separate filtered pages",async()=>{
  assert.match(await page("/sitemap.xml"),/sitemap-tata-lcv.xml/);
  const map=await page("/sitemap-tata-lcv.xml");
  assert.ok(map.includes(origin+cat));
  assert.match(map,/part\/T~0000001/);
  const body=await page(cat);
  assert.doesNotMatch(body,/type="module"|noindex/);
  assert.match(body,/href="\/part\/T~0000001"/);
  assert.match(body,/BreadcrumbList/);
  const product=await page("/part/T~0000001");
  assert.ok(product.includes('href="'+cat+'"'));
  assert.match(product,/PDF p. 41/);
  assert.match(product,/name="description" content="Tata Motors 0000001/);
  assert.doesNotMatch(product,/PRIVATE|InStock/);
  const search=await page(base+"/page/2?q=%22%3Cscript%3E");
  assert.match(search,/noindex,follow/);
  assert.doesNotMatch(search,/<script>/);
});
