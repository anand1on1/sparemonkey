// One book per model. Only a compact part-to-model index is resident between reads.
const root="/brands/tata-motors/trucks", width=10000, block=500;
const ensure=(ok,msg="Invalid model catalogue.")=>{
  if(!ok)throw Object.assign(new Error(msg),{status:400});
};
const valid=(s,n=180)=>typeof s==="string" && s.trim() && s.length<=n && !/[<>\x00-\x1f@]|https?:/i.test(s);
const at=(i,n)=>Number.isInteger(i)&&i>=0&&i<n;
const key=s=>s.toUpperCase().replace(/[^A-Z0-9]/g,"");
const put=(shop,k,v)=>shop.sql.exec("INSERT OR REPLACE INTO tata_trucks(k,v) VALUES(?,?)",k,JSON.stringify(v));
const read=(store,k)=>JSON.parse(store.one("SELECT v FROM tata_trucks WHERE k=?",k)?.v||"null");
const open=shop=>ensure(shop.admin&&!read(shop.store,"release"),"Admin required or catalogue already published.");
// Codes fit in a single non-control UTF-16 character, for at most 400 models and 64 groups.
const encode=(m,g)=>String.fromCharCode(4096+m*64+g);
function* pairs(refs){
  for(let i=0;i<refs.length;i++){
    const n=refs.charCodeAt(i)-4096;
    yield [n>>6,n%64];
  }
}
export function stageTrucks(shop,{batch,books}){
  open(shop);
  ensure(/^[a-f0-9]{32}$/.test(batch)&&Array.isArray(books)&&books.length&&books.length<=100);
  for(const [m,book] of books){
    const {variants,sections,rows}=book;
    ensure(at(m,400)&&[variants,sections,rows].every(a=>Array.isArray(a)&&a.length>0));
    for(const r of variants)ensure(Array.isArray(r)&&r.length===4&&/^[A-Z0-9]{5,24}$/.test(r[0])&&
      /^\d{6}$/.test(r[1])&&valid(r[2],200)&&Number.isInteger(r[3])&&r[3]>=1950&&r[3]<=2100);
    for(const r of sections)ensure(Array.isArray(r)&&r.length===3&&at(r[0],64)&&valid(r[1],65)&&valid(r[2]));
    const links=[],seen=new Set();
    let last=-1;
    for(const [i,refs] of rows){
      ensure(at(i,90000)&&i>last&&Array.isArray(refs)&&refs.length>0&&refs.length%3===0);
      last=i;seen.clear();
      for(let j=0;j<refs.length;j+=3){
        ensure(at(refs[j],variants.length)&&at(refs[j+1],sections.length)&&at(refs[j+2],10000)&&refs[j+2]>0);
        seen.add(sections[refs[j+1]][0]);
      }
      for(const g of seen)links.push(i*64+g);
    }
    const str=JSON.stringify({variants,sections,rows});
    const chunks=Math.ceil(str.length/420000);
    ensure(chunks<=24&&links.length<130000);
    for(let i=0;i<chunks;i++)put(shop,"b"+m+"."+i,str.slice(i*420000,(i+1)*420000));
    put(shop,"l"+m,{batch,links,chunks,configs:variants.map(([code,c])=>[code,"MAT"+c])});
  }
  return {staged:books.length};
}
export function publishTrucks(shop,{batch,models,groups,parts}){
  open(shop);
  ensure(/^[a-f0-9]{32}$/.test(batch)&&[models,groups,parts].every(a=>Array.isArray(a)&&a.length));
  ensure(models.length<=400&&groups.length<=64&&parts.length<=90000);
  for(const rows of [models,groups]){
    const seen=new Set();
    for(const r of rows){
      ensure(Array.isArray(r)&&r.length===3&&valid(r[0],90)&&(rows===models?valid(r[1]):at(r[1],12))&&
        valid(r[2],90)&&/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r[2])&&!seen.has(r[2]));
      seen.add(r[2]);
    }
  }
  const refs=Array(parts.length).fill(""),chunks=[],chassis=[];
  let configs=0;
  for(let m=0;m<models.length;m++){
    const link=read(shop.store,"l"+m);
    ensure(link?.batch===batch,"Finish staging every model before publication.");
    chunks.push(link.chunks);
    configs+=link.configs.length;chassis.push(link.configs);
    for(const code of link.links){
      const i=code>>6,g=code%64;
      ensure(at(i,parts.length)&&at(g,groups.length));
      refs[i]+=encode(m,g);
    }
    shop.sql.exec("DELETE FROM tata_trucks WHERE k=?","l"+m);
  }
  let added=0,hidden=0,last="";
  for(let i=0;i<parts.length;i++){
    const row=parts[i];
    ensure(Array.isArray(row)&&row.length===3);
    const [pn,name,cat]=row;
    ensure(typeof pn==="string"&&/^[A-Z0-9]{7,22}$/.test(pn)&&/\d/.test(pn)&&pn>last&&valid(name)&&at(cat,12)&&refs[i]);
    last=pn;
    const id="T~"+pn;
    const fresh=!shop.manual?.byId.has(id)&&!shop.basePart(id);
    if(shop.cache.size>12)shop.cache.clear();
    if(shop.overrides.get(id)?.hidden)hidden++;
    else if(fresh&&!shop.overrides.has(id))added++;
    row.push(refs[i],fresh);
    if((i+1)%block===0||i+1===parts.length)put(shop,"p"+Math.floor(i/block),parts.slice(i-i%block,i+1));
  }
  const stats={parts:parts.length,models:models.length,groups:groups.length,configs,added,hidden};
  put(shop,"release",{models,groups,chunks,chassis,stats});
  shop.sql.exec("UPDATE shop SET revision=revision+1 WHERE id=1");
  return stats;
}
export function loadTrucks(store){
  const r=read(store,"release");
  if(!r)return null;
  const parts=[];
  for(let i=0;i<r.stats.parts;i+=block)parts.push(...read(store,"p"+i/block));
  return new Trucks(store,r,parts);
}
class Trucks{
  constructor(store,r,parts){
    Object.assign(this,{store,...r,parts});
    this.byId=new Map();
    this.keys=[];
    this.counts=this.models.map(()=>new Uint32Array(this.groups.length+1));
    for(let i=0;i<parts.length;i++){
      const [pn,name,,refs]=parts[i];
      this.byId.set("T~"+pn,i);
      this.keys.push(key(pn+" "+name));
      this.count(this.counts,refs,1);
    }
    this.modelKeys=this.models.map(([name])=>key(name));
  }
  count(counts,refs,delta){
    let prev=-1;
    for(const [m,g] of pairs(refs)){
      counts[m][g]+=delta;
      if(prev!==m)counts[m][this.groups.length]+=delta;
      prev=m;
    }
  }
  index(overrides,cache){
    if(cache.truckIndex)return cache.truckIndex;
    const counts=this.counts.map(a=>a.slice()),ids=[],paths=[root],models=[];
    for(const [id,i] of this.byId){
      if(overrides.get(id)?.hidden)this.count(counts,this.parts[i][3],-1);
      else if(this.parts[i][4]&&!overrides.has(id))ids.push(id);
    }
    counts.forEach((a,m)=>{
      const n=a[this.groups.length];
      if(!n)return;
      const [name,,slug]=this.models[m];
      models.push([name,slug,n]);
      paths.push(root+"/"+slug);
      this.groups.forEach(([, ,s],g)=>{if(a[g])paths.push(root+"/"+slug+"/"+s);});
    });
    return cache.truckIndex={ids,paths,models,maps:Math.ceil((ids.length+paths.length)/width)};
  }
  fallback(id){
    const r=this.parts[this.byId.get(id)];
    if(!r?.[4])return null;
    return {id,pn:r[0],name:r[1],cat:r[2],b:"T",vehicle:"",mrp:0,cost:0};
  }
  details(id){
    const r=this.parts[this.byId.get(id)];
    if(!r)return;
    const list=[];
    for(const [m,g] of pairs(r[3])){
      const [name,,slug]=this.models[m],[group,,category]=this.groups[g];
      list.push([name,group,root+"/"+slug+"/"+category+"?q="+r[0]]);
    }
    return {name:r[1],list};
  }
  *matches(terms,cat,overrides){
    const modelTerms=this.modelKeys.map(k=>terms.map(t=>k.includes(t)));
    const byModel=modelTerms.some(v=>v.some(Boolean));
    for(const [id,i] of this.byId){
      const r=this.parts[i];
      if((cat!==""&&+cat!==r[2])||overrides.has(id))continue;
      if(!terms.length){if(r[4])yield id;continue;}
      const k=this.keys[i];
      if(terms.every(t=>k.includes(t))){yield id;continue;}
      if(byModel)for(const [m] of pairs(r[3]))
        if(terms.every((t,j)=>modelTerms[m][j]||k.includes(t))){yield id;break;}
    }
  }
  book(m){
    if(this.current!==m){
      let str="";
      for(let i=0;i<this.chunks[m];i++)str+=read(this.store,"b"+m+"."+i);
      this.lastBook=JSON.parse(str);this.current=m;
    }
    return this.lastBook;
  }
  browse({model="",category="",page=1,q="",vc="",view="",mapPage},overrides,cache){
    const {ids,paths,models,maps}=this.index(overrides,cache);
    if(mapPage!==undefined){
      if(!at(+mapPage-1,maps))return null;
      const n=(+mapPage-1)*width;
      return {paths:paths.slice(n,n+width),ids:ids.slice(Math.max(0,n-paths.length),Math.max(0,n+width-paths.length))};
    }
    const query=key(String(q).slice(0,90)),rows=[],cards=[];
    const out={cards,rows,page:+page,pages:1};
    if(!model){
      if(+page!==1||vc||category)return null;
      const names=new Set(models.map(r=>r[1]));
      const result=new Set();
      const modelTerm=query.replace(/^TATA(MOTORS)?/,"");
      const prefix=/^MAT[0-9]{6}/.test(query)?query.slice(0,9):"";
      if(query&&!prefix)for(const [id,i] of this.byId)
        if(this.keys[i].includes(query)&&!overrides.get(id)?.hidden)
          for(const [m] of pairs(this.parts[i][3]))result.add(m);
      let m=-1;
      for(const [name,tag,slug] of this.models){
        m++;
        if(!names.has(slug))continue;
        if(query){
          const matches=this.chassis[m].filter(([code,c])=>prefix?c===prefix:code===query||c===query||c.slice(3)===query);
          if(matches.length){
            for(const [code,c] of matches)cards.push([name+" · "+c,"VC "+code,slug,null,null,code]);
            continue;
          }
          if(prefix)continue;
          if(!key(name+" "+tag).includes(modelTerm)){
            if(!result.has(m))continue;
            cards.push([name,tag,slug,null,null,null,q]);
            continue;
          }
        }
        cards.push([name,tag,slug,models.find(r=>r[1]===slug)[2]]);
      }
      return {...out,total:this.stats.parts-[...overrides].filter(([id,p])=>p.hidden&&this.byId.has(id)).length};
    }
    const m=this.models.findIndex(r=>r[2]===model),g=this.groups.findIndex(r=>r[2]===category);
    if(!models.some(r=>r[1]===model)||(category&&g<0))return null;
    const book=this.book(m),{variants,sections}=book;
    const v=variants.findIndex(r=>r[0]===vc);
    if(vc&&v<0)return null;
    out.model=this.models[m][0];out.tag=this.models[m][1];out.category=this.groups[g]?.[0];
    out.variants=variants.map(([code,chassis,label])=>[code,"MAT"+chassis+" · "+label]);out.vc=vc;
    const profile=!category&&!query&&view!=="parts";
    const sets=this.groups.map(()=>({n:0,titles:new Set()})),samples=[],tables=new Set();
    let total=0;
    const size=40,start=(+page-1)*size;
    const exact=this.byId.get("T~"+query);
    const hit=query?sections.map(([grp,code,title])=>key(this.groups[grp][0]+code+title).includes(query)):[];
    for(const [i,refs] of book.rows){
      const [pn,name]=this.parts[i];
      if(overrides.get("T~"+pn)?.hidden)continue;
      if(exact!==undefined&&i!==exact)continue;
      const match=!query||this.keys[i].includes(query);
      const found=new Set(),details=[];
      for(let j=0;j<refs.length;j+=3){
        const a=refs[j],s=refs[j+1],p=refs[j+2],[group,code,title]=sections[s];
        if((vc&&v!==a)||(category&&g!==group)||(!match&&!hit[s]&&variants[a][0]!==query&&"MAT"+variants[a][1]!==query))continue;
        if(profile){
          tables.add(s);
          const item=sets[group];
          item.titles.add(title);
          if(!found.has(group)){
            if(!item.n&&samples.length<6)samples.push([pn,name,this.groups[group][0],title]);
            item.n++;
          }
        }else if(total>=start&&total<start+size){
          details.push(title+" · Table "+code+" · VC "+variants[a][0]+" · MAT"+variants[a][1]+" · p. "+p);
        }
        found.add(group);
      }
      if(!found.size)continue;
      if(details.length){
        const more=details.length-1;
        rows.push([pn,name,details[0],more?(i===exact?details.slice(1):more):0]);
      }
      total++;
    }
    if(!total&&!q&&!vc)return null;
    if(profile){
      sets.forEach(({n,titles},g)=>{
        const [name,photo,slug]=this.groups[g];
        if(n)cards.push([name,[...titles].slice(0,2).join(" · "),slug,n,photo]);
      });
      const related=models.filter(([name,slug])=>slug!==model&&name.split(" ")[0]===out.model.split(" ")[0]).slice(0,6);
      out.profile={samples,related,tables:tables.size,years:[...new Set(variants.filter((_,i)=>!vc||v===i).map(r=>r[3]))].sort()};
    }else out.pages=Math.max(1,Math.ceil(total/size));
    if(!at(+page-1,out.pages))return null;
    return {...out,total};
  }
}
