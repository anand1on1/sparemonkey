import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import worker from "../server.mjs";
import {quoteContext, pricingCopy, saleReady, topics} from "../src/buyer.js";
const origin="https://sparebucket.in";
const product={id:"T~0000001",pn:"0000001",b:"T",cat:1,name:"Trial seal",cost:"PRIVATE",supplier:"PRIVATE"};
const shop = {fetch(target){
  const p=new URL(target).searchParams;
  if(p.get("op")==="map")return Response.json({pages:1,ids:[product.id]});
  if(p.get("op")==="brands")return Response.json({list:[{b:"T"}],counts:{T:1},vehicles:[["Demo",1]]});
  if(p.get("op")==="one")return Response.json({item:product});
  if(p.get("op")==="tataTrucks")return Response.json({model:"Example",tag:"Sample",total:1,page:1,vc:p.get("vc"),
    category:"Controls",cards:[],rows:[[product.pn,product.name,"Buttons"]]});
  return Response.json({list:[product],more:true});
}};
const request=(path,SHOP=shop)=>worker.fetch(new Request(origin+path),
  {ASSETS:{fetch:()=>new Response(readFileSync("dist/index.html"))},SHOP});
async function page(path,shop){
  const res=await request(path,shop);
  assert.equal(res.status,200,path);
  return res.text();
}
test("standalone help matches its structured questions and the sitemap lists public pages",async()=>{
  const body=await page("/faqs");
  const faq=JSON.parse(body.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.equal(faq["@type"],"FAQPage");
  assert.equal(faq.mainEntity.length,topics.flatMap(t=>t[2]).length);
  for(const {name,acceptedAnswer} of faq.mainEntity){
    assert.ok(body.includes("<summary>"+name+"</summary>"));
    assert.ok(body.includes("<p>"+acceptedAnswer.text+"</p>"));
  }
  assert.doesNotMatch(body,/noindex|type="module"/);
  assert.equal((await request("/faq")).headers.get("location"),origin+"/faqs");
  const map=await page("/sitemap-1.xml");
  for(const path of ["/faqs","/get-quote","/market"])assert.ok(map.includes("<loc>"+origin+path+"</loc>"));
  assert.doesNotMatch(map,/\?view=|\?pn=/);
});
test("public pages have one footer, quotes, contacts and help links",async()=>{
  for(const path of ["/","/part/T~0000001","/vehicles","/brands","/categories","/get-quote","/blogs","/news","/market","/sell","/privacy","/faqs","/?view=requests"]){
    const body=await page(path);
    assert.equal(body.split("<footer").length,2,path);
    const footer=body.split("<footer")[1];
    for(const href of ["/faqs","/get-quote","/vehicles","/categories","/privacy","/?view=requests","/brands"])
      assert.ok(footer.includes('href="'+href+'"'),path+" → "+href);
    assert.match(footer,/mailto:/);
    assert.match(footer,/tel:/);
    assert.doesNotMatch(body,/PRIVATE/);
  }
});
test("direct searches stay private, escape query text and only forward shop filters",async()=>{
  let params;
  const body=await page("/?view=search&q=%3Cimg%3E&op=state&token=PRIVATE",{fetch(t){
    params=new URL(t).searchParams;return shop.fetch(t);
  }});
  assert.deepEqual(Object.fromEntries(params),{q:"<img>"});
  assert.match(body,/<title>Search results for “&lt;img&gt;”/);
  assert.match(body,/noindex,follow/);
  assert.match(body,/href="\/part\/T~0000001"/);
  assert.doesNotMatch(body,/PRIVATE|<img>/);
  assert.equal((await request("/?view=search&page=-1")).status,400);
  assert.equal((await request("/search?q=MAT000001ABC")).headers.get("location"),origin+"/?q=MAT000001ABC&view=search");
  assert.equal((await request("/?view=search&q=MAT000001ABC")).headers.get("location"),origin+"/brands/tata-motors/trucks?q=MAT000001");
});
test("quote link keeps model, category, variant and exact part with leading zeros",async()=>{
  const body=await page("/brands/tata-motors/trucks/demo/controls?vc=DEMO01&q=0000001");
  const path=body.match(/href="(\/get-quote\?[^"]+)"/)[1].replaceAll("&amp;","&");
  const params=Object.fromEntries(new URL(path,origin).searchParams);
  assert.deepEqual(quoteContext(params),{note:"Tata Example · Controls · VC DEMO01",pn:"0000001"});
  assert.match(await page(path),/noindex,follow/);
  assert.doesNotMatch(await page("/get-quote"),/noindex/);
  assert.match(body,/How do I buy parts for Tata Example/);
});
test("only purchasable stock receives buy messaging",()=>{
  const stocked={...product,stock:1,sale:40};
  assert.equal(saleReady(stocked),true);
  assert.equal(saleReady(stocked,2),false);
  assert.match(pricingCopy(stocked).title,/^Buy /);
  for(const p of [product,{...product,mrp:50,stock:1},{...stocked,stock:0}]){
    assert.equal(saleReady(p),false);
    assert.match(pricingCopy(p).title,/^Get a quote/);
  }
});
