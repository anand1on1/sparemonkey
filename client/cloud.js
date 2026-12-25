// Only the packed catalogue, illustration and Drive link are shared with the private Worker.
let revision = 0,
  saved = 0,
  admin = false,
  DRIVE = "",
  seed = [],
  snapshot = null,
  staged = null,
  saving = false;
const sizeLimit = 12 * 1024 * 1024;
function stamp() {
  return (
    "v" +
    revision +
    " · " +
    new Date(saved).toLocaleString(hi ? "hi-IN" : "en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }) +
    " IST"
  );
}
function examples() {
  return [
    ...new Set(
      [
        groups[0]?.rows[0].r,
        ...seed,
        ...groups.slice(0, 5).map((g) => g.code),
      ].filter(Boolean),
    ),
  ].slice(0, 4);
}
function landing(message, allow) {
  $("app").innerHTML =
    '<header><div class="wrap">' +
    logo +
    '</div></header><main class="wrap"><div class="hero"><div class="eyebrow">Private workspace</div><h1>Spare parts finder</h1><p>' +
    E(message) +
    "</p></div>" +
    (allow
      ? '<div class="panel"><h2>Import the first catalogue</h2><p>Choose your downloaded SpareBucket Finder HTML or a private .sbc backup. Review the counts before saving. Keep this file outside GitHub.</p><br>' +
        btn(
          "Choose finder or backup",
          "pickBackup",
          "",
          "btn primary",
          "folder",
        ) +
        "</div>"
      : "") +
    "</main>";
}
async function api(route, options = {}) {
  const res = await fetch("/api/" + route, {
    cache: "no-store",
    redirect: "error",
    ...options,
  });
  if (!res.ok)
    throw Error(
      {
        403: "Access denied. Sign in again with the permitted email.",
        409: "A newer revision is already saved. Download any pending changes as a backup, then refresh and reapply them.",
        413: "The full catalogue exceeds 12 MiB. Reduce the total size.",
      }[res.status] ||
        "Cloud save failed. Check your connection and try again.",
    );
  return res;
}
function validPacket(s) {
  if (
    !s ||
    !/^https:\/\/drive\.google\.com\/drive\/folders\/[A-Za-z0-9_-]+(?:\?usp=sharing)?$/.test(
      s.drive,
    )
  )
    throw Error("Expected a SpareBucket Finder with a Google Drive folder.");
  for (const k of ["core", "raw", "adds", "photo"])
    if (typeof s[k] !== "string" || /[^A-Za-z0-9+/=]/.test(s[k]))
      throw Error("Invalid catalogue block.");
  if (
    !Array.isArray(s.seed) ||
    s.seed.length > 30 ||
    s.seed.some((x) => typeof x !== "string")
  )
    throw Error("Invalid example list.");
  if (s.photo && !s.photo.startsWith("/9j/")) throw Error("Unsupported cover.");
  return s;
}
function readOffline(html) {
  // Parse only base64 blocks and literal metadata. Never execute or display imported markup.
  const data = {};
  for (const k of ["core", "raw", "adds"]) {
    const start = "<" + 'script type="app/packed" id="' + k + '">',
      i = html.indexOf(start),
      j = html.indexOf("<" + "/script>", i);
    if (i < 0 || j < 0)
      throw Error("Choose the exported SpareBucket Finder HTML file.");
    data[k] = html.slice(i + start.length, j).trim();
  }
  data.drive =
    html.match(
      /https:\/\/drive\.google\.com\/drive\/folders\/[A-Za-z0-9_-]+(?:\?usp=sharing)?/,
    )?.[0] || "";
  data.photo =
    html.match(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/)?.[1] || "";
  data.seed = (html.match(/const seed=\[([^\]]{0,1400})\]/)?.[1] || "")
    .split(",")
    .map((a) => a.trim().replace(/^'|'$/g, ""))
    .filter(Boolean);
  return validPacket(data);
}
async function decode(x) {
  const json = async (k) => {
    const b = Uint8Array.from(atob(x[k]), (c) => c.charCodeAt(0));
    return new Response(
      new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip")),
    ).json();
  };
  const base = await json("core"),
    extra = x.adds ? await json("adds") : [];
  if (!Array.isArray(base) || !base.length || !Array.isArray(extra))
    throw Error("Invalid catalogue");
  const fs = [...base, ...extra];
  for (const f of fs) {
    if (
      !Number.isSafeInteger(f.id) ||
      typeof f.brand !== "string" ||
      typeof f.name !== "string" ||
      !Number.isSafeInteger(f.count) ||
      !Array.isArray(f.rows) ||
      f.rows.some(
        (r) =>
          !Array.isArray(r) ||
          typeof r[0] !== "string" ||
          typeof r[1] !== "string" ||
          !Number.isSafeInteger(r[6]) ||
          r[6] < 1 ||
          r[6] > f.count ||
          !(r[5] === "" || Number.isFinite(r[5])) ||
          r.slice(2, 5).some((v) => typeof v !== "string") ||
          (r[8] && typeof r[8] !== "string"),
      )
    )
      throw Error("The file contains malformed source rows.");
  }
  return { base, extra, fs };
}
async function activate(s) {
  validPacket(s);
  const { base, extra } = await decode(s);
  snapshot = s;
  DRIVE = s.drive;
  seed = s.seed;
  all = base;
  extras = extra;
  pageText = null;
  $("raw").textContent = s.raw;
  if (s.photo)
    document.documentElement.style.setProperty(
      "--photo",
      "url(data:image/jpeg;base64," + s.photo + ")",
    );
  dirty = false;
  indexData();
  reset();
  view = "finder";
  layout();
}
async function pack() {
  if (!dirty) return snapshot;
  const b = new Uint8Array(
    await new Response(
      new Blob([JSON.stringify(extras)])
        .stream()
        .pipeThrough(new CompressionStream("gzip")),
    ).arrayBuffer(),
  );
  let raw = "";
  for (let i = 0; i < b.length; i += 16384)
    raw += String.fromCharCode(...b.subarray(i, i + 16384));
  return { ...snapshot, adds: btoa(raw) };
}
async function getCloud() {
  const result = await api("catalogue");
  revision = Number(result.headers.get("X-Revision"));
  saved = Number(result.headers.get("X-Saved"));
  const data = await result.json();
  if (data) await activate(data);
  else
    landing(
      admin
        ? "Your private workspace is connected. No supplier data has been imported yet."
        : "The administrator has not added a catalogue yet.",
      admin,
    );
}
async function backup() {
  if (!admin || !snapshot) return;
  download(
    "SpareBucket-private-v" + revision + (dirty ? "-pending" : "") + ".sbc",
    new Blob([JSON.stringify(await pack())], {
      type: "application/octet-stream",
    }),
  );
}
function settings() {
  pop(
    t("My catalogue", "मेरा कैटलॉग"),
    '<div class="eyebrow">' +
      t("Private workspace", "निजी कैटलॉग") +
      "</div><h3>" +
      E(stamp()) +
      "</h3><p>" +
      fmt(groups.length) +
      " " +
      t("part numbers", "पार्ट नंबर") +
      " · " +
      files.length +
      " " +
      t("files", "फाइलें") +
      '</p><div class="panel"><b>' +
      t("Your access", "आपका अधिकार") +
      " · " +
      (admin ? t("Administrator", "एडमिन") : t("Read only", "केवल पढ़ें")) +
      "</b><p>" +
      t(
        "Everyone allowed into this workspace can read supplier prices and source text.",
        "इस कैटलॉग के सभी सदस्य सप्लायर की कीमतें और मूल टेक्स्ट देख सकते हैं।",
      ) +
      "</p></div>" +
      (admin
        ? '<div class="actions">' +
          '<a class="btn primary" href="/shop">' +
          t("Shop admin", "दुकान प्रबंधन") +
          "</a>" +
          btn(t("Private backup", "बैकअप"), "backup", "", "btn", "out") +
          btn(t("Import a snapshot", "बैकअप खोलें"), "pickBackup") +
          (revision > 1 && !dirty
            ? btn(t("Restore previous version", "पिछला संस्करण"), "restore")
            : "") +
          "</div>"
        : "") +
      '<div class="actions"><a rel="noreferrer" href="/cdn-cgi/access/logout">' +
      t("Sign out", "साइन आउट") +
      "</a></div>",
  );
}
function reviewSave() {
  if (!admin) return;
  staged = null;
  confirmSave(
    files.length,
    files.reduce((n, f) => n + f.rows.length, 0),
    false,
  );
}
function confirmSave(n, rows, change) {
  pop(
    t("Review shared catalogue", "कैटलॉग जाँचें"),
    "<h3>" +
      n +
      " " +
      t("files", "फाइलें") +
      " · " +
      fmt(rows) +
      " " +
      t("source rows", "पंक्तियाँ") +
      '</h3><div class="info">' +
      t(
        "Saving shares part numbers, supplier rates, extracted text and the Drive link with authorised users of this Cloudflare workspace. Original PDFs stay on your device.",
        "सेव करने पर अधिकृत सदस्य पार्ट नंबर, कीमत, टेक्स्ट और Drive लिंक देख पाएँगे। मूल PDF अपलोड नहीं होगी।",
      ) +
      "</div><p>" +
      (change
        ? t(
            "This replaces the shared snapshot. Download a private backup first if you need to keep older revisions.",
            "यह साझा कैटलॉग बदल देगा।",
          )
        : t(
            "This updates the private finder only.",
            "केवल निजी कैटलॉग अपडेट होगा।",
          )) +
      '</p><div class="actions">' +
      btn(
        t("Save to Cloudflare", "क्लाउड में सेव करें"),
        "commit",
        "",
        "btn primary",
      ) +
      btn(t("Cancel", "रद्द करें"), "close") +
      '</div><p id="status" role="status"></p>',
  );
}
$("initial").onchange = async (event) => {
  if (!admin) return;
  const f = event.target.files[0];
  event.target.value = "";
  if (!f) return;
  try {
    const text = await f.text(),
      s = validPacket(
        f.name.endsWith(".sbc") ? JSON.parse(text) : readOffline(text),
      );
    const { fs } = await decode(s);
    const pages = await new Response(
      new Blob([Uint8Array.from(atob(s.raw), (c) => c.charCodeAt(0))])
        .stream()
        .pipeThrough(new DecompressionStream("gzip")),
    ).json();
    if (
      !Array.isArray(pages) ||
      !pages.every(
        (a) => Array.isArray(a) && a.every((i) => typeof i === "string"),
      )
    )
      throw Error("Invalid page text.");
    staged = s;
    confirmSave(
      fs.length,
      fs.reduce((a, v) => a + v.rows.length, 0),
      revision > 0,
    );
  } catch (e) {
    pop("Check the file", "<p>" + E(e.message) + "</p>");
  }
};
function askRestore() {
  pop(
    t("Restore previous catalogue", "पिछला संस्करण वापस लाएँ"),
    "<p>" +
      t(
        "Everyone will see the preceding snapshot when they reload. The current snapshot will be retained for one undo.",
        "दोबारा खोलने पर सभी को पिछला संस्करण दिखेगा।",
      ) +
      '</p><div class="actions">' +
      btn(t("Restore", "वापस लाएँ"), "rollback", "", "btn primary") +
      btn(t("Cancel", "रद्द करें"), "close") +
      '</div><p id="status"></p>',
  );
}
async function submitChange(restore) {
  if (!admin || saving) return;
  saving = true;
  const status = $("status");
  status.textContent = t("Saving…", "सेव हो रहा है…");
  try {
    const data = restore ? null : staged || (await pack()),
      body = JSON.stringify(data);
    if (new TextEncoder().encode(body).byteLength > sizeLimit)
      throw Error(
        "The full catalogue exceeds 12 MiB. Keep a private backup and reduce the total size before saving.",
      );
    const r = await api(restore ? "restore" : "catalogue", {
      method: restore ? "POST" : "PUT",
      headers: {
        "content-type": "application/json",
        "if-match": '"' + revision + '"',
        "x-sparebucket-write": "1",
      },
      body,
    });
    const a = await r.json();
    revision = a.version;
    saved = a.saved;
    dirty = false;
    D.close();
    staged = null;
    if (restore) await getCloud();
    else await activate(data);
    tip(t("Shared catalogue updated", "कैटलॉग अपडेट हुआ"));
  } catch (e) {
    status.textContent = e.message;
  } finally {
    saving = false;
  }
}
function commitCloud() {
  return submitChange(false);
}
function undoCloud() {
  return submitChange(true);
}
window.addEventListener("beforeunload", (e) => {
  if (dirty || saving) {
    e.preventDefault();
    e.returnValue = "";
  }
});
(async () => {
  try {
    admin = (await (await api("session")).json()).role === "admin";
    await getCloud();
  } catch (e) {
    landing(
      "Could not open the catalogue. Refresh to sign in again or ask the administrator to check Cloudflare Access.",
      false,
    );
  }
})();
