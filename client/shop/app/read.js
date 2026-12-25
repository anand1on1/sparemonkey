import { norm, tidy } from "../lib/common.js";
import { modelReader } from "./model.js";
import { infer } from "../lib/logic.js";
async function script(src) {
  await new Promise((resolve, reject) => {
    const s = document.createElement("script");
    if (src.endsWith(".mjs")) s.type = "module";
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(Error("Cannot load the reader."));
    document.head.append(s);
  });
}
const special = {
  UMRP: "mrp",
  MRPRS: "mrp",
  DAP: "cost",
  DEALERLISTPRICE: "cost",
  FGPARTNO: "pn",
  LIPEPARTNO: "pn",
  LIPEIAMPARTDESCRIPTION: "name",
  TATAPARTNO: "pn",
  PRODUCTNAME: "name",
  PARTCODE: "pn",
};
export function mapping(h) {
  const a = infer(h).mapping;
  return a.map((k, i) => special[norm(h[i])] || k);
}
export async function read(
  file,
  progress = () => {},
  sheet = 0,
  kind = "models",
) {
  if (!file || file.size > 35000000) throw Error("Choose a file up to 35 MB.");
  let lines = [],
    sheets = [];
  if (/\.pdf$/i.test(file.name)) {
    if (!window.pdfjsLib) await script("/sb-store/lib/pdf.min.mjs");
    const pdf = window.pdfjsLib;
    pdf.GlobalWorkerOptions.workerSrc = "/sb-store/lib/pdf.worker.min.mjs";
    const task = pdf.getDocument({ data: await file.arrayBuffer() });
    try {
      const d = await task.promise;
      if (d.numPages > 600)
        throw Error("Split the PDF into up to 600 pages per batch.");
      const model = modelReader(file.name);
      for (let i = 1; i <= d.numPages; i++) {
        if (i === 1 || i % 10 === 0 || i === d.numPages)
          progress("Reading page " + i + " of " + d.numPages);
        const page = await d.getPage(i),
          txt = await page.getTextContent();
        model.consume(txt.items, i, page.view[3]);
        page.cleanup();
        const rows = new Map();
        for (const t of txt.items) {
          if (!tidy(t.str)) continue;
          const y = Math.round(t.transform[5]);
          let k = [...rows.keys()].find((u) => Math.abs(y - u) <= 2) ?? y;
          if (!rows.has(k)) rows.set(k, []);
          rows.get(k).push(t);
        }
        for (const [, r] of [...rows].sort(([a], [b]) => b - a)) {
          let end = -999,
            fields = [];
          for (const t of r.sort((a, b) => a.transform[4] - b.transform[4])) {
            if (t.transform[4] - end > 4) fields.push(tidy(t.str));
            else fields[fields.length - 1] += " " + tidy(t.str);
            end = t.transform[4] + t.width;
          }
          if (fields.length >= 2) lines.push(fields);
        }
      }
      const catalog = model.result();
      if (catalog && kind === "models") {
        if (catalog.products.length > 10000)
          throw Error(
            "Split this catalogue into files with up to 10,000 distinct products.",
          );
        return {
          catalog,
          lines: [
            ["Part number", "Description"],
            ...catalog.products.map((p) => [p.pn, p.name]),
          ],
          best: 0,
        };
      }
    } finally {
      await task.destroy();
    }
    if (!lines.length)
      throw Error(
        "No readable table. Use a text PDF or spreadsheet for this scan.",
      );
  } else {
    if (!window.XLSX) await script("/sb-store/lib/xlsx.js");
    const X = window.XLSX;
    const book = X.read(await file.arrayBuffer(), {
      type: "array",
      dense: true,
      raw: true,
      sheetRows: 10100,
    });
    sheets = book.SheetNames;
    lines = X.utils
      .sheet_to_json(book.Sheets[book.SheetNames[sheet]], {
        raw: false,
        header: 1,
        defval: "",
        blankrows: false,
      })
      .map((r) => r.map(tidy));
  }
  if (!lines.length) throw Error("No rows found.");
  if (lines.length > 10001)
    throw Error("Split this source into batches of 10,000 data rows or fewer.");
  let best = -1,
    score = 0;
  lines.slice(0, 40).forEach((r, i) => {
    const a = mapping(r);
    if (
      kind === "refs" &&
      r.some((c) =>
        /^(?:TATA|OEM|OE|ORIGINAL)(?:PART)?(?:NO|NUMBER|CODE|PN)$/.test(
          norm(c),
        ),
      )
    )
      a.push("pn");
    let s =
      a.filter(Boolean).length +
      (a.includes("pn") ||
      r.some((c) =>
        /(PARTNUMBER|PARTNO|PARTCODE|ORIGINALNUMBER)$/.test(norm(c)),
      )
        ? 5
        : 0);
    if (s > score) {
      score = s;
      best = i;
    }
  });
  return { lines, sheets, sheet, best: score >= 5 ? best : -1 };
}
export async function readList(f) {
  const { lines, best } = await read(f),
    m = best >= 0 ? mapping(lines[best]) : [],
    pn = Math.max(0, m.indexOf("pn")),
    qty = m.indexOf("qty") >= 0 ? m.indexOf("qty") : best === -1 ? 1 : -1;
  const rows = lines.slice(best + 1).filter((r) => r[pn]);
  if (rows.length > 100)
    throw Error("Please split this list into groups of 100 lines.");
  return rows.map((r) => r[pn] + ", " + (Number(r[qty]) || 1)).join("\n");
}
