export const fields = {
  pn: "Part number",
  name: "Description",
  brand: "Make / brand",
  model: "Model",
  section: "Assembly",
  item: "Item no.",
  qty: "Assembly qty",
  remark: "Fitment notes",
  mrp: "MRP (₹)",
  cost: "Dealer price (₹)",
  price: "Selling price (₹)",
  stock: "Stock on hand",
  supplier: "Supplier",
  date: "Effective date",
  discount: "Discount (%)",
  source: "Source page",
  issue: "Review note",
};
export const commercial = ["mrp", "price", "cost", "discount", "stock"];
export const tidy = (s) =>
  String(s ?? "")
    .trim()
    .replace(/\s+/g, " ");
export const norm = (s) =>
  tidy(s)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
const fixes = {
  MERCEDESBENZ: "MERCEDESBENZ",
  BENZ: "MERCEDESBENZ",
  TATAMOTORS: "TATA",
  LEYLAND: "ASHOKLEYLAND",
  MAHINDRAMAHINDRA: "MAHINDRA",
};
export const keyBrand = (b) => fixes[norm(b)] || norm(b);
export const ident = (b, p) =>
  keyBrand(b) + ":" + tidy(p).replace(/\s/g, "").toUpperCase();
const synonyms = {
  pn: "part number|part no|part no.|partnum|part code|material code|material no|material|material number|oem part number|oem no|oe number|product code|sku|sku code|article no|item code|spare part no|spare code|part id|p/n|Part #|parts no|item number|catalogue no|part nos|PartNumber|matnr|pn|partnum|partno",
  name: "description|part description|product description|part name|nomenclature|material description|desc|item name|item description|name|description of goods|spare name|material desc|short text|product name|parts description|item desc|item details|part desc",
  brand:
    "make|brand|manufacturer|vehicle make|brand name|make brand|company|oem|vehicle brand",
  model:
    "model|model name|model no|fitment|application|vehicle model|vehicles|vehicle|applicable models",
  section:
    "section|assembly|group|product group|category|component|product category|sub group",
  item: "item no|item|ref|reference|fig no|position|pos",
  qty: "assembly qty|fitment qty|qty per vehicle|qty per assy|qty required|assembly quantity",
  original: "",
  remark: "remarks|remark|comments|vin|fitment notes|notes|note|chassis no",
  mrp: "max retail price|maximum retail price|mrp|mrp rs|mrp in rs|mrp inr|mrp inclusive of gst|mrp incl gst|mrp incl of gst|new mrp|revised mrp|m r p|retail mrp|mrp price|list price",
  cost: "dp|dealer net|dealer price|dealer net price|net price|purchase price|buying price|buy price|cost|net rate|cost price|dlp|basic price|purchase rate|dealer cost",
  price:
    "selling price|offer price|sale price|sale rate|retail price|unit selling price|sales price|selling rate",
  stock:
    "stock|stock qty|quantity available|available qty|stock on hand|on hand|inventory quantity|inventory|stock quantity|qty in stock|available stock|balance qty|closing stock",
  supplier:
    "supplier|supplier name|vendor|distributor|dealer name|seller|seller name|vendor name",
  date: "effective date|wef|effective from|valid from|date|price date|w.e.f.",
  discount:
    "discount|discount %|discount percent|disc %|dealer discount|disc|discount percentage",
  source: "source page|pdf page",
  issue: "review note",
};
const dict = Object.fromEntries(
  Object.entries(synonyms).flatMap(([k, v]) =>
    v
      .split("|")
      .filter(Boolean)
      .map((h) => [norm(h), k]),
  ),
);
export const guess = (h) => dict[norm(h)] || "";
export const hdr = (a) => JSON.stringify(a.map(norm));
export function infer(headers, previous) {
  const seen = new Set(),
    mapping = headers.map((h) => {
      let k = guess(h);
      if (seen.has(k)) return "";
      seen.add(k);
      return k;
    });
  const saved = previous?.find(
    (b) => b.remember && hdr(b.headers) === hdr(headers),
  );
  return { mapping: saved ? saved.mapping : mapping, reused: !!saved };
}
export function kind(b) {
  const m = b.mapping;
  if (
    m.includes("stock") &&
    m.some((k) => commercial.includes(k) && k !== "stock")
  )
    return "Stock & prices";
  if (m.includes("stock")) return "Inventory";
  if (m.some((k) => commercial.includes(k))) return "Price list";
  return m.includes("name") ? "Parts catalogue" : "Unmapped file";
}
export function numberValue(v) {
  let raw = tidy(v)
    .replace(/^(₹|rs\.?|inr)\s*/i, "")
    .replace(/%$/, "")
    .trim();
  if (
    !/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d+)?$/.test(raw)
  )
    return NaN;
  return Number(raw.replaceAll(",", ""));
}
const money = (k) => ["price", "cost", "mrp"].includes(k);
const compact = (o) =>
  Object.fromEntries(
    Object.entries(o).filter(([k, v]) => v !== "" && v != null),
  );
