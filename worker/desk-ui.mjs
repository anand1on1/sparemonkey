export const deskUI=String.raw`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Reference library and alerts · SpareBucket</title>
<style>
*{box-sizing:border-box}body{background:#f5f7fc;color:#162443;font:16px/1.55 system-ui;margin:auto;max-width:1100px;padding:3%}
h1,h2,p{margin:0 0 12px}h2{letter-spacing:-.03em}a{color:#4841b5}header,.row{display:flex;gap:12px;flex-wrap:wrap;align-items:center}header{justify-content:space-between;margin-bottom:30px}
section{background:white;border:1px solid #e2e6f2;border-radius:18px;padding:clamp(16px,3vw,32px);margin-bottom:22px}
input,button,select{font:inherit;max-width:100%;border:1px solid #ccd5e2;border-radius:10px;padding:11px 13px;min-width:0}
input,select{flex:auto}button{background:#5045c9;color:white;font-weight:600;cursor:pointer;border:none}
button:disabled{opacity:.6;cursor:default}output,small{display:block;color:#4f627c}output{margin:12px 0;color:#06604b;font-weight:600}
article{display:grid;grid-template-columns:1fr 1fr auto;align-items:center;gap:12px;padding:18px 0;border-top:1px solid #e1e6f3;overflow-wrap:anywhere}
article small{grid-column:1/-1}article button{background:#e9edff;color:#4135ad;font-size:.9rem}
details{margin-block:20px}summary{cursor:pointer;font-weight:650}p{color:#495973}
@media(max-width:650px){article{grid-template-columns:1fr 1fr}article button{grid-column:1/-1}}
#approve{scroll-margin:16px;background:linear-gradient(110deg,#fff 55%,#f0edff)}
#approve .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:16px 0}
.stats div{background:white;border:1px solid #e2e6f2;border-radius:12px;padding:14px}
.stats strong{display:block;font-size:1.34rem;font-variant-numeric:tabular-nums}
#undo,#cancelBulk{background:white;color:#4841b5;border-color:#dddaf5}
#publishNotice{color:#454f69}
#bulkProgress{width:100%;accent-color:#5045c9}
dialog{padding:26px;border:0;border-radius:18px;color:inherit;width:min(90%,510px);box-shadow:0 25px 90px #15203b42}
dialog::backdrop{background:#16244378}
.tag{border-radius:9px;padding:8px 11px;font-size:.86rem;font-weight:650;background:#e6f7f3;color:#086553}
.tag.warn{background:#fff5d6;color:#74531b}
</style></head><body>
<header><a href="/shop">← Shop admin</a><a href="#alerts">Email alerts</a></header>
<h1>Private reference library</h1><p>Check manufacturer numbers against the cited pages, then publish comparisons to search and product pages. Prices and stock stay unchanged.</p>
<section id="approve" aria-labelledby="publishTitle">
<h2 id="publishTitle">Shop comparisons</h2>
<p>Publish both part numbers and brand names so buyers can search in either direction. Source files, page notes and supplier information remain private.</p>
<div class="stats" id="stats"></div>
<p id="publishNotice">Approval covers all saved packs and pending reference entries, regardless of search filters. Explicit rejections are preserved. Flagged pairs keep a visible warning. Approval does not certify fit or change prices, stock or orders.</p>
<div class="row"><button id="approveAll" disabled>Approve all comparisons</button>
<button id="undo" hidden>Undo last approval</button></div>
<progress id="bulkProgress" hidden></progress>
<output id="bulkMessage" role="status">Checking approval status…</output>
<dialog id="confirmDialog" aria-labelledby="confirmTitle">
<h2 id="confirmTitle">Approve all comparisons?</h2><p id="confirmCopy"></p>
<div class="row"><button id="confirmBulk">Approve and publish</button><button id="cancelBulk">Cancel</button></div>
</dialog></section>
<section><h2>Comparison documents</h2>
<div class="row"><select id="sets" aria-label="Saved pack"></select><button id="load" disabled>Open references</button></div>
<details id="add"><summary>Add a prepared comparison pack</summary>
<p>Choose a SpareBucket comparison file (.json.gz). For Excel and CSV files use Cross-references in the import centre.</p>
<div class="row"><input aria-label="Comparison file" id="file" type="file" accept=".gz"><button id="save" disabled>Save privately</button></div></details>
<output id="msg" role="status"></output>
<div id="search" hidden><div class="row"><input id="term" type="search" placeholder="Brand or part number on either side" aria-label="Find references">
<select id="source" aria-label="Filter by source"></select></div><output id="count"></output><div id="hits"></div>
<button id="more">Show more</button></div></section>
<section id="alerts"><h2>Enquiry and purchase alerts</h2>
<p>Each new website request queues an email with its reference and a private admin link. Customer contact details stay inside the shop.</p>
<output id="mailinfo"></output>
<div id="settings" hidden><p>Verify the destination and the sender in Cloudflare first. Activation sends one test email and starts delivery of queued alerts.</p>
<div class="row"><input id="address" type="email" required aria-label="Verified recipient" placeholder="Verified recipient"><button id="test">Send test and activate</button></div></div></section>
<script>
const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString("en-IN");
let pack,bytes,limit=30,timer,cache,packs=[];
const api=async (op,data,id)=>{
 const url="/shop/api/store"+(data?"":"?"+new URLSearchParams({op,...(id?{id}:{})}));
 const response=await fetch(url,{cache:"no-store",redirect:"error",method:data?"POST":"GET",
   headers:{"Content-Type":"application/json","X-SpareBucket-Write":"1"},body:data?JSON.stringify({op,data}):undefined});
 const r=await response.json();
 if(!response.ok)throw Error(r.error||"Reload and check the current status.");
 return r;
};
const msg=s=>$("msg").textContent=s;
function settings(d){
 $("mailinfo").textContent=(d.recipient?"Active · "+d.recipient:d.bound?"Waiting for activation":"Mail service not connected")+" · "+d.pending+" queued";
 $("settings").hidden=!d.bound||!!d.recipient;
}
function list(rows){
 packs=rows;
 $("sets").replaceChildren(...rows.map(r=>new Option(r.name+" · "+fmt(r.n)+" pairs",r.id)));
 const total=rows.reduce((n,r)=>n+r.n,0);
 if(rows.length>1&&total<=350000){
  const all=new Option("All saved packs · "+fmt(total)+" pairs","all");
  $("sets").prepend(all);all.selected=true;
 }
 if(!rows.length)$("sets").add(new Option("No comparison packs yet",""));
 $("load").disabled=!rows.length;
 $("add").open=!rows.length;
}
function node(tag,s){const e=document.createElement(tag);e.textContent=s;return e}
let summaryState,livePacks=new Set(),publishing=false,undoAction=false;
const bulkMessage=s=>$("bulkMessage").textContent=s;
function summary(x){
 summaryState=x;livePacks=new Set(x.liveIds);
 const n=x.added+x.pending;
 $("stats").replaceChildren();
 for(const [label,num] of [["Library pairs approved",x.live],["Queue approvals",x.approved],["Awaiting approval",n],["Rejected in queue",x.rejected]]){
  const box=node("div","");box.append(node("strong",fmt(num)),node("small",label));$("stats").append(box)
 }
 $("approveAll").disabled=!n||publishing;
 $("undo").hidden=!x.undo;
 $("undo").disabled=publishing;
 bulkMessage((n?fmt(x.added)+" saved pairs and "+fmt(x.pending)+" pending queue entries are ready.":"No new comparisons to approve.")+
   (x.flagged?" "+fmt(x.flagged)+" published pairs carry a source warning.":""));
 if(pack&&$("search").hidden===false)render();
}
async function refreshSummary(){
 try{summary(await api("deskSummary"))}
 catch(e){bulkMessage("Reload to check publication status.");$("approveAll").disabled=true;$("undo").disabled=true}
}
function confirmAction(undo){
 if(!summaryState||publishing)return;
 undoAction=undo;
 const x=summaryState;
 $("confirmTitle").textContent=undo?"Undo last approval?":"Approve all comparisons?";
 $("confirmCopy").textContent=undo?
 "Return the last "+fmt(x.undoCount)+" entries to their previous publication state. Private documents stay saved.":
 "Publish "+fmt(x.added)+" saved pairs and "+fmt(x.pending)+" pending queue entries on SpareBucket. This includes flagged pairs with a warning. Buyers must still check fit. Rejected pairs remain excluded.";
 $("confirmBulk").textContent=undo?"Undo publication":"Approve and publish";
 $("confirmDialog").showModal()
}
$("approveAll").onclick=()=>confirmAction(false);
$("undo").onclick=()=>confirmAction(true);
$("cancelBulk").onclick=()=>$("confirmDialog").close();
$("confirmBulk").onclick=async()=>{
 if(publishing)return;
 const x=summaryState,undo=undoAction;
 publishing=true;$("confirmDialog").close();
 $("approveAll").disabled=$("undo").disabled=true;
 const bar=$("bulkProgress");bar.hidden=false;bar.max=x.ids.length+1;bar.value=0;
 let result;
 try{
  if(!undo)for(const [i,id] of x.ids.entries()){
   bulkMessage("Indexing saved pack "+(i+1)+" of "+x.ids.length+". Keep this tab open.");
   await api("deskIndex",{id});bar.value=i+1
  }
  bulkMessage(undo?"Restoring previous approvals…":"Publishing number comparisons…");
  result=await api(undo?"deskUndo":"deskApprove",{revision:x.revision,ids:x.ids,pending:x.pending,undo:x.undo});
  bar.value=bar.max;
 }catch(e){
  publishing=false;await refreshSummary();
  bulkMessage("Check the current counts. "+e.message);
 }finally{publishing=false;bar.hidden=true}
 if(result){
  summary(result);
  bulkMessage((undo?"Restored previous approval status. ":"Approved "+fmt(x.added)+" library pairs and "+fmt(x.pending)+" queue entries. ")+
   fmt(result.flagged)+" published pairs carry a source warning.");
 }
};
function evidence(r){
 return r[4].map(([i,p])=>pack.docs[i]+" · PDF p. "+p).join(" / ")+(r[5]?" · "+r[5]:"");
}
async function queue(button,r){
 button.disabled=true;
 try{
   const file=pack.docs[r[4][0][0]],note=evidence(r).slice(0,120);
   const v=(await api("version")).v;
   const response=await fetch("/shop/api/store",{method:"POST",redirect:"error",headers:{"Content-Type":"application/json","X-SpareBucket-Write":"1"},
     body:JSON.stringify({op:"references",version:v,data:{kind:"refs",file,rows:[[r[2],r[1],r[3],r[4].length,note,r[0]]]}})});
   const result=await response.json();
   if(!response.ok)throw Error(result.error||"Check the review queue.");
   button.textContent="In review";await refreshSummary();msg("Saved to the review queue for an independent fit check.");
 }catch(e){msg(e.message);button.disabled=false}
}
const norm=s=>s.toUpperCase().replace(/[^A-Z0-9]/g,"");
function render(){
 const terms=$("term").value.trim().split(/\s+/).map(norm).filter(Boolean),source=$("source").value;
 $("hits").replaceChildren();let matches=0;
 for(let i=0;i<pack.pairs.length;i++){
  const r=pack.pairs[i];
  if(source&&!r[4].some(x=>x[0]===+source))continue;
  if(!terms.every(t=>cache[i].includes(t)))continue;
  if(++matches>limit)continue;
  const article=node("article","");
  const a=node("div",r[0]),b=node("div",r[2]);a.append(node("div",""),node("strong",r[1]));b.append(node("div",""),node("strong",r[3]));
  const btn=node("button","Send to review");
  btn.disabled=!!r[6];if(r[6])btn.textContent="Check source first";
  btn.onclick=()=>queue(btn,r);
  const published=livePacks.has(r[7]);
  const tag=node("span",r[6]?"Approved · Check source":"Approved for comparison");
  tag.className="tag"+(r[6]?" warn":"");
  article.append(a,b,published?tag:btn,node("small",evidence(r)));$("hits").append(article);
 }
 $("count").textContent=fmt(matches)+(matches===1?" match":" matches");$("more").hidden=matches<=limit;
}
$("more").onclick=()=>{limit+=30;render()};
$("term").oninput=$("source").onchange=()=>{clearTimeout(timer);limit=30;timer=setTimeout(render,160)};
const safe=(s,n)=>typeof s==="string"&&s.length>0&&s.length<=n;
async function decode(blob){
 if(blob.size>6300000)throw Error("Choose a pack smaller than 6.3 MB.");
 const reader=blob.stream().pipeThrough(new DecompressionStream("gzip")).getReader();
 let size=0,chunks=[];
 for(;;){const {done,value}=await reader.read();if(done)break;
 if((size+=value.length)>48000000){await reader.cancel();throw Error("Split this file before opening it.")}chunks.push(value)}
 const p=JSON.parse(await new Blob(chunks).text());
 if(p.version!==1||!safe(p.name,100)||!Array.isArray(p.docs)||!p.docs.every(s=>safe(s,180))||
 !Array.isArray(p.pairs)||!p.pairs.length||p.pairs.length>350000||!p.pairs.every(r=>Array.isArray(r)&&r.length===7&&
 safe(r[0],50)&&safe(r[1],80)&&safe(r[2],50)&&safe(r[3],80)&&Array.isArray(r[4])&&r[4].length&&
 r[4].every(([i,n])=>Number.isInteger(i)&&p.docs[i]&&Number.isInteger(n)&&n>0)&&typeof r[5]==="string"&&typeof r[6]==="boolean"))throw Error("Invalid comparison data.");
 return p;
}
function display(p){
 pack=p;limit=30;$("term").value="";
 cache=p.pairs.map(r=>r.slice(0,4).map(norm).join(" "));
 $("source").replaceChildren(new Option("All documents",""),...p.docs.map((s,i)=>new Option(s,String(i))));
 $("search").hidden=false;render();return fmt(pack.pairs.length)+" pairs · "+pack.docs.length+" sources";
}
function reset(){bytes=null;pack=null;cache=null;clearTimeout(timer);$("search").hidden=true;$("save").disabled=true}
$("file").onchange=async()=>{
 reset();const f=$("file").files[0];if(!f)return;msg("Checking references…");
 try{const summary=display(await decode(f));bytes=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(",")[1]);r.onerror=reject;r.readAsDataURL(f)});
 $("save").disabled=false;msg("Preview · "+summary)}catch(e){msg(e.message)}
};
$("save").onclick=async()=>{
 $("save").disabled=true;msg("Saving…");
 try{
 const saved=await api("deskStore",{n:pack.pairs.length,name:pack.name,data:bytes});
 list(saved.list);$("sets").value=saved.id;
 const reloaded=await api("deskPack",null,saved.id);
 if(reloaded.data!==bytes)throw Error("Reload to verify this pack.");
 msg("Saved and verified in Cloudflare · "+fmt(pack.pairs.length)+" pairs. No public listings changed.");
 for(const row of pack.pairs)row[7]=saved.id;
 bytes=null;await refreshSummary();
 }catch(e){msg(e.message);$("save").disabled=false}
};
$("load").onclick=async()=>{
 reset();msg("Loading private library…");
 const selected=$("sets").value;
 const chosen=packs.filter(r=>selected==="all"||r.id===selected);
 $("load").disabled=$("sets").disabled=$("file").disabled=true;
 try{
  const merged={docs:[],pairs:[]};
  for(const item of chosen){
   const r=await api("deskPack",null,item.id);
   const p=await decode(new Blob([Uint8Array.from(atob(r.data),s=>s.charCodeAt(0))]));
   if(p.pairs.length!==item.n||merged.pairs.length+p.pairs.length>350000)throw Error("Check the pack or open it separately.");
   const offset=merged.docs.length;
   for(const doc of p.docs)merged.docs.push(doc);
   for(const row of p.pairs){
    if(offset)for(const ref of row[4])ref[0]+=offset;
    row[7]=item.id;merged.pairs.push(row);
   }
  }
  msg("Private library · "+display(merged))
 }catch(e){msg(e.message)}
 finally{$("load").disabled=$("sets").disabled=$("file").disabled=false}
};
$("test").onclick=async()=>{
 if(!$("address").reportValidity())return;
 $("test").disabled=true;
 try{settings(await api("deskMail",{to:$("address").value}))}
 catch(e){$("mailinfo").textContent=e.message;$("test").disabled=false}
};
refreshSummary();
api("deskStatus").then(r=>{list(r.list);settings(r.alerts)}).catch(()=>msg("Check your admin session and reload."));
</script></body></html>`;
