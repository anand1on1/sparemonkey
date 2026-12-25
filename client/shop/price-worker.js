/* Dedicated reader for the ten-column Tata export. Price revisions never change a vehicle application. */
importScripts("/sb-store/lib/zip.js");
function textXML(s) {
  return s
    .replace(/<[^>]*>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}
function amt(s) {
  s = s.replace(/^(rs\.?|inr|₹)\s*/i, "").replace(/,/g, "");
  return /^\d+(?:\.\d{1,2})?$/.test(s) ? Math.round(+s * 100) : 0;
}
self.onmessage = async (e) => {
  try {
    const z = await JSZip.loadAsync(e.data);
    if (!z.file("xl/worksheets/sheet1.xml"))
      throw Error("Use an XLSX export with a worksheet.");
    const ss = z.file("xl/sharedStrings.xml");
    const strings = [];
    if (ss) {
      const xml = await ss.async("string");
      for (const m of xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g))
        strings.push(textXML(m[1]));
    }
    self.postMessage({ progress: "Reading price rows…" });
    const xml = await z.file("xl/worksheets/sheet1.xml").async("string");
    const valid = new Map(),
      seen = new Set(),
      duplicates = new Set(),
      errors = [];
    let header = false,
      total = 0;
    for (const row of xml.matchAll(
      /<row\s[^>]*?\br="(\d+)"[^>]*>(.*?)<\/row>/gs,
    )) {
      const d = {};
      for (const cell of row[2].matchAll(
        /<c\s+([^>]*?)\s*(?:\/>|>(.*?)<\/c>)/gs,
      )) {
        const col = cell[1].match(/\br="([A-Z]+)\d+"/)?.[1];
        if (!cell[2] || !["A", "B", "D", "E", "J"].includes(col)) continue;
        let v = cell[2].match(/<v>([^<]+)<\/v>/)?.[1];
        if (/\bt="s"/.test(cell[1])) v = strings[+v];
        else if (!v && cell[2].includes("<is>")) v = textXML(cell[2]);
        else if (v && /^\d+(\.\d+)?e[+-]?\d+$/i.test(v)) v = String(Number(v));
        d[col] = String(v || "").trim();
      }
      if (!header) {
        if (
          d.A === "Part #" &&
          d.B === "UMRP" &&
          d.D === "TM Part Indicator" &&
          d.E === "Part Description" &&
          d.J === "Purchase Price"
        ) {
          header = true;
          continue;
        }
        if (+row[1] > 5)
          throw Error(
            "Columns differ from the Tata export. Use the mapped import instead.",
          );
        continue;
      }
      const pn = d.A;
      if (!pn && !d.B && !d.E) continue;
      total++;
      if (total > 350000)
        throw Error(
          "This price reader accepts up to 3,50,000 rows per revision.",
        );
      if (total % 25000 === 0)
        self.postMessage({
          progress: "Checked " + total.toLocaleString("en-IN") + " rows…",
        });
      const m = amt(d.B || ""),
        c = amt(d.J || "");
      if (seen.has(pn)) {
        duplicates.add(pn);
        valid.delete(pn);
      } else if (
        !pn ||
        !d.E ||
        d.D !== "Y" ||
        !m ||
        !c ||
        /^\d{16,}$/.test(pn) ||
        /[\t\r\n]/.test(pn)
      ) {
        if (errors.length < 15) errors.push([row[1], pn]);
      } else valid.set(pn, m + "\t" + c);
      seen.add(pn);
    }
    if (!header || !valid.size)
      throw Error(
        "No eligible price records found. Check the Tata export format.",
      );
    let sample = [],
      chunks = [];
    for (const [pn, values] of valid) {
      if (sample.length < 4) sample.push([pn, ...values.split("\t")]);
      chunks.push(pn + "\t" + values + "\n");
    }
    self.postMessage({
      total,
      count: valid.size,
      duplicateCount: duplicates.size,
      errors,
      sample,
      prices: chunks.join(""),
    });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
