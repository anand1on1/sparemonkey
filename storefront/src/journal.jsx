import {office} from "./buyer.js";
import React from "react";
import stories from "./stories.json";
const chooseImage = (n) => "/sb-store/part-" + n + ".webp";
function PageIcon({ type = "arrow", size = 20 }) {
  const R = React;
  const paths = {
    arrow: "M4 12h16m-6-6 6 6-6 6",
    back: "M20 12H4l6-6m-6 6 6 6",
    diagonal: "M5 19 18 6M6 6h12v12",
    up: "M12 20V4M5 11l7-7 7 7",
    pin: "M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1114 0M14.5 10a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0",
    mail: "M3 5h18v14H3zM3 6l9 7 9-7",
    phone:
      "M4 3h5l1.4 5L8 10c1.3 3 3 4.7 6 6l2-2.4 5 1.4v5c-1 3-9.6-.2-13.8-4.6C3.2 11 1 4 4 3Z",
  };
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[type]} />
    </svg>
  );
}
function StoryLink({ ctx, kind, slug, children, cls = "", page = 1 }) {
  const R = React;
  return (
    <a
      href={
        "/" +
        kind +
        "/" +
        (slug ? "?post=" + slug : page > 1 ? "?page=" + page : "")
      }
      className={cls}
    >
      {children}
    </a>
  );
}
export function PageFoot({ ctx }) {
  const R = React,
    { t } = ctx;
  const blog = t("Blogs", "ब्लॉग"),
    news = t("News", "समाचार");
  const nav = (name, fn) => (
    <button type="button" onClick={fn}>
      {name}
    </button>
  );
  const used = ctx.used;
  return (
    <footer
      className="sb6Footer"
      aria-label={t("SpareBucket footer", "स्पेयरबकेट फ़ुटर")}
    >
      <div className="sb6Wrap">
        <div className="sb6Head">
          <div>
            <button
              className="sb6Logo"
              aria-label="SpareBucket"
              onClick={ctx.home}
            >
              <svg viewBox="0 0 46 41" width="34" fill="currentColor">
                <path d="M15 3h30l-6.5 8H17l-4 5h22l6 7-13 15H0l6.5-8H26l4-5H9l-6-7z" />
              </svg>
              Spare<span>Bucket</span>
            </button>
            <p>
              {t(
                "Truck and bus spares for workshops, fleet owners and parts dealers.",
                "वर्कशॉप, फ्लीट मालिकों और पार्ट्स विक्रेताओं के लिए ट्रक और बस के स्पेयर पार्ट्स।",
              )}
            </p>
          </div>
          <button
            className="sb6Top"
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
                  ? "auto"
                  : "smooth",
              })
            }
            aria-label={t("Back to top", "ऊपर जाएँ")}
          >
            <span>{t("Back to top", "ऊपर जाएँ")}</span>
            <PageIcon type="up" size={18} />
          </button>
        </div>
        <div className="sb6Cols">
          <section>
            <h3>{t("Buy spare parts", "पार्ट्स खरीदें")}</h3>
            <a href="/?view=search">{t("All spare parts","सभी स्पेयर पार्ट्स")}</a>
            <a href="/brands">{t("Shop by brand","ब्रांड से खोजें")}</a>
            <a href="/categories">{t("Shop by category","श्रेणी से खोजें")}</a>
            <a href="/vehicles">{t("Shop by vehicle","वाहन से खोजें")}</a>
            {nav(t("Used spare parts", "पुराने स्पेयर पार्ट्स"), used)}
            {nav(t("Surplus stock", "अतिरिक्त स्टॉक"), ctx.stock)}
            {ctx.sell && nav(t("Seller centre", "विक्रेता केंद्र"), ctx.sell)}
            {nav(t("Scrap parts", "स्क्रैप पार्ट्स"), ctx.scrap)}
            {nav(t("Saved parts", "सहेजे गए पार्ट्स"), ctx.saved)}
            {ctx.cart && nav(t("View cart", "कार्ट देखें"), ctx.cart)}
          </section>
          <section>
            <h3>{t("Workshop & support", "वर्कशॉप और सहायता")}</h3>
            {nav(t("Workshop job cards", "वर्कशॉप जॉब कार्ड"), ctx.work)}
            {nav(t("My garage", "मेरा गैराज"), ctx.garage)}
            <a href="/get-quote">{t("Get a quote","कोटेशन पाएं")}</a>
            {ctx.requests &&
              nav(t("Track enquiries", "पूछताछ ट्रैक करें"), ctx.requests)}
            <a href="/faqs">{t("Help & FAQs","सहायता और सामान्य प्रश्न")}</a>
            {nav(t("Delivery details","डिलीवरी का पता"),ctx.help)}
          </section>
          <section>
            <h3>{t("Explore", "और जानें")}</h3>
            <a href="/brands/tata-motors/trucks">{t("Tata truck catalogue","टाटा ट्रक कैटलॉग")}</a>
            <a href="/brands/tata-motors/lcv">{t("Tata LCV catalogue","टाटा एलसीवी कैटलॉग")}</a>
            <StoryLink ctx={ctx} kind="blogs">
              {blog}
            </StoryLink>
            <StoryLink ctx={ctx} kind="news">
              {news}
            </StoryLink>
            <a
              href="https://urbanfleettech.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("About UrbanFleet", "UrbanFleet के बारे में")}{" "}
              <PageIcon type="diagonal" size={15} />
            </a>
            <a
              href="https://carbounty.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              CarBounty <PageIcon type="diagonal" size={15} />
            </a>
          </section>
          <section className="sb6Contact">
            <h3>{t("UrbanFleet office", "UrbanFleet कार्यालय")}</h3>
            <strong>{office.company}</strong>
            <address>
              <PageIcon type="pin" />
              <span>{office.address}</span>
            </address>
            <a
              className="sb6Map"
              href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(office.address)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("View on map", "मैप पर देखें")}{" "}
              <PageIcon type="diagonal" size={15} />
            </a>
            <a href={"tel:"+office.phone.replaceAll(" ","")}>
              <PageIcon type="phone" size={18} />
              {office.phone}
            </a>
            <a href={"mailto:"+office.email+"?subject=SpareBucket%20enquiry"}>
              <PageIcon type="mail" size={18} />
              {office.email}
            </a>
          </section>
        </div>
        <div className="sb6Bottom">
          <div>
            <span>© {new Date().getFullYear()} SpareBucket</span>
            <span>CIN {office.cin}</span>
          </div>
          <div>
            <a href={"https://sparebucket.in/privacy"}>
              {t("Privacy", "गोपनीयता")}
            </a>
            {nav(t("Photo credits", "फ़ोटो स्रोत"), ctx.credits)}
          </div>
        </div>
        <p className="sb6Fine">
          {t(
            "Category photos are illustrative. Confirm the part number, vehicle fit and final price before ordering.",
            "श्रेणी की तस्वीरें उदाहरण हैं। ऑर्डर से पहले पार्ट नंबर, फिटिंग और अंतिम कीमत की पुष्टि करें।",
          )}
        </p>
      </div>
    </footer>
  );
}
export function SbReading({ ctx, section = "", slug = "", home = false }) {
  const R = React,
    { t } = ctx;
  const feed = stories;
  const SB_HYDRATE = {
    post: feed.find((x) => x.slug === slug && x.kind === section),
  };
  const title = (k) =>
    k === "blogs" ? t("Blogs", "ब्लॉग") : t("News", "समाचार");
  const names = (p) => ({
    ...p,
    title: t(p.title, p.hiTitle || p.title),
    intro: t(p.intro, p.hiIntro || p.intro),
    body: t(p.body, p.hiBody || p.body),
  });
  const dt = (
    d,
    options = { day: "numeric", month: "short", year: "numeric" },
  ) =>
    new Date(d + "T12:00:00+05:30").toLocaleDateString(t("en-IN", "hi-IN"), {
      ...options,
      timeZone: "Asia/Kolkata",
    });
  const published = SB_HYDRATE.post;
  const post = published ? names(published) : null;
  const related = !!post && !home;
  const articleLink = (p) =>
    p.kind === "blogs" ? (
      <StoryLink
        kind="blogs"
        slug={p.slug}
        cls="sb6Card"
        ctx={ctx}
        key={p.slug}
      >
        <div className={"sb6Cover sb6Photo" + p.art}>
          <img src={chooseImage(p.art)} alt="" loading="lazy" />
        </div>
        <div className="sb6CardBody">
          <div className="sb6Meta">
            <b>{p.category}</b>
            <time dateTime={p.date}>{dt(p.date)}</time>
          </div>
          <h3>{p.title}</h3>
          <p>{p.intro}</p>
          <span className="sb6Read">
            {t("Read article", "लेख पढ़ें")} <PageIcon size={17} />
          </span>
        </div>
      </StoryLink>
    ) : (
      <StoryLink
        kind="news"
        slug={p.slug}
        cls="sb6NewsRow"
        key={p.slug}
        ctx={ctx}
      >
        <time dateTime={p.date}>
          <b>{dt(p.date, { day: "2-digit" })}</b>
          <span>{dt(p.date, { month: "short", year: "numeric" })}</span>
        </time>
        <div>
          <div className="sb6By">{p.category}</div>
          <h3>{p.title}</h3>
          <p>{p.intro}</p>
        </div>
        <span className="sb6Open">
          <PageIcon type="diagonal" size={21} />
        </span>
      </StoryLink>
    );
  function group(k) {
    let cards = feed
      .filter((x) => x.kind === k && (!related || x.slug !== post.slug))
      .map(names);
    if (home || related) cards = cards.slice(0, 3);
    if (!cards.length && (home || related)) return null;
    const h = related
      ? k === "blogs"
        ? t("More from the blog", "अन्य लेख")
        : t("More news", "अन्य समाचार")
      : title(k);
    return (
      <section className={"sb6Group " + k} key={k} aria-label={h}>
        <div className="sb6Title">
          {home || related ? <h2>{h}</h2> : <h1>{h}</h1>}
          {(home || related) && (
            <StoryLink ctx={ctx} kind={k} cls="sb6All">
              {k === "blogs"
                ? t("View all blogs", "सभी ब्लॉग")
                : t("View all news", "सभी समाचार")}
              <PageIcon size={18} />
            </StoryLink>
          )}
        </div>
        {!cards.length ? (
          <p>
            {t(
              "No posts have been published yet.",
              "फिलहाल कोई पोस्ट प्रकाशित नहीं है।",
            )}
          </p>
        ) : (
          <div className={k === "blogs" ? "sb6Grid" : "sb6List"}>
            {cards.map(articleLink)}
          </div>
        )}
      </section>
    );
  }
  if (home)
    return (
      <div className="sb6Journal">
        {group("blogs")}
        {group("news")}
      </div>
    );
  const page = SB_HYDRATE?.page || 1;
  return (
    <div className="sb6Journal sb6Library">
      <div className="sb6Crumb">
        <button onClick={ctx.home}>{t("Home", "होम")}</button>
        <span>›</span>
        {related ? (
          <StoryLink ctx={ctx} kind={section}>
            {title(section)}
          </StoryLink>
        ) : (
          <b>{title(section)}</b>
        )}
      </div>
      {related && (
        <article className="sb6Article">
          <div className="sb6Meta">
            <b>{post.category}</b>
            <time dateTime={post.date}>{dt(post.date)}</time>
          </div>
          <h1>{post.title}</h1>
          <p className="sb6Lead">{post.intro}</p>
          {post.kind === "blogs" && (
            <div className={"sb6Cover sb6Photo" + post.art}>
              <img src={chooseImage(post.art)} alt="" />
            </div>
          )}
          {post.body
            .split(/\n\s*\n/)
            .map((p, i) =>
              p.trim().startsWith("## ") ? (
                <h2 key={i}>{p.trim().slice(3)}</h2>
              ) : (
                <p key={i}>{p}</p>
              ),
            )}
          {post.url && (
            <p className="sb6Source">
              {t("Source", "स्रोत")}{" "}
              <a href={post.url} target="_blank" rel="noopener noreferrer">
                {post.source || t("Read more", "और पढ़ें")}{" "}
                <PageIcon type="diagonal" size={15} />
              </a>
            </p>
          )}
          <StoryLink ctx={ctx} kind={section} cls="sb6Return">
            <PageIcon type="back" size={17} />
            {section === "news"
              ? t("All news", "सभी समाचार")
              : t("All blogs", "सभी ब्लॉग")}
          </StoryLink>
        </article>
      )}
      {group(section)}
      {!related && (page > 1 || SB_HYDRATE?.more) && (
        <div className="sb6Pager">
          {page > 1 && (
            <StoryLink ctx={ctx} kind={section} page={page - 1}>
              Previous
            </StoryLink>
          )}
          <span>{page}</span>
          {SB_HYDRATE?.more && (
            <StoryLink ctx={ctx} kind={section} page={page + 1}>
              Next
            </StoryLink>
          )}
        </div>
      )}
    </div>
  );
}
