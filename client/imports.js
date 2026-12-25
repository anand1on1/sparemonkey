let stage = [],
  busy = false;
let watching = null,
  lastFiles = new Map(),
  pendingFiles = [],
  checking = false,
  watchTimer,
  watchError = "";
async function walk(dir, prefix = "", entries = []) {
  for await (const [name, item] of dir.entries()) {
    if (name.startsWith(".") || name.startsWith("~$")) continue;
    if (item.kind === "directory") {
      await walk(item, prefix + name + "/", entries);
      continue;
    }
    if (!/\.(xlsx?|csv|pdf)$/i.test(name)) continue;
    const f = await item.getFile();
    entries.push([prefix + name, f]);
  }
  return entries;
}
function watchBanner() {
  const slot = $("watching");
  if (!slot) return;
  slot.innerHTML = watching
    ? '<div class="info bar"><div>' +
      ic("folder") +
      " " +
      E(watching.name) +
      " · " +
      (watchError
        ? E(watchError)
        : checking
          ? t("Checking files…", "फाइलें देख रहे हैं…")
          : pendingFiles.length
            ? pendingFiles.length +
              " " +
              t("new or changed files", "नई या बदली फाइलें")
            : t(
                "Folder watch is on while this tab stays open",
                "टैब खुला रहने तक फोल्डर की जाँच चालू है",
              )) +
      '</div><div class="actions">' +
      (pendingFiles.length
        ? btn(
            t("Review files", "फाइलें जाँचें"),
            "reviewNew",
            "",
            "btn primary",
          )
        : "") +
      btn(t("Check now", "अभी जाँचें"), "checkNow") +
      btn(t("Stop", "बंद करें"), "stopWatch", "", "link") +
      "</div></div>"
    : "";
}
async function checkFolder(first = false) {
  if (!watching || busy || checking) return;
  const ref = watching;
  checking = true;
  watchError = "";
  watchBanner();
  try {
    const entries = await walk(ref);
    if (ref !== watching) return;
    const changed = entries.filter(
      ([path, f]) => lastFiles.get(path) !== f.size + "|" + f.lastModified,
    );
    pendingFiles = changed;
    if (first && !changed.length)
      watchError = t(
        "No PDF or spreadsheet files found.",
        "PDF या शीट नहीं मिली।",
      );
  } catch (e) {
    watchError = t(
      "Folder access expired. Link the folder again.",
      "फ़ोल्डर दोबारा चुनें।",
    );
  } finally {
    checking = false;
    watchBanner();
  }
  if (first && pendingFiles.length && ref === watching) await reviewNew();
}
async function reviewNew() {
  if (!pendingFiles.length || busy) return;
  const items = pendingFiles;
  pendingFiles = [];
  for (const [path, f] of items)
    lastFiles.set(path, f.size + "|" + f.lastModified);
  watchBanner();
  upload();
  await readNew({ files: items.map((x) => x[1]) });
}
function stopWatch() {
  clearInterval(watchTimer);
  watching = null;
  pendingFiles = [];
  lastFiles = new Map();
  watchBanner();
}
async function chooseWatch() {
  try {
    const dir = await window.showDirectoryPicker({ mode: "read" });
    stopWatch();
    watching = dir;
    D.close();
    await checkFolder(true);
    if (watching === dir)
      watchTimer = setInterval(() => {
        if (!document.hidden) checkFolder();
      }, 60000);
  } catch (e) {
    if (e.name !== "AbortError")
      tip(t("Use Choose folder for a manual check", "फ़ोल्डर चुनें से जाँचें"));
  }
}

function upload() {
  pop(
    t("Update catalogue", "कैटलॉग अपडेट करें"),
    "<p>" +
      t(
        "Choose the synced supplier folder in Google Drive for desktop, or download the folder from Drive and select its ZIP here. Identical files are skipped even after a rename.",
        "कंप्यूटर पर Google Drive का सिंक किया फ़ोल्डर चुनें या Drive से ZIP डाउनलोड करके यहाँ जोड़ें। समान फाइलें छोड़ दी जाएँगी।",
      ) +
      '</p><div class="actions">' +
      btn(
        t("Choose files or ZIP", "फाइल या ZIP चुनें"),
        "files",
        "",
        "btn primary",
        "add",
      ) +
      btn(t("Choose folder", "फ़ोल्डर चुनें"), "folder", "", "btn", "folder") +
      (window.showDirectoryPicker
        ? btn(
            t("Watch folder", "फ़ोल्डर पर नज़र रखें"),
            "watch",
            "",
            "btn",
            "folder",
          )
        : "") +
      "</div>" +
      (window.showDirectoryPicker
        ? '<p class="note">' +
          t(
            "Watch folder checks a local or synced folder for new PDFs and spreadsheets every minute while this tab is active. You choose what to add.",
            "टैब सक्रिय होने पर हर मिनट नए PDF और शीट की जाँच होगी। जोड़ने से पहले आप चुनेंगे।",
          ) +
          "</p>"
        : "") +
      '<div id="stage"  aria-live="polite"></div><div class="panel"><b>' +
      t("How refresh works", "अपडेट का तरीका") +
      '</b><p class="small">' +
      t(
        "PDF, XLSX, XLS and CSV files are parsed on your device. Saving shares extracted rows and text. The importer looks for part numbers, descriptions, vehicle models, references and MRP headings. Review new matches before using them. Tables without recognised columns stay searchable as text. New image-only scans need OCR first.",
        "PDF, XLSX, XLS और CSV यहीं पढ़े जाते हैं। नंबर, विवरण, मॉडल, रेफरेंस और MRP पहचाने जाते हैं। नई पंक्तियाँ जाँचें। बिना कॉलम वाली फाइल में टेक्स्ट खोजें। नई स्कैन फाइलों को पहले OCR चाहिए।",
      ) +
      '</p><p class="small">' +
      t(
        "Use Save to Cloudflare to update the shared catalogue after review. Previous editions stay searchable.",
        "जाँच के बाद नई फाइलें क्लाउड में सेव करें। पुरानी सूचियाँ भी रहेंगी।",
      ) +
      "</p></div>",
  );
}
async function loadLib(id, esm = false) {
  const url = URL.createObjectURL(
    new Blob([await unpack(id, "blob")], { type: "text/javascript" }),
  );
  if (esm) return url;
  try {
    await new Promise((ok, no) => {
      let s = document.createElement("script");
      s.src = url;
      s.onload = ok;
      s.onerror = no;
      s.className = "transient";
      document.head.appendChild(s);
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
let pdf;
function classify(s) {
  const v = N(s);
  if (/^(BRAND|MANUFACTURER|MAKE|BRANDNAME|COMPANY)$/.test(v)) return "brand";
  if (/^(?:OLD|PREVIOUS|FORMER)(PART|ITEM|NO|NUMBER|CODE)/.test(v))
    return "old";
  if (
    /^(?:OE|OEM|REF|CROSSREF|ALT(?:ERNATE)?|EQUIVALENT|INTERCHANGE|ADAPTABLE|MFRS)(?:ERENCE)?(?:PART|NO|NUMBER|CODE|PN|REF|P)?(?:NO|NUMBER|CODE|S)?$/.test(
      v,
    )
  )
    return "ref";
  if (
    /^(?:NEW|MATERIAL|SUPPLIER|PRODUCT|AFTERMARKET|MARKET|ITEM|SPARE|CATALOGUE|ARTICLE)?(?:PART|ITEM|PRODUCT|MATERIAL)?(?:NO|NUMBER|CODE|NUM|ID|PNo|PN|SKU|PART|MATERIAL)$/.test(
      v,
    ) ||
    /^(?:[A-Z]{2,12})PART(?:NO|NUMBER)$/.test(v)
  )
    return "code";
  if (
    /DESCRIPTION|PRODUCTNAME|PARTNAME|ITEMNAME|PARTICULAR|NOMENCLATURE|^DESC$/.test(
      v,
    )
  )
    return "d";
  if (/APPLICATION|VEHICLE|FITMENT|SUITABLE|MODEL|APPLICABLE/.test(v))
    return "a";
  if (
    /MRP|MAXIMUMRETAILPRICE|^LISTPRICE/.test(v) &&
    !/OLD|EXISTING|CHANGE|DIFF|PERCENT/.test(v)
  )
    return "price";
  return "";
}
function parseGrid(lines, page, columns = false) {
  let h = null,
    out = [],
    review = [];
  for (const line of lines) {
    const cells = line.filter((z) => z.s);
    if (!cells.length) continue;
    const heads = cells.map((z) => ({ ...z, key: classify(z.s) })),
      syms = heads.map((z) => z.key);
    if (
      (syms.includes("code") || syms.includes("ref")) &&
      (syms.includes("d") ||
        syms.includes("a") ||
        syms.includes("price") ||
        (syms.includes("code") && syms.includes("ref")))
    ) {
      if (!syms.includes("code"))
        heads.find((z) => z.key === "ref").key = "code";
      h = heads;
      continue;
    }
    if (!h) continue;
    const item = {};
    for (const val of cells) {
      const col = columns
        ? h.find((z) => z.x === val.x)
        : h.reduce((a, b) =>
            Math.abs(a.x - val.x) <= Math.abs(b.x - val.x) ? a : b,
          );
      if (col?.key)
        item[col.key] = ((item[col.key] || "") + " " + val.s).trim();
    }
    const c = item.code || "",
      desc = item.d || "",
      app = item.a || "",
      r = item.ref || "",
      o = item.old || "",
      b = item.brand || "";
    if (
      !/\d/.test(c) ||
      N(c).length < 3 ||
      c.length > 42 ||
      /E[+-]\d+$/i.test(c) ||
      /[<>]|^#/.test(c)
    )
      continue;
    let price = (item.price || "").replace(/[,\s₹]/g, "");
    price = /^\d{1,7}(\.\d{1,2})?$/.test(price) ? +price : "";
    if (!desc && !app && !r && !price) continue;
    out.push([
      c,
      desc || app || "Catalogue entry",
      desc ? app : "",
      r,
      o,
      price,
      page,
      "import",
      b,
    ]);
  }
  return out;
}
function pdfGrid(items) {
  const lines = [];
  for (const it of items
    .filter((x) => x.str?.trim())
    .sort((a, b) => b.transform[5] - a.transform[5])) {
    const x = it.transform[4],
      y = it.transform[5];
    let row = lines.at(-1);
    if (!row || Math.abs(row.y - y) > 2.4) {
      row = { y, cells: [] };
      lines.push(row);
    }
    row.cells.push({ s: it.str.trim(), x, w: it.width });
  }
  return lines.map((l) => {
    const merged = [];
    for (const v of l.cells.sort((a, b) => a.x - b.x)) {
      let prev = merged.at(-1);
      if (prev && v.x - prev.end < 5 && v.x > prev.x) {
        prev.s += " " + v.s;
        prev.end = v.x + v.w;
      } else merged.push({ ...v, end: v.x + v.w });
    }
    return merged;
  });
}
async function readFile(name, bytes, sha) {
  const pages = [],
    rows = [],
    sheet = !/\.pdf$/i.test(name);
  let f = {
    name,
    sha,
    pages,
    rows,
    sheet,
    period: "",
    dupes: [],
    brand:
      [...brands.keys()]
        .sort((a, b) => b.length - a.length)
        .find((x) => N(name).includes(N(x))) || "",
  };
  if (!sheet) {
    if (!pdf) {
      pdf = await import(await loadLib("pdflib", true));
      pdf.GlobalWorkerOptions.workerSrc = await loadLib("workerlib", true);
    }
    const task = pdf.getDocument({
        data: bytes,
        isEvalSupported: false,
        disableFontFace: true,
        useWorkerFetch: false,
      }),
      doc = await task.promise;
    try {
      for (let j = 1; j <= doc.numPages; j++) {
        const p = await doc.getPage(j),
          g = pdfGrid((await p.getTextContent()).items);
        pages.push(
          g.map((line) => line.map((z) => z.s).join(" | ")).join("\n"),
        );
        rows.push(...parseGrid(g, j));
        p.cleanup();
      }
    } finally {
      await task.destroy();
    }
  } else {
    if (!window.XLSX) await loadLib("sheetlib");
    const csv = /\.csv$/i.test(name),
      w = XLSX.read(csv ? new TextDecoder().decode(bytes) : bytes, {
        type: csv ? "string" : "array",
        raw: true,
        cellHTML: false,
        cellFormula: false,
      });
    for (const key of w.SheetNames) {
      const sh = w.Sheets[key];
      if (!sh?.["!ref"]) continue;
      const range = XLSX.utils.decode_range(sh["!ref"]);
      if ((range.e.r - range.s.r + 1) * (range.e.c - range.s.c + 1) > 6000000)
        throw Error("Please split this sheet");
      const a = XLSX.utils.sheet_to_json(sh, {
        header: 1,
        raw: false,
        defval: "",
        blankrows: true,
      });
      pages.push(
        key +
          "\n" +
          a
            .map((line, k) => k + range.s.r + 1 + " | " + line.join(" | "))
            .join("\n"),
      );
      {
        const grid = a.map((line) =>
          line.map((c, x) => ({ s: String(c).trim(), x })),
        );
        for (const row of parseGrid(grid, pages.length, true)) rows.push(row);
      }
    }
    if (rows.length) {
      let bSet = new Set(rows.map((x) => x[8]).filter(Boolean));
      if (bSet.size === 1) f.brand = [...bSet][0];
      if (bSet.size > 1) f.brand = "Multiple brands";
    }
  }
  f.count = pages.length;
  if (!pages.some((x) => x.trim().length > 8))
    throw Error(
      t("No readable text. OCR needed.", "टेक्स्ट नहीं मिला। OCR चाहिए।"),
    );
  return f;
}
async function readNew(input) {
  if (busy || !input.files.length) return;
  const picks = [...input.files];
  input.value = "";
  busy = true;
  stage = [];
  const failed = [],
    seen = new Set(files.map((f) => f.sha));
  let skips = 0,
    ignored = 0;
  const progress = (x) => {
    if ($("stage")) $("stage").textContent = x;
  };
  try {
    const todo = [];
    for (const file of picks) {
      if (/\.zip$/i.test(file.name)) {
        if (!window.JSZip) await loadLib("ziplib");
        try {
          const z = await JSZip.loadAsync(file);
          for (const it of Object.values(z.files))
            if (!it.dir && !it.name.includes("__MACOSX"))
              todo.push({
                name: it.name.split("/").pop(),
                read: () => it.async("uint8array"),
              });
        } catch {
          failed.push(file.name + " · ZIP error");
        }
      } else
        todo.push({
          name: file.name,
          read: async () => new Uint8Array(await file.arrayBuffer()),
        });
    }
    let n = 0;
    for (const item of todo) {
      n++;
      if (
        !/\.(xlsx?|csv|pdf)$/i.test(item.name) ||
        /^(~\$|\.)/.test(item.name)
      ) {
        ignored++;
        continue;
      }
      progress(n + " / " + todo.length + " · " + item.name);
      try {
        const buf = await item.read(),
          sha = Array.from(
            new Uint8Array(await crypto.subtle.digest("SHA-256", buf)),
            (n) => n.toString(16).padStart(2, "0"),
          ).join("");
        if (seen.has(sha)) {
          skips++;
          continue;
        }
        seen.add(sha);
        const f = await readFile(item.name, buf, sha);
        stage.push(f);
      } catch (e) {
        console.warn(e);
        failed.push(item.name + " · " + e.message);
      }
    }
    if (!$("stage") || !D.open) upload();
    $("stage").innerHTML =
      '<div class="info">' +
      stage.length +
      " " +
      t("new", "नई") +
      " · " +
      skips +
      " " +
      t("identical files skipped", "समान फाइलें छोड़ीं") +
      " · " +
      ignored +
      " " +
      t("unsupported", "अन्य") +
      "</div>" +
      failed.map((x) => '<p class="small">' + E(x) + "</p>").join("") +
      (stage.length
        ? '<p class="small">' +
          t(
            "Check the suggested labels and sample rows. Sheet brand columns take priority.",
            "लेबल और पंक्तियाँ जाँचें। शीट का ब्रांड पहले लिया जाएगा।",
          ) +
          '</p><div class="checklist">' +
          stage
            .map(
              (f, j) =>
                '<div class="panel"><label><input type="checkbox" id="yes' +
                j +
                '" checked><span>' +
                E(f.name) +
                '</span></label><input id="label' +
                j +
                '" aria-label="Brand or supplier" placeholder="Brand or supplier" style="max-width:100%" value="' +
                E(f.brand) +
                '"><p class="small">' +
                f.rows.length +
                " " +
                t("rows", "पंक्तियाँ") +
                " · " +
                (f.rows.length
                  ? t("Review", "जाँचें")
                  : t("Text search only", "केवल टेक्स्ट खोज")) +
                "</p>" +
                f.rows
                  .slice(0, 3)
                  .map(
                    (r) =>
                      '<p class="small">' +
                      E([r[0], r[1], r[3]].filter(Boolean).join(" · ")) +
                      "</p>",
                  )
                  .join("") +
                "</div>",
            )
            .join("") +
          '</div><div class="actions">' +
          btn(
            t("Add selected files", "चुनी फाइलें जोड़ें"),
            "apply",
            "",
            "btn primary",
          ) +
          "</div>"
        : "");
  } catch (e) {
    progress(e.message);
  } finally {
    busy = false;
  }
}
function applyStage() {
  const selected = stage
    .map((f, j) => {
      if (!$("yes" + j).checked) return null;
      f.brand = $("label" + j).value.trim() || "Unassigned";
      return f;
    })
    .filter(Boolean);
  if (!selected.length) return;
  for (const f of selected) {
    f.id = 100 + extras.length;
    extras.push(f);
  }
  dirty = true;
  stage = [];
  indexData();
  D.close();
  reset();
  view = "files";
  layout();
  scrollTo(0, 0);
}
$("filepick").onchange = (e) => readNew(e.target);
$("folderpick").onchange = (e) => readNew(e.target);
