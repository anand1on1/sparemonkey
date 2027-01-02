import {shell,faqPage,searchPage,basicPage} from "./storefront-shell.mjs";
import {topics,office,pricingCopy,homeTitle,homeDesc,searchTitle,searchLead,chassisPrefix} from "./src/buyer.js";
import { lcvPage, homePage, browsePage, partPage, sitemapPaths, escape, schema } from "./seo.mjs";
import { names, productTitle, url as partPath } from "./src/common.js";
const domain = "https://sparebucket.in";
const shop = "https://shop.internal/catalogue";
const cookieName = "__Host-sb_visitor";
const privateReply = (obj, status = 200) =>
  Response.json(obj, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
const hex = (bytes) =>
  Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
async function hash(value) {
  return hex(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
  );
}

async function market(request, env, u) {
  const method = request.method;
  if (method !== "GET" && method !== "POST") return privateReply({}, 405);
  if (
    method === "POST" &&
    (request.headers.get("origin") !== domain ||
      request.headers.get("x-store") !== "1" ||
      request.headers.get("content-type") !== "application/json" ||
      u.search)
  )
    return privateReply({}, 403);
  const token = /(?:^|;\s*)__Host-sb_vendor=([a-f0-9]{48})(?:;|$)/.exec(
    request.headers.get("cookie") || "",
  )?.[1];
  const headers = {
    "x-client": await hash(
      request.headers.get("CF-Connecting-IP") || "unknown",
    ),
  };
  if (token) headers["x-session"] = token;
  let body;
  if (method === "POST") {
    if (+request.headers.get("content-length") > 260000 || !request.body)
      return privateReply({}, 413);
    const chunks = [],
      reader = request.body.getReader();
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > 260000) {
        await reader.cancel();
        return privateReply({}, 413);
      }
      chunks.push(value);
    }
    try {
      const p = JSON.parse(await new Blob(chunks).text());
      if (
        ![
          "register",
          "login",
          "logout",
          "renew",
          "submit",
          "withdraw",
          "quote",
        ].includes(p.op)
      )
        return privateReply({}, 403);
      body = JSON.stringify({ op: p.op, data: p.data });
    } catch {
      return privateReply({}, 400);
    }
  }
  const r = await env.SHOP.fetch("https://shop.internal/market" + u.search, {
    method,
    headers,
    body,
  });
  if (r.ok && r.headers.get("content-type") === "image/jpeg") return r;
  const { sessionId, clear, ...data } = await r.json();
  const res = privateReply(data, r.status);
  if (r.ok && (sessionId || clear))
    res.headers.set(
      "Set-Cookie",
      "__Host-sb_vendor=" +
        (sessionId || "") +
        "; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=" +
        (clear ? 0 : 1209600),
    );
  return res;
}
async function personal(request, env, u) {
  const method = request.method;
  const read = method === "GET";
  if (
    read
      ? !["?op=state", "?op=version"].includes(u.search)
      : !["POST", "DELETE"].includes(method) || u.search
  )
    return privateReply({}, 405);
  if (
    !read &&
    (request.headers.get("Origin") !== domain ||
      request.headers.get("X-Store") !== "1" ||
      request.headers.get("Content-Type") !== "application/json")
  )
    return privateReply({}, 403);
  const match = /(?:^|;\s*)__Host-sb_visitor=([a-f0-9]{64})(?:;|$)/.exec(
    request.headers.get("Cookie") || "",
  );
  if (!read && !match)
    return privateReply(
      { error: "Enable cookies and reload before continuing." },
      403,
    );
  const token = match?.[1] || hex(crypto.getRandomValues(new Uint8Array(32)));
  const headers = {
    "x-session": await hash(token),
    "x-client": await hash(
      request.headers.get("CF-Connecting-IP") || "unknown",
    ),
  };
  let body;
  if (method === "POST") {
    if (Number(request.headers.get("content-length")) > 128000)
      return privateReply({}, 413);
    const stream = request.body?.getReader();
    if (!stream) return privateReply({}, 400);
    let length = 0;
    const chunks = [];
    for (;;) {
      const { done, value } = await stream.read();
      if (done) break;
      length += value.length;
      if (length > 128000) {
        await stream.cancel();
        return privateReply({}, 413);
      }
      chunks.push(value);
    }
    let p;
    try {
      p = JSON.parse(await new Blob(chunks).text());
    } catch {
      return privateReply({}, 400);
    }
    if (
      ![
        "profile",
        "garage",
        "save",
        "cart",
        "region",
        "create",
        "update",
      ].includes(p?.op)
    )
      return privateReply({ error: "Unknown action." }, 403);
    body = JSON.stringify({ op: p.op, data: p.data, version: p.version });
  }
  const r = await env.SHOP.fetch(shop + u.search, { method, headers, body });
  const data = await r.json();
  if (data?.db?.manager) throw Error("Invalid role");
  const res = privateReply(data, r.status);
  if (r.ok && (!match || method === "DELETE"))
    res.headers.set(
      "Set-Cookie",
      cookieName +
        "=" +
        (method === "DELETE" ? "" : token) +
        "; Max-Age=" +
        (method === "DELETE" ? 0 : 2592000) +
        "; Path=/; Secure; HttpOnly; SameSite=Lax",
    );
  return res;
}

async function catalogue(env, params) {
  const r = await env.SHOP.fetch(shop + "?" + new URLSearchParams(params));
  if (!r.ok) throw Error("Unavailable");
  return r.json();
}
async function map(env, page) {
  const { pages, ids, tataLCV, truckMaps } = await catalogue(env, { op: "map", page });
  if (!Number.isSafeInteger(pages) || page > pages)
    return new Response("Not found", { status: 404 });
  const [root, row] = page ? ["urlset", "url"] : ["sitemapindex", "sitemap"];
  const paths = page
    ? [...(page === 1 ? ["/", "/blogs", "/news", "/faqs", "/get-quote", "/market"] : []), ...ids.map(partPath)]
    : Array.from({ length: pages }, (_, n) => "/sitemap-" + (n + 1) + ".xml");
  if (!page) paths.push("/sitemap-catalogue.xml");
  if (!page && tataLCV) paths.push("/sitemap-tata-lcv.xml");
  if(!page&&Number.isInteger(truckMaps)&&truckMaps<=100)
    for(let i=1;i<=truckMaps;i++)paths.push("/sitemap-tata-trucks-"+i+".xml");
  return xml(root, row, paths);
}
function xml(root, row, paths) {
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?><' +
      root +
      ' xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      paths
        .map(
          (path) =>
            "<" +
            row +
            "><loc>" +
            escape(domain + path) +
            "</loc></" +
            row +
            ">",
        )
        .join("") +
      "</" +
      root +
      ">",
    {
      headers: {
        "content-type": "application/xml; charset=UTF-8",
        "cache-control": "public,max-age=900",
      },
    },
  );
}

export async function live(request, env, sanitize) {
  const u = new URL(request.url),
    path = u.pathname;
  if (u.origin !== domain) return privateReply({}, 403);
  try {
    if (path === "/api/market") return await market(request, env, u);
    if (path === "/api/store") return await personal(request, env, u);
    if (!["GET", "HEAD"].includes(request.method)) return privateReply({}, 405);
    if (/^\/admin\/?$/.test(path))
      return Response.redirect(
        "https://sparebucket-finder.piyushaanand-anand9.workers.dev/shop",
        302,
      );
    if (path === "/robots.txt")
      return new Response(
        "User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\nSitemap: " +
          domain +
          "/sitemap.xml\n",
      );
    const m = /^\/sitemap(?:-([1-9]\d{0,5}))?\.xml$/.exec(path);
    if (m) return await map(env, Number(m[1] || 0));
    const read = async params => sanitize(params.op, await catalogue(env, params));
    if (path === "/sitemap-catalogue.xml")
      return xml("urlset", "url", sitemapPaths(await read({ op: "brands" })));
    if (path === "/sitemap-tata-lcv.xml") {
      const data = await catalogue(env,{op:"tataLCV"});
      return data ? xml("urlset","url",[...data.paths, ...data.ids.map(partPath)])
        : new Response("Not found", {status:404});
    }
    const truckMap=/^\/sitemap-tata-trucks-([1-9]\d{0,2})\.xml$/.exec(path);
    if(truckMap){
      const data=await catalogue(env,{op:"tataTrucks",mapPage:truckMap[1]});
      return data ? xml("urlset","url",[...data.paths,...data.ids.map(partPath)]) : new Response("Not found",{status:404});
    }
    const isLCV = /^\/brands\/tata-motors\/(?:lcv|trucks)(?:\/|$)/.test(path);
    const isPart = path.startsWith("/part/");
    if (["/faqs/","/faq/","/faq","/get-quote/"].includes(path))
      return Response.redirect(domain+(path.startsWith("/faq")?"/faqs":"/get-quote")+u.search,308);
    const isFAQ=path==="/faqs", isQuote=path==="/get-quote";
    const view=u.searchParams.get("view");
    if(path==="/search"||path==="/search/"){
      const target=new URL("/",domain);
      target.search=u.search;
      target.searchParams.set("view","search");
      return Response.redirect(target.href,302);
    }
    const isSearch=path==="/"&&view==="search";
    if(isSearch&&chassisPrefix(u.searchParams.get("q")))
      return Response.redirect(domain+"/brands/tata-motors/trucks?q="+chassisPrefix(u.searchParams.get("q")),302);
    if (/^\/vehicles\/2523(?:\/page\/[1-9]\d{0,4})?$/.test(path))
      return Response.redirect(domain + path.replace("/2523", "/tata-2523") + u.search, 308);
    const browse = /^\/(brands|categories|vehicles)(\/|$)/.test(path);
    if (browse && (path.endsWith("/") || path.endsWith("/page/1")))
      return Response.redirect(domain + path.replace(/(?:\/page\/1)?\/?$/, "") + u.search, 308);
    if (
      !isPart && !browse && !isFAQ && !isQuote &&
      !/^\/(?:blogs\/?|news\/?|sell\/?|market\/?|privacy)?$/.test(path)
    ) {
      if (
        !/^\/(?:assets\/|sb-store\/|favicon\.svg$|[\w-]+\.(woff2|txt)$)/.test(
          path,
        )
      )
        return new Response("Page not found", { status: 404 });
      const file = await env.ASSETS.fetch(request);
      if (file.headers.get("content-type")?.includes("text/html"))
        return new Response("Not found", { status: 404 });
      const res = new Response(file.body, file);
      res.headers.delete("X-Robots-Tag");
      return res;
    }
    let title=homeTitle, desc=homeDesc, guide={kind:"home"},
      canonical=domain+path,rich="",body="",initial=null;
    if (isLCV) {
      const result = await lcvPage(path, u.searchParams.get("q") || "",
        p => catalogue(env,p), u.searchParams.get("view"),u.searchParams.get("vc")||"");
      if (!result) return new Response("Catalogue page not found", {status:404});
      ({title,desc,body,rich,guide} = result);
    } else if (browse) {
      const result = await browsePage(path, read);
      if (!result) return new Response("Catalogue page not found", { status: 404 });
      ({ title, desc, body, rich, initial, guide } = result);
    } else if (isPart) {
      let id;
      try {
        id = decodeURIComponent(path.slice(6)).replace(/!(s|!)/g, (_, ch) =>
          ch === "s" ? "/" : "!",
        );
      } catch {
        return new Response("Invalid part number", { status: 400 });
      }
      if (!id || id.length > 150)
        return new Response("Part not found", { status: 404 });
      const { item: p } = await read({ op: "one", id });
      if (!p) return new Response("Part not found", { status: 404 });
      canonical = domain + partPath(p);
      const part = partPage(p, await read({ op: "brands" }));
      body = part.body;
      initial = part.initial;
      guide=part.guide;
      ({title,desc}=pricingCopy(p));
      // A catalogue MRP or an estimate is not a purchasable offer.
      const item = p.sale > 0 && p.stock > 0 ? {
        "@type": "Product", name: productTitle(p),
        brand: { "@type": "Brand", name: names(p.b) }, mpn: p.pn,
        offers: {
          "@type": "Offer", price: p.sale, priceCurrency: "INR",
          availability: "https://schema.org/InStock", url: canonical,
        },
      } : {
        "@type": "ItemPage",
        name: [names(p.b), productTitle(p), p.pn].join(" · "),
        identifier: { "@type": "PropertyValue", propertyID: "MPN", value: p.pn },
      };
      rich = schema({ ...item, url: canonical, description: desc }) + part.rich;
    } else if(isFAQ){
      title="Spare parts FAQs | Fit, prices, quotes and orders | SpareBucket";
      desc="Learn how to buy truck parts, check a Tata chassis prefix, get a quote, track enquiries and list used or surplus stock.";
      guide=null;
      body=faqPage();
      rich=schema({"@type":"FAQPage",name:"Frequently asked questions",url:canonical,
        mainEntity:topics.flatMap(([, ,rows])=>rows.map(([name,text])=>({
          "@type":"Question",name,acceptedAnswer:{"@type":"Answer",text}
        })))});
    } else if(isQuote){
      title="Get a spare parts quote | SpareBucket";
      desc="Get a price and availability check for one part or a workshop list. Enter part numbers or upload an Excel, CSV, PDF or text file.";
      guide={kind:"quote"};
      body=basicPage("Get a spare parts quote",desc,"tel:"+office.phone.replaceAll(" ",""),"Call the parts desk");
    } else if(isSearch){
      const filters={};
      for(const [k,n] of Object.entries({q:90,cat:2,brand:80,vehicle:80,page:5})){
        const value=u.searchParams.get(k);
        if(!value)continue;
        if(value.length>n||/[\x00-\x1f]/.test(value)||(["cat","page"].includes(k)&&!/^\d+$/.test(value)))
          return new Response("Invalid search",{status:400});
        filters[k]=value;
      }
      if(u.searchParams.get("scope")==="brand")delete filters.vehicle;
      const result=await read(filters);
      title=searchTitle(filters.q);
      desc=searchLead;
      guide={kind:"search"};
      body=searchPage(filters,result);
      initial={search:filters,result};
    } else if(path==="/privacy"){
      title="How we use your details | SpareBucket";
      desc="Information about cookies, enquiries and stored orders.";
      guide=null;
    } else if(path!=="/"){
      const kind=path.split("/")[1];
      guide={kind};
      const [heading,summary]={
        news:["Spare parts news","Read the latest updates from the SpareBucket parts desk."],
        blogs:["Workshop guides","Learn how to identify parts and prepare your workshop requirements."],
        sell:["Seller centre","List new, used, surplus and scrap parts for review."],
        market:["Buy used and surplus spare parts","Check reviewed seller listings by state. Scrap listings are for recycling only."],
      }[kind];
      title=heading+" | SpareBucket";
      desc=summary;
      canonical=domain+"/"+kind;
      body=basicPage(heading,desc,"/faqs","Read the FAQs");
    } else if(view){
      const name=view==="saved"?"Saved parts":view==="requests"?"Enquiries and orders":"Spare parts";
      title=name+" | SpareBucket";
      desc="Open SpareBucket on the browser you used to save parts and send enquiries.";
      guide=null;
    }
    const res = await env.ASSETS.fetch(domain + "/");
    if (!res.ok)
      return new Response("Temporarily unavailable", { status: 503 });
    const headers = new Headers(res.headers);
    for (const k of [
      "X-Robots-Tag",
      "content-length",
      "etag",
      "last-modified",
      "content-encoding",
    ])
      headers.delete(k);
    headers.set("Cache-Control", "no-cache");
    const noIndex =
      (isLCV && (u.searchParams.has("q") || u.searchParams.has("vc"))) ||
      (path.startsWith("/market") && u.searchParams.has("id")) ||
      path.startsWith("/sell") || u.searchParams.has("panel") ||
      (isQuote && u.searchParams.size>0) ||
      u.searchParams.has("view") ||
      u.searchParams.has("post");
    if (path === "/" && !noIndex) body = homePage("Buy truck and bus spare parts online", desc);
    if(!body)body=basicPage(title.split(" | ")[0],desc,"/faqs","Read the FAQs");
    body=shell(body,guide);
    // Public Search Console ownership tag for the HTTPS storefront only.
    const head =
      (path === "/" && !noIndex
        ? '<meta name="google-site-verification" content="GLZ68VbqPOfTpLi3li5OHX_h_d1O91yneAk4DJ394FY">'
        : "") +
      '<meta name="description" content="' +
      escape(desc) +
      '">' +
      (noIndex
        ? '<meta name="robots" content="noindex,follow">'
        : '<link rel="canonical" href="' + escape(canonical) + '">') +
      rich;
    const mount = '<div id="app"' + (initial
      ? ' data-catalogue="' + escape(JSON.stringify(initial)) + '"' : "") + '></div>';
    // The model catalogue is server-rendered and uses native navigation and search.
    const template = await res.text();
    const text = (isLCV || isFAQ ? template.replace(/<script type="module" src="[^"]+"><\/script>/g, "") : template)
      .replace(
        /<title>.*?<\/title>/,
        () => "<title>" + escape(title) + "</title>",
      )
      .replace('<meta name="robots" content="noindex,nofollow">', () => head)
      .replace('<div id="app"></div>', () => body + mount)
      .replace(
        /<noscript>.*?<\/noscript>/,
        () =>
          body ? "" : "<noscript><h1>" +
          escape(title) +
          "</h1><p>" +
          escape(desc) +
          '</p><a href="/">SpareBucket</a></noscript>',
      );
    return new Response(request.method === "HEAD" ? null : text, { headers });
  } catch {
    return path.startsWith("/api/")
      ? privateReply({ error: "Shop unavailable. Please try again." }, 503)
      : new Response("Temporarily unavailable", {
          status: 503,
          headers: { "retry-after": "60" },
        });
  }
}
