// Only public product fields belong in a buyer's draft. Opening it creates no order.
import {url,productTitle,names,cats,tidy} from "./common.js";
import {office} from "./buyer.js";
const root="https://sparebucket.in";
const clean = x => tidy(x).replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,"").toWellFormed();
const inr = x => "₹"+Number(x).toLocaleString("en-IN",{maximumFractionDigits:2});
export function orderLink(p,{qty=1,region="",listing=false}={}){
  qty=Number(qty);
  if(!Number.isSafeInteger(qty)||qty<1||qty>999||(listing&&qty>p.qty))return "";
  const productLink=root+(listing?"/market?id="+encodeURIComponent(p.id):url(p));
  const lines=["Hello SpareBucket, I’d like to order this "+(listing&&p.kind==="Scrap"?"scrap material for recycling.":"part."),
    clean(listing?p.title:productTitle(p)),
    "Brand: "+clean(listing?p.brand:names(p.b)),
    p.pn?"Part number: "+clean(p.pn):"Listing: "+clean(p.id),
    "Quantity: "+qty+(listing?" "+clean(p.unit):"")];
  const add=(label,value)=>{if(value)lines.push(label+": "+clean(value))};
  if(listing){
    add("Condition",p.kind);add("Model",p.model);add("Listing price",inr(p.price)+" per "+p.unit);
    add("Available",p.qty+" "+p.unit);add("Seller",p.shop);
    add("Location",[p.city,p.state].filter(Boolean).join(", "));add("Details",p.notes);
  }else{
    add("Category",cats[p.cat]);
    const models=new Set([p.vehicle,...(p.models||[]),...[...(p.manual?.list||[]),...(p.truckFit?.list||[])].map(r=>"Tata "+r[0])].filter(Boolean));
    add("Catalogue models",Array.from(models).join(", "));
    add("Details",p.catalogueDetail);
    if(p.mrp>0)add("Reference MRP",inr(p.mrp));
    if(p.listPrice>0)add("Catalogue price",inr(p.listPrice)+(p.priceHigh>p.listPrice?" – "+inr(p.priceHigh):""));
    add("Edition",p.edition);
    if(p.sale>0) {
      add("Listed unit price",inr(p.sale));
      add("Stock",p.stock+" available");add("Dispatch",p.dispatch);
      if(p.ship!=null)add("Freight",p.ship?inr(p.ship):"Included");
      if(p.stock>=qty&&p.ship!=null)add("Listed total",inr(p.sale*qty+p.ship));
    } else if(p.estimate>0)add("Estimated unit price",inr(p.estimate));
    else add("Current price","On enquiry");
    if(p.off||p.discount)add("Discount",(p.off||p.discount)+"%");
    if(p.onRequest)add("On enquiry","Up to "+p.onRequest+"% off");
    add("Minimum quantity",p.moq);
    add("Numbers to check",p.links?.slice(0,8).map(r=>names(r.b)+" "+r.pn+(r.check?" (extra check needed)":"")).join(", "));
  }
  add("Delivery state",region);
  // Keep the link and full identifiers even for very long application lists.
  const link=(l)=>"https://wa.me/"+office.phone.replace(/\D/g,"")+"?text="+encodeURIComponent(
    [...l,"Please confirm availability, fit and delivered price.",productLink].join("\n"));
  const short=lines.map((s,i)=>i>=5&&s.length>110?s.slice(0,104).toWellFormed()+"…":s);
  const full=link(lines);
  if(full.length<=3800)return full;
  const compact=link(short);
  return compact.length<=3800?compact:link(short.slice(0,5).concat("Full specifications in the product link below."));
}
