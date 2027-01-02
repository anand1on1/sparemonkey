import {orderLink} from "./src/order-link.js";
import {escape} from "./storefront-shell.mjs";
import {quotePath,browseGuide} from "./src/buyer.js";
export {escape};
import { names, productTitle, url, cats, money, fmt, pic } from "./src/common.js";
import { categoryPath, directory, groups, describe, pagePath } from "./src/browse.js";

const origin = "https://sparebucket.in";
export const schema = data => '<script type="application/ld+json">' +
  JSON.stringify({ "@context": "https://schema.org", ...data }).replaceAll("<", "\\u003c") + "</script>";
const a = (path, label) => '<a href="' + escape(path) + '">' + escape(label) + "</a>";
const home = ["Home", "/"];
const frame = body => body;
const crumbs = path => ({
  html: '<nav class="crumb" aria-label="Breadcrumb">' + path.map(([name, href], i) =>
    i === path.length - 1 ? escape(name) : a(href, name)).join(" › ") + "</nav>",
  rich: schema({ "@type": "BreadcrumbList", itemListElement: path.map(([name, href], i) =>
    ({ "@type": "ListItem", name, position: i + 1, item: origin + href })) }),
});
const grid = entries => '<div class="catalogueGrid">' +
  entries.map(({path, name, n}) => a(path, name + (n ? " · " + fmt(n) : ""))).join("") + "</div>";
export function homePage(title, desc) {
  return frame("<h1>" + escape(title) + "</h1><p>" + escape(desc) +
    "</p><h2>Shop by category</h2>" + grid(directory("categories")) + "<p>" +
    a("/blogs", "Workshop guides") + " · " + a("/news", "Spare parts news") + "</p>");
}
export function sitemapPaths(info) {
  return Object.keys(groups).flatMap(group => {
    const items = directory(group, info);
    return items.length ? ["/" + group, ...items.map(x => x.path)] : [];
  });
}
export async function browsePage(path, read) {
  const m = /^\/(brands|categories|vehicles)(?:\/([a-z0-9-]+)(?:\/page\/([1-9]\d{0,4}))?)?$/.exec(path);
  if (!m) return null;
  const [, group, slug, number] = m, page = Number(number || 1) - 1;
  if (page > 50000) return null;
  const info = group === "categories" ? {} : await read({ op:"brands" });
  const rows = directory(group, info);
  // Use the same model URLs in both directories. The LCV sitemap already contains them.
  if (group === "vehicles" && !slug && info.tataModels) {
    for (const [model, key, n] of info.tataModels)
      rows.push({name:"Tata " + model, path:lcvRoot + "/" + key, n, filter:{model:key}});
  }
  if(group==="vehicles"&&!slug&&info.tataTrucks){
    for(const [model,key,n] of info.tataTrucks)
      rows.push({name:"Tata "+model,path:truckRoot+"/"+key,n,filter:{model:key}});
  }
  const hub = "/" + group;
  const entry = slug ? rows.find(x => x.path === hub + "/" + slug) : null;
  if (!rows.length || (slug && !entry)) return null;
  const { heading, desc } = describe(group, entry, page);
  const trail = [home, [groups[group][0], hub]];
  let picks, paging = "", initial;
  if (entry) {
    trail.push([entry.name, entry.path]);
    if (page) trail.push(["Page " + (page + 1), path]);
    const filter = { ...entry.filter, page };
    if (filter.vehicle) filter.fit = "listed";
    const result = await read(filter);
    if (!result.list.length) return null;
    picks = result.list.map(p => ({ path: url(p), name:
      [names(p.b), p.pn, productTitle(p)].join(" · ") }));
    paging = '<nav class="paging" aria-label="Catalogue pages">' +
      (page ? a(pagePath(entry.path, page - 1), "Previous") : "") +
      "<span>Page " + (page + 1) + "</span>" +
      (result.more ? a(pagePath(entry.path, page + 1), "Next") : "") + "</nav>";
    initial = { path, group, entry, page, result };
  } else {
    picks = rows;
    initial = { path, group, rows };
  }
  const {html, rich} = crumbs(trail);
  return {
    guide: browseGuide(group,entry,desc),
    title: heading + " | SpareBucket", desc: (page ? "Page " + (page + 1) + ". " : "") + desc + (group==="categories"&&entry?" Get a quote for "+entry.name.toLowerCase()+" by part number.":""),
    initial,
    body: frame(html + "<h1>" + escape(heading) + "</h1><p>" + escape(desc) + "</p>" +
      (info.tataTrucks && (!slug || entry?.filter.brand === "T") ?
        '<a class="tataLink" href="/brands/tata-motors/trucks">Tata trucks · Find parts by model or MAT chassis prefix →</a>' : "") +
      (info.tataLCV && (!slug || entry?.filter.brand === "T") ?
        '<a class="tataLink" href="/brands/tata-motors/lcv">Tata Motors LCV · Browse by model and category →</a>' : "") +
      grid(picks) + paging),
    rich: rich + schema({
      "@type": "CollectionPage", name: heading, url: origin + path, description: desc,
      mainEntity: { "@type": "ItemList", itemListElement: picks.map((p, i) =>
        ({ "@type": "ListItem", position: i + 1, name: p.name, url: origin + p.path })) },
    }),
  };
}

export function partPage(p, info) {
  const category = categoryPath(p.cat);
  const name = productTitle(p);
  const brand = directory("brands", info).find(e => e.filter.brand === p.b);
  const vehicles = directory("vehicles", info)
    .filter(e => (p.models || [p.vehicle]).includes(e.filter.vehicle));
  const trail = [home];
  if (p.manual) {
    const [model,group,path] = p.manual.list[0];
    trail.push(["Tata Motors","/brands/tata-motors"],["LCV",lcvRoot],
      [model,path.slice(0,path.lastIndexOf("/"))],[group,path]);
  } else if (p.truckFit) {
    const [model,group,link]=p.truckFit.list[0],path=link.split("?")[0];
    trail.push(["Tata Motors","/brands/tata-motors"],["Trucks",truckRoot],
      [model,path.slice(0,path.lastIndexOf("/"))],[group,path]);
  } else if (category) trail.push(["Categories", "/categories"], [cats[p.cat], category]);
  trail.push([p.pn, url(p)]);
  const {html, rich} = crumbs(trail);
  const sale = p.sale > 0 && p.stock > 0;
  const price = sale ? money(p.sale)
    : p.mrp ? "Reference MRP " + money(p.mrp)
    : p.listPrice ? "Catalogue price " + money(p.listPrice) + (p.priceHigh ? " – " + money(p.priceHigh) : "")
    : "Price on enquiry";
  const field = (label, value) => "<div><dt>" + label + "</dt><dd>" + value + "</dd></div>";
  const specs = field("Part number", "<b>" + escape(p.pn) + "</b>") +
    field("Brand", brand ? a(brand.path, brand.name) : escape(names(p.b))) +
    (category ? field("Category", a(category, cats[p.cat])) : "") +
    (vehicles.length ? field("Listed for", vehicles.map(v => a(v.path, v.name)).join(", ")) : "") +
    (p.moq > 0 ? field("Minimum quantity", escape(p.moq)) : "") +
    (p.links?.length ? field("Part number comparisons", p.links.map(r =>
      a("/?"+new URLSearchParams({view:"search",q:r.pn,scope:"brand"}),names(r.b)+" "+r.pn)+
      (r.check?" · Extra check needed":"")).join(", ")+". Confirm fit against the original part and chassis before ordering.") : "");
  const i = pic(p);
  const image = Number.isInteger(i) && i >= 0 && i <= 12
    ? '<figure><img width="300" height="240" src="/sb-store/part-' + i +
      '.webp" alt="Representative category photo"><figcaption>Category photo · Check the part number</figcaption></figure>'
    : "";
  const edition = !sale && p.edition && (p.mrp || p.listPrice) ? " · " + p.edition : "";
  const guide = category ? describe("categories", directory("categories")[p.cat]).desc : "";
  return {
    rich, guide:{kind:"part",part:p,quote:{pn:p.pn}}, initial: { path: url(p), item: p },
    body: frame(html + '<main class="publicPart">' + image + '<div><h1>' +
      escape(name) + '</h1><dl>' + specs + '</dl>' +
      (p.truckFit ? "<p>"+escape(p.truckFit.description)+"</p><details class=truckRefs open><summary>Truck catalogue references</summary><div>" +
        p.truckFit.list.map(([model,group,path])=>a(path,model+" · "+group)).join("")+"</div></details>" : "") +
      (p.manual ? "<p>" + escape(p.manual.description) + "</p><h2>Catalogue references</h2>" +
        p.manual.list.map(([model,group,path,section,year,page,table,chassis]) =>
          '<div class="tataRef">' + a(path,model + " · " + group) + '<span>' + escape(section) +
          '</span><small>' + escape([year + " edition","Table " + table,"PDF p. " + page,
            chassis ? "Chassis " + chassis : ""].filter(Boolean).join(" · ")) + "</small></div>").join("") : "") +
      (p.catalogueDetail ? "<p>" + escape(p.catalogueDetail) + "</p>" : "") +
      '<p><strong>' + escape(price + edition) + "</strong></p>" +
      '<a class="deskAction" href="'+escape(quotePath({pn:p.pn}))+'">Get a quote</a>'+
      '<a class="waOrder" target="_blank" rel="noopener noreferrer nofollow" href="'+escape(orderLink(p))+'">Order on WhatsApp</a>'+
      '<h2>Before ordering</h2><p>' + escape(guide) +
      ' Confirm the part number, vehicle variant and current price with the parts desk.</p></div></main>'),
  };
}

const lcvRoot = "/brands/tata-motors/lcv";
const truckRoot = "/brands/tata-motors/trucks";
const vcField = data => data.vc ? '<input type="hidden" name="vc" value="'+escape(data.vc)+'">' : "";
const vcLink = (data,sep="?") => data.vc ? sep+"vc="+encodeURIComponent(data.vc) : "";
function variants(data,base,q="",view=""){
  if(!data.variants?.length)return "";
  const entries=data.variants.map(([code,label])=>[code,label.split(" · ")[0],label.split(" · ").slice(1).join(" · ")]);
  const selected=entries.find(([v])=>v===data.vc);
  return '<section class="truckSelector"><h2>Match your chassis</h2>' +
    '<p>Use MAT and the next six digits on your chassis plate. VC is the vehicle configuration code.</p>' +
    '<form action="'+escape(base)+'" method="get"><select name="vc" aria-label="Chassis prefix and vehicle configuration">' +
    '<option value="">All configurations ('+entries.length+')</option>'+
    entries.map(([code,c,label])=>'<option value="'+escape(code)+'"'+(data.vc===code?' selected':'')+'>'+
      escape(c+" · "+code+" · "+label)+'</option>').join("")+'</select>'+
    (q?'<input type="hidden" name="q" value="'+escape(q)+'">':view==="parts"?'<input type="hidden" name="view" value="parts">':"")+
    '<button>Show parts</button></form>'+
    (selected?'<p><b>'+escape(selected[1])+'</b> · '+escape(selected[2])+' · '+a(base,"Clear configuration")+'</p>':
      '<div>'+entries.map(([code,c])=>a(base+"?vc="+encodeURIComponent(code),
        entries.some(([v,prefix])=>prefix===c&&v!==code)?c+" · "+code:c)).join("")+'</div>')+'</section>';
}
export async function lcvPage(path, query, read, view = "", vc="") {
  const trucks=path===truckRoot||path.startsWith(truckRoot+"/");
  const root=trucks?truckRoot:lcvRoot;
  const label=trucks?"Trucks":"LCV";
  if(trucks&&vc&&!/^[A-Z0-9]{5,24}$/.test(vc))return null;
  const m = /^\/brands\/tata-motors\/(?:lcv|trucks)(?:\/(?!page\/)([a-z0-9-]+)(?:\/([a-z0-9-]+))?)?(?:\/page\/([1-9]\d{0,4}))?$/.exec(path);
  if (!m) return null;
  const [, model="", category="", number="1"] = m;
  const compact=query.toUpperCase().replace(/[^A-Z0-9]/g,"");
  const q = trucks && /^MAT[0-9]{6}/.test(compact) ? compact.slice(0,9) : query.trim().slice(0,90);
  const fullList = model && !category && !q && view === "parts";
  const data = await read({op:trucks?"tataTrucks":"tataLCV",...(trucks&&vc?{vc}:{}),model,category,page:Number(number),q,
    ...(fullList ? {view:"parts"} : {})});
  if (!data) return null;
  const trail = [home,["Tata Motors","/brands/tata-motors"],[label,root]];
  let base = root;
  if (model) trail.push([data.model, base += "/" + model]);
  if (category) trail.push([data.category, base += "/" + category]);
  if (fullList) trail.push(["All part numbers",base+"?view=parts"]);
  else if (q) trail.push(["Search results",path+"?q="+encodeURIComponent(q)]);
  if (data.page > 1) trail.push(["Page " + data.page,path]);
  const {html,rich} = crumbs(trail);
  const guide={kind:"model",name:model?"Tata "+data.model:"",truck:trucks,
    quote:{model:model?"Tata "+data.model:"",category:data.category||"",vc:data.vc||"",
      pn:q&&data.rows?.some(([pn])=>pn===q.toUpperCase())?q.toUpperCase():""}};
  if (model && !category && data.profile && !fullList && !q)
    return modelPage(data,base,html,rich,root,label,guide);
  const count = fmt(data.total) + (data.total === 1 ? " part number" : " part numbers");
  const heading = (model ? "Tata " + data.model + (category ? " · " + data.category : " spare parts")
    : "Tata Motors "+(trucks?"truck":label)+" parts catalogue") + (data.page > 1 ? " · Page " + data.page : "");
  const hint = trucks ? (!model ? "Search by model, part number or chassis prefix (MAT followed by six digits)." :
    data.tag+". Match the chassis prefix and vehicle configuration before ordering.") : !model ? "Choose a model to browse its parts. This collection includes related truck and bus variants."
    : data.tag + ((category || fullList || q) ? ". Check the assembly dates and chassis code before ordering." : ". Choose a category to see part numbers.");
  const shopTitle = "Buy "+(model ? "Tata "+data.model+(category?" "+data.category+" parts":" spare parts")
    : "Tata Motors "+(trucks?"truck":label)+" spare parts") + (data.page>1?" · Page "+data.page:"");
  const desc = shopTitle + ". Browse " + count + " and get a quote by part number. " + hint;
  const picks = [];
  const cards = data.cards.map(([name,detail,slug,n,photo,config,term]) => {
    const href = base + "/" + slug + (config?"?vc="+encodeURIComponent(config):term?"?q="+encodeURIComponent(term):vcLink(data));
    picks.push([name,href]);
    return '<a href="' + escape(href) + '">' +
      (Number.isInteger(photo) ? '<img loading="lazy" alt="" width="62" height="62" src="/sb-store/part-' + photo + '.webp">' : "") +
      '<span><strong>' + escape(name) + '</strong>' + (detail ? '<small>' + escape(detail) + '</small>' : "") +
      '<em>' + (config?"View this configuration":term?"See matching parts":fmt(n)+(n===1?" part":" parts")) + ' →</em></span></a>';
  }).join("");
  const lines = (data.rows || []).map(([pn,name,section,extra]) => {
    const href = url("T~" + pn);
    picks.push([pn + " · " + name,href]);
    return '<a href="' + escape(href) + '"><b>' + escape(pn) + '</b><span>' +
      escape(name) + '<small>' + escape(section) + '</small></span><i aria-hidden="true">→</i></a>' +
      (Array.isArray(extra)?'<details class="truckMore"><summary>'+extra.length+' more references</summary>'+
       extra.map(x=>'<p>'+escape(x)+'</p>').join("")+'</details>':extra?
       '<div class="truckMore">'+a(base+"?q="+encodeURIComponent(pn)+vcLink(data,"&"),"See all "+(extra+1)+" references →")+'</div>':"");
  }).join("");
  const link = n => base + (n > 1 ? "/page/" + n : "") +
    (q ? "?q=" + encodeURIComponent(q) : fullList ? "?view=parts" : "") + vcLink(data,q||fullList?"&":"?");
  const paging = data.pages > 1 ? '<nav class="paging" aria-label="Catalogue pages">' +
    (data.page > 1 ? a(link(data.page-1),"← Previous") : "") +
    '<span>Page ' + data.page + ' of ' + data.pages + '</span>' +
    (data.page < data.pages ? a(link(data.page+1),"Next →") : "") + '</nav>' : "";
  const form = '<form method="get" action="' + escape(base) + '" role="search">' + vcField(data) +
    '<input type="search" name="q" maxlength="90" aria-label="Search these parts" placeholder="' + (trucks&&!model?"Model, MAT prefix or part number":"Part number, name or assembly") + '" value="' +
    escape(q) + '"><button type="submit">Search</button></form>';
  const intro = '<div class="lcvLead"><h1>' + escape(heading) + '</h1><p>' + escape(hint) + '</p>' + form +
    '<div class="catalogueOffer">'+a(quotePath(guide.quote),"Get a quote →")+
    '<span>Open a part number to check prices and availability.</span></div></div>';
  const sub = q ? "Results for “" + q + "”" : fullList ? "All part numbers" :
    category ? "Parts by assembly" : model ? "Categories" : "Models";
  const body = frame(html + '<main class="lcv">' + intro + variants(data,base,q,view) + '<div class="lcvSummary"><h2>' + escape(sub) +
    '</h2><span>' + (trucks&&!model&&q ? data.cards.length+" matches" : count) + '</span>' + (q ? a(base+vcLink(data),"Clear search") : fullList ? a(base+vcLink(data),"Browse categories") : "") + '</div>' +
    (cards ? '<div class="catalogueGrid">' + cards + '</div>' : lines ? '<div class="lcvParts">' + lines + '</div>'
      : (trucks&&data.vc?'<p>No matching parts for this configuration. Clear the configuration to check other variants.</p>':
         '<p>Try a shorter name or check the complete number on your part.</p>')) + paging +
    '<p>' + (base === root ? a("/brands/tata-motors","All Tata Motors parts") : a(root,"Browse all models")) + '</p></main>');
  return {body,desc,guide,title:shopTitle+" | SpareBucket",rich:rich + schema({
    "@type":"CollectionPage", name:heading, url:origin + path, description:desc,
    mainEntity:{"@type":"ItemList",itemListElement:picks.map(([name,href],i) => ({
      "@type":"ListItem",position:i+1,name,url:origin + href,
    }))},
  })};
}

// A single permanent destination for each model, linked by the vehicle and LCV directories.
function modelPage(data, base, breadcrumb, breadcrumbSchema,root,label,guide) {
  const {model,tag,total,cards,profile} = data;
  const {years,tables,samples,related} = profile;
  const name = "Tata " + model;
  const heading = name + " spare parts";
  const count = fmt(total) + (total === 1 ? " part number" : " part numbers");
  const categories = cards.length + (cards.length === 1 ? " category" : " categories");
  const desc = "Buy " + name + " spare parts online. Find " + count + " across " + categories +
    ". Get a quote by part number or assembly.";
  const yearLabel = years.length > 1 ? "Catalogue editions" : "Catalogue edition";
  const allParts = base + "?view=parts"+vcLink(data,"&");
  const items = [];
  const tiles = cards.map(([category,topics,slug,n,photo]) => {
    const href = base + "/" + slug + vcLink(data);
    items.push({"@type":"ListItem",position:items.length+1,name:category,url:origin + href});
    const image = Number.isInteger(photo) && photo>=0 && photo<=12
      ? '<img loading="lazy" alt="" width="68" height="68" src="/sb-store/part-' + photo + '.webp">' : "";
    return '<a href="' + escape(href) + '">' + image +
      '<span><strong>' + escape(category) + '</strong>' +
      (topics ? '<small>' + escape(topics) + '</small>' : "") +
      '<em>' + fmt(n) + (n===1 ? ' part' : ' parts') + ' →</em></span></a>';
  }).join("");
  const examples = samples.map(([pn,label,category,assembly]) =>
    '<a href="' + escape(url("T~" + pn)) + '"><b>' + escape(pn) + '</b><span>' +
    escape(label) + '<small>' + escape(category === assembly ? category : category + " · " + assembly) +
    '</small></span><i aria-hidden="true">→</i></a>').join("");
  const siblings = related.length
    ? '<section class="modelSiblings"><h2>Other models in this series</h2><div>' +
      related.map(([label,key]) => a(root + "/" + key,"Tata " + label)).join("") + '</div></section>'
    : "";
  const body = '<main class="lcv modelPage">' +
    '<section class="modelHead"><div class="modelIdentity">' +
    '<div class="modelMake">Tata Motors <span> / </span> Parts catalogue</div>' +
    '<h1>' + escape(heading) + '</h1><p>' + escape(tag) + '</p>' +
    '<form role="search" method="get" action="' + escape(base) + '">' + vcField(data) +
    '<input type="search" name="q" maxlength="90" required aria-label="Search parts for ' + escape(name) +
    '" placeholder="Part number, name or assembly"><button type="submit">Search</button></form>' +
    '<div class="catalogueOffer">'+a(quotePath(guide.quote),"Get a quote →")+
    '<span>Choose a category to check parts before you buy.</span></div></div>' +
    '<div class="modelFacts"><dl>' +
    '<div><dt>Part numbers</dt><dd>' + a(allParts,fmt(total) + " →") + '</dd></div>' +
    '<div><dt>Categories</dt><dd>' + a("#categories",fmt(cards.length) + " →") + '</dd></div>' +
    '<div><dt>Assembly tables</dt><dd>' + fmt(tables) + '</dd></div>' +
    '<div><dt>' + yearLabel + '</dt><dd>' + escape(years.join(", ")) + '</dd></div>' +
    '</dl>' + a(root,"Change model") + '</div></section>' + variants(data,base) +
    '<section id="categories"><div class="modelHeading"><h2>Browse by category</h2>' +
    a(allParts, "View all " + count + " →") + '</div>' +
    '<div class="catalogueGrid">' + tiles + '</div></section>' +
    (examples ? '<section><div class="modelHeading"><h2>Part numbers from this catalogue</h2>' +
    a(allParts,"See full list →") + '</div><div class="lcvParts">' + examples + '</div></section>' : "") +
    '<p class="modelNote">Match the full part number and your vehicle’s chassis code before ordering. ' +
    'A catalogue can cover more than one build date or variant.</p>' + siblings +
    '<div class="modelFoot">' + a(root,label==="LCV"?"All Tata LCV models":"All Tata truck models") + a("/vehicles","All vehicle models") +
    a("/brands/tata-motors","All Tata Motors parts") + '</div></main>';
  return {body:frame(breadcrumb + body),desc,guide,title:"Buy "+heading + " | SpareBucket",
    rich:breadcrumbSchema + schema({
      "@type":"CollectionPage",name:heading,description:desc,url:origin+base,
      isPartOf:{"@type":"CollectionPage",name:"Tata Motors "+(root===truckRoot?"truck":label)+" parts catalogue",url:origin+root},
      about:{"@type":"Vehicle",name,model,manufacturer:{"@type":"Organization",name:"Tata Motors"}},
      mainEntity:{"@type":"ItemList",numberOfItems:items.length,itemListElement:items},
    })};
}
