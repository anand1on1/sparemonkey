export const cats = [
  "Filters",
  "Brakes",
  "Clutch & transmission",
  "Engine",
  "Suspension",
  "Electrical",
  "Air systems",
  "Cooling",
  "Body & cabin",
  "Axles & steering",
  "Hardware & seals",
  "Other parts",
];
export const makes = {
  T: "Tata Motors",
  B: "BharatBenz",
  S: "Setco LIPE",
  F: "FG",
  W: "WABCO",
};
export const names = (b) => (Object.hasOwn(makes, b) ? makes[b] : b);
export const fmt = (n) => Number(n).toLocaleString("en-IN");
export const money = (n) =>
  n > 0
    ? "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })
    : "On request";
export const tidy = (x) =>
  String(x ?? "")
    .replace(/\s+/g, " ")
    .trim();
export const norm = (x) =>
  tidy(x)
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "");
export const label = (x) =>
  tidy(x)
    .toLowerCase()
    .replace(/\b\w/g, (v) => v.toUpperCase())
    .replace(
      /\b(bs\d|\d+v|rh|lh|ass[y]|abs|std|hd|led|oem|hcv|lcv|tc)\b/gi,
      (v) => v.toUpperCase(),
    );
export const url = (p) =>
  (location.pathname.startsWith("/sb-store/") ? "/sb-store" : "") +
  "/part/" +
  encodeURIComponent(
    (typeof p === "string" ? p : p.id)
      .replaceAll("!", "!!")
      .replaceAll("/", "!s"),
  );
export const defaults = {
  region: "",
  brands: [],
  discounts: [],
  vendors: [],
  rules: [],
  offers: {},
  tickets: [],
  garage: [],
  saved: [],
  cart: [],
  imports: [],
  custom: {},
  decisions: {},
  tier: "Retail",
  profile: {},
  minMargin: 8,
};
export const until = (d) => Date.parse(d + "T23:59:59+05:30");
export const valid = (d) => until(d) > Date.now();
export const date = (ms) =>
  new Date(ms).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
export const price = (p, rule, trade = false) => {
  let base = rule.basis === "MRP" ? p.mrp : p.cost;
  let cost =
    rule.basis === "Net"
      ? +rule.net
      : Math.round(base * (100 - rule.discount)) / 100;
  let sell = netPrice(p.mrp, trade ? rule.trade : rule.retail);
  let landed = +(cost + Number(rule.freight || 0)).toFixed(2);
  return {
    cost,
    landed,
    sell,
    margin: sell ? ((sell - landed) * 100) / sell : 0,
  };
};
export const regions = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];
export const covers = (r, region) =>
  !r.states?.length || r.states.includes(region);
export const territory = (r) =>
  r.states?.length ? r.states.join(", ") : "All India";
export const offersFor = (db, id) => [db.offers[id] || []].flat();
export const pic = (p) =>
  /BRACKET|MOUNTING PLATE/i.test(p.name)
    ? 10
    : /ALTERNATOR/i.test(p.name) && !/BRACKET|PULLEY|REGULATOR/i.test(p.name)
      ? 5
      : /COMPRESSOR/i.test(p.name)
        ? 6
        : /SHOCK ABSORBER/i.test(p.name)
          ? 4
          : /STOP LIGHT SWITCH|BRAKE SWITCH|LIGHT SWITCH/i.test(p.name)
            ? 12
            : /BEARING|BOLT|WASHER|SCREW/i.test(p.name)
              ? 10
              : (p.cat ?? 11);
export function brandCode(b) {
  const n = norm(b);
  return (
    Object.keys(makes).find((k) => norm(makes[k]) === n) ||
    { TATA: "T", SETCO: "S", BENZ: "B" }[n] ||
    tidy(b)
  );
}
export function productTitle(p) {
  let raw = tidy(p.name);
  if (!p.vehicle) return label(raw);
  raw =
    raw
      .replace(/^(?:(?:LU|ZB)\s+)+/i, "")
      .replace(/\s*\(\s*SUPPLIER\b[^)]*\)/gi, "")
      .replace(/\bCOMPL\b/gi, "Complete")
      .trim() || p.name;
  const rev = raw.match(
    /^(BRACKET|COVER|HOUSING|PULLEY|BEARING|BELT|GASKET|MOUNTING|SEAL|FILTER|SWITCH|VALVE),\s*([^,()]{3,45})$/i,
  );
  if (rev) raw = rev[2] + " " + rev[1];
  const title = label(raw)
    .replace(
      /\b(NCB\d+|\d+A|DIN|ECU|LED|ABS|BSIII|HCV|LCV|BSIV|BSVI)\b/gi,
      (w) => w.toUpperCase(),
    )
    .replace(/\bMm\b/g, "mm");
  const make = names(p.b),
    target = norm(p.vehicle).startsWith(norm(make))
      ? p.vehicle
      : make + " " + p.vehicle;
  if (norm(title).includes(norm(target))) return title;
  return title + " for " + target;
}

// A percentage-only MRP agreement has the same margin at every reference MRP.
export function enquiryRate(db, b) {
  let best = 0;
  for (const r of db.rules) {
    if (
      !r.advertise ||
      r.b !== b ||
      r.basis !== "MRP" ||
      r.freight ||
      !covers(r, db.region) ||
      !valid(r.expires)
    )
      continue;
    const off = db.tier === "Trade" ? r.trade : r.retail;
    if (off > best && ((r.discount - off) * 100) / (100 - off) >= db.minMargin)
      best = off;
  }
  return best;
}

export const todayIndia = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);
export const discountStatus = (d, day = todayIndia()) =>
  !d.vendorIds.length
    ? "Draft"
    : !d.active
      ? "Paused"
      : d.expires && d.expires < day
        ? "Expired"
        : d.starts && d.starts > day
          ? "Scheduled"
          : "Active";
export const vendorNames = (db, d) =>
  d?.vendorIds
    .map((id) => db.vendors.find((v) => v.id === id)?.name)
    .filter(Boolean) || [];
export function brandDiscount(db, b, region = db.region) {
  const day = todayIndia();
  let best;
  for (const d of db.discounts || []) {
    if (d.b !== b || !covers(d, region) || discountStatus(d, day) !== "Active")
      continue;
    if (
      !best ||
      d.off > best.off ||
      (d.off === best.off && d.states.length && !best.states.length)
    )
      best = d;
  }
  return best;
}
export function netPrice(mrp, pct) {
  return (
    Math.round(
      (Math.round(mrp * 100) * (10000 - Math.round(pct * 100))) / 10000,
    ) / 100
  );
}
// Retain keys for earlier Tata-only imports.
export function refKey(r) {
  return (r[5] && r[5] !== "T" ? r[5] + "|" : "") + r.slice(0, 3).join("|");
}
