import { brandCode, names, norm, tidy, refKey } from "../lib/common.js";
import { numberValue } from "../lib/logic.js";
import { category } from "./model.js";

export const columns = {
  models: {
    b: "Vehicle brand",
    vehicle: "Model",
    pn: "Part number",
    name: "Part name",
    section: "Assembly",
  },
  prices: {
    b: "Brand",
    pn: "Part number",
    mrp: "MRP in ₹",
    cost: "Private purchase cost",
    name: "Part name",
  },
  refs: {
    b: "Original brand",
    pn: "Original number",
    alt: "Alternate brand",
    code: "Alternate number",
  },
};
export const guessBrand = (raw) => {
  const s = tidy(raw)
    .replace(
      /(?:part[\s.-]*(?:no\.?|number|code)|p\/?n|number|code|no\.?)$/i,
      "",
    )
    .trim();
  return /^(?:O\.?E\.?M?|original|vehicle|part|item|material|alt(?:ernat(?:ive|e))?|ref(?:erence)?|equiv(?:alent)?|competitor|cross|replacement|supplier|brand|product|spare|spare part|article|catalogue|OE part|OEM part|original part|supplier part|aftermarket|equivalent part|cross reference|item part|supplier reference|replacement part|alternate part|alt part|vehicle part|)$/i.test(
    s,
  )
    ? ""
    : s;
};
const valid = (s, n = 80) => s && s.length <= n && norm(s) && !/[|~?#]/.test(s);
export function suggest(kind, headers, keys, providers) {
  const map = {},
    extras = [];
  const resolve = (v) =>
    providers.find((b) => norm(b) === norm(v)) || names(brandCode(v));
  headers.forEach((h, i) => {
    const k = norm(h),
      alias =
        { brand: "b", model: "vehicle", price: "mrp" }[keys[i]] || keys[i];
    if (Object.hasOwn(columns[kind], alias) && map[alias] == null)
      map[alias] = i;
    if (/^OEMBRAND|^OEBRAND|^ORIGINALBRAND|^OEMMAKE/.test(k)) map.b = i;
    if (/^(ORIGINAL|OE|OEM)(PART)?(NUMBER|CODE|NO|PN)$/.test(k)) map.pn = i;
    if (
      kind === "refs" &&
      /^(ALT|ALTERNATE|ALTERNATIVE|CROSS|SUPPLIER|AFTERMARKET|REPLACEMENT|EQUIVALENT)(BRAND|MAKE|MANUFACTURER)$/.test(
        k,
      )
    )
      map.alt = i;
    if (kind === "prices") {
      if (/MRP|MAXIMUMRETAILPRICE/.test(k)) map.mrp = i;
      if (/^(PURCHASE|BUYING|DEALER|NET)(COST|RATE|PRICE)?$/.test(k))
        map.cost = i;
    }
  });
  if (kind === "refs") {
    const other = headers.findIndex((h) =>
      /^(ALT|ALTERNATE|ALTERNATIVE|CROSS|SUPPLIER|AFTERMARKET|REPLACEMENT|EQUIVALENT|REFERENCE)(PART)?(NO|PN|NUMBER|CODE)$/.test(
        norm(h),
      ),
    );
    if (other >= 0) map.code = other;
  }
  const candidates = headers.flatMap((h, i) => {
    const k = norm(h),
      g = guessBrand(h);
    return !Object.values(map).includes(i) &&
      (/(PARTNO|PARTNUMBER|PARTCODE|PN|REFERENCE|REFNO|OEMNO|EQUIVALENT|ALTERNATE|CROSSNO|ALTNO|ALTPART|REPLACEMENTNO)$/.test(
        k,
      ) ||
        (g && providers.some((b) => norm(b) === norm(g))))
      ? [i]
      : [];
  });
  if (map.pn == null && candidates.length) map.pn = candidates.shift();
  if (kind === "refs") {
    for (const i of candidates) {
      const brand = resolve(guessBrand(headers[i]));
      if (map.code == null) {
        map.code = i;
        map.altGuess = brand;
      } else extras.push({ index: i, brand });
    }
  }
  const brand =
    map.pn != null &&
    /(?:PARTNO|PARTNUMBER|PARTCODE|PN)$/.test(norm(headers[map.pn]))
      ? resolve(guessBrand(headers[map.pn]))
      : "";
  return { map, extras, brand };
}

export function plan({
  kind,
  lines,
  catalog,
  head,
  map,
  brand,
  model,
  alt,
  extras,
  providers,
}) {
  const items = new Map(),
    errors = [],
    conflicts = new Set();
  const lookup = new Map(providers.map((b) => [norm(b), brandCode(b)]));
  const canon = (s) => lookup.get(norm(s)) || brandCode(s);
  let skipped = 0,
    repeated = 0;
  function issue(i, why) {
    skipped++;
    if (errors.length < 40) errors.push([i, why]);
  }
  for (let i = head + 1; i < lines.length; i++) {
    const row = lines[i],
      get = (k) => tidy(row[map[k]]),
      n = i + 1,
      source = catalog?.products[i - 1];
    const b = canon(get("b") || brand),
      pn = tidy(source?.pn || get("pn"));
    if (!valid(b, 50) || /[\/\\]/.test(b) || !valid(pn)) {
      issue(n, "Missing or invalid brand or part number");
      continue;
    }
    if (kind === "refs") {
      const links = [
        [get("alt") || alt, get("code")],
        ...extras.map((e) => [e.brand, tidy(row[e.index])]),
      ];
      let visited = false;
      for (const [label, value] of links) {
        if (!value) continue;
        visited = true;
        const name = names(canon(label));
        for (const part of value
          .split(/[;\n]+/)
          .map(tidy)
          .filter(Boolean)) {
          if (
            !valid(name, 50) ||
            /[\/\\]/.test(name) ||
            !valid(part) ||
            (name === names(b) && part === pn)
          ) {
            issue(n, "Check alternate brand and part number");
            continue;
          }
          const pair = [name, pn, part, 1, "Row " + n, b],
            id = refKey(pair);
          if (items.has(id)) {
            items.get(id)[3]++;
            repeated++;
          } else items.set(id, pair);
        }
      }
      if (!visited) issue(n, "No alternate part number");
      continue;
    }
    const id = b + "~" + pn,
      name = source?.name || get("name"),
      cat = source?.cat ?? category(name, get("section"));
    if (kind === "models") {
      const vehicle = get("vehicle") || tidy(model);
      if (!vehicle || !name) {
        issue(n, "Model and description required");
        continue;
      }
      if (items.has(id)) {
        const old = items.get(id);
        if (!old.models.includes(vehicle)) old.models.push(vehicle);
        repeated++;
      } else
        items.set(id, {
          b,
          pn,
          name,
          vehicle,
          cat,
          models: [vehicle],
          evidence: source?.evidence,
        });
    } else {
      const mrp = numberValue(get("mrp")),
        cost = get("cost") ? numberValue(get("cost")) : null;
      if (
        !(mrp > 0 && mrp < 1e9) ||
        (cost != null && !(cost > 0 && cost < 1e9))
      ) {
        issue(n, "Check MRP and optional cost");
        continue;
      }
      const old = items.get(id);
      if (old) {
        if (old.mrp !== mrp || old.cost !== cost) {
          conflicts.add(id);
          issue(
            n,
            "Conflicting price for " + pn + " — all its prices excluded",
          );
        } else {
          repeated++;
        }
      } else items.set(id, { b, pn, mrp, cost, name, cat });
    }
  }
  for (const k of conflicts) items.delete(k);
  return {
    rows: [...items.values()],
    errors,
    repeated,
    conflicts: conflicts.size,
    skipped: skipped + conflicts.size,
  };
}
