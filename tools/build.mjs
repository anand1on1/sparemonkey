import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { Script } from "node:vm";
const read = (f) => readFileSync(f, "utf8");
const packed = (f) =>
  gzipSync(readFileSync(f), { level: 9 }).toString("base64");
const fonts = ["figtree", "plus-jakarta-sans"];
let css = read("client/finder.css");
for (const name of fonts)
  css = css.replace(
    "FONT_" + name,
    readFileSync(
      "node_modules/@fontsource-variable/" +
        name +
        "/files/" +
        name +
        "-latin-wght-normal.woff2",
    ).toString("base64"),
  );
const code = ["finder", "imports", "cloud"]
  .map((n) => read("client/" + n + ".js"))
  .join("\n");
new Script(code);
if (/<\/script/i.test(code)) throw Error("Unexpected script end tag");
const license = [
  "vendor/xlsx.LICENSE",
  "node_modules/pdfjs-dist/LICENSE",
  "node_modules/jszip/LICENSE.markdown",
  ...fonts.map((n) => "node_modules/@fontsource-variable/" + n + "/LICENSE"),
]
  .map(read)
  .join("\n")
  .replaceAll("--", "- -");
let doc = read("client/page.html")
  .replace("/*STYLE*/", () => css)
  .replace("/*SCRIPT*/", () => code)
  .replace("LICENCES_TEXT", () => license);
for (const [key, file] of Object.entries({
  XLSX_SRC: "vendor/xlsx.js",
  PDF_SRC: "node_modules/pdfjs-dist/build/pdf.min.mjs",
  WORKER_SRC: "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
  ZIP_SRC: "node_modules/jszip/dist/jszip.min.js",
}))
  doc = doc.replace(key, packed(file));
if (
  /drive\.google\.com\/drive\/folders\/[\w-]{10,}|id="(?:core|raw|adds)">[^<]/.test(
    doc,
  )
)
  throw Error("Private data found in app shell");
mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", doc);
console.log("Built empty application shell. No supplier database is bundled.");

const sqlJs = read("node_modules/sql.js/dist/sql-wasm.js");
const wasm = readFileSync("node_modules/sql.js/dist/sql-wasm.wasm").toString(
  "base64",
);
const importer = read("worker/migration.html")
  .replace("/*SQL_BOOT*/", () => sqlJs + "\n" + read("client/pack-live.js"))
  .replace("WASM_BYTES", () => wasm)
  .replace(
    "<!-- LICENSE -->",
    () =>
      "<" +
      "!--" +
      read("node_modules/sql.js/LICENSE").replaceAll("--", "- -") +
      "-->",
  );
writeFileSync("dist/migration.html", importer);
