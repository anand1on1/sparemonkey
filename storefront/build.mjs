import { build } from "esbuild";
import { cp, copyFile, rm, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
await rm("dist", { force: true, recursive: true });
await cp("public", "dist", { recursive: true });
await mkdir("dist/assets");
for (const face of ["figtree", "plus-jakarta-sans"]) {
  const path = "node_modules/@fontsource-variable/" + face;
  await copyFile(
    path + "/files/" + face + "-latin-wght-normal.woff2",
    "dist/" + face + ".woff2",
  );
  await copyFile(path + "/LICENSE", "dist/" + face + "-LICENSE.txt");
}
const result = await build({
  entryPoints: ["src/main.jsx", "src/look.css"],
  outdir: "dist/assets",
  bundle: true,
  jsx: "automatic",
  legalComments: "eof",
  minify: true,
  write: false,
  external: ["/sb-store/*", "/*.woff2"],
  define: { "process.env.NODE_ENV": '"production"' },
});
const paths = {};
for (const file of result.outputFiles) {
  const hash = createHash("sha256")
    .update(file.contents)
    .digest("hex")
    .slice(0, 16);
  const ext = file.path.split(".").at(-1);
  paths[ext] = "/assets/shop-" + hash + "." + ext;
  await writeFile("dist" + paths[ext], file.contents);
}
await writeFile(
  "dist/index.html",
  `<!doctype html>
<html lang="en-IN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#172541">
<meta name="revision" content="${(process.env.GITHUB_SHA || "local").replace(/[^a-z0-9]/gi, "")}">
<title>SpareBucket • Truck &amp; bus spare parts | Preview</title>
<link rel="icon" href="/favicon.svg">
<link rel="preload" href="/figtree.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${paths.css}">
<script type="module" src="${paths.js}"></script></head>
<body><div id="app"></div><noscript>Enable JavaScript for the preview or <a href="https://sparebucket.in/">visit SpareBucket</a>.</noscript></body></html>`,
);

await mkdir("dist/sb-store/lib", { recursive: true });
for (const file of ["pdf.min.mjs", "pdf.worker.min.mjs"])
  await copyFile(
    "node_modules/pdfjs-dist/build/" + file,
    "dist/sb-store/lib/" + file,
  );
await copyFile(
  "node_modules/pdfjs-dist/LICENSE",
  "dist/sb-store/lib/pdf-LICENSE.txt",
);
await copyFile("../vendor/xlsx.js", "dist/sb-store/lib/xlsx.js");
await copyFile("../vendor/xlsx.LICENSE", "dist/sb-store/lib/xlsx-LICENSE.txt");
