import { names, cats, fmt } from "./common.js";

const models = { 2523: "Tata 2523", 2518: "Tata LPK 2518 TC BS III", "2528C": "BharatBenz 2528C" };
export const vehicleLabel = (key) => Object.hasOwn(models, key) ? models[key] : key;
export const groups = {
  brands: ["Brands", "Spare parts by brand", "Choose the brand printed on the box or part. Use its part number to find the matching catalogue entry and check prices."],
  categories: ["Categories", "Spare parts by category", "Start with the system you’re repairing. Narrow the list by brand or vehicle, then compare the numbers on your old and replacement parts."],
  vehicles: ["Vehicle models", "Spare parts by vehicle model", "Choose a vehicle from the model catalogues. Check the variant and chassis number before ordering a replacement."],
};
const tips = [
  "Check the filter type, thread size and sealing diameter against your existing filter.",
  "Check the axle, brake system and lining or pad dimensions against the old part.",
  "Check the clutch diameter, hub spline count and gearbox variant before ordering.",
  "Match the engine code and emission standard to your vehicle’s build specification.",
  "Confirm the axle position, load rating and mounting points on the vehicle.",
  "Compare voltage, connector type and pin count with the unit being replaced.",
  "Match the air system part number, port markings and pressure rating.",
  "Check the engine variant, hose connections and mounting positions.",
  "Match the cabin style, mounting holes and left or right side of the vehicle.",
  "Check the axle identification plate and steering assembly number.",
  "Compare thread pitch, length and seal dimensions with the original hardware.",
  "Use the complete number on the old part, including any letters after the digits.",
];
const slug = (value) => String(value).normalize("NFKD").toLowerCase()
  .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const code = (value) => Array.from(String(value), c => c.codePointAt(0).toString(36)).join("-");
export const pagePath = (base, page) => page ? base + "/page/" + (page + 1) : base;
export const categoryPath = (cat) => cats[cat] ? "/categories/" + slug(cats[cat]) : "";
export function directory(group, { list = [], counts = {}, vehicles = [] } = {}) {
  if (group === "categories")
    return cats.map((name, cat) => ({ name, path: categoryPath(cat), filter: { cat } }));
  const brand = group === "brands";
  const rows = brand
    ? list.map(({ b }) => [b, counts[b]])
    : vehicles;
  const used = new Set();
  return rows.filter(([, n]) => n > 0).map(([key, n]) => {
    const name = brand ? names(key) : vehicleLabel(key);
    const part = !brand && key === "2518" ? "tata-2518" : slug(name);
    return { name, key, n, part };
  }).sort((a, b) => a.name.localeCompare(b.name, "en") || a.key.localeCompare(b.key, "en"))
    .map(({ name, key, n, part }) => {
      let segment = part || "id-" + code(key);
      while (used.has(segment)) segment += "--" + code(key);
      used.add(segment);
      return { name, n, path: "/" + group + "/" + segment, filter: brand ? { brand: key } : { vehicle: key } };
    });
}
export function describe(group, entry, page = 0) {
  if (!entry) return { heading: groups[group][1], desc: groups[group][2] };
  const { name, n, filter } = entry;
  const category = group === "categories";
  const heading = (category ? name + " for trucks and buses" : name + " spare parts")
    + (page ? " · Page " + (page + 1) : "");
  const desc = category ? tips[filter.cat] : group === "brands"
    ? "Browse " + fmt(n) + " " + name + " catalogue entries. Match the part number, check reference prices where listed and request availability for your state."
    : "Explore " + fmt(n) + " entries for " + name + ". Match the exact part number and confirm the chassis and variant with the parts desk.";
  return { heading, desc };
}
