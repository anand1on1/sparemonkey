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

import { build } from "esbuild";
const office = await build({
  entryPoints: ["client/shop/app/store.jsx"],
  bundle: true,
  jsx: "automatic",
  minify: true,
  write: false,
  legalComments: "eof",
  define: { "process.env.NODE_ENV": '"production"' },
});
const officeCSS =
  read("client/shop/app/desk.css") +
  read("storefront/src/shop.css").replace(/url\([^)]+\)/g, "none") +
  "\n:root{--orange:#5149ca}body{font-family:system-ui,Arial,sans-serif}main{padding-bottom:42px}";
writeFileSync(
  "dist/shop.html",
  '<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SpareBucket • Private shop</title><style>' +
    officeCSS +
    '</style></head><body><div id="root"></div><script>' +
    office.outputFiles[0].text.replaceAll(/<\/script/gi, "<\\/script") +
    "</script></body></html>",
);
writeFileSync("dist/price.html", read("client/shop/price-worker.js"));
