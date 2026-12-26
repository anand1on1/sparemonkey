import { names, productTitle, url, cats, money, fmt, pic } from "./src/common.js";
import { categoryPath, directory, groups, describe, pagePath } from "./src/browse.js";

const origin = "https://sparebucket.in";
export const escape = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
export const schema = data => '<script type="application/ld+json">' +
  JSON.stringify({ "@context": "https://schema.org", ...data }).replaceAll("<", "\\u003c") + "</script>";
const a = (path, label) => '<a href="' + escape(path) + '">' + escape(label) + "</a>";
const home = ["Home", "/"];
const navigation = '<nav class="catalogueNav" aria-label="Browse spare parts">' +
  Object.entries(groups).map(([key, [name]]) => a("/" + key, name)).join("") + "</nav>";
const frame = body => '<div id="catalogue-start" class="wrap catalogueStart">' +
  '<a href="/" class="catalogueLogo">SpareBucket</a>' + navigation + body + "</div>";
const crumbs = path => ({
  html: '<nav class="crumb" aria-label="Breadcrumb">' + path.map(([name, href], i) =>
    i === path.length - 1 ? escape(name) : a(href, name)).join(" › ") + "</nav>",
  rich: schema({ "@type": "BreadcrumbList", itemListElement: path.map(([name, href], i) =>
    ({ "@type": "ListItem", name, position: i + 1, item: origin + href })) }),
});
const grid = entries => '<div class="catalogueGrid">' +
  entries.map(({path, name, n}) => a(path, name + (n ? " · " + fmt(n) : ""))).join("") + "</div>";
export function homePage(title, desc) {
  return frame("<h1>" + escape(title) + "</h1><p>" + escape(desc) +
    "</p><h2>Shop by category</h2>" + grid(directory("categories")) + "<p>" +
    a("/blogs", "Workshop guides") + " · " + a("/news", "Spare parts news") + "</p>");
}
export function sitemapPaths(info) {
  return Object.keys(groups).flatMap(group => {
    const items = directory(group, info);
    return items.length ? ["/" + group, ...items.map(x => x.path)] : [];
  });
}
export async function browsePage(path, read) {
  const m = /^\/(brands|categories|vehicles)(?:\/([a-z0-9-]+)(?:\/page\/([1-9]\d{0,4}))?)?$/.exec(path);
  if (!m) return null;
  const [, group, slug, number] = m, page = Number(number || 1) - 1;
  if (page > 50000) return null;
  const rows = directory(group, group === "categories" ? {} : await read({ op: "brands" }));
  const hub = "/" + group;
  const entry = slug ? rows.find(x => x.path === hub + "/" + slug) : null;
  if (!rows.length || (slug && !entry)) return null;
  const { heading, desc } = describe(group, entry, page);
  const trail = [home, [groups[group][0], hub]];
  let picks, paging = "", initial;
  if (entry) {
    trail.push([entry.name, entry.path]);
    if (page) trail.push(["Page " + (page + 1), path]);
    const filter = { ...entry.filter, page };
    if (filter.vehicle) filter.fit = "listed";
    const result = await read(filter);
    if (!result.list.length) return null;
    picks = result.list.map(p => ({ path: url(p), name:
      [names(p.b), p.pn, productTitle(p)].join(" · ") }));
    paging = '<nav class="paging" aria-label="Catalogue pages">' +
      (page ? a(pagePath(entry.path, page - 1), "Previous") : "") +
      "<span>Page " + (page + 1) + "</span>" +
      (result.more ? a(pagePath(entry.path, page + 1), "Next") : "") + "</nav>";
    initial = { path, group, entry, page, result };
  } else {
    picks = rows;
    initial = { path, group, rows };
  }
  const {html, rich} = crumbs(trail);
  return {
    title: heading + " | SpareBucket", desc: (page ? "Page " + (page + 1) + ". " : "") + desc,
    initial,
    body: frame(html + "<h1>" + escape(heading) + "</h1><p>" + escape(desc) + "</p>" + grid(picks) + paging),
    rich: rich + schema({
      "@type": "CollectionPage", name: heading, url: origin + path, description: desc,
      mainEntity: { "@type": "ItemList", itemListElement: picks.map((p, i) =>
        ({ "@type": "ListItem", position: i + 1, name: p.name, url: origin + p.path })) },
    }),
  };
}

export function partPage(p, info) {
  const category = categoryPath(p.cat);
  const name = productTitle(p);
  const brand = directory("brands", info).find(e => e.filter.brand === p.b);
  const vehicles = directory("vehicles", info)
    .filter(e => (p.models || [p.vehicle]).includes(e.filter.vehicle));
  const trail = [home];
  if (category) trail.push(["Categories", "/categories"], [cats[p.cat], category]);
  trail.push([p.pn, url(p)]);
  const {html, rich} = crumbs(trail);
  const sale = p.sale > 0 && p.stock > 0;
  const price = sale ? money(p.sale)
    : p.mrp ? "Reference MRP " + money(p.mrp)
    : p.listPrice ? "Catalogue price " + money(p.listPrice) + (p.priceHigh ? " – " + money(p.priceHigh) : "")
    : "Price on enquiry";
  const field = (label, value) => "<div><dt>" + label + "</dt><dd>" + value + "</dd></div>";
  const specs = field("Part number", "<b>" + escape(p.pn) + "</b>") +
    field("Brand", brand ? a(brand.path, brand.name) : escape(names(p.b))) +
    (category ? field("Category", a(category, cats[p.cat])) : "") +
    (vehicles.length ? field("Listed for", vehicles.map(v => a(v.path, v.name)).join(", ")) : "") +
    (p.moq > 0 ? field("Minimum quantity", escape(p.moq)) : "") +
    (p.links?.length ? field("Reviewed references", p.links.map(r =>
      escape(names(r.b) + " " + r.pn)).join(", ")) : "");
  const i = pic(p);
  const image = Number.isInteger(i) && i >= 0 && i <= 12
    ? '<figure><img width="300" height="240" src="/sb-store/part-' + i +
      '.webp" alt="Representative category photo"><figcaption>Category photo · Check the part number</figcaption></figure>'
    : "";
  const edition = !sale && p.edition && (p.mrp || p.listPrice) ? " · " + p.edition : "";
  const guide = category ? describe("categories", directory("categories")[p.cat]).desc : "";
  return {
    rich, initial: { path: url(p), item: p },
    body: frame(html + '<main class="publicPart">' + image + '<div><h1>' +
      escape(name) + '</h1><dl>' + specs + '</dl>' +
      (p.catalogueDetail ? "<p>" + escape(p.catalogueDetail) + "</p>" : "") +
      '<p><strong>' + escape(price + edition) + "</strong></p>" +
      '<h2>Before ordering</h2><p>' + escape(guide) +
      ' Confirm the part number, vehicle variant and current price with the parts desk.</p></div></main>'),
  };
}
