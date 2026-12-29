export const truckUpload = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tata Motors catalogues · SpareBucket admin</title>
<style>
body{margin:auto;max-width:680px;padding:6vw 5%;font:17px/1.6 system-ui;color:#16223b;background:#f6f8fb}
a{color:#5042c3}section{border-radius:22px;padding:5%;background:#fff;box-shadow:0 6px 35px #14243c0d}
h1{line-height:1.25}input,button{font:inherit;max-width:100%;margin-block:12px}
button{border:none;background:#5042c3;color:white;padding:12px 20px;border-radius:10px;cursor:pointer}
button:disabled{opacity:.45;cursor:default}strong{color:#006457}output{display:block;white-space:pre-line}
</style>
<a href="/shop">← Shop admin</a><h1>Tata Motors · Truck catalogues</h1>
<section><strong>Model and parts directory</strong>
<p>Choose the prepared JSON catalogue. Publication adds new part numbers and links existing ones to their assembly tables. Prices and stock are preserved.</p>
<input type="file" aria-label="Prepared Tata catalogue" accept=".json,.gz" disabled>
<output aria-live="polite">Checking the shop…</output><button disabled>Publish catalogue</button></section>
<script>
const file=document.querySelector('input'),out=document.querySelector('output'),btn=document.querySelector('button');
let version,data;
const endpoint='/shop/api/store';
const show=r=>{
  file.hidden=btn.hidden=true;
  out.textContent='Published · '+r.configs+' configurations · '+r.models+' models · '+r.parts+' part numbers · '+r.added+' new · '+(r.parts-r.added-r.hidden)+' matched · '+r.hidden+' hidden';
};
async function status(){
 const res=await fetch(endpoint+'?op=truckStatus');
 if(!res.ok)throw Error('Cannot read shop status. Reload to retry.');
 const info=await res.json();
 if(info.release)return show(info.release);
 version=info.version;file.disabled=false;out.textContent='Ready for review.';
}
file.onchange=async()=>{
 btn.disabled=true;
 try{
  const f=file.files[0];
  if(!f||f.size>60000000)throw Error();
  data=f.name.endsWith(".gz") ? await new Response(f.stream().pipeThrough(new DecompressionStream("gzip"))).json() : JSON.parse(await f.text());
  if(data.version!==1||data.books.length!==data.models.length||![data.parts,data.books,data.groups,data.models].every(a=>Array.isArray(a)&&a.length))throw Error();
  out.textContent=data.models.length+' models · '+data.groups.length+' categories · '+data.parts.length+' distinct numbers.\\n'+data.books.reduce((s,b)=>s+b.variants.length,0)+" configurations";
  btn.disabled=false;
 }catch{out.textContent='Choose a valid Tata catalogue file.'}
};
btn.onclick=async()=>{
 btn.disabled=file.disabled=true;out.textContent='Validating part numbers and comparing existing pages…';
 try {
  const post=async(op,data)=>{
    const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','X-SpareBucket-Write':'1'},body:JSON.stringify({op,version,data})});
    const r=await res.json();
    if(!res.ok)throw Error(r.error||'Check publication status by reloading.');
    return r;
  };
  const {models,groups,parts}=data,batch=crypto.randomUUID().replaceAll("-","");
  for(let i=0;i<models.length;){
    let bytes=0;
    const books=[];
    while(i<models.length&&bytes<2000000&&books.length<80){
      const book=data.books[i];
      bytes+=JSON.stringify(book).length;
      books.push([i++,book]);
    }
    await post("stageTrucks",{batch,books});
    out.textContent="Staged "+i+" of "+models.length+" models.";
  }
  show(await post("publishTrucks",{batch,models,groups,parts}));
 }catch(e){out.textContent=e.message+' Reload to check the current release.'}
};
status().catch(e=>out.textContent=e.message);
</script></html>`;
