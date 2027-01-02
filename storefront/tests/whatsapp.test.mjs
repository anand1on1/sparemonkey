import test from "node:test";
import assert from "node:assert/strict";
import {orderLink} from "../src/order-link.js";
import {url} from "../src/common.js";
const p={id:"T~0000/AB&01",b:"T",pn:"0000/AB&01",name:"Test bolt",cat:0,stock:3,sale:12.5,ship:1,vehicle:"Example",cost:"PRIVATE",vendor:"PRIVATE",customer:"PRIVATE"};
test("buyer drafts use the fixed recipient, quantity, public price and canonical encoded URL",()=>{
  const u=new URL(orderLink(p,{qty:2,region:"Test state"}));
  assert.equal(u.origin,"https://wa.me");
  assert.equal(u.pathname,"/917909083806");
  assert.equal(u.searchParams.size,1);
  const text=u.searchParams.get("text");
  for(const s of [p.pn,"Tata Motors","Quantity: 2","Listed total: ₹26","Test state","Example"])assert.ok(text.includes(s),s);
  assert.ok(text.endsWith("https://sparebucket.in"+url(p)));
  assert.ok(!text.includes("PRIVATE"));
  assert.equal(orderLink(p,{qty:0}),"");
});
test("listing links address the exact public lot and guard against unavailable quantities",()=>{
  const lot={id:"abc-1",brand:"Trial",title:"Test material",kind:"Scrap",unit:"kg",qty:4,price:10,notes:"Test only"};
  const text=new URL(orderLink(lot,{listing:true,qty:2})).searchParams.get("text");
  assert.match(text,/2 kg/);
  assert.match(text,/for recycling/);
  assert.ok(text.endsWith("https://sparebucket.in/market?id=abc-1"));
  assert.equal(orderLink(lot,{listing:true,qty:9}),"");
});
