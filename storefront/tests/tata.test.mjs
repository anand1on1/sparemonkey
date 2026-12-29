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

test("model directory, individual pages and sitemap agree on a single canonical path",async()=>{
  const models=[["Demo A","one",98],["Demo B","two",41]];
  const modelEnv={...env,SHOP:{fetch(target){
    const p=new URL(target).searchParams;
    if(p.get("op")==="brands")return Response.json({...api.brands,tataLCV:true,
      tataModels:[...models,["PRIVATE","../admin",2],["Hidden","hidden",0]]});
    if(p.get("op")!=="tataLCV")return env.SHOP.fetch(target);
    if(!p.has("page"))return Response.json({paths:[base,...models.map(m=>base+"/"+m[1])],ids:[]});
    const selected=models.find(m=>m[1]===p.get("model"));
    if(!selected)return Response.json(null);
    const [model,slug,total]=selected;
    const fields={model,total,page:Number(p.get("page")),tag:"Test & trial"};
    if(p.get("view")==="parts")return Response.json({...fields,cards:[],pages:3,rows:[["0000001","Trial part","Controls"]]});
    return Response.json({...fields,cards:[["Brakes","Controls","brakes",total,1]],
      profile:{years:[2011],tables:2,samples:[["0000001","Trial part","Brakes","Controls"]],related:[]}});
  }}};
  const request=path=>worker.fetch(new Request(origin+path),modelEnv);
  const html=async path=>(await request(path)).text();
  const vehicleHub=await html("/vehicles");
  assert.doesNotMatch(vehicleHub,/PRIVATE|Hidden/);
  const map=await html("/sitemap-tata-lcv.xml");
  const genericMap=await html("/sitemap-catalogue.xml");
  for(const [name,key,n] of models) {
    const path=base+"/"+key;
    assert.ok(vehicleHub.includes('href="'+path+'"'));
    assert.equal(map.split("<loc>"+origin+path+"</loc>").length,2);
    assert.ok(!genericMap.includes(path));
    const body=await html(path);
    assert.ok(body.includes('<h1>Tata '+name+' spare parts</h1>'));
    assert.ok(body.includes('rel="canonical" href="'+origin+path+'"'));
    assert.ok(body.includes(n+" part numbers"));
    assert.ok(body.includes('action="'+path+'"'));
    assert.ok(body.includes('href="'+path+'/brakes"'));
    assert.ok(body.includes('href="/part/T~0000001"'));
    assert.ok(body.includes('href="'+path+'?view=parts"'));
    assert.match(body,/Test &amp; trial/);
    assert.doesNotMatch(body,/noindex|type="module"/);
    const schemas=Array.from(body.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g),m=>JSON.parse(m[1]));
    assert.equal(schemas.find(o=>o["@type"]==="CollectionPage").about.model,name);
  }
  assert.equal((await request(base+"/unknown")).status,404);
  const list=await html(base+"/one/page/2?view=parts");
  assert.match(list,/noindex,follow/);
  assert.ok(list.includes('href="'+base+'/one/page/3?view=parts"'));
  assert.ok(list.includes('href="'+base+'/one?view=parts"'));
});

test("Truck catalogue renders MAT selections, scoped canonical links and private-field-safe product pages",async()=>{
  const hub="/brands/tata-motors/trucks", model=hub+"/demo", path=model+"/controls";
  const truckEnv={...env,SHOP:{fetch(target){
    const p=new URL(target).searchParams;
    switch(p.get("op")){
      case "map":return Response.json({pages:1,truckMaps:1});
      case "brands":return Response.json({...api.brands,tataTrucks:[["Demo","demo",1]]});
      case "one":return Response.json({item:{...api.one.item,manual:null,truckFit:{name:"Button",list:[
        ["Demo","Controls",path+"?q=0000001"],["Private","Other","/shop/trucks"]]}}});
      case "tataTrucks":
        if(p.has("mapPage"))return Response.json({paths:[hub,model,path],ids:["T~0000001"]});
        if(!p.get("model"))return Response.json({cards:[["Demo · MAT000001","VC DEMO01","demo",null,null,"DEMO01"]],total:1,page:1});
        return Response.json({model:"Demo",tag:"Truck",total:1,page:1,vc:p.get("vc"),
          variants:[["DEMO01","MAT000001 · Type A"]],cards:[["Controls","Buttons","controls",1,8]],
          profile:{years:[2025],tables:1,samples:[],related:[]}});
    }
  }}};
  const html=async p=>(await worker.fetch(new Request(origin+p),truckEnv)).text();
  assert.match(await html("/sitemap.xml"),/sitemap-tata-trucks-1.xml/);
  assert.ok((await html("/sitemap-tata-trucks-1.xml")).includes(origin+path));
  assert.ok((await html("/vehicles")).includes(model));
  assert.ok((await html(hub+"?q=MAT000001")).includes(model+"?vc=DEMO01"));
  assert.ok((await html(model)).includes("MAT000001"));
  assert.doesNotMatch(await html(model),/noindex/);
  const filtered=await html(model+"?vc=DEMO01");
  assert.match(filtered,/noindex,follow/);
  assert.ok(filtered.includes(path+"?vc=DEMO01"));
  const item=await html("/part/T~0000001");
  assert.match(item,/Listed under Controls/);
  assert.doesNotMatch(item,/PRIVATE|\/shop\/trucks/);
});
