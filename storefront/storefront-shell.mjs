import {office, questions, quotePath, topics, searchLead} from "./src/buyer.js";
import {names, productTitle, url, cats} from "./src/common.js";

export const escape = s => String(s).replaceAll("&","&amp;").replaceAll("<","&lt;")
  .replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const a = (href,label) => '<a href="'+escape(href)+'">'+escape(label)+'</a>';
const logo = '<svg aria-hidden="true" viewBox="0 0 46 41" width="34" fill="currentColor"><path d="M15 3h30l-6.5 8H17l-4 5h22l6 7-13 15H0l6.5-8H26l4-5H9l-6-7z"/></svg>Spare<span>Bucket</span>';
const top = `<div class="sbVendorNav"><div class="wrap"><span>Truck, bus &amp; tractor parts</span>
<a href="/faqs">FAQs</a><a href="/market">Used &amp; scrap parts</a><a href="/sell">Sell parts ↗</a></div></div>
<header class="catalogueMast"><div class="wrap">
<a class="catalogueMark" href="/" aria-label="SpareBucket">${logo}</a>
<nav aria-label="Shop"><a href="/categories">Categories</a><a href="/brands">Brands</a><a href="/vehicles">Vehicle models</a></nav>
<div class="mastTools"><a href="/?view=search">Search all parts</a><a href="/?view=requests">My enquiries</a>
<a class="deskAction" href="/get-quote">Get a quote</a></div></div></header>`;
const footer = () => `<footer class="sb6Footer" aria-label="SpareBucket footer"><div class="sb6Wrap">
<div class="sb6Head"><div><a class="sb6Logo" href="/" aria-label="SpareBucket">${logo}</a>
<p>Truck and bus spares for workshops, fleet owners and parts dealers.</p></div>
<a class="sb6Top" href="#catalogue-start">Back to top ↑</a></div>
<div class="sb6Cols">
<section><h3>Buy spare parts</h3><a href="/?view=search">All spare parts</a><a href="/brands">Shop by brand</a>
<a href="/categories">Shop by category</a><a href="/vehicles">Shop by vehicle</a>
<a href="/market?kind=Used">Used spare parts</a><a href="/market?kind=Surplus">Surplus stock</a>
<a href="/market?kind=Scrap">Scrap parts</a><a href="/sell">Seller centre</a></section>
<section><h3>Workshop &amp; support</h3><a href="/get-quote">Get a quote</a><a href="/?view=requests">Track enquiries</a>
<a href="/?view=saved">Saved parts</a><a href="/?panel=cart">View cart</a><a href="/?panel=workshop">Workshop job cards</a>
<a href="/?panel=garage">My garage</a><a href="/faqs">Help &amp; FAQs</a></section>
<section><h3>Explore</h3><a href="/brands/tata-motors/trucks">Tata truck catalogue</a><a href="/brands/tata-motors/lcv">Tata LCV catalogue</a>
<a href="/blogs">Workshop guides</a><a href="/news">News</a><a href="https://urbanfleettech.com/">About UrbanFleet ↗</a>
<a href="https://carbounty.com/">CarBounty ↗</a></section>
<section class="sb6Contact"><h3>UrbanFleet office</h3><strong>${office.company}</strong>
<address>${office.address}</address>
<a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(office.address)}">View on map ↗</a>
<a href="tel:${office.phone.replaceAll(" ","")}">${office.phone}</a><a href="mailto:${office.email}">${office.email}</a></section></div>
<div class="sb6Bottom"><div><span>© ${new Date().getFullYear()} SpareBucket</span><span>CIN ${office.cin}</span></div>
<div><a href="/privacy">Privacy</a><a href="/?panel=credits">Photo credits</a></div></div>
<p class="sb6Fine">Category photos are illustrative. Confirm the part number, vehicle fit and final price before ordering.</p></div></footer>`;

const details = list => '<div class="answerList">'+list.map(([q,answer])=>
  '<details><summary>'+escape(q)+'</summary><p>'+escape(answer)+'</p></details>').join("")+'</div>';

function help(guide) {
  const quote = guide.kind==="quote";
  const title=guide.kind==="model"&&guide.name ? "Buying parts for "+guide.name : "Frequently asked questions";
  return '<section class="buyerHelp wrap" aria-label="Frequently asked questions"><div><h2>'+escape(title)+
    '</h2><a class="allAnswers" href="/faqs">View all FAQs →</a></div>'+details(questions(guide))+
    '<div class="partsDesk"><div><h3>'+(quote?"Need help with your list?":"Can’t find the right part?")+
    '</h3><p>'+(quote?"Call the parts desk with your vehicle details.":"Send a part number or a list and get a price for your delivery state.")+
    '</p></div><a class="deskAction" href="'+(quote?'tel:'+office.phone.replaceAll(" ",""):escape(quotePath(guide.quote)))+'">'+
    (quote?office.phone:"Get a quote")+'</a></div></section>';
}
export function shell(body,guide) {
  return '<div id="catalogue-start">'+top+'<div class="wrap catalogueStart">'+body+'</div>'+
    (guide?help(guide):"")+footer()+'</div>';
}

export function faqPage() {
  return `<main class="helpCentre"><nav class="crumb" aria-label="Breadcrumb"><a href="/">Home</a> › FAQs</nav>
    <div class="helpHero"><div><span class="smallHeading">SpareBucket help centre</span><h1>Frequently asked questions</h1>
    <p>Check a part number, get a quote or follow an order.</p></div><a class="deskAction" href="/get-quote">Get a quote</a></div>
    <div class="topicLayout"><aside><nav aria-label="FAQ topics">${topics.map(([id,name])=>a("#"+id,name)).join("")}</nav>
    <a class="allAnswers" href="/?view=requests">My enquiries →</a></aside><div>
    ${topics.map(([id,title,items])=>'<section id="'+id+'"><h2>'+title+'</h2>'+details(items)+'</section>').join("")}
    </div></div><section class="partsDesk"><div><h2>Still have a question?</h2>
    <p>Email <a href="mailto:${office.email}">${office.email}</a> with your part or enquiry number.</p></div>
    <a class="deskAction" href="tel:${office.phone.replaceAll(" ","")}">Call ${office.phone}</a></section></main>`;
}

export function searchPage(filters, result) {
  const {q="",cat="",brand="",vehicle="",page=0}=filters;
  const heading=q?'Results for “'+q+'”':(brand?names(brand)+" parts":cats[cat]||vehicle||"All spare parts");
  const pages = delta => "/?"+new URLSearchParams({view:"search",...filters,page:Number(page)+delta});
  return '<main><nav class="crumb" aria-label="Breadcrumb"><a href="/">Home</a> › Search</nav><h1>'+escape(heading)+
    '</h1><form class="nativeSearch" action="/" role="search"><input type="hidden" name="view" value="search">'+
    '<input name="q" type="search" aria-label="Search all spare parts" maxlength="90" placeholder="Part number or name" value="'+escape(q)+'">'+
    '<button class="deskAction">Search</button></form><p>'+escape(searchLead)+'</p>'+
    (result.comparisons?.length ? '<section class="numberPairs"><h2>Part number comparisons</h2>'+
    '<p>Confirm fit against the original part and chassis before ordering.</p><ul>'+
    result.comparisons.map(r=>'<li>'+a("/?"+new URLSearchParams({view:"search",q:r.pn,scope:"brand"}),
      names(r.from)+" "+r.number+" ↔ "+names(r.b)+" "+r.pn+(r.check?" · Extra check needed":""))+'</li>').join("")+'</ul></section>' : "")+
    (result.list.length ? '<div class="catalogueGrid">' +result.list.map(p=>a(url(p),names(p.b)+" · "+p.pn+" · "+productTitle(p))).join("")+'</div>'+
    '<nav class="paging" aria-label="Search results">'+(+page?a(pages(-1),"Previous"):"")+
    (result.more?a(pages(1),"Next"):"")+'</nav>' : '<h2>'+(result.comparisons?.length?'No direct listing':'No matching parts')+'</h2><p>Check the number or '+a("/get-quote","get a quote from the parts desk")+'.</p>')+'</main>';
}

export function basicPage(heading,desc,link="/get-quote",action="Get a quote") {
  return '<main><h1>'+escape(heading)+'</h1><p>'+escape(desc)+'</p><p>'+a(link,action)+'</p></main>';
}
