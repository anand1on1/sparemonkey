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
  "/part/" +
  encodeURIComponent(
    (typeof p === "string" ? p : p.id)
      .replaceAll("!", "!!")
      .replaceAll("/", "!s"),
  );
export const defaults = { region: "", cart: [], saved: [], garage: [] };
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
  const models = [...new Set([p.vehicle, ...(p.models || [])].filter(Boolean))];
  if (models.length > 1 && models.length <= 3 && models.every(m => /^[A-Za-z0-9-]{1,12}$/.test(m)))
    return title + " for " + make + " " + models.join(" / ");
  return title + " for " + target;
}
