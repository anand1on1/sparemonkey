"use strict";
const $ = (id) => document.getElementById(id),
  D = $("dialog");
const E = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (x) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        x
      ],
  );
const N = (s) =>
    String(s || "")
      .normalize("NFKC")
      .toUpperCase()
      .replace(/[^A-Z0-9\u0900-\u097f]/g, ""),
  fmt = (n) => n.toLocaleString("en-IN"),
  money = (n) => (n ? "₹" + fmt(n) : "—");
const glyph = {
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  add: '<path d="M12 4v16M4 12h16"/>',
  go: '<path d="m9 6 6 6-6 6"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M16 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2"/>',
  out: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6H3M4 12H3M4 18H3"/>',
  folder: '<path d="M2 6q0-2 2-2h5l2 3h9q2 0 2 2v9q0 2-2 2H4q-2 0-2-2Z"/>',
};
function ic(k) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    glyph[k] +
    "</svg>"
  );
}
const logo =
  '<b class="logo"><svg viewBox="0 0 50 50"><rect width="50" height="50" fill="#5045df" rx="12"/><path fill="white" d="M17 12h25l-5 7H21l-2 3h16l3 4-8 12H5l5-7h16l2-3H12l-3-4z"/></svg>Spare<span>Bucket</span></b>';
let hi = false,
  view = "finder",
  term = "",
  brand = "",
  mode = "",
  src = "",
  limit = 16,
  page = 0,
  all = [],
  extras = [],
  files = [],
  byKey,
  lookup,
  brands,
  groups,
  results = [],
  pageText,
  docQuery = "",
  bulkItems = [],
  timer,
  dirty = false;
const t = (en, hin) => (hi ? hin : en);
function unpack(id, kind = "json") {
  const s = $(id).textContent.trim(),
    b = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
    r = new Response(
      new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip")),
    );
  return kind === "json" ? r.json() : r.blob();
}
function btn(text, cmd, v = "", cls = "btn", icon = "") {
  return (
    '<button type="button" class="' +
    cls +
    '" data-c="' +
    cmd +
    '" data-v="' +
    E(v) +
    '">' +
    (icon ? ic(icon) : "") +
    E(text) +
    "</button>"
  );
}
function pop(title, html) {
  D.innerHTML =
    '<div class="head"><h2>' +
    E(title) +
    '</h2><button class="close" data-c="close" aria-label="Close">' +
    ic("x") +
    '</button></div><div class="modal">' +
    html +
    "</div>";
  if (!D.open) D.showModal();
  D.scrollTop = 0;
}
function tip(s) {
  const el = $("toast");
  if (D.open) {
    const f = D.querySelector(".head h2"),
      prev = f.innerText;
    f.innerText = s;
    setTimeout(() => {
      if (f.innerText === s) f.innerText = prev;
    }, 1550);
  } else {
    el.innerText = s;
    clearTimeout(timer);
    timer = setTimeout(() => (el.textContent = ""), 2600);
  }
}
const priceNote = () =>
  t(
    "Prices are historical list values in INR. Confirm the pack, fitment and current rate with the supplier.",
    "कीमतें पुरानी सूचियों से हैं। पैक, वाहन और आज की दर सप्लायर से जाँचें।",
  );
const notes = () => ({
  OCR: t("Scanned text · check digits", "स्कैन · अंक जाँचें"),
  layout: t("Check layout", "तालिका जाँचें"),
  matrix: t("Check model column", "मॉडल का कॉलम जाँचें"),
  section: t("Section label", "अनुभाग का नाम"),
  description: t("Code in description", "विवरण में कोड"),
  import: t("New import · review", "नया डेटा · जाँचें"),
});
function indexData() {
  files = all.concat(extras);
  byKey = new Map();
  lookup = new Map();
  brands = new Map();
  groups = [];
  for (const f of files)
    for (const [code, d, a, r, o, price, p, flag, br] of f.rows) {
      const b = br || f.brand,
        key = b + "\x1f" + code;
      let g = byKey.get(key);
      if (!g) {
        g = { b, code, n: N(code), id: groups.length, rows: [] };
        groups.push(g);
        byKey.set(key, g);
        brands.set(b, (brands.get(b) || 0) + 1);
      }
      const row = {
        d,
        a,
        r,
        o,
        price,
        p,
        flag,
        f,
        search: [b, code, d, a, r, o].join(" ").normalize("NFKC").toUpperCase(),
      };
      row.flat = N(row.search);
      row.hints = "";
      for (const [rx, extra] of [
        [/\b(TML|TATA)\b/, "Tata Motors टाटा"],
        [/\b(AL|LEYLAND)\b/, "Ashok Leyland अशोक लेलैंड"],
        [/\b(MAH|M&M|MHDR|MAHINDRA)\b/, "Mahindra महिंद्रा"],
        [/\b(VECV|EICHER)\b/, "Eicher आयशर"],
        [/\b(BHARATBENZ|BHARAT BENZ)\b/, "BharatBenz भारत बेंज"],
        [/\b(SWARAJ)\b/, "Swaraj स्वराज"],
        [/CLUTCH/, "क्लच"],
        [/BRAKE/, "ब्रेक"],
        [/BEARING/, "बेयरिंग"],
        [/FILTER/, "फ़िल्टर फिल्टर"],
        [/PLATE/, "प्लेट"],
        [/CABLE/, "केबल"],
        [/STEERING/, "स्टीयरिंग"],
        [/SPRING/, "स्प्रिंग"],
        [/ASSY/, "Assembly"],
        [/ASSEMBLY/, "Assy"],
        [/^SKF /, "SKF"],
      ])
        if (rx.test(row.search)) row.hints += " " + N(extra);
      row.alt = [r, o]
        .flatMap((k) =>
          k
            ? [
                N(k),
                ...k
                  .split(/\s*[,;|/]\s*/)
                  .filter((x) => N(x).length >= 5)
                  .map(N),
              ]
            : [],
        )
        .filter(Boolean);
      for (const k of [g.n, ...row.alt]) {
        if (!lookup.has(k)) lookup.set(k, new Set());
        lookup.get(k).add(g);
      }
      g.rows.push(row);
    }
  for (const g of groups) {
    g.rows.sort(
      (a, b) =>
        Boolean(a.flag) - Boolean(b.flag) ||
        Boolean(b.r) - Boolean(a.r) ||
        Boolean(b.a) - Boolean(a.a),
    );
    g.mix = new Set(g.rows.map((r) => r.price).filter(Boolean)).size > 1;
    g.rank = seed.indexOf(g.code);
    if (g.rank < 0) g.rank = 99;
  }
  groups.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.b.localeCompare(b.b) ||
      a.code.localeCompare(b.code, undefined, { numeric: true }),
  );
  groups.forEach((g, i) => (g.id = i));
}
function reset() {
  term = brand = mode = src = docQuery = "";
  page = 0;
}
function layout() {
  $("app").innerHTML =
    '<header><div class="wrap"><button data-c="home">' +
    logo +
    "</button><nav>" +
    [
      ["finder", t("Parts finder", "पार्ट्स खोजें")],
      ["bulk", t("Bulk lookup", "एक साथ खोजें")],
      ["files", t("Source files", "स्रोत फाइलें")],
    ]
      .map(([v, s]) => btn(s, "view", v, view === v ? "active" : ""))
      .join("") +
    '</nav><div class="actions">' +
    btn(t("हिन्दी", "English"), "lang") +
    btn(t("My catalogue", "मेरा कैटलॉग"), "cloud", "", "btn", "folder") +
    (admin
      ? btn(t("Add files", "फाइल जोड़ें"), "upload", "", "btn primary", "add")
      : "") +
    '</div></div></header><div id="watching" class="wrap"></div><main id="main" class="wrap"></main><footer class="wrap bar"><div>SpareBucket &nbsp; / &nbsp; ' +
    t("Private catalogue", "निजी कैटलॉग") +
    " &nbsp; · &nbsp; " +
    E(stamp()) +
    (extras.length
      ? " + " + extras.length + " " + t("added files", "नई फाइलें")
      : "") +
    '</div><div class="actions">' +
    btn(t("About the data", "डेटा की जानकारी"), "about", "", "link") +
    '<a target="_blank" rel="noopener noreferrer" href="' +
    DRIVE +
    '">Google Drive ↗</a></div></footer>';
  watchBanner();
  if (view === "finder") finder();
  else if (view === "files") sources();
  else bulk();
  if (dirty)
    $("main").insertAdjacentHTML(
      "afterbegin",
      '<div class="bar info">' +
        t(
          "Review the new files, then save to share with your team.",
          "नई फाइलें जाँचें और क्लाउड में सेव करें।",
        ) +
        btn(
          t("Save to Cloudflare", "क्लाउड में सेव करें"),
          "save",
          "",
          "btn primary",
          "out",
        ) +
        "</div>",
    );
}
function opt(val, label, selected) {
  return (
    '<option value="' +
    E(val) +
    '" ' +
    (selected === val ? "selected" : "") +
    ">" +
    E(label) +
    "</option>"
  );
}
function finder() {
  $("main").innerHTML =
    '<section class="hero"><div class="left"><div class="eyebrow">' +
    t("Supplier catalogue", "सप्लायर कैटलॉग") +
    "</div><h1>" +
    t("Find the right spare part", "सही स्पेयर पार्ट खोजें") +
    '</h1><p class="counts"><span><b>' +
    fmt(groups.length) +
    "</b> " +
    t("part numbers", "पार्ट नंबर") +
    '</span><i class="sep"></i><span><b>' +
    brands.size +
    "</b> " +
    t("brand labels", "ब्रांड लेबल") +
    '</span><i class="sep"></i><span><b>' +
    files.length +
    "</b> " +
    t("files", "फाइलें") +
    '</span></p><form class="field" id="sf">' +
    ic("search") +
    '<input id="q" type="search" aria-label="Search" autocomplete="off" value="' +
    E(term) +
    '" placeholder="' +
    t(
      innerWidth <= 620
        ? "Part no., model or name"
        : "Part number, OE reference, vehicle or part name",
      "पार्ट नंबर, गाड़ी या नाम",
    ) +
    '"><button class="btn primary">' +
    t("Search", "खोजें") +
    '</button></form><div class="try">' +
    t("Try", "उदाहरण") +
    " " +
    examples()
      .slice(0, 3)
      .map((k) => btn(k, "q", k, ""))
      .join("") +
    '</div></div></section><div class="bar intro"><h2>' +
    t("Browse by brand", "ब्रांड के अनुसार") +
    "</h2>" +
    btn(t("All brands", "सभी ब्रांड") + " ↗", "brands", "", "link") +
    '</div><div class="chips" id="chips"></div><div class="filters"><select id="b" aria-label="Brand">' +
    opt("", t("All brands", "सभी ब्रांड"), brand) +
    [...brands.keys()]
      .sort()
      .map((b) => opt(b, b, brand))
      .join("") +
    '</select><select id="mode" aria-label="Filter">' +
    [
      ["", t("All matches", "सभी नतीजे")],
      ["exact", t("Exact number", "सटीक नंबर")],
      ["ref", t("With references", "रेफरेंस वाले")],
      ["list", t("With list price", "कीमत वाले")],
      ["conflict", t("Price differences", "अलग कीमतें")],
      ["review", t("Needs review", "जाँच आवश्यक")],
      ["scan", t("Scanned rows", "स्कैन की हुई पंक्तियाँ")],
      ["docs", t("PDF & sheet text", "फाइल का टेक्स्ट")],
    ]
      .map(([v, l]) => opt(v, l, mode))
      .join("") +
    '</select><span id="reset"></span><strong id="count" class="spacer small" role="status"></strong>' +
    btn(t("Export results", "नतीजे डाउनलोड करें"), "export", "", "btn", "out") +
    '</div><div id="results"></div>';
  $("sf").onsubmit = (e) => {
    e.preventDefault();
    term = $("q").value;
    page = 0;
    draw();
    $("results").scrollIntoView({ block: "nearest" });
  };
  let u;
  $("q").oninput = (e) => {
    term = e.target.value;
    page = 0;
    clearTimeout(u);
    u = setTimeout(() => {
      if (view === "finder") draw();
    }, 115);
  };
  $("b").onchange = (e) => {
    brand = e.target.value;
    src = "";
    page = 0;
    draw();
  };
  $("mode").onchange = (e) => {
    mode = e.target.value;
    page = 0;
    draw();
  };
  draw();
}
function brief(r) {
  return (
    r.f.brand +
    " · " +
    (r.f.sheet ? t("Sheet ", "शीट ") : t("p. ", "पृ. ")) +
    r.p
  );
}
function label(r) {
  return r.f.id === 27 ? t("Drawing", "ड्राइंग") : t("Old no.", "पुराना नंबर");
}
function fileName(f) {
  return f.name.replace(/^\d{8,10}-/, "");
}
function matches() {
  const n = N(term),
    words = term.toUpperCase().trim().split(/\s+/).map(N).filter(Boolean);
  const out = [];
  if (term.trim() && !n) return out;
  for (const g of groups) {
    if ((brand && brand !== g.b) || (mode === "conflict" && !g.mix)) continue;
    let best = null,
      score = 0;
    for (const r of g.rows) {
      if (
        (src && r.f.id != src) ||
        (mode === "ref" && !r.r && !r.o) ||
        (mode === "list" && !r.price) ||
        (mode === "review" && !r.flag) ||
        (mode === "scan" && r.flag !== "OCR")
      )
        continue;
      const s = !n
        ? 1
        : g.n === n
          ? 10
          : r.alt.includes(n)
            ? 9
            : mode === "exact"
              ? 0
              : g.n.startsWith(n)
                ? 8
                : g.n.includes(n)
                  ? 7
                  : r.alt.some((k) => k.includes(n))
                    ? 6
                    : r.flat.includes(n)
                      ? 5
                      : words.every((w) => r.flat.includes(w))
                        ? 4
                        : words.length &&
                            words.every(
                              (w) => r.flat.includes(w) || r.hints.includes(w),
                            )
                          ? 2
                          : 0;
      if (s > score) {
        score = s;
        best = r;
      }
    }
    if (best) out.push({ g, r: best, s: score });
  }
  return n ? out.sort((a, b) => b.s - a.s) : out;
}
const rowHTML = ({ g, r, s }) =>
  '<div class="row" data-c="part" data-v="' +
  g.id +
  '" role="button" tabindex="0"><div><strong>' +
  E(g.b) +
  '</strong></div><div><b class="pn">' +
  E(g.code) +
  "</b>" +
  (s >= 9
    ? '<small><span class="tag">' +
      (s === 10
        ? t("Number match", "नंबर मिला")
        : t("Reference match", "रेफरेंस मिला")) +
      "</span></small>"
    : s === 2
      ? '<small><span class="tag grey">' +
        t("Related term", "संबंधित शब्द") +
        "</span></small>"
      : r.r || r.o
        ? '<small class="clamp">' +
          (r.r ? "Ref. " : label(r) + " ") +
          E(r.r || r.o) +
          "</small>"
        : "") +
  '</div><div><div class="desc clamp">' +
  E(r.d) +
  "</div>" +
  (r.a ? '<small class="clamp">' + E(r.a) + "</small>" : "") +
  "</div><div><strong>" +
  (g.mix ? t("Varies", "अलग-अलग") : money(r.price)) +
  "</strong><small>" +
  E(r.f.period || "") +
  "</small></div><div><strong>" +
  (r.f.sheet ? t("Sheet ", "शीट ") : t("Page ", "पृष्ठ ")) +
  r.p +
  "</strong><small>" +
  (r.flag
    ? '<span class="tag amber">' + E(notes()[r.flag]) + "</span>"
    : g.rows.length > 1
      ? g.rows.length + " " + t("entries", "प्रविष्टियाँ")
      : "") +
  "</small></div>" +
  ic("go") +
  "</div>";
function rowsHTML(list) {
  return (
    '<div class="paper"><div class="row top">' +
    [
      t("Brand", "ब्रांड"),
      t("Part number", "पार्ट नंबर"),
      t("Description & application", "विवरण और मॉडल"),
      t("Listed INR", "सूची कीमत"),
      t("Source", "स्रोत"),
      "",
    ]
      .map((x) => "<span>" + x + "</span>")
      .join("") +
    "</div>" +
    list.map(rowHTML).join("") +
    "</div>"
  );
}
async function textData() {
  if (!pageText) pageText = unpack("raw");
  return (await pageText).concat(extras.map((f) => f.pages));
}
let seq = 0;
async function draw() {
  if (!$("chips")) return;
  const version = ++seq;
  const bs = [
    "",
    ...[...brands.keys()]
      .sort((a, b) => brands.get(b) - brands.get(a))
      .slice(0, 12),
  ];
  if (brand && !bs.includes(brand)) bs.splice(1, 0, brand);
  $("chips").innerHTML = bs
    .map(
      (x) =>
        '<button class="chip ' +
        (x === brand ? "on" : "") +
        '" data-c="brand" data-v="' +
        E(x) +
        '">' +
        E(x || t("All", "सभी")) +
        " <i>" +
        fmt(x ? brands.get(x) : groups.length) +
        "</i></button>",
    )
    .join("");
  $("reset").innerHTML =
    term || brand || mode || src
      ? btn(t("Clear", "हटाएँ"), "home", "", "mini link", "x")
      : "";
  if (src)
    $("reset").innerHTML +=
      ' <span class="tag grey">' +
      E(fileName(files.find((f) => f.id == src))) +
      "</span>";
  $("b").value = brand;
  $("mode").value = mode;
  if (mode === "docs") {
    $("results").innerHTML = t("Reading source text…", "टेक्स्ट पढ़ रहे हैं…");
    const body = await textData();
    if (version !== seq || !$("results")) return;
    const q = N(term),
      words = term.toUpperCase().split(/\s+/).map(N).filter(Boolean);
    results = [];
    body.forEach((pages, i) => {
      const f = files[i];
      if (
        (src && f.id != src) ||
        (brand && brand !== f.brand && !f.rows.some((r) => r[8] === brand))
      )
        return;
      pages.forEach((v, j) => {
        if (!v.trim()) return;
        const z = N(v);
        if (!q || z.includes(q) || words.every((w) => z.includes(w)))
          results.push({ i, p: j + 1, body: v, f });
      });
    });
  } else results = matches();
  const docs = mode === "docs",
    n = results.length;
  page = Math.min(page, Math.max(0, Math.ceil(n / limit) - 1));
  const sample = results.slice(page * limit, (page + 1) * limit);
  $("count").textContent =
    fmt(n) +
    " " +
    (docs
      ? t(n === 1 ? "page" : "pages", "पृष्ठ")
      : t(n === 1 ? "match" : "matches", "नतीजे"));
  $("results").innerHTML =
    (docs
      ? '<p class="note">' +
        t(
          "These are page mentions. Confirm the row in the original file.",
          "ये शब्द पृष्ठ पर मिले हैं। मूल फाइल में पंक्ति जाँचें।",
        ) +
        "</p>"
      : term && mode !== "exact"
        ? '<div class="bar note" style="margin:0 0 13px">' +
          t(
            "Looking for a code inside a diagram or table?",
            "तालिका के अंदर ढूँढें",
          ) +
          btn(
            t("Search page text", "पृष्ठ में खोजें"),
            "pages",
            "",
            "link",
            "search",
          ) +
          "</div>"
        : "") +
    (n
      ? docs
        ? sample
            .map(
              (x) =>
                '<div class="panel"><div class="bar"><b>' +
                E(brief(x)) +
                "</b>" +
                btn(
                  t("Read page", "पृष्ठ पढ़ें"),
                  "source",
                  x.f.id + ":" + x.p,
                  "link",
                ) +
                '</div><p class="small">' +
                E(x.f.name) +
                '</p><p class="clamp">' +
                E(
                  x.body.split("\n").find((l) => N(l).includes(N(term))) ||
                    x.body.slice(0, 255),
                ) +
                "</p></div>",
            )
            .join("")
        : rowsHTML(sample)
      : '<div class="empty paper"><h3>' +
        t("No match in this selection", "नतीजा नहीं मिला") +
        "</h3><p>" +
        t(
          "Check the digits, remove filters or search the original page text.",
          "नंबर जाँचें या फ़िल्टर हटाएँ।",
        ) +
        "</p>" +
        (docs
          ? btn(t("Clear filters", "हटाएँ"), "home")
          : btn(t("Search page text", "पृष्ठ में खोजें"), "pages")) +
        "</div>") +
    (n > 0
      ? '<div class="pager"><small>' +
        fmt(page * limit + 1) +
        "–" +
        fmt(Math.min((page + 1) * limit, n)) +
        " / " +
        fmt(n) +
        '</small><div class="actions">' +
        (page ? btn("← " + t("Previous", "पीछे"), "prev") : "") +
        ((page + 1) * limit < n ? btn(t("Next", "आगे") + " →", "next") : "") +
        "</div></div>"
      : "") +
    '<p class="note">' +
    priceNote() +
    "</p>";
}
function showPart(id) {
  const g = groups[id],
    match = results.find((x) => x.g === g)?.r,
    rs = g.rows.slice().sort((a, b) => (b === match) - (a === match));
  let similar = new Set();
  for (const k of [g.n, ...rs.flatMap((r) => r.alt)])
    for (const p of lookup.get(k) || []) if (p !== g) similar.add(p);
  pop(
    g.b + " · " + g.code,
    '<div class="bar"><span class="cap">' +
      rs.length +
      " " +
      t(
        rs.length === 1 ? "source entry" : "source entries",
        "मूल प्रविष्टियाँ",
      ) +
      "</span>" +
      btn(t("Copy number", "नंबर कॉपी करें"), "copy", g.code, "btn", "copy") +
      "</div>" +
      (g.mix
        ? '<div class="info">' +
          t(
            "Multiple prices found. Check the edition, pack and application for each row.",
            "अलग-अलग कीमतें हैं। तारीख, पैक और मॉडल जाँचें।",
          ) +
          "</div>"
        : "") +
      '<p class="note">' +
      priceNote() +
      "</p>" +
      (similar.size
        ? '<div class="panel"><b>' +
          t("Same number in other records", "दूसरी प्रविष्टियों में यही नंबर") +
          '</b><p class="small">' +
          t(
            "These matches do not establish interchangeability.",
            "नंबर मिलने से फिटमेंट की पुष्टि नहीं होती।",
          ) +
          '</p><div class="actions">' +
          [...similar]
            .slice(0, 16)
            .map((x) => btn(x.b + " · " + x.code, "part", x.id, "mini link"))
            .join("") +
          "</div></div>"
        : "") +
      rs
        .map(
          (r) =>
            '<div class="panel"><div class="bar"><span class="tag ' +
            (r.flag ? "amber" : "grey") +
            '">' +
            E(notes()[r.flag] || t("Catalogue row", "कैटलॉग पंक्ति")) +
            "</span><b>" +
            money(r.price) +
            " " +
            E(r.f.period) +
            "</b></div><h3>" +
            E(r.d) +
            "</h3><p>" +
            E(r.a) +
            "</p>" +
            (r.r || r.o
              ? '<div class="actions">' +
                (r.r
                  ? btn("Ref. " + r.r, "q", r.r, "mini link", "search")
                  : "") +
                (r.o
                  ? btn(label(r) + " " + r.o, "q", r.o, "mini link", "search")
                  : "") +
                "</div>"
              : "") +
            '<p class="small" style="margin-top:14px">' +
            E(r.f.name) +
            '</p><div class="actions">' +
            btn(
              (r.f.sheet ? t("Sheet ", "शीट ") : t("Read page ", "पृष्ठ ")) +
                r.p,
              "source",
              r.f.id + ":" + r.p + ":" + g.id,
              "link",
              "list",
            ) +
            btn(
              t("Copy filename", "फाइल नाम कॉपी करें"),
              "copy",
              r.f.name,
              "mini ghost",
              "copy",
            ) +
            "</div></div>",
        )
        .join(""),
  );
}
async function source(v) {
  const [id, p, back] = v.split(":").map(Number),
    i = files.findIndex((x) => x.id === id),
    f = files[i];
  let body = (await textData())[i][p - 1] || "",
    target = Number.isInteger(back) ? groups[back].code : term;
  const mark = target && body.split("\n").find((x) => N(x).includes(N(target)));
  let b = body
    ? body
        .split("\n")
        .map((x) => (x === mark ? "<mark>" + E(x) + "</mark>" : E(x)))
        .join("\n")
    : t("No readable text. Check the original PDF.", "मूल PDF में जाँचें।");
  pop(
    brief({ f, p }),
    "<p>" +
      E(f.name) +
      '</p><div class="actions">' +
      (Number.isInteger(back)
        ? btn(t("Back to part", "पार्ट पर वापस"), "part", back)
        : "") +
      btn(
        t("Copy filename", "फाइल नाम कॉपी करें"),
        "copy",
        f.name,
        "link",
        "copy",
      ) +
      '<a href="' +
      DRIVE +
      '" target="_blank" rel="noopener noreferrer">Drive ↗</a></div><div class="panel"><small>' +
      t(
        "Extracted text may lose column alignment. Verify against the original.",
        "टेक्स्ट में कॉलम बदल सकते हैं। मूल पृष्ठ जाँचें।",
      ) +
      "</small><pre>" +
      b +
      '</pre><div class="bar">' +
      (p > 1 ? btn("← " + (p - 1), "source", id + ":" + (p - 1)) : "") +
      (p < f.count ? btn(p + 1 + " →", "source", id + ":" + (p + 1)) : "") +
      "</div></div>",
  );
  const m = D.querySelector("mark");
  if (m) m.parentElement.scrollTop = m.offsetTop - 60;
}
function bulk() {
  $("main").innerHTML =
    "<h1>" +
    t("Bulk lookup", "एक साथ खोजें") +
    '</h1><p style="margin-top:12px">' +
    t(
      "Paste up to 500 numbers, one per line. Spaces, dashes and dots are ignored. Leading zeros are kept.",
      "एक बार में 500 नंबर तक डालें। हर लाइन में एक नंबर लिखें। शुरू के शून्य बने रहेंगे।",
    ) +
    '</p><div class="panel"><textarea id="many" rows="6" style="width:100%" aria-label="Part numbers" placeholder="…">' +
    E(bulkItems.join("\n")) +
    '</textarea><div class="bar" style="margin-top:10px"><div class="actions">' +
    btn(t("Look up list", "सूची खोजें"), "run", "", "btn primary", "search") +
    btn(t("Try example", "उदाहरण"), "sample", "", "link") +
    "</div>" +
    btn(t("Export matches", "डाउनलोड करें"), "exportBulk", "", "btn", "out") +
    '</div></div><div id="bulkResults"></div>';
  if (bulkItems.length) runList();
}
function runList() {
  const x = $("many")
    .value.trim()
    .split(/[\n,;\t]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (x.length > 500 || !x.length) {
    tip(t("Enter 1 to 500 numbers", "1 से 500 नंबर डालें"));
    return false;
  }
  bulkItems = x;
  const count = x.filter((k) => lookup.has(N(k))).length;
  $("bulkResults").innerHTML =
    '<div class="intro"><h2>' +
    count +
    " / " +
    x.length +
    " " +
    t("numbers found", "नंबर मिले") +
    "</h2></div>" +
    x
      .map((k) => {
        const found = Array.from(lookup.get(N(k)) || []);
        return (
          '<div class="panel bar"><b>' +
          E(k) +
          '</b><div class="actions">' +
          (found.length
            ? found
                .map((g) => btn(g.b + " · " + g.code, "part", g.id, "link"))
                .join("")
            : btn(
                t(
                  "No exact match · check text",
                  "नंबर नहीं मिला · पृष्ठ खोजें",
                ),
                "pageq",
                k,
                "link",
              )) +
          "</div></div>"
        );
      })
      .join("");
  return true;
}
function sources() {
  $("main").innerHTML =
    '<div class="bar"><h1>' +
    t("Source files", "स्रोत फाइलें") +
    '</h1><a class="btn" href="' +
    DRIVE +
    '" target="_blank" rel="noopener noreferrer">' +
    ic("folder") +
    'Google Drive ↗</a></div><p style="margin-top:12px">' +
    files.length +
    " " +
    t("distinct source files.", "अलग फाइलें।") +
    '</p><div class="field compact">' +
    ic("search") +
    '<input id="docFilter" type="search" aria-label="File search" placeholder="' +
    t("Filter by filename or brand", "फाइल या ब्रांड खोजें") +
    '" value="' +
    E(docQuery) +
    '"></div><div id="sourcegrid" class="grid"></div>';
  function cards() {
    $("sourcegrid").innerHTML =
      files
        .filter((f) => N(f.brand + f.name).includes(N(docQuery)))
        .sort((a, b) =>
          b.id >= 100 && a.id < 100
            ? 1
            : a.id >= 100 && b.id < 100
              ? -1
              : a.brand.localeCompare(b.brand),
        )
        .map(
          (f) =>
            '<div class="panel"><div class="bar"><h3>' +
            E(f.brand) +
            '</h3><span class="tag grey">' +
            E(f.period || f.name.split(".").pop().toUpperCase()) +
            "</span></div><b>" +
            E(fileName(f)) +
            '</b><span class="small">' +
            fmt(f.rows.length) +
            " " +
            t("rows", "पंक्तियाँ") +
            " · " +
            f.count +
            " " +
            (f.sheet ? t("sheets", "शीट") : t("pages", "पृष्ठ")) +
            "</span>" +
            (f.dupes?.length
              ? "<small>" +
                t("Duplicate excluded", "कॉपी हटाई गई") +
                " · " +
                E(f.dupes[0]) +
                "</small>"
              : "") +
            '<div class="bar">' +
            btn(
              f.rows.length
                ? t("Browse parts", "पार्ट्स देखें")
                : t("Search text", "टेक्स्ट देखें"),
              "doc",
              f.id,
              "link",
              "go",
            ) +
            btn(
              t("Filename", "फाइल नाम"),
              "copy",
              f.name,
              "mini ghost",
              "copy",
            ) +
            "</div></div>",
        )
        .join("") || "<p>" + t("No files found", "कोई फाइल नहीं मिली") + "</p>";
  }
  $("docFilter").oninput = (e) => {
    docQuery = e.target.value;
    cards();
  };
  cards();
}
function download(file, blob) {
  const u = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = u;
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 40000);
}
function excel(lines, name) {
  if (!lines.length) return;
  const csv = lines
    .map((a) =>
      a
        .map(
          (v) =>
            '"' +
            String(v ?? "")
              .replace(/^[\s]*[=+@-]/, "'$&")
              .replace(/"/g, '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  download(
    "SpareBucket-" + name + ".csv",
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  tip(
    t(
      "CSV ready. Import part numbers as text.",
      "CSV में पार्ट नंबर को टेक्स्ट चुनें।",
    ),
  );
}
function output(isBulk) {
  let rows = [
    [
      "Query",
      "Brand",
      "Part number",
      "Description",
      "Application / detail",
      "Reference",
      "Old / drawing",
      "Historical INR",
      "Edition",
      "File",
      "Page or sheet",
      "Review",
    ],
  ];
  const add = (q, g, r) =>
    rows.push([
      q,
      g.b,
      g.code,
      r.d,
      r.a,
      r.r,
      r.o,
      r.price,
      r.f.period,
      r.f.name,
      r.p,
      r.flag,
    ]);
  if (isBulk) {
    if (!runList()) return;
    for (const k of bulkItems) {
      const hits = lookup.get(N(k));
      if (!hits) {
        rows.push([k, "No match"]);
        continue;
      }
      for (const g of hits)
        for (const r of g.rows)
          if (g.n === N(k) || r.alt.includes(N(k))) add(k, g, r);
    }
  } else if (mode === "docs") {
    rows = [
      ["Query", "Source", "Page or sheet"],
      ...results.map((x) => [term, x.f.name, x.p]),
    ];
  } else
    for (const { g } of results)
      for (const r of g.rows)
        if (
          (!src || r.f.id == src) &&
          (mode !== "ref" || r.r || r.o) &&
          (mode !== "list" || r.price) &&
          (mode !== "review" || r.flag) &&
          (mode !== "scan" || r.flag === "OCR") &&
          (mode !== "exact" ||
            !N(term) ||
            N(term) === g.n ||
            r.alt.includes(N(term)))
        )
          add(term, g, r);
  excel(rows, isBulk ? "Bulk" : "Catalogue");
}
function about() {
  pop(
    t("About the catalogue", "कैटलॉग की जानकारी"),
    "<p>" +
      t(
        "Each result groups a supplier label and a printed code. Use the source file and page to check details.",
        "सप्लायर लेबल और पार्ट नंबर के अनुसार नतीजे दिखते हैं। विवरण के लिए स्रोत देखें।",
      ) +
      '</p><div class="panel"><b>' +
      t("How to read a match", "नतीजा कैसे पढ़ें") +
      "</b><p>" +
      t(
        "The same printed number can refer to different packs or vehicles. References are printed associations, not confirmation of a substitute. A code may also appear in an illustration that has no searchable text.",
        "एक नंबर अलग गाड़ियों या पैक के लिए हो सकता है। रेफरेंस से फिटमेंट की गारंटी नहीं है। चित्रों में लिखे कुछ नंबर खोज में नहीं मिलेंगे।",
      ) +
      "</p><p>" +
      priceNote() +
      "</p><p>" +
      t(
        "Check amber labels against the original, especially scanned codes. Some part names come from section headings. The pages preserve catalogue wording.",
        "पीले निशान वाले नंबर मूल फाइल में जाँचें। कुछ नाम अनुभाग के शीर्षक से लिए गए हैं।",
      ) +
      '</p></div><div class="panel"><b>' +
      t("Private use", "निजी उपयोग") +
      "</b><p>" +
      t(
        "This private Cloudflare app stores catalogue rows and extracted page text. Only share access with trusted staff. Imports stay in your tab until saved.",
        "इस निजी Cloudflare ऐप में सप्लायर का डेटा है। नई फाइलें सेव करने तक इसी टैब में रहती हैं।",
      ) +
      "</p></div>",
  );
}
function go(q = "", m = "") {
  D.close();
  reset();
  view = "finder";
  term = q;
  mode = m;
  layout();
  scrollTo(0, 0);
}
async function act(c, v) {
  if (c === "close") return D.close();
  if (c === "home") return go();
  if (c === "q" || c === "pageq") return go(v, c === "q" ? "" : "docs");
  if (c === "brand") {
    D.close();
    brand = v;
    src = "";
    page = 0;
    draw();
    return;
  }
  if (c === "brands")
    return pop(
      t("All brands", "सभी ब्रांड"),
      '<div class="actions">' +
        [...brands.keys()]
          .sort()
          .map((b) => btn(b + " · " + fmt(brands.get(b)), "brand", b, "chip"))
          .join("") +
        "</div>",
    );
  if (c === "view") {
    view = v;
    layout();
    scrollTo(0, 0);
  }
  if (c === "doc") {
    reset();
    src = v;
    mode = files.find((f) => f.id == v).rows.length ? "" : "docs";
    view = "finder";
    layout();
    scrollTo(0, 0);
  }
  if (c === "lang") {
    hi = !hi;
    document.documentElement.lang = hi ? "hi" : "en";
    layout();
  }
  if (c === "next" || c === "prev") {
    page += c === "next" ? 1 : -1;
    await draw();
    $("results").scrollIntoView();
  }
  if (c === "part") showPart(+v);
  if (c === "source") await source(v);
  if (c === "sample") {
    $("many").value = examples().join("\n");
    runList();
  }
  if (c === "run") runList();
  if (c === "about") about();
  if (c === "pages") {
    page = 0;
    mode = "docs";
    draw();
  }
  if (c === "copy") {
    try {
      await navigator.clipboard.writeText(v);
      tip(t("Copied", "कॉपी हो गया"));
    } catch {
      prompt(t("Copy this text", "कॉपी करें"), v);
    }
  }
  if (c === "export" || c === "exportBulk") {
    if (c === "export") await draw();
    output(c === "exportBulk");
  }
  if (c === "upload") upload();
  if (c === "watch") await chooseWatch();
  if (c === "stopWatch") stopWatch();
  if (c === "checkNow") await checkFolder();
  if (c === "reviewNew") await reviewNew();
  if (c === "files" || c === "folder")
    $(c === "folder" ? "folderpick" : "filepick").click();
  if (c === "save") reviewSave();
  if (c === "cloud") settings();
  if (c === "commit") await commitCloud();
  if (c === "restore") askRestore();
  if (c === "rollback") await undoCloud();
  if (c === "backup") await backup();
  if (c === "pickBackup") $("initial").click();
  if (c === "apply") applyStage();
}
document.addEventListener("click", (e) => {
  const k = e.target.closest("[data-c]");
  if (k)
    act(k.dataset.c, k.dataset.v).catch((err) => {
      console.error(err);
      tip(t("Could not complete that action", "फिर से कोशिश करें"));
    });
});
document.addEventListener("keydown", (e) => {
  if (e.target.matches("[role=button]") && ["Enter", " "].includes(e.key)) {
    e.preventDefault();
    e.target.click();
  }
  if (
    e.key === "/" &&
    !D.open &&
    !["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName) &&
    $("q")
  ) {
    e.preventDefault();
    $("q").focus();
  }
});
