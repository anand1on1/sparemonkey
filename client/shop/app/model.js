import { tidy, norm } from "../lib/common.js";
const groups = [
  /FILTER|STRAINER/,
  /BRAKE|CALIPER|ABS\b/,
  /CLUTCH|TRANSMISSION|GEARBOX|GEAR BOX|GEAR SHIFT/,
  /PISTON|CRANK|ENGINE|CAMSHAFT|CYLINDER HEAD|TURBO|INJECT|OIL SUMP/,
  /SHOCK ABSORBER|SUSPENSION|LEAF SPRING/,
  /ALTERNAT|STARTER|ELECTR|LAMP|LIGHT|BATTERY|RELAY|WIRING|SWITCH|MOTOR/,
  /AIR (TANK|DRYER|COMPRESSOR|PIPE|SYSTEM)|PNEUMATIC/,
  /FAN|RADIATOR|COOL|WATER PUMP|THERMOSTAT/,
  /CAB|DOOR|BODY|BUMPER|GLASS|MIRROR|SEAT|WIPER/,
  /STEER|AXLE|BEARING|WHEEL|DIFFERENTIAL/,
  /BOLT|WASHER|NUT\b|O-RING|RIVET|SEAL|SCREW|GASKET|CLIP/,
];
export function category(name, section = "") {
  for (const s of [name, section]) {
    let i = groups.findIndex((r) => r.test(String(s).toUpperCase()));
    if (i >= 0) return i;
  }
  return 11;
}
export function modelReader(file) {
  let brand = "",
    model = "",
    cover = "",
    rejected = 0,
    pages = 0,
    read = 0;
  const byCode = new Map();
  function consume(items, page, height) {
    const words = items
      .filter((t) => tidy(t.str))
      .map((t) => ({
        x: t.transform[4],
        y: height - t.transform[5],
        text: tidy(t.str),
      }))
      .sort((a, b) => a.y - b.y || a.x - b.x);
    const lines = [];
    for (const w of words) {
      if (!lines.length || Math.abs(lines.at(-1)[0].y - w.y) > 6)
        lines.push([]);
      lines.at(-1).push(w);
    }
    for (const l of lines) {
      for (const t of [...l]) {
        if (/^Fig\.\s*Part No$/i.test(t.text)) {
          t.text = "Fig.";
          l.push({ ...t, x: t.x + 18, text: "Part No" });
        }
        if (/^Qty\s+Remarks$/i.test(t.text)) {
          t.text = "Qty";
          l.push({ ...t, x: t.x + 19, text: "Remarks" });
        }
      }
      l.sort((a, b) => a.x - b.x);
    }
    const text = (l) => tidy(l.map((t) => t.text).join(" "));
    if (page <= 3) cover += " " + lines.slice(0, 8).map(text).join(" ");
    const h = lines.find(
      (l) =>
        l.some((t) => /^PART\s*(?:NUMBER|NO\.?|CODE)$/i.test(t.text)) &&
        l.some((t) => /^(PART )?DESCRIPTION$/i.test(t.text)) &&
        l.some((t) => /^QTY\.?$/i.test(t.text)),
    );
    if (!h || h.some((t) => /MRP|PRICE/i.test(t.text))) return;
    const top = lines.slice(0, lines.indexOf(h)).map(text).join(" ");
    const pn = h.find((t) => /^PART\s*(?:NUMBER|NO\.?|CODE)$/i.test(t.text)),
      desc = h.find((t) => /^(PART )?DESCRIPTION$/i.test(t.text)),
      qty = h.find((t) => /^QTY\.?$/i.test(t.text)),
      remark = h.find((t) => /^REMARK/i.test(t.text));
    if (desc.x <= pn.x || qty.x <= desc.x) return;
    const centered = top.match(/MODEL NAME\s*:\s*([A-Z\d][A-Z\d./-]*)/i);
    const tata = top.match(/\b(?:LPK|LPT|LP|LPS|SK|SE)\s*(\d{4})/i);
    if (!model) model = centered?.[1] || tata?.[1] || "";
    const section = tidy(
      top.match(/\d{2}\.\d{3}\s*-\s*(.+?)(?=\s*MODEL NAME|$)/i)?.[1] ||
        top.match(/Table\s*:\s*\(\s*[^-]+-(.+?)\s*\)/i)?.[1] ||
        "",
    );
    const left = pn.x - (centered ? 12 : 4),
      mid = centered ? pn.x + 0.45 * (desc.x - pn.x) : desc.x - 5,
      right = qty.x - 6,
      last = remark ? remark.x - 3 : Infinity;
    let current;
    function add() {
      if (!current) return;
      const { pn, name, qty, note } = current;
      if (
        !name ||
        pn.length > 80 ||
        !/\d/.test(pn) ||
        /[|?#]/.test(pn) ||
        /NOT SERVICED/i.test(note)
      ) {
        rejected++;
        return;
      }
      read++;
      const k = pn.toUpperCase();
      if (!byCode.has(k))
        byCode.set(k, { pn, name, cat: category(name, section), evidence: [] });
      const p = byCode.get(k);
      p.evidence.push([page, section, qty, note, name]);
    }
    pages++;
    for (const l of lines.slice(lines.indexOf(h) + 1)) {
      if (
        l[0].y > height * 0.91 ||
        /^(?:Updated on|[A-Za-z]+ \d+, 20\d\d)/.test(text(l))
      )
        continue;
      const col = (a, b) => text(l.filter((t) => t.x >= a && t.x < b));
      const code = col(left, mid),
        name = col(mid, right),
        amount = col(right, last),
        note = col(last, Infinity);
      if (code) {
        add();
        current = {
          pn: code,
          name,
          qty: amount.split(" ")[0],
          note: tidy(amount.split(" ").slice(1).join(" ") + " " + note),
        };
      } else if (current) {
        if (amount || col(-Infinity, left)) {
          add();
          current = null;
          rejected++;
          continue;
        }
        current.name = tidy(current.name + " " + name);
        current.note = tidy(current.note + " " + note);
      }
    }
    add();
  }
  function result() {
    if (!byCode.size) return null;
    const source = cover + " " + file;
    if (!model)
      model =
        source.match(
          /(?:model(?: name)?|parts catalogue)\s*[:-]\s*([A-Z\d]*\d[A-Z\d.-]*)/i,
        )?.[1] || "";
    brand =
      /BHARAT[\s-]*BENZ/i.test(source) || model === "2528C"
        ? "BharatBenz"
        : /MERCEDES[\s-]*BENZ/i.test(source)
          ? "Mercedes-Benz"
          : /TATA|LPK2518/i.test(source)
            ? "Tata Motors"
            : /ASHOK\s*LEYLAND/i.test(source)
              ? "Ashok Leyland"
              : /EICHER/i.test(source)
                ? "Eicher"
                : /MAHINDRA/i.test(source)
                  ? "Mahindra"
                  : "";
    return {
      brand,
      model,
      pages,
      rejected,
      read,
      products: [...byCode.values()],
    };
  }
  return { consume, result };
}
