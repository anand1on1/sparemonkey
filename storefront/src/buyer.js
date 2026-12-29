// Public buying guidance shared by the native catalogue and the interactive shop.
import { names, productTitle, norm, tidy } from "./common.js";

export const office = {
  company: "urbanFleet Technology Private Limited",
  address: "Omaxe Celebration Mall, Sector 48, Sohna Road, Gurugram, Haryana, India",
  phone: "+91 79090 83806",
  email: "admin@carbounty.com",
  cin: "U82990HR2026PTC143108",
};
export const homeTitle = "Buy Truck & Bus Spare Parts Online in India | SpareBucket";
export const homeDesc = "Find truck and bus parts by number, brand or model. Get a quote for your workshop, check state discounts and buy available parts online.";
export const saleReady = (p, qty=1) => p.sale > 0 && p.stock >= qty;
export const searchTitle = (q="") => (tidy(q) ? "Search results for “"+tidy(q).slice(0,90)+"”" : "Search spare parts")+" | SpareBucket";
export const chassisPrefix = q => norm(q).match(/^MAT[0-9]{6}/)?.[0] || "";
export function pricingCopy(p) {
  const part = names(p.b)+" "+p.pn;
  const title = p.manual?.name || p.truckFit?.name || productTitle(p);
  const where = p.manual?.list[0] || p.truckFit?.list[0];
  const detail = where ? " Listed for Tata "+where[0]+" under "+where[1]+"." : "";
  const buy = saleReady(p);
  return {
    title: (buy ? "Buy "+part : "Get a quote for "+part)+" | "+title+" | SpareBucket",
    desc: part+" · "+title+"." + detail + (buy
      ? " Buy online after checking fit, quantity and freight."
      : " Get a quote and confirm fit, stock and delivery before you buy."),
  };
}
export function quotePath({model,category,vc,pn}={}) {
  const params=new URLSearchParams();
  for(const [k,v] of Object.entries({model,category,vc,pn})) if(v)params.set(k,v);
  return "/get-quote"+(params.size?"?"+params:"");
}
export function quoteContext(params) {
  const text=k=>tidy(params[k]).slice(0,90);
  const vc=/^[A-Z0-9]{5,24}$/.test(params.vc||"")?"VC "+params.vc:"";
  return {note:[text("model"),text("category"),vc].filter(Boolean).join(" · "),pn:text("pn")};
}
const number=["How do I find a spare part by number?",
  "Copy the complete number from the old part or its box, including leading zeros and any letters at the end. Search for it, then check the brand and assembly on the product page."];
const fit=["What if I don’t know the part number?",
  "Start with the vehicle model and the system you’re repairing. If more than one part looks right, send the model, variant and part description to the parts desk for a fit check."];
const mat=["How do I find Tata truck parts using a chassis number?",
  "Enter MAT and the next six digits in the Tata truck catalogue. If the prefix brings up several configurations, compare the vehicle configuration (VC) code and engine details before choosing parts."];
const price=["Is the catalogue price the amount I’ll pay?",
  "A reference MRP or an estimate is a guide. Choose your delivery state and get a quote to confirm the current price, quantity and freight. For stock you can order directly, review the total before placing the order."];
const state=["How do I get a discount for my state?",
  "Choose the delivery state in the shop header. Eligible brand discounts appear on the brand and part cards. An offer marked “on enquiry” needs confirmation from the parts desk."];
const order=["How do I buy spare parts on SpareBucket?",
  "Open a part, check the number and select the quantity. Choose Buy now when stock is available. Otherwise, choose Get a quote and send your requirement. You can review the request before sending it."];
const bulk=["Can I get one quote for several parts?",
  "Yes. Enter one part per line on the quote page, or upload an Excel, CSV, PDF or text list. Put a comma and quantity after each number. Check the list before sending. Each enquiry supports up to 100 lines."];
const track=["Where can I track my quote or order?",
  "Open My enquiries in the same browser you used to submit the request. Save your enquiry number in case you need to contact the parts desk from another device."];
const delivery=["How can I check delivery time and freight?",
  "Include your destination and required quantity in the enquiry. Ask the parts desk to confirm dispatch timing and freight for your location before accepting the quote."];
const payment=["Does requesting a quote take payment?",
  "No. Sending an enquiry asks for price and availability. For a confirmed order, the parts desk contacts you to arrange payment and dispatch."];
const seller=["How do I list parts for sale?",
  "Open Seller centre and register your business. Add the part number, condition, photos, location, quantity and price. A listing goes through review before it appears in the marketplace."];
const scrap=["How are used, surplus and scrap parts different?",
  "Used parts have been in service. Surplus is excess stock, so check its condition on the listing. Scrap is for recycling only. Choose a serviceable replacement when you need a working part."];
const listing=["What should I check on a marketplace listing?",
  "Check the photos, part number, condition, quantity and unit price. Include the vehicle variant and delivery location in your enquiry and confirm fit and freight with the seller."];
const photo=["Does the photo show the exact part?",
  "Photos marked as category photos illustrate the type of part. Compare the full part number, specifications and mounting details before you buy."];
const alternatives=["Can I use a cross-reference as a replacement?",
  "A cross-reference gives you another number to check. Compare the manufacturer, application and variant with your original part before ordering."];
export const topics=[
  ["finding","Finding the right part",[number,fit,mat,photo,alternatives]],
  ["buying","Prices and orders",[order,price,state,payment]],
  ["quotes","Quotes and delivery",[bulk,track,delivery]],
  ["marketplace","Buying and selling used parts",[scrap,listing,seller]],
];
export function questions({kind="home",name="",cat,truck=false,part}={}) {
  if(part){
    const label=names(part.b)+" "+part.pn;
    const ref=part.manual?.list?.[0] || part.truckFit?.list?.[0];
    return [["How do I check whether "+label+" fits my vehicle?",
      (ref ? "The Tata "+ref[0]+" catalogue lists this number under "+ref[1]+". " : "")+
      "Match the complete number to your old part and check the vehicle variant. Include your chassis details in the enquiry if you need help."],
      ["How do I get the current price for "+label+"?",saleReady(part)?
        "Select the quantity and review the price and freight with Buy now. If you need more than the available stock, request a quote.":
        "Select the quantity, choose Get a quote and add your delivery details. The parts desk can confirm the current price and stock."],photo,track];
  }
  if(kind==="model"||kind==="vehicles"){
    const vehicle=name||"my vehicle";
    return [["How do I buy parts for "+vehicle+"?",
      "Choose the system you’re repairing and open the part number to check the assembly. Select Buy now on available stock or get a quote for the quantity you need."],
      truck?mat:fit,["Why are there several parts for the same model?",
      "Engine, emission standard, wheelbase and build date can change the parts used. Match your configuration and the full number on the old part."],bulk];
  }
  if(kind==="brands")return [[name?"How can I buy "+name+" spare parts online?":order[0],order[1]],state,alternatives,bulk];
  if(kind==="categories")return [[name?"How do I choose the right part in "+name+"?":fit[0],
    name&&cat ? cat+" Use the number on the original part to narrow the results." : fit[1]],photo,price,bulk];
  if(kind==="search")return [number,["Why can’t I find a matching part?",
    "Clear any brand, category or vehicle filters. Check the spelling and the full part number. If the part is missing, send the number or a description to the parts desk."],state,bulk];
  if(kind==="market"||kind==="sell")return [scrap,listing,seller,track];
  if(kind==="quote")return [bulk,fit,payment,track];
  if(kind==="requests")return [track,delivery,payment];
  if(kind==="blogs"||kind==="news")return [fit,alternatives,order];
  return [order,number,mat,state,bulk,track];
}
export function browseGuide(group,entry,desc){
  return {kind:group,name:entry?.name,cat:group==="categories" && entry ? desc : ""};
}
export const searchLead="Compare part numbers and check fit before you buy. Select your delivery state to see eligible offers.";
