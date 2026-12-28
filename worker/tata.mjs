// Protected imports contain only public catalogue facts. Part numbers are strings.
const assert = (ok, error = "Invalid Tata catalogue.") => {
  if (!ok) throw Object.assign(new Error(error), {status:400});
};
const valid = (v,n=160) => typeof v==="string" && v.length>0 && v.length<=n &&
  !/[<>\u0000-\u001f]|https?:|@/i.test(v);
const index = (n,a) => Number.isInteger(n) && n>=0 && n<a.length;
const compact = s => s.toUpperCase().replace(/[^A-Z0-9]/g,"");
const about = (a,b) => a.localeCompare(b, "en", {numeric:true});
const root = "/brands/tata-motors/lcv";
function validate(data) {
  const {version,models,groups,sections,parts}=data;
  assert(version===1 && [models,groups,sections,parts].every(a=>Array.isArray(a)&&a.length));
  assert(models.length<=150 && groups.length<=60 && sections.length<=12000 && parts.length<=35000);
  for(const rows of [models,groups]) {
    const seen=new Set();
    for(const row of rows) {
      assert(Array.isArray(row)&&row.length===3);
      const [name,tag,slug]=row;
      assert(valid(name,90) && (rows===models ? valid(tag) : Number.isInteger(tag)&&tag>=0&&tag<=11));
      assert(valid(slug,90)&&/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)&&!seen.has(slug));
      seen.add(slug);
    }
  }
  for(const r of sections) {
    assert(Array.isArray(r)&&r.length===7);
    const [m,g,title,year,page,code,chassis]=r;
    assert(index(m,models)&&index(g,groups)&&valid(title)&&Number.isInteger(year)&&year>=1950&&year<=2100);
    assert(Number.isInteger(page)&&page>=1&&page<10000&&valid(code,42)&&typeof chassis==="string"&&/^[0-9,]{0,140}$/.test(chassis));
  }
  let last="";
  for(const row of parts) {
    assert(Array.isArray(row)&&row.length===3);
    const [pn,name,refs]=row;
    assert(typeof pn==="string"&&/^[A-Z0-9]{7,16}$/.test(pn)&&/\d/.test(pn)&&pn>last && valid(name));
    assert(Array.isArray(refs)&&refs.length&&refs.length<=160&&refs.every(r=>index(r,sections)));
    last=pn;
  }
}
export function publish(shop,data) {
  assert(shop.admin,"Admin required.");
  assert(!shop.store.one("SELECT k FROM tata_lcv WHERE k='release'"),"This collection is already published.");
  const packed=JSON.stringify(data);
  assert(new TextEncoder().encode(packed).length<1500000,"Split the catalogue before importing.");
  validate(data);
  // Sorted IDs need a single pass across relevant base blocks. Do this only at import.
  const added=[];
  for(const [pn] of data.parts) {
    const id="T~"+pn;
    if(!shop.basePart(id)) added.push(id);
    if(shop.cache.size>12) shop.cache.clear();
  }
  const release={version:1,parts:data.parts.length,models:data.models.length,
    added:added.filter(id=>!shop.overrides.has(id)).length,
    hidden:data.parts.filter(([pn])=>shop.overrides.get("T~"+pn)?.hidden).length};
  for(const [k,v] of [["data",packed],["new",JSON.stringify(added)],["release",JSON.stringify(release)]])
    shop.sql.exec("INSERT INTO tata_lcv(k,v) VALUES(?,?)",k,v);
  shop.sql.exec("UPDATE shop SET revision=revision+1 WHERE id=1");
  return release;
}
export function loadTata(store) {
  const read=k=>JSON.parse(store.one("SELECT v FROM tata_lcv WHERE k=?",k)?.v || "null");
  const stats=read("release");
  if(!stats) return null;
  return new TataManual(read("data"),read("new"),stats);
}
export class TataManual {
  constructor(data,added,stats) {
    this.stats=stats;
    this.added=new Set(added);
    this.byId=new Map();
    this.models=data.models.map(([name,tag,slug])=>({name,tag,slug,groups:new Map(),ids:new Set()}));
    this.groups=data.groups;
    this.sections=data.sections;
    for(const [pn,name,refs] of data.parts) {
      const id="T~"+pn;
      const models=new Set(),cats=new Set();
      for(const ref of refs) {
        const [m,g]=data.sections[ref], model=this.models[m];
        model.ids.add(id);
        if(!model.groups.has(g))model.groups.set(g,new Map());
        const rows=model.groups.get(g);
        if(!rows.has(id))rows.set(id,[]);
        rows.get(id).push(ref);
        models.add(model.name);
        cats.add(this.groups[g][0]);
      }
      const cat=this.groups[data.sections[refs[0]][1]][1];
      const vehicle=models.size===1?[...models][0]:"";
      this.byId.set(id,{id,pn,name,cat,vehicle,refs,
        key:compact([pn,name,...models,...cats].join(" "))});
    }
  }
  fallback(id) {
    const row=this.byId.get(id);
    if(!row||!this.added.has(id))return null;
    const {pn,name,cat,vehicle}=row;
    return {id,b:"T",pn,name,cat,vehicle,mrp:0,cost:0};
  }
  details(id) {
    const row=this.byId.get(id);
    if(!row)return;
    const seen=new Set(), list=[];
    for(const n of row.refs) {
      const [m,g,title,year,page,code,chassis]=this.sections[n];
      const model=this.models[m],group=this.groups[g];
      const key=[m,g,title,chassis].join("/");
      if(seen.has(key))continue;
      seen.add(key);
      list.push([model.name,group[0],root+"/"+model.slug+"/"+group[2],title,year,page,code,chassis]);
    }
    return {name:row.name,list};
  }
  *matches(terms,cat,overrides) {
    for(const row of this.byId.values()) {
      if(overrides.has(row.id)||(cat!==""&&row.cat!==+cat))continue;
      if(terms.length ? terms.every(t=>row.key.includes(t)) : this.added.has(row.id))yield row.id;
    }
  }
  visible(overrides) {
    return [...this.added].filter(id=>!overrides.has(id));
  }
  // Only public facts from visible catalogue entries. No extra storage reads per model.
  modelIndex(overrides) {
    const rows=[];
    for(const model of this.models) {
      let n=0;
      for(const id of model.ids) if(!overrides.get(id)?.hidden) n++;
      if(n) rows.push([model.name,model.slug,n]);
    }
    return rows;
  }
  modelPage(selected,visible) {
    const editions=new Set(), tables=new Set(), samples=[], seen=new Set();
    const cards=[];
    for(const [i,rows] of selected.groups) {
      const [name,photo,slug]=this.groups[i];
      let count=0, example, score=-1;
      const topics=new Set();
      for(const [id,refs] of rows) {
        if(!visible(id)) continue;
        count++;
        for(const ref of refs) {
          const [,,title,year,,code]=this.sections[ref];
          editions.add(year);
          tables.add(year+"/"+code);
          if(title.toLowerCase()!==name.toLowerCase())topics.add(title);
        }
        // Prefer descriptive part names to generic fasteners. These are examples, not sales rankings.
        if(seen.has(id))continue;
        const part=this.byId.get(id);
        const weight=Number(part.name.length>=10 && part.name.length<=60)
          + 2*Number(!/\b(bolt|screw|nut|washer|pin|clip|rivet)\b/i.test(part.name))
          + 2*Number(/\b(assembly|kit|filter|pump|valve|lamp|cover|plate|cylinder|motor)\b/i.test(part.name));
        if(weight>score) {
          score=weight;
          example=[part.pn,part.name,name,this.sections[refs[0]][2]];
        }
      }
      if(!count)continue;
      cards.push([name,[...topics].slice(0,2).join(" · "),slug,count,photo]);
      if(example) {
        samples.push(example);
        seen.add("T~"+example[0]);
      }
    }
    const series=selected.name.match(/\b\d{3,4}\b/)?.[0];
    const related=series ? this.models.filter(a=>a!==selected &&
      a.name.match(/\b\d{3,4}\b/)?.[0]===series && [...a.ids].some(visible))
      .map(a=>[a.name,a.slug]) : [];
    return {cards:cards.sort((a,b)=>about(a[0],b[0])),
      profile:{years:[...editions].sort((a,b)=>a-b),tables:tables.size,
        samples:samples.slice(0,6),related}};
  }
  browse({model,category,q,page,view},overrides) {
    const visible=id=>!overrides.get(id)?.hidden;
    const count=ids=>{let n=0;for(const k of ids)if(visible(k))n++;return n;};
    const all=this.models, groups=this.groups;
    if(model==null&&category==null&&q==null&&page==null) {
      const paths=[root];
      for(const a of all) {
        if(!count(a.ids))continue;
        const base=root+"/"+a.slug;
        paths.push(base);
        for(const [g,rows] of a.groups)if(count(rows.keys()))paths.push(base+"/"+groups[g][2]);
      }
      return {paths,ids:this.visible(overrides)};
    }
    const selected=model?all.find(a=>a.slug===model):null;
    const g=category?groups.findIndex(r=>r[2]===category):-1;
    if((model&&!selected)||(category&&(!selected?.groups.has(g))))return null;
    const terms=String(q||"").trim().slice(0,90).split(/\s+/).map(compact).filter(Boolean);
    const start=Number(page||1);
    if(!Number.isInteger(start)||start<1)return null;
    const result={model:selected?.name,tag:selected?.tag,category:groups[g]?.[0],cards:[],page:start};
    const showAll=selected && !category && view==="parts";
    if(!category&&!terms.length&&!showAll) {
      if(start!==1)return null;
      if(!selected) {
        result.total=count(this.byId.keys());
        result.cards=all.map(a=>[a.name,a.tag,a.slug,count(a.ids)]);
      } else {
        result.total=count(selected.ids);
        Object.assign(result,this.modelPage(selected,visible));
      }
      result.cards=result.cards.filter(c=>c[3]);
      return result.cards.length?result:null;
    }
    const search=selected ? (category?selected.groups.get(g).keys():selected.ids) : this.byId.keys();
    const found=[];
    for(const id of search) {
      const p=this.byId.get(id);
      if(!visible(id))continue;
      const refs=category?selected.groups.get(g).get(id):p.refs.filter(n=>!selected||all[this.sections[n][0]]===selected);
      // A shared part can have different assemblies on different models.
      if(terms.length) {
        const key=selected ? compact([p.pn,p.name,selected.name].join(" ")) : p.key;
        if(!terms.every(t=>key.includes(t)||refs.some(n=>{
          const [,group,title]=this.sections[n];
          return compact(groups[group][0]+" "+title).includes(t);
        })))continue;
      }
      found.push([p,refs]);
    }
    const size=48, offset=(start-1)*size;
    if(offset>=found.length&&(offset||!terms.length))return null;
    if(category)found.sort((a,b)=>a[1][0]-b[1][0]);
    result.total=found.length;result.pages=Math.ceil(found.length/size);
    result.rows=found.slice(offset,offset+size).map(([p,refs])=>{
      const titles=[...new Set(refs.map(n=>{
        const [m,,section]=this.sections[n];
        return (selected?"":all[m].name+" · ")+section;
      }))];
      return [p.pn,p.name,titles.slice(0,3).join(" / ")+(titles.length>3?" +"+(titles.length-3):"")];
    });
    return result;
  }
}
