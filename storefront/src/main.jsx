import {Whatsapp} from "./Whatsapp.jsx";
import { office, saleReady, searchTitle, homeTitle, homeDesc, searchLead, quoteContext,
  quotePath, questions, browseGuide, chassisPrefix } from "./buyer.js";
import React, {
  useState as useS,
  useEffect as useE,
  useRef,
  createContext,
  useContext,
} from "react";
import {
  House,
  ArrowUpRight,
  List,
  Search,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Plus,
  Minus,
  Heart,
  ShoppingCart,
  Truck,
  Menu,
  UserRound,
  ClipboardList,
  LayoutGrid,
  UploadCloud,
  MapPin,
  SlidersHorizontal,
  Check,
  X,
  Package,
  Trash2,
  Boxes,
  FileUp,
  Percent,
  GitCompare,
  Copy,
  History,
} from "lucide-react";
import { createRoot } from "react-dom/client";
import {
  cats,
  makes,
  names,
  fmt,
  money,
  tidy,
  label,
  pic,
  url,
  defaults,
  norm,
  productTitle,
  regions,
} from "./common.js";
import { date, valid } from "../../client/shop/lib/common.js";
import {
  production,
  setDelivery,
  session,
  get,
  LIVE,
  featured,
  stats,
} from "./catalogue.js";
import credits from "./credits.json";
import { PageFoot, SbReading } from "./journal.jsx";
import { MarketStrip, Market, Seller, Lot } from "./market.jsx";
import { Workshop } from "./workshop.jsx";
import { groups, vehicleLabel, pagePath, categoryPath, directory, describe } from "./browse.js";
const sbRoot = "";
const initial = JSON.parse(document.getElementById("app").dataset.catalogue || "null");
const landing = initial?.group ? initial : null;
const browseLink = (group, key, market, info) => directory(group, { ...info, list: market || [] })
  .find(item => (item.filter.brand || item.filter.vehicle) === key)?.path;

function BuyerHelp({guide={}}) {
  const isQuote=guide.kind==="quote";
  const market=["sell","market"].includes(guide.kind);
  return <section className="buyerHelp" aria-label="Frequently asked questions">
    <div><h2>Frequently asked questions</h2><a className="allAnswers" href="/faqs">View all FAQs →</a></div>
    <div className="answerList">{questions(guide).map(([question,answer])=>
      <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
    <div className="partsDesk">
      <div><h3>{isQuote||market?"Need help from the parts desk?":"Can’t find the right part?"}</h3>
        <p>{isQuote||market?"Have your part or enquiry number ready.":"Send a part number or a list and get a price for your delivery state."}</p></div>
      {isQuote||market ? <a className="deskAction" href={"tel:"+office.phone.replaceAll(" ","")}>Call {office.phone}</a> :
        <a className="deskAction" href={quotePath(guide.quote)}>Get a quote</a>}
    </div>
  </section>;
}
function BrowseMenu() {
  return (
    <nav className="catalogueNav wrap" aria-label="Browse spare parts">
      {Object.entries(groups).map(([key, [title]]) => (
        <a key={key} href={"/" + key}>{title}<ChevronRight size={15}/></a>
      ))}
    </nav>
  );
}
function TataLink() {
  const {info} = useShop();
  if (!info.tataLCV && !info.tataTrucks?.length) return null;
  return <>
    {!!info.tataTrucks?.length && <a className="tataLink" href="/brands/tata-motors/trucks">
      <span>Tata Motors trucks<small>Find your model or enter MAT and the next six chassis digits</small></span>
      <ChevronRight size={22}/>
    </a>}
    {info.tataLCV && <a className="tataLink" href="/brands/tata-motors/lcv">
    <span>Tata Motors LCV<small>Find parts by model and category</small></span>
    <ChevronRight size={22}/>
  </a>}</>;
}
function Directory() {
  const { group, rows } = landing;
  const [search, setSearch] = useS("");
  const matches = group === "vehicles" && search.trim()
    ? rows.filter(row => search.trim().split(/\s+/).every(term => norm(row.name).includes(norm(term))))
    : rows;
  const { heading, desc } = describe(group);
  return <section className="directory">
    <nav className="crumb" aria-label="Breadcrumb">
      <a href="/">Home</a><ChevronRight />{groups[group][0]}
    </nav>
    <h1>{heading}</h1>
    <p className="catalogueIntro">{desc}</p>
    {group !== "categories" && <TataLink/>}
    {group === "vehicles" && <div className="modelLookup">
      <label><Search size={19}/>
        <input value={search} type="search" aria-label="Filter vehicle models"
          placeholder="Search by model or variant" onChange={e => setSearch(e.target.value)}/>
      </label>
      <span role="status">{matches.length} {matches.length === 1 ? "model" : "models"}</span>
      {search && <button onClick={()=>setSearch("")}>Clear</button>}
    </div>}
    {!matches.length && <p>Try a shorter model number or clear your search.</p>}
    <div className="catalogueGrid">{matches.map(({name, n, path, filter}) =>
      <a key={path} href={path}>
        {group === "categories" && <img width="60" height="60" src={"/sb-store/part-" + filter.cat + ".webp"} alt=""/>}
        <span>{name}{n > 0 && <small>{fmt(n)} parts</small>}</span>
        <ChevronRight size={18}/>
      </a>)}
    </div>
  </section>;
}
const ctx = createContext(null);
export const useShop = () => useContext(ctx);
function Field({ title, children, ...props }) {
  return (
    <label className="field">
      <span>{title}</span>
      {children || <input {...props} />}
    </label>
  );
}
export function Select({ children, ...props }) {
  return (
    <div className="sbox">
      <select {...props}>{children}</select>
      <ChevronDown size={15} />
    </div>
  );
}
function ImagePart({ item: p }) {
  const i = pic(p);
  return i == null ? (
    <Package size={60} color="#95a0aa" strokeWidth={1.2} />
  ) : (
    <img
      src={"/sb-store/part-" + i + ".webp"}
      loading="lazy"
      alt={"Representative photo · " + cats[p.cat]}
    />
  );
}
function IconBtn({ title, children, ...props }) {
  return (
    <button className="icon" aria-label={title} title={title} {...props}>
      {children}
    </button>
  );
}
function Stepper({ qty, set }) {
  return (
    <div className="step">
      <button
        type="button"
        aria-label="Remove one"
        disabled={qty <= 1}
        onClick={() => set(qty - 1)}
      >
        <Minus size={15} />
      </button>
      <input
        aria-label="Quantity"
        type="number"
        min="1"
        max="999"
        value={qty}
        onChange={(e) =>
          set(Math.min(999, Math.max(1, Math.floor(Number(e.target.value)))))
        }
      />
      <button
        type="button"
        aria-label="Add one"
        onClick={() => set(Math.min(999, qty + 1))}
      >
        <Plus size={15} />
      </button>
    </div>
  );
}
function Empty({ icon: Icon = Package, title, sub, children }) {
  return (
    <section className="empty">
      <Icon size={38} strokeWidth={1.5} />
      <h3>{title}</h3>
      {sub && <p>{sub}</p>}
      {children}
    </section>
  );
}
function Panel({ title, close, children, wide = false }) {
  const ref = useRef();
  useE(() => {
    const previous = document.activeElement;
    const k = (e) => {
      if (e.key === "Escape") close();
      if (e.key !== "Tab") return;
      const nodes = Array.from(
        ref.current.querySelectorAll(
          "button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled)",
        ),
      ).filter((n) => n.getClientRects().length);
      if (e.shiftKey && document.activeElement === nodes[0]) {
        e.preventDefault();
        nodes.at(-1)?.focus();
      } else if (!e.shiftKey && document.activeElement === nodes.at(-1)) {
        e.preventDefault();
        nodes[0]?.focus();
      }
    };
    ref.current?.querySelector("button")?.focus({ preventScroll: true });
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
      previous?.focus?.({ preventScroll: true });
    };
  }, [title]);
  return (
    <div
      className="shade"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={"panel " + (wide ? "wide" : "")}
      >
        <div className="between panelTop">
          <h2>{title}</h2>
          <IconBtn title="Close" onClick={close}>
            <X />
          </IconBtn>
        </div>
        <div className="pad">{children}</div>
      </div>
    </div>
  );
}
function Save({ p }) {
  const { db, post } = useShop(),
    on = db.saved.some((x) => x.id === p.id);
  return (
    <button
      aria-pressed={on}
      className={"save " + (on ? "on" : "")}
      aria-label={on ? "Remove from saved" : "Save part"}
      onClick={() =>
        post(
          "save",
          { id: p.id },
          on ? "Removed from saved" : "Saved to your list",
        )
      }
    >
      <Heart size={19} fill={on ? "currentColor" : "none"} />
    </button>
  );
}
const recent = () => {
  try {
    return JSON.parse(sessionStorage.getItem("sb-recent") || "[]")
      .filter((v) => typeof v === "string")
      .slice(0, 4);
  } catch {
    return [];
  }
};
function remember(q) {
  if (!q) return;
  try {
    sessionStorage.setItem(
      "sb-recent",
      JSON.stringify(
        [
          q,
          ...recent().filter((v) => v.toUpperCase() !== q.toUpperCase()),
        ].slice(0, 4),
      ),
    );
  } catch {}
}
function Header() {
  const { db, go, open, view, veh, filter, brandMap, market, info } = useShop();
  const [menu, set] = useS("");
  const ref = useRef();
  useE(() => {
    const outside = (e) => {
      if (!ref.current?.contains(e.target)) set("");
    };
    const escape = (e) => {
      if (e.key === "Escape") set("");
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const toggle = (x) => set(menu === x ? "" : x);
  const action = (f) => {
    set("");
    f();
  };
  const shopBrand = (b) =>
    action(() =>
      production && market?.some((m) => m.b === b) && !info.counts[b]
        ? open("brandRequest", { b })
        : b === "W" && !market?.some((m) => m.b === "W")
          ? open("cross")
          : filter({ brand: b, scope: "brand" }),
    );
  return (
    <>
      <div className="sbVendorNav">
        <div className="wrap">
          <span>Truck, bus &amp; tractor parts</span>
          <a href="/faqs">FAQs</a>
          <a href={(production ? "" : LIVE) + "/market"}>
            Used &amp; scrap parts
          </a>
          <a href={(production ? "" : LIVE) + "/sell"}>
            Sell parts <ArrowUpRight size={14} />
          </a>
        </div>
      </div>
      <header className="shopheader" ref={ref}>
        <div className="wrap nav">
          <button
            className="hamb"
            onClick={() => toggle("mobile")}
            aria-expanded={menu === "mobile"}
            aria-label="Menu"
          >
            {menu === "mobile" ? <X /> : <Menu />}
          </button>
          <Brand />
          <nav aria-label="Shop">
            <button
              onClick={() => toggle("parts")}
              aria-expanded={menu === "parts"}
            >
              Categories <ChevronDown size={15} />
            </button>
            <button
              onClick={() => toggle("brands")}
              aria-expanded={menu === "brands"}
            >
              Brands <ChevronDown size={15} />
            </button>
            <button onClick={() => action(() => open("bulk"))}>
              Get a quote
            </button>
            <button onClick={() => action(() => go("requests"))}>
              My enquiries
            </button>
          </nav>
          <div className="tools">
            {<Delivery top />}
            <button
              className={"navicon carIcon" + (veh ? " selected" : "")}
              aria-label="My garage"
              title={vehicleLabel(veh) || "My garage"}
              onClick={() => action(() => open("garage"))}
            >
              <Truck size={23} />
              {veh && <i />}
            </button>
            <button
              className="navicon"
              title="Saved parts"
              aria-label="Saved parts"
              onClick={() => action(() => go("saved"))}
            >
              <Heart size={22} />
              {db.saved.length > 0 && <i />}
            </button>
            <button
              className="navicon basketIcon"
              aria-label="Cart"
              title="Cart"
              onClick={() => action(() => open("cart"))}
            >
              <ShoppingCart size={23} />
              <b>{db.cart.length}</b>
            </button>
            <button
              className="navicon user"
              title="Account"
              aria-label="Account"
              aria-expanded={menu === "account"}
              onClick={() => toggle("account")}
            >
              <UserRound size={21} />
            </button>
          </div>
          {menu && (
            <div className={"fly " + menu}>
              {menu === "parts" && (
                <>
                  {cats.map((c, i) => (
                    <button
                      key={i}
                      onClick={() => action(() => filter({ cat: i }))}
                    >
                      <img src={"/sb-store/part-" + i + ".webp"} alt="" />
                      {c}
                    </button>
                  ))}
                  <button
                    className="link"
                    onClick={() => action(() => filter({}))}
                  >
                    Browse all parts
                  </button>
                </>
              )}
              {menu === "brands" &&
                Object.entries(brandMap).map(([b, t]) => (
                  <button key={b} onClick={() => shopBrand(b)}>
                    {t}
                    {market?.find((v) => v.b === b)?.off > 0 && (
                      <small>{market.find((v) => v.b === b).off}% off</small>
                    )}
                  </button>
                ))}
              {menu === "mobile" && (
                <>
                  <button onClick={() => action(() => filter({}))}>
                    <LayoutGrid />
                    Browse all parts
                  </button>
                  <button
                    onClick={() =>
                      location.assign((production ? "" : LIVE) + "/market")
                    }
                  >
                    <ShoppingCart />
                    Seller marketplace
                  </button>
                  <button
                    onClick={() =>
                      location.assign((production ? "" : LIVE) + "/sell")
                    }
                  >
                    <ArrowUpRight />
                    Sell parts
                  </button>
                  <button onClick={() => toggle("brands")}>
                    <Boxes />
                    Brands
                  </button>
                  <button onClick={() => action(() => open("bulk"))}>
                    <UploadCloud />
                    Get a quote
                  </button>
                  <button onClick={() => location.assign("/faqs")}>Help &amp; FAQs</button>
                  <button onClick={() => action(() => open("garage"))}>
                    <Truck />
                    My garage
                  </button>
                  <button onClick={() => action(() => go("saved"))}>
                    <Heart />
                    Saved parts
                  </button>
                </>
              )}
              {["mobile", "account"].includes(menu) && (
                <>
                  <button onClick={() => action(() => open("profile"))}>
                    <UserRound />
                    {production ? "Delivery details" : "Preview help"}
                  </button>
                  <button onClick={() => action(() => go("requests"))}>
                    <ClipboardList />
                    Orders &amp; enquiries
                  </button>
                  <button onClick={() => action(() => open("reset"))}>
                    {production ? "Clear buyer session" : "Clear preview data"}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </header>
      {
        <div className="mobileDock" role="navigation" aria-label="Quick access">
          {[
            [House, "Home", () => go("home"), "home"],
            [Search, "Search", () => filter({}), "search"],
            [Truck, "Garage", () => open("garage")],
            [Heart, "Saved", () => go("saved"), "saved"],
            [ClipboardList, "Enquiries", () => go("requests"), "requests"],
          ].map(([Icon, t, act, k]) => (
            <button
              key={t}
              aria-current={view === k ? "page" : undefined}
              onClick={act}
            >
              <Icon size={21} />
              {t}
            </button>
          ))}
        </div>
      }
    </>
  );
}
function SearchBar({ value = "", big = false }) {
  const { filter, veh, open, params, view, v, setVeh, info } = useShop();
  const scope = view === "search" ? params : {};
  const brand = scope.brand || "",
    vehicle = scope.scope === "brand" ? "" : veh,
    cat = scope.cat ?? "";
  const [q, set] = useS(value),
    [active, focus] = useS(false),
    [choices, show] = useS(null),
    [cursor, highlight] = useS(-1),
    [past, history] = useS([]);
  const input = useRef(),
    box = useRef(),
    uid = React.useId();
  useE(() => {
    set(value);
    focus(false);
  }, [value]);
  useE(() => {
    show(null);
    highlight(-1);
    if (!active || q.trim().length < 2 || (info.tataTrucks?.length && /^MAT[0-9]/.test(norm(q)))) return;
    const abort = new AbortController();
    const t = setTimeout(
      () =>
        get({ q, vehicle, brand, cat }, abort.signal)
          .then((r) => {
            if (!abort.signal.aborted) show(r.list.slice(0, 5));
          })
          .catch(() => {}),
      230,
    );
    return () => {
      clearTimeout(t);
      abort.abort();
    };
  }, [q, active, vehicle, brand, cat, v]);
  const hits = (q.trim() ? choices : past) || [];
  const visible = active && (!q.trim() ? past.length > 0 : choices !== null);
  const submit = (term) => {
    const text = term.trim();
    if(info.tataTrucks?.length && chassisPrefix(text)){
      location.assign("/brands/tata-motors/trucks?q="+chassisPrefix(text));
      return;
    }
    remember(text);
    focus(false);
    input.current?.blur();
    filter({ ...scope, q: text, page: 0 });
  };
  const pick = (p) => {
    if (typeof p === "string") return submit(p);
    remember(q.trim());
    location.assign(url(p));
  };
  function keys(e) {
    if (e.key === "Escape") return focus(false);
    if (!visible || !hits.length) return;
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      const next =
        e.key === "ArrowDown"
          ? (cursor + 1) % hits.length
          : cursor < 1
            ? hits.length - 1
            : cursor - 1;
      highlight(next);
      box.current
        ?.querySelectorAll("[role=option]")
        [next]?.scrollIntoView({ block: "nearest" });
    }
    if (e.key === "Enter" && cursor >= 0 && hits[cursor]) {
      e.preventDefault();
      pick(hits[cursor]);
    }
  }
  return (
    <form
      className={"search " + (big ? "big" : "")}
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        submit(q);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) focus(false);
      }}
    >
      <Search className="lead" size={23} />
      <input
        ref={input}
        type="text"
        role="combobox"
        enterKeyHint="search"
        maxLength={90}
        spellCheck="false"
        placeholder={
          brand
            ? "Search " + names(brand) + " parts"
            : info.tataTrucks?.length ? "Part number, name or MAT chassis prefix" : "Enter part number or part name"
        }
        value={q}
        onFocus={() => {
          history(recent());
          focus(true);
        }}
        onChange={(e) => {
          set(e.target.value);
          focus(true);
          highlight(-1);
        }}
        autoComplete="off"
        aria-label="Search parts"
        aria-expanded={visible}
        aria-controls={visible ? uid : undefined}
        aria-autocomplete="list"
        aria-activedescendant={
          visible && cursor >= 0 ? uid + "-" + cursor : undefined
        }
        onKeyDown={keys}
      />
      {q && (
        <button
          type="button"
          aria-label="Clear search"
          className="clear"
          onClick={() => {
            set("");
            input.current?.focus();
          }}
        >
          <X size={18} />
        </button>
      )}
      <button className="btn primary" aria-label="Search">
        <Search size={20} />
        <span>Search</span>
      </button>
      {visible && (
        <div
          ref={box}
          className="suggest"
          onMouseDown={(e) => e.preventDefault()}
        >
          {!q.trim() && (
            <div className="between historyHead">
              <b>Recent searches</b>
              <button
                type="button"
                onClick={() => {
                  try {
                    sessionStorage.removeItem("sb-recent");
                  } catch {}
                  history([]);
                }}
              >
                Clear history
              </button>
            </div>
          )}
          <div id={uid} role="listbox" aria-label="Suggestions">
            {hits.map((p, i) =>
              typeof p === "string" ? (
                <button
                  type="button"
                  key={p}
                  role="option"
                  id={uid + "-" + i}
                  aria-selected={cursor === i}
                  onClick={() => submit(p)}
                >
                  <History size={17} />
                  {p}
                </button>
              ) : (
                <a
                  key={p.id}
                  id={uid + "-" + i}
                  role="option"
                  aria-selected={cursor === i}
                  href={url(p)}
                  onClick={() => remember(q.trim())}
                >
                  <span>
                    <b>{productTitle(p)}</b>
                    <small>
                      {names(p.b)} · {p.pn}
                      {p.related ? " · Check reference" : ""}
                    </small>
                  </span>
                  {p.discount > 0 && <strong>{p.discount}% off</strong>}
                </a>
              ),
            )}
          </div>
          {q.trim() &&
            (hits.length ? (
              <button type="submit">See matching parts</button>
            ) : (
              <>
                <small>No matches in this selection.</small>
                {(brand || vehicle || cat !== "") && (
                  <button
                    type="button"
                    onClick={() => {
                      if (vehicle) setVeh("", true);
                      focus(false);
                      filter({ q, scope: "brand" });
                    }}
                  >
                    Clear filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    focus(false);
                    open("bulk", { q });
                  }}
                >
                  Request this part
                </button>
              </>
            ))}
        </div>
      )}
    </form>
  );
}

function cataloguePrice(p) {
  if (p.sale || p.estimate || p.mrp)
    return money(p.sale || p.estimate || p.mrp);
  return money(p.listPrice) + (p.priceHigh ? " – " + money(p.priceHigh) : "");
}
function referenceLabel(p) {
  return (
    (p.priceHigh
      ? "Variant range"
      : p.listPrice
        ? "Catalogue price"
        : "Reference MRP") + (p.edition ? " · " + p.edition : "")
  );
}
function DiscountPrice({ p }) {
  const pct = p.discount || p.onRequest || p.off;
  return (
    <div className="dealPrice">
      <div>
        <strong>{cataloguePrice(p)}</strong>
        {pct > 0 && p.mrp > 0 && <del>{money(p.mrp)}</del>}
      </div>
      <small>
        {p.estimate
          ? "Estimate · On enquiry"
          : p.sale
            ? "Order price"
            : p.mrp || p.listPrice
              ? referenceLabel(p)
              : pct
                ? "Discount on confirmed MRP"
                : "Check availability"}
      </small>
    </div>
  );
}
function CompareButton({ p }) {
  const { compare, toggleCompare } = useShop(),
    added = compare.includes(p.id);
  return (
    <button
      className="pair"
      aria-pressed={added}
      aria-label={"Compare " + p.pn}
      onClick={() => toggleCompare(p.id)}
    >
      {added ? <Check /> : <GitCompare />}
      {added ? "Selected" : "Compare"}
    </button>
  );
}
function Card({ p }) {
  const { open, db, post } = useShop();
  const inCart = db.cart.find((x) => x.id === p.id);
  const pct = p.discount || p.onRequest || p.off;
  return (
    <article className="card partTile">
      <Save p={p} />
      <a href={url(p)}>
        <div className="art">
          <ImagePart item={p} />
          {pct > 0 && (
            <span className="dealBadge">
              {!p.discount && p.onRequest ? "Up to " : ""}
              {pct}% off
            </span>
          )}
          <span className="rep">Category photo</span>
        </div>
        <div className="desc">
          <small>{names(p.b)}</small>
          <b className="oem">{p.pn}</b>
          <h3>{productTitle(p)}</h3>
          {p.related && (
            <small className="orange">Possible reference · Check fit</small>
          )}
        </div>
      </a>
      <div className="cardBottom">
        <div className="price">
          <DiscountPrice p={p} />
          <button
            className="icon outline"
            aria-label={inCart ? "Open cart" : "Add to cart"}
            onClick={() =>
              inCart
                ? open("cart")
                : post("cart", { id: p.id, qty: 1 }, "Added to cart")
            }
          >
            {inCart ? <Check size={19} /> : <ShoppingCart size={19} />}
          </button>
        </div>
        <div className="between cardActions">
          <CompareButton p={p} />
          <button
            className="link"
            onClick={() =>
              open("checkout", {
                lines: [{ ...p, qty: 1 }],
                mode: saleReady(p) ? "order" : "enquiry",
              })
            }
          >
            {saleReady(p) ? "Buy now" : "Get a quote"}
          </button>
        </div>
        <Whatsapp p={p} region={db.region} small/>
      </div>
    </article>
  );
}
function CatalogCards({ list, rows = false }) {
  return (
    <div className={"cards" + (rows ? " rows" : "")}>
      {list.map((p) => (
        <Card key={p.id} p={p} />
      ))}
    </div>
  );
}
function CompareParts() {
  const { compare, toggleCompare, v, open, close, db } = useShop();
  const [list, show] = useS(null),
    [error, fail] = useS("");
  useE(() => {
    let active = true;
    if (!compare.length) {
      close();
      return;
    }
    show(null);
    get({ op: "items", ids: compare.join("|") })
      .then((d) => {
        if (active) show(d.list);
      })
      .catch((e) => {
        if (active) fail(e.message);
      });
    return () => {
      active = false;
    };
  }, [compare, v]);
  if (error) return <p role="alert">{error}</p>;
  if (!list) return <p>Loading comparison…</p>;
  if (!list.length)
    return (
      <p>
        These parts are no longer available. Clear the selection to start again.
      </p>
    );
  const rows = [
    ["Brand", (p) => names(p.b)],
    ["Part number", (p) => p.pn],
    [
      "Vehicle",
      (p) =>
        p.vehicle
          ? (p.models || [p.vehicle]).map(vehicleLabel).join(", ")
          : "Confirm fit",
    ],
    ["Category", (p) => cats[p.cat]],
    ["Reference price", (p) => cataloguePrice({ ...p, sale: 0, estimate: 0 })],
    [
      "Discount",
      (p) =>
        p.discount
          ? p.discount + "%"
          : p.onRequest
            ? "Up to " + p.onRequest + "% on enquiry"
            : p.off
              ? p.off + "%"
              : "—",
    ],
    ["Price", (p) => <DiscountPrice p={p} />],
    [
      "Availability",
      (p) =>
        p.stock ? p.stock + " in stock · " + p.dispatch : "Confirm with desk",
    ],
  ];
  return (
    <div className="stack">
      <p>
        Public catalogue estimates. Check local offers on SpareBucket. Compare
        part numbers and check fit before ordering.
      </p>
      <div className="compareScroll">
        <table className="compareGrid">
          <thead>
            <tr>
              <th scope="col">Part</th>
              {list.map((p) => (
                <th key={p.id} scope="col">
                  <button
                    aria-label={"Remove " + p.pn}
                    onClick={() => toggleCompare(p.id)}
                  >
                    <X size={17} />
                  </button>
                  <a className="link" href={url(p)}>
                    {productTitle(p)}
                  </a>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, render]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {list.map((p) => (
                  <td key={p.id}>{render(p)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        className="btn primary"
        onClick={() =>
          open("checkout", { lines: list.map((p) => ({ ...p, qty: 1 })) })
        }
      >
        Request a quote for {list.length} {list.length === 1 ? "part" : "parts"}
      </button>
    </div>
  );
}

function Delivery({ compact = false, top = false }) {
  const { db, post, busy } = useShop();
  return (
    <label
      className={
        "delivery" + (compact ? " compact" : "") + (top ? " topDelivery" : "")
      }
    >
      <MapPin size={18} />
      <span>
        {top && <small>Deliver to</small>}
        {db.region || "Select state"}
      </span>
      <ChevronDown size={15} />
      <select
        aria-label={top ? "Delivery state" : "Offer state"}
        disabled={busy}
        value={db.region || ""}
        onChange={(e) =>
          post(
            "region",
            { region: e.target.value },
            "Showing offers for " + (e.target.value || "all India"),
          )
        }
      >
        <option value="">All India</option>
        {regions.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
    </label>
  );
}
export function Mark({ b }) {
  const { market } = useShop();
  const image = market?.find((x) => x.b === b)?.image;
  if (image && production)
    return (
      <div className="logoMark">
        <img
          src={"/api/market?op=photo&id=" + encodeURIComponent(image)}
          alt={names(b)}
          loading="lazy"
        />
      </div>
    );
  return (
    <div
      className={"wordmark mark-" + (Object.hasOwn(makes, b) ? b : "custom")}
    >
      {b === "T" ? (
        <>
          TATA <em>MOTORS</em>
        </>
      ) : b === "B" ? (
        <>
          BHARAT<em>BENZ</em>
        </>
      ) : b === "S" ? (
        <>
          SETCO <em>LIPE</em>
        </>
      ) : b === "F" ? (
        <>FG</>
      ) : (
        names(b)
      )}
    </div>
  );
}
function BrandBadge({ off, exact }) {
  if (!(off > 0)) return null;
  return (
    <span
      aria-hidden="true"
      className={
        "brandBadge" +
        (exact ? "" : " maximum") +
        (String(off).length > 3 ? " decimal" : "")
      }
    >
      {!exact && <span className="qualifier">Up to</span>}
      <b>{off}%</b>
      <span>Off</span>
    </span>
  );
}
function Brands() {
  const { filter, db, market, info, open } = useShop();
  const [all, more] = useS(false),
    [q, query] = useS("");
  const list = market || ["T", "B", "S", "F"].map((b) => ({ b }));
  if (!list.length) return null;
  const matches = list.filter(({ b }) => norm(names(b)).includes(norm(q)));
  const paths = new Map(directory("brands", { ...info, list }).map(e => [e.filter.brand, e.path]));
  return (
    <section className="block brandSection" id="brands">
      <div className="between">
        <h2>Shop by brand</h2>
        <div className="where">
          <span>{db.region ? "Deliver to" : "Delivery location"}</span>
          <Delivery compact />
        </div>
      </div>
      {list.length > 8 && (
        <div className="brandLookup">
          <Search size={18} />
          <input
            type="search"
            aria-label="Find a brand"
            placeholder={"Search " + list.length + " brands"}
            value={q}
            onChange={(e) => query(e.target.value)}
          />
        </div>
      )}
      <div className="brandgrid">
        {matches
          .slice(0, all || q ? undefined : 8)
          .map(({ b, off, live, onRequest, discount }) => {
            const exact = discount > 0 && discount === off;
            const title = off ? (exact ? "" : "Up to ") + off + "% off" : "";
            const count = info.counts[b] || 0;
            const href = production ? paths.get(b) : undefined;
            const Tile = href ? "a" : "button";
            return (
              <Tile
                href={href}
                className={"brandtile" + (off ? " hasDeal" : "")}
                key={b}
                aria-label={
                  names(b) +
                  " " +
                  (title || "catalogue") +
                  (onRequest ? " on enquiry" : "")
                }
                onClick={href ? undefined : () =>
                  !count && production
                    ? open("brandRequest", { b })
                    : filter({ brand: b, scope: "brand" })
                }
              >
                <BrandBadge off={off} exact={exact} />
                <Mark b={b} />
                <div className="branddeal">
                  <span>
                    {count
                      ? fmt(count) + " parts"
                      : live
                        ? "In stock"
                        : market
                          ? "Enquire for parts"
                          : "Browse parts"}
                  </span>
                  {onRequest && <small className="askRate">On enquiry</small>}
                </div>
              </Tile>
            );
          })}
      </div>
      {!matches.length && <p>No brands found. Try a different spelling.</p>}
      {list.length > 8 && !q && (
        <button
          className="link moreBrands"
          onClick={() => {
            more(!all);
            query("");
          }}
        >
          {all ? "Show fewer" : "View all " + list.length + " brands"}
        </button>
      )}
    </section>
  );
}
function PhotoCredits() {
  return (
    <div className="stack">
      <p>
        These photographs illustrate product categories. Confirm the exact item
        using its part number. Images from Wikimedia Commons are resized,
        converted to WebP and cropped for display. Each photo keeps the licence
        linked below.
      </p>
      {credits.map(([title, author, license, link, source], i) => (
        <div key={title} className="line record">
          <div className="miniimg">
            <img
              src={
                i === 13
                  ? "/sb-store/prima.webp"
                  : "/sb-store/part-" + i + ".webp"
              }
              alt=""
            />
          </div>
          <div className="grow">
            <a className="link" href={source} target="_blank" rel="noreferrer">
              {title}
            </a>
            <small>
              {author} ·{" "}
              {link ? (
                <a href={link} target="_blank" rel="noreferrer">
                  <u>{license}</u>
                </a>
              ) : (
                license
              )}
            </small>
          </div>
        </div>
      ))}
    </div>
  );
}
function Finder() {
  const { filter, open, veh, setVeh, info, db } = useShop();
  const [mode, choose] = useS("part"),
    [model, select] = useS(veh);
  useE(() => select(veh), [veh]);
  const options = info.vehicles
    .slice()
    .sort(
      ([a], [b]) =>
        Number(db.garage.includes(b)) - Number(db.garage.includes(a)),
    );
  return (
    <section className="finder">
      <div className="landscape" aria-hidden="true">
        <img alt="" fetchPriority="high" src="/sb-store/prima.webp" />
      </div>
      <div className="finderInside">
        <div className="truckLabel">
          <i />
          <i />
          <i />
          Truck &amp; bus spares
        </div>
        <h1>
          Buy spare parts<span>.</span>
        </h1>
        <div className="ways" role="group" aria-label="How to find parts">
          <button aria-pressed={mode === "part"} onClick={() => choose("part")}>
            <Search />
            By part
          </button>
          <button
            aria-pressed={mode === "vehicle"}
            onClick={() => choose("vehicle")}
          >
            <Truck />
            By vehicle
          </button>
          <button onClick={() => open("bulk")}>
            <FileUp />
            Bulk list
          </button>
        </div>
        {mode === "part" ? (
          <>
            <SearchBar big />
            {veh ? (
              <div className="quick activeVehicle">
                <Truck size={18} />
                <button onClick={() => open("garage")}>
                  {vehicleLabel(veh)}
                </button>
                <button
                  aria-label="Remove vehicle"
                  onClick={() => setVeh("", true)}
                >
                  <X size={15} />
                </button>
              </div>
            ) : (
              <div className="quick">
                <span>Try</span>
                {[
                  "Air filter",
                  "Clutch plate",
                  "Alternator",
                  "Brake chamber",
                ].map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      remember(s);
                      filter({ q: s });
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <form
              className="modelFinder"
              onSubmit={(e) => {
                e.preventDefault();
                const selected = info.tataModels?.find(([,slug]) => model === "lcv/" + slug);
                const truck = info.tataTrucks?.find(([,slug])=>model==="trucks/"+slug);
                if (truck) location.assign("/brands/tata-motors/trucks/"+truck[1]);
                else if (selected) location.assign("/brands/tata-motors/lcv/" + selected[1]);
                else if (model) setVeh(model);
              }}
            >
              <Truck size={23} />
              <Select
                aria-label="Vehicle model"
                required
                value={model}
                onChange={(e) => select(e.target.value)}
              >
                <option value="" disabled>
                  Choose a vehicle model
                </option>
                {options.map(([key, n]) => (
                  <option key={key} value={key}>
                    {vehicleLabel(key)} · {fmt(n)} in full shop
                  </option>
                ))}
                {!!info.tataTrucks?.length && <optgroup label="Tata Motors · Trucks">
                  {info.tataTrucks.map(([name,slug,n]) => (
                    <option key={slug} value={"trucks/"+slug}>Tata {name} · {fmt(n)} parts</option>
                  ))}
                </optgroup>}
                {!!info.tataModels?.length && <optgroup label="Tata Motors · LCV catalogue">
                  {info.tataModels.map(([name,slug,n]) => (
                    <option key={slug} value={"lcv/"+slug}>Tata {name} · {fmt(n)} parts</option>
                  ))}
                </optgroup>}
              </Select>
              <button className="btn primary">Find parts</button>
            </form>
            <div className="quick">
              <button onClick={() => open("garage")}>My garage</button>
              <button onClick={() => open("bulk")}>Model missing?</button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
function Home({ featured }) {
  const [all, more] = useS(false);
  const { filter, open, veh } = useShop();
  return (
    <div className="front">
      <Finder />
      <TataLink/>
      <Brands />
      <MarketStrip />
      <section className="block browseTypes">
        <div className="between">
          <h2>Shop by category</h2>
          <button
            className="viewall"
            aria-expanded={all}
            onClick={() => more(!all)}
          >
            <LayoutGrid size={17} />
            {all ? "Show fewer" : "View all 12"}
          </button>
        </div>
        <div className="partsTypes">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
            .slice(0, all ? 12 : 6)
            .map((i) => {
              const Tile = production && !veh ? "a" : "button";
              return <Tile key={i} {...(Tile === "a" ? { href: categoryPath(i) } : { onClick: () => filter({ cat: i }) })}>
                <img src={"/sb-store/part-" + i + ".webp"} alt="" />
                <span>{cats[i]}</span>
              </Tile>;
            })}
        </div>
      </section>
      {featured.length > 0 && (
        <section className="block">
          <div className="between">
            <h2>{veh ? "Parts for " + vehicleLabel(veh) : "Featured parts"}</h2>
            <button className="viewall" onClick={() => filter({})}>
              <LayoutGrid size={17} />
              Browse all
            </button>
          </div>
          <CatalogCards list={featured.slice(0, 4)} />
        </section>
      )}
      <section className="promobulk">
        <ClipboardList size={34} />
        <div>
          <h2>Build a workshop quotation</h2>
          <p>
            Set your labour rate for each job. Print or share in English or
            Hindi.
          </p>
        </div>
        <button className="btn dark" onClick={() => open("workshop")}>
          Create job card
        </button>
      </section>
    </div>
  );
}

function PartComparisons({ rows }) {
  const [limit,show] = useS(6);
  if (!rows?.length) return null;
  return (
    <section className="numberPairs" aria-label="Part number comparisons">
      <h3>Part number comparisons <span>{fmt(rows.length)}</span></h3>
      <p>Use these numbers as a guide. Confirm fit against the original part and chassis before ordering.</p>
      <ul>{rows.slice(0,limit).map((r,i) => (
        <li key={i}>
          <a href={"/?"+new URLSearchParams({view:"search",q:r.pn,scope:"brand"})}>
            {r.from && <span>{names(r.from)} <b>{r.number}</b> <span aria-hidden="true">↔</span> </span>}
            <strong>{names(r.b)} <b>{r.pn}</b></strong>
            {r.check && <em>Extra check needed</em>}
            <ChevronRight size={17} aria-hidden="true" />
          </a>
        </li>
      ))}</ul>
      {rows.length>limit && <button className="link" onClick={()=>show(limit+12)}>
        Show more comparisons ({fmt(rows.length-limit)} remaining)
      </button>}
    </section>
  );
}
function Records({ saved = false }) {
  const { params, filter, veh, open, db, v, setVeh, brandMap, market, info } =
    useShop();
  const shelf = !saved && landing?.entry ? landing : null;
  const copy = shelf && describe(shelf.group, shelf.entry, shelf.page);
  const vehicle = params.scope === "brand" ? "" : veh;
  const page = Number(params.page || 0);
  const query = {q: params.q || "", cat: params.cat ?? "", page, brand: params.brand || "", vehicle,
    ...(shelf?.group === "vehicles" ? {fit:"listed"} : {})};
  const direct = !saved && initial?.search &&
    ["q","brand","cat","vehicle","page"].every(k=>String(initial.search[k]??(k==="page"?0:""))===String(query[k]));
  const snapshot = !db.region && (shelf || direct) ? (shelf||initial).result : null;
  const [res, set] = useS(snapshot),
    [err, fail] = useS(""),
    [rows, layout] = useS(false);
  const current = market?.find((m) => m.b === params.brand);
  const rate = current?.discount;
  useE(() => {
    try {
      layout(localStorage.getItem("sb-view") === "list");
    } catch {}
  }, []);
  function switchView(next) {
    layout(next);
    try {
      localStorage.setItem("sb-view", next ? "list" : "grid");
    } catch {}
  }
  useE(() => {
    const abort = new AbortController();
    set(snapshot);
    fail("");
    if(snapshot) return;
    get(
      saved
        ? { op: "items", ids: db.saved.map((p) => p.id).join("|") }
        : query,
      abort.signal,
    )
      .then((d) => {
        if (!abort.signal.aborted && (!snapshot || !d.unavailable)) set(d);
      })
      .catch((e) => {
        if (!abort.signal.aborted) fail(e.message);
      });
    return () => abort.abort();
  }, [params, veh, v, saved]);
  const modelTerm=norm(params.q).replace(/^TATA(MOTORS)?/,"");
  const matchedModels=!saved&&modelTerm.length>=3&&(!params.brand||params.brand==="T")&&!vehicle?
    [["trucks",info.tataTrucks],["lcv",info.tataModels]].flatMap(([collection,list])=>
      (list||[]).filter(([name])=>norm(name).includes(modelTerm)).map(([name,key])=>
        ["Tata "+name,"/brands/tata-motors/"+collection+"/"+key])).slice(0,5):[];
  const change = (obj) => filter({ ...params, page: 0, ...obj });
  const chips = [
    [names(params.brand), () => change({ brand: "" })],
    [cats[params.cat], () => change({ cat: "" })],
    [vehicleLabel(vehicle), () => setVeh("")],
  ].filter(([name]) => !!name);
  const count = params.brand ? info.counts[params.brand] : null;
  const heading = saved
    ? "Saved parts"
    : params.q
      ? "Results for “" + params.q + "”"
      : params.brand
        ? names(params.brand) + " parts"
        : cats[params.cat] || vehicleLabel(vehicle) || "All parts";
  const clear = () => {
    if (vehicle) setVeh("", true);
    filter({ q: params.q || "", scope: "brand" });
  };
  return (
    <div className="results shopResults">
      <div className="crumb">
        <a href={sbRoot + "/"}>Home</a>
        <ChevronRight />
        {shelf ? <>
          <a href={"/" + shelf.group}>{groups[shelf.group][0]}</a><ChevronRight/>
          {page ? <><a href={shelf.entry.path}>{shelf.entry.name}</a><ChevronRight/>Page {page + 1}</> : shelf.entry.name}
        </> : saved ? "Saved parts" : "Catalogue"}
      </div>
      <div className="findLine">
        <h1>{copy?.heading || heading}</h1>
        {!saved && <SearchBar value={params.q} />}
      </div>
      {!saved && <div className="searchContext">
        <p>{copy?.desc||searchLead}</p>
        <a href="/vehicles">Browse vehicle models →</a>
      </div>}
      {!!matchedModels.length&&<nav className="modelShortcuts" aria-label="Matching model catalogues">
        <strong>Model catalogues</strong>{matchedModels.map(([name,path])=><a key={path} href={path}>{name} →</a>)}
      </nav>}
      {params.brand === "T" && <TataLink/>}
      {rate > 0 && !saved && (
        <div className="brandBanner">
          <Percent size={23} />
          <div className="grow">
            <h3>
              {rate}% off all {names(params.brand)} parts{" "}
              {db.region ? "in " + db.region : "across India"}
            </h3>
            <small>
              Discount applied to the current MRP. Confirm stock before
              ordering.
            </small>
          </div>
        </div>
      )}
      {!saved && (
        <>
          <div className="filters">
            <SlidersHorizontal size={20} />
            <Select
              aria-label="Brand"
              value={params.brand || ""}
              onChange={(e) => change({ brand: e.target.value })}
            >
              <option value="">All brands</option>
              {Object.entries(brandMap)
                .filter(([b]) => b !== "W" || market?.some((m) => m.b === "W"))
                .map(([b, t]) => (
                  <option value={b} key={b}>
                    {t}
                  </option>
                ))}
            </Select>
            <Select
              aria-label="Category"
              value={params.cat ?? ""}
              onChange={(e) => change({ cat: e.target.value })}
            >
              <option value="">All categories</option>
              {cats.map((c, i) => (
                <option key={c} value={i}>
                  {c}
                </option>
              ))}
            </Select>
            <button className="modelChoose" onClick={() => open("garage")}>
              <Truck size={18} />
              {vehicle ? "Change vehicle" : "Choose vehicle"}
            </button>
            <button
              className="link"
              onClick={() => open("bulk", { q: params.q || "" })}
            >
              <FileUp size={17} />
              Get a bulk quote
            </button>
          </div>
        </>
      )}
      <div className="between resultControls">
        <div className="chips">
          {!saved &&
            chips.map(([name, remove], i) => (
              <button key={i} onClick={remove} aria-label={"Remove " + name}>
                {name}
                <X size={15} />
              </button>
            ))}
          {!saved && chips.length > 0 && (
            <button className="link" onClick={clear}>
              Clear filters
            </button>
          )}
          {res && (
            <small role="status">
              {!res.more && !page
                ? fmt(res.list.length) +
                  (res.comparisons?.length && !res.list.length ? " listed parts" : res.list.length === 1 ? " part" : " parts")
                : count &&
                    !params.q &&
                    !vehicle &&
                    (params.cat == null || params.cat === "")
                  ? fmt(count) + " parts"
                  : "Page " + (page + 1)}
            </small>
          )}
        </div>
        <div className="switchLayout" role="group" aria-label="View results">
          <button
            aria-label="Grid view"
            aria-pressed={!rows}
            onClick={() => switchView(false)}
          >
            <LayoutGrid size={19} />
          </button>
          <button
            aria-label="List view"
            aria-pressed={rows}
            onClick={() => switchView(true)}
          >
            <List size={20} />
          </button>
        </div>
      </div>
      {!saved && !err && <PartComparisons key={params.q} rows={res?.comparisons} />}
      {res?.sample && (
        <p className="sample">
          {saved
            ? "Showing saved parts available in this preview."
            : res.list.length
              ? "Showing featured parts only."
              : "This search is outside the featured selection."}{" "}
          <a
            className="link"
            href={
              LIVE +
              "/?" +
              new URLSearchParams({
                view: "search",
                q: params.q || "",
                brand: params.brand || "",
                cat: params.cat ?? "",
                scope: params.scope || "",
                vehicle,
              })
            }
          >
            {saved ? "Open SpareBucket ↗" : "Search the full shop ↗"}
          </a>
        </p>
      )}
      {err || res?.unavailable ? (
        <p role="alert">{err || "We couldn’t load these parts. Please try again or get a quote from the parts desk."}</p>
      ) : !res ? (
        <p className="loading" role="status">
          Finding parts…
        </p>
      ) : res.list.length ? (
        <>
          <CatalogCards list={res.list} rows={rows} />
          {shelf && (page > 0 || res.more) ? (
            <nav className="paging" aria-label="Catalogue pages">
              {page > 0 && <a href={pagePath(shelf.entry.path, page - 1)}><ChevronLeft />Previous</a>}
              <span>Page {page + 1}</span>
              {res.more && <a href={pagePath(shelf.entry.path, page + 1)}>Next<ChevronRight /></a>}
            </nav>
          ) : (page > 0 || res.more) && (
            <div className="paging">
              <button
                disabled={!page}
                onClick={() => change({ page: page - 1 })}
              >
                <ChevronLeft />
                Previous
              </button>
              <span>Page {page + 1}</span>
              <button
                disabled={!res.more}
                onClick={() => change({ page: page + 1 })}
              >
                Next
                <ChevronRight />
              </button>
            </div>
          )}
        </>
      ) : (
        <Empty
          title={
            saved
              ? db.saved.length
                ? "Saved parts unavailable"
                : "No saved parts yet"
              : res.sample
                ? "No matches in this preview"
                : res.comparisons?.length ? "Get a quote for this number" : "No matching parts"
          }
          sub={
            saved
              ? db.saved.length
                ? "Try again when the full catalogue is available."
                : "Use the heart on a part to keep it here."
              : res.comparisons?.length
                ? "There’s no direct listing. Send the number to the parts desk to check availability."
              : chips.length
                ? "Try the full catalogue or send the part number to the parts desk."
                : "Check the part number or send your requirement to the parts desk."
          }
        >
          {!saved && chips.length > 0 && (
            <button className="btn outline" onClick={clear}>
              Clear filters
            </button>
          )}
          <button
            className="btn primary"
            onClick={() =>
              saved
                ? filter({})
                : open("bulk", { q: params.q || names(params.brand) || "" })
            }
          >
            {saved ? "Browse parts" : "Request this part"}
          </button>
        </Empty>
      )}
      {!saved && <BuyerHelp guide={{
        ...(shelf ? browseGuide(shelf.group,shelf.entry,copy.desc) : {kind:"search"}),
        quote:{pn:params.q||"",model:vehicleLabel(vehicle),category:cats[params.cat]}
      }} />}
    </div>
  );
}

function Detail({ initial }) {
  const { db, post, v, open, go, filter, veh, notify, market, info } = useShop();
  const brandHref = production && browseLink("brands", initial.b, market, info);
  const p = initial,
    [qty, setQty] = useS(1),
    [similar, list] = useS([]);
  useE(() => {
    if (!initial?.id) return;
    let ok = true;
    get({ cat: initial.cat, vehicle: initial.vehicle || "", brand: initial.b })
      .then((d) => {
        if (ok) list(d.list.filter((i) => i.id !== initial.id).slice(0, 4));
      })
      .catch(() => {
        if (ok) list([]);
      });
    return () => {
      ok = false;
    };
  }, [v]);
  if (!p || p.missing)
    return (
      <Empty title="Part unavailable">
        <a href={sbRoot + "/"}>Return to shop</a>
      </Empty>
    );
  const sale = saleReady(p,qty);
  const ask = () =>
    open("checkout", {
      lines: [{ ...p, qty }],
      mode: sale ? "order" : "enquiry",
    });
  const toCart = async () => {
    if (await post("cart", { id: p.id, qty })) open("cart");
  };
  const buttonLabel = sale
    ? "Buy now · " + money(qty * p.sale + (p.ship||0))
    : p.discount ? "Get a quote · "+p.discount+"% off" : "Get a quote";
  return (
    <>
      <div className="crumb">
        <a href={sbRoot + "/"}>Home</a>
        <ChevronRight />
        {p.manual ? <>
          <a href="/brands/tata-motors">Tata Motors</a><ChevronRight />
          <a href="/brands/tata-motors/lcv">LCV</a><ChevronRight />
          <a href={p.manual.list[0][2].split("/").slice(0,-1).join("/")}>{p.manual.list[0][0]}</a><ChevronRight />
          <a href={p.manual.list[0][2]}>{p.manual.list[0][1]}</a>
        </> : p.truckFit ? <>
          <a href="/brands/tata-motors">Tata Motors</a><ChevronRight />
          <a href="/brands/tata-motors/trucks">Trucks</a><ChevronRight />
          <a href={p.truckFit.list[0][2].split("/").slice(0,-1).join("/")}>{p.truckFit.list[0][0]}</a><ChevronRight />
          <a href={p.truckFit.list[0][2].split("?")[0]}>{p.truckFit.list[0][1]}</a>
        </> : production && categoryPath(p.cat) ? <>
          <a href="/categories">Categories</a><ChevronRight />
          <a href={categoryPath(p.cat)}>{cats[p.cat]}</a>
        </> : <button onClick={() => filter({ cat: p.cat })}>{cats[p.cat]}</button>}
        <ChevronRight />
        {p.pn}
      </div>
      <div className="detail">
        <div className="photo">
          <Save p={p} />
          <ImagePart item={p} />
          <small>{"Category photo · Check part number"}</small>
        </div>
        <div className="spec">
          <div className="between">
            {brandHref ? <a className="eyebrow" href={brandHref}>{names(p.b)}</a> :
              <button className="eyebrow" onClick={() => filter({ brand: p.b, scope: "brand" })}>
                {names(p.b)}
              </button>}
            <CompareButton p={p} />
          </div>
          <h1>{productTitle(p)}</h1>
          <div className="line muted">
            Part number <b>{p.pn}</b>
            <IconBtn
              title="Copy part number"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(p.pn);
                  go("copied");
                } catch {
                  notify("Select the part number to copy it.");
                }
              }}
            >
              <Copy size={16} />
            </IconBtn>
          </div>
          <div className="fitment">
            <Truck size={21} />
            <div>
              <b>
                {p.vehicle ? <>Listed for {(p.models || [p.vehicle]).map((key, i) => {
                  const href = production && browseLink("vehicles", key, market, info);
                  return <span key={key}>{i > 0 && ", "}{href
                    ? <a className="link" href={href}>{vehicleLabel(key)}</a> : vehicleLabel(key)}</span>;
                })}</> : "Vehicle fit needs confirmation"}
              </b>
              <small>
                {veh && !(p.models || [p.vehicle]).includes(veh)
                  ? "No catalogue match confirmed for your " +
                    vehicleLabel(veh) +
                    "."
                  : p.vehicle
                    ? "Match your variant and part number before ordering."
                    : "Include your model and chassis details in the enquiry."}
              </small>
            </div>
          </div>
          <div className="detailLocation">
            <MapPin size={17} />
            <Delivery compact />
          </div>
          {p.discount ? (
            <div className="costrow">
              <DiscountPrice p={p} />
              <b className="detailOff">{p.discount}% off</b>
            </div>
          ) : (
            <div className="costrow">
              <strong>{cataloguePrice(p)}</strong>
              <span>
                {p.sale
                  ? p.off
                    ? p.off + "% off MRP · " + money(p.mrp)
                    : "per unit"
                  : p.estimate
                    ? "Estimate · MRP " + money(p.mrp)
                    : p.mrp || p.listPrice
                      ? referenceLabel(p)
                      : ""}
              </span>
            </div>
          )}
          {!p.sale && p.priceHigh > 0 && (
            <p className="ratehint">Prices vary by variant.</p>
          )}
          {p.onRequest > 0 && !p.discount && (
            <div className="ratehint">
              <b>Up to {p.onRequest}% off MRP on enquiry</b>
              <small>Subject to stock and current MRP confirmation.</small>
              {sale && (
                <button
                  className="link"
                  onClick={() =>
                    open("checkout", {
                      lines: [{ ...p, qty }],
                      mode: "enquiry",
                    })
                  }
                >
                  Request this rate
                </button>
              )}
            </div>
          )}
          <p className="muted">
            {p.sale
              ? p.stock +
                " available · " +
                p.dispatch +
                " · " +
                (p.ship ? money(p.ship) + " freight" : "Freight included")
              : "Get a quote to check the current price, vehicle fit and dispatch time before you buy."}
          </p>
          <div className="line productActions">
            <span>Quantity</span>
            <Stepper qty={qty} set={setQty} />
            <button className="btn dark" onClick={toCart}>
              <ShoppingCart size={19} /> Add to cart
            </button>
          </div>
          <div className="buyBar">
            <button
              aria-label="Add to cart"
              className="btn outline smallCart"
              onClick={toCart}
            >
              <ShoppingCart size={21} />
            </button>
            <button className="btn primary full" onClick={ask}>
              {buttonLabel}
            </button>
          </div>
          <Whatsapp p={p} qty={qty} region={db.region}/>
          <small className="waHint">Review the message in WhatsApp and tap Send. Stock is confirmed by the parts desk.</small>
          {p.moq > 0 && (
            <p className="muted">
              Source list MOQ {p.moq} · Confirm pack size with the parts desk.
            </p>
          )}
        </div>
      </div>
      <section className="block fit">
        <h2>Catalogue details</h2>
        {p.truckFit && <>
          <p>{p.truckFit.description}</p>
          <details className="truckRefs" open>
            <summary>Truck catalogue references</summary>
            <div>{p.truckFit.list.map(([model,group,path]) =>
              <a key={path} href={path}>{model} · {group}</a>)}</div>
          </details>
        </>}
        {p.manual && <>
          <p>{p.manual.description}</p>
          <a className="link" href="/brands/tata-motors/lcv">Tata Motors LCV catalogue</a>
          {p.manual.list.map(([model,group,href,section,year,page,table,chassis],i) =>
            <div className="tataRef" key={i}>
              <a href={href}>{model} · {group}</a>
              <span>{section}</span>
              <small>{year} edition · Table {table} · PDF p. {page}{chassis && " · Chassis " + chassis}</small>
            </div>)}
        </>}
        {p.catalogueDetail && (
          <p style={{ overflowWrap: "anywhere" }}>{p.catalogueDetail}</p>
        )}
        {p.fit?.length
          ? p.fit.map((f, i) => (
              <div key={i} className="record">
                <b>{label(f[1])}</b>
                <span>
                  {f[4]} {f[3] && " · " + f[3]}
                </span>
                <small>
                  {f[5] ? f[5] + " · " : ""}Page {f[0]}
                  {f[2] ? " · Assembly quantity " + f[2] : ""}
                </small>
              </div>
            ))
          : !p.catalogueDetail && (
              <p>
                Exact fit depends on your vehicle and variant. Include the
                chassis details in your enquiry.
              </p>
            )}
        <PartComparisons key={p.id} rows={p.links} />
      </section>
      {similar.length > 0 && (
        <section className="block">
          <h2>More in {cats[p.cat]}</h2>
          <CatalogCards list={similar} />
        </section>
      )}
      <BuyerHelp guide={{kind:"part",part:p,quote:{pn:p.pn}}}/>
    </>
  );
}
function Cart() {
  const { db, post, v, open, filter } = useShop();
  const [items, set] = useS(null),
    [err, fail] = useS("");
  useE(() => {
    let ok = true;
    set(null);
    fail("");
    if (db.cart.length)
      get({ op: "items", ids: db.cart.map((p) => p.id).join("|") })
        .then(({ list }) => {
          if (ok) set(list);
        })
        .catch((e) => {
          if (ok) fail(e.message);
        });
    return () => {
      ok = false;
    };
  }, [v]);
  const lines = db.cart.map((c) => ({
    ...c,
    ...(items?.find((i) => i.id === c.id) || {
      pn: c.id.split("~").at(-1),
      name: "Check on SpareBucket",
      b: c.id.split("~")[0],
    }),
  }));
  const ready = lines.filter((l) => l.sale && l.stock >= l.qty),
    pending = lines.filter((l) => !ready.includes(l));
  if (!lines.length)
    return (
      <Empty
        icon={ShoppingCart}
        title="Your cart is empty"
        sub="Add parts to check out or request a quote together."
      >
        <button className="btn primary" onClick={() => filter({})}>
          Browse parts
        </button>
      </Empty>
    );
  if (err) return <p role="alert">{err}</p>;
  if (!items) return <p>Loading parts…</p>;
  return (
    <div className="stack">
      <Delivery />
      {[ready, pending].map((arr, i) =>
        !arr.length ? null : (
          <div key={i} className="stack">
            <h3>
              {i ? "Needs confirmation" : "Ready to order"} ({arr.length})
            </h3>
            {arr.map((l) => (
              <div className="line basket" key={l.id}>
                <div className="miniimg">
                  <ImagePart item={l} />
                </div>
                <div className="grow">
                  <a href={url(l)}>
                    <b>{productTitle(l)}</b>
                  </a>
                  <small>
                    {l.pn}
                    {l.discount ? " · " + l.discount + "% off" : ""}
                    {l.sale || l.estimate
                      ? " · " + money((l.sale || l.estimate) * l.qty)
                      : ""}
                  </small>
                  <Stepper
                    qty={l.qty}
                    set={(qty) => post("cart", { id: l.id, qty })}
                  />
                </div>
                <IconBtn
                  title="Remove"
                  onClick={() => post("cart", { id: l.id, qty: 0 })}
                >
                  <Trash2 size={19} />
                </IconBtn>
              </div>
            ))}
            <button
              className={"btn " + (i ? "dark" : "primary")}
              onClick={() =>
                open("checkout", {
                  lines: arr,
                  mode: i ? "enquiry" : "order",
                  fromCart: true,
                })
              }
            >
              {i ? "Request quote" : "Checkout"}
            </button>
          </div>
        ),
      )}
    </div>
  );
}
function Garage() {
  const { veh, setVeh, db, post, info, open, params } = useShop();
  const [q, query] = useS("");
  const options = info.vehicles
    .slice()
    .filter(([k]) => norm(vehicleLabel(k)).includes(norm(q)))
    .sort(
      ([a], [b]) =>
        Number(db.garage.includes(b)) - Number(db.garage.includes(a)),
    );
  return (
    <div className="stack">
      <p>
        Choose a model to see parts listed for that vehicle. Check your variant
        and part number before ordering.
      </p>
      <a className="allAnswers" href="/vehicles">Browse all model catalogues →</a>
      {info.vehicles.length > 6 && (
        <Field
          title="Find a vehicle"
          type="search"
          placeholder="Enter model"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
      )}
      {options.map(([k, n]) => {
        const saved = db.garage.includes(k);
        return (
          <div className="between record" key={k}>
            <div>
              <b>{vehicleLabel(k)}</b>
              <small>{fmt(n)} in full shop</small>
              <button
                className="link"
                onClick={() =>
                  post(
                    "garage",
                    { model: k },
                    saved ? "Vehicle removed" : "Vehicle saved",
                  )
                }
              >
                {saved ? "Remove from garage" : "Save to garage"}
              </button>
            </div>
            <button className="btn dark" onClick={() => setVeh(k)}>
              {veh === k && params.scope !== "brand"
                ? "Selected"
                : "Show parts"}
            </button>
          </div>
        );
      })}
      {!options.length && <p>No models found for “{q}”.</p>}
      <button className="btn outline" onClick={() => setVeh("")}>
        Browse all vehicles
      </button>
      <button className="link" onClick={() => open("bulk", { q })}>
        Can’t find your model? Ask the parts desk
      </button>
    </div>
  );
}

const form = (e) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
};
function Profile({ checkout = false, delivery = false }) {
  const { db } = useShop(),
    p = db.profile || {};
  return (
    <div className="fields">
      <Field title="Full name" name="name" defaultValue={p.name} required />
      <Field
        title="Mobile number"
        name="mobile"
        inputMode="tel"
        placeholder="10 digits"
        pattern="[6-9][0-9]{9}"
        defaultValue={p.mobile}
        required
      />
      <Field
        title="Delivery PIN code"
        name="pin"
        pattern="[1-9][0-9]{5}"
        inputMode="numeric"
        defaultValue={p.pin}
        required
      />
      <Field
        title="Company (optional)"
        name="business"
        defaultValue={p.business}
      />
      {(!checkout || delivery) && (
        <label className="field span">
          Delivery address
          <textarea
            name="address"
            required={delivery}
            defaultValue={p.address}
          />
        </label>
      )}
    </div>
  );
}
function Checkout({
  lines,
  listing,
  listingVersion,
  note = "",
  mode = "enquiry",
  fromCart = false,
}) {
  const { db, post, go, busy } = useShop(),
    order = mode === "order";
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        const a = form(e);
        if (
          await post(
            "create",
            {
              ...a,
              region: db.region,
              listing,
              listingVersion,
              mode,
              fromCart,
              lines: lines.map((l) => ({
                pn: l.pn,
                id: l.id,
                qty: l.qty,
                ship: l.ship,
                sale: l.sale,
              })),
            },
            order ? "Order recorded" : "Enquiry submitted",
          )
        )
          go("requests");
      }}
    >
      <div className="roll">
        {lines.map((l, i) => (
          <div className="record between" key={i}>
            <div>
              <b>{l.name ? productTitle(l) : l.pn}</b>
              <small>
                {l.name && l.pn} · Qty {l.qty}
                {l.discount
                  ? " · " +
                    l.discount +
                    "% off" +
                    (l.mrp ? " · " + money((l.sale || l.estimate) * l.qty) : "")
                  : !order && l.onRequest
                    ? " · Enquiry rate up to " + l.onRequest + "% off"
                    : ""}
              </small>
            </div>
            {order && money(l.sale * l.qty + l.ship)}
          </div>
        ))}
      </div>
      {!order &&
        lines.every((l) => l.estimate || l.sale) &&
        lines.some((l) => l.discount) && (
          <div className="between">
            <b>Discounted subtotal</b>
            <h3>
              {money(
                lines.reduce((s, l) => s + (l.sale || l.estimate) * l.qty, 0),
              )}
            </h3>
          </div>
        )}
      {order && (
        <div className="between">
          <b>Total including freight</b>
          <h3>
            {money(lines.reduce((s, l) => s + l.sale * l.qty + l.ship, 0))}
          </h3>
        </div>
      )}
      <div className="line">
        <MapPin size={18} /> {db.region || "All India · Nationwide offers only"}
      </div>
      <Profile checkout delivery={order} />
      <Field title="Vehicle details or instructions">
        <textarea
          name="message"
          defaultValue={note}
          placeholder="Variant, chassis details or preferred delivery date"
        />
      </Field>
      <div className="notice">
        {order
          ? "Stock will be reserved. The parts desk will contact you to arrange payment and dispatch."
          : "SpareBucket will use your details to confirm the part, price and delivery. No payment is taken here."}
      </div>
      <button className="btn primary" disabled={busy}>
        {order ? "Place order" : "Send enquiry"}
      </button>
    </form>
  );
}
function QuotePage() {
  const {params}=useShop();
  const {note,pn}=quoteContext(params);
  return <>
    <nav className="crumb" aria-label="Breadcrumb"><a href="/">Home</a><ChevronRight/>Get a quote</nav>
    <div className="quotePage">
      <section><span className="smallHeading">SpareBucket parts desk</span>
        <h1>Get a spare parts quote</h1>
        <p>Request a price and stock check for one part or a workshop list.</p>
        {note&&<div className="quoteVehicle"><b>Your selection</b><p>{note}</p><small>You can edit these details at review.</small></div>}
        <ol><li>Choose the delivery state.</li><li>Enter part numbers or upload your list.</li>
        <li>Review quantities and vehicle details before sending.</li></ol>
        <a className="allAnswers" href="/?view=requests">Track a previous enquiry →</a>
      </section>
      <section className="quoteForm"><h2>Parts required</h2><Bulk q={pn} note={note}/></section>
    </div>
    <BuyerHelp guide={{kind:"quote"}}/>
  </>;
}
function Bulk({ q = "", note = "" }) {
  const { open, busy } = useShop();
  const [text, write] = useS(q),
    [err, fail] = useS(""),
    [loading, wait] = useS(false);
  return (
    <div className="stack">
      <Delivery />
      <p>Enter one part number or description per line. Add a comma and quantity if needed. Up to 100 lines.</p>
      <label className="drop">
        <FileUp />
        <b>{loading ? "Reading file…" : "Choose a parts list"}</b>
        <small>Excel, CSV, PDF or text</small>
        <input
          type="file"
          hidden
          accept=".xlsx,.xls,.csv,.pdf,.txt"
          onChange={async (e) => {
            const f = e.target.files[0];
            if (!f) return;
            wait(true);
            try {
              const { readList } = await import(
                "../../client/shop/app/read.js"
              );
              write(await readList(f));
              fail("");
            } catch (e) {
              fail(e.message);
            } finally {
              wait(false);
            }
          }}
        />
      </label>
      <textarea
        aria-label="Part numbers and quantities"
        rows={7}
        placeholder={"257654509909, 2\n278609139908, 1"}
        value={text}
        onChange={(e) => write(e.target.value)}
      />
      {err && <p className="red">{err}</p>}
      <button
        className="btn primary"
        disabled={!text.trim() || loading || busy}
        onClick={() => {
          const lines = text
            .split("\n")
            .filter((t) => t.trim())
            .map((t) => {
              let m = t.trim().match(/^(.*?)(?:[,\t]\s*(\d+))?$/);
              return { pn: tidy(m[1]), qty: +m[2] || 1 };
            });
          if (lines.length > 100)
            return fail("Use 100 lines or fewer per enquiry.");
          open("checkout", { lines, note });
        }}
      >
        Review enquiry
      </button>
    </div>
  );
}
function Tickets() {
  const { db, post, open } = useShop();
  const [find, q] = useS(""),
    [sel, set] = useS("");
  const list = db.tickets.filter((t) =>
    JSON.stringify([t.id, t.who, t.status, t.lines])
      .toLowerCase()
      .includes(find.toLowerCase()),
  );
  const action = (t, status, args = {}) =>
    post("update", { id: t.id, status, ...args }, status);
  return (
    <div className="stack">
      {
        <>
          <div className="crumb">
            <a href={sbRoot + "/"}>Home</a>
            <ChevronRight /> My enquiries
          </div>
          <h1>Enquiries & orders</h1>
          <p>
            Requests made in this browser appear here. Save your enquiry number
            before clearing cookies.
          </p>
        </>
      }
      {db.tickets.length > 0 && (
        <input
          className="input"
          placeholder="Search by enquiry ID, number or status"
          value={find}
          onChange={(e) => q(e.target.value)}
        />
      )}
      {list.length === 0 && (
        <Empty
          icon={ClipboardList}
          title={find ? "No results" : "No enquiries yet"}
          sub={"Request a quote on any part to follow its progress here."}
        >
          <button className="btn dark" onClick={() => open("bulk")}>
            New enquiry
          </button>
        </Empty>
      )}
      {list.map((t) => {
        const expanded = sel ? sel === t.id : t === list[0],
          st = t.status;
        return (
          <div key={t.id} className="sheet">
            <button
              className="ticket between"
              onClick={() => set(expanded ? "closed" : t.id)}
            >
              <div>
                <b>{t.id}</b>
                <small>
                  {date(t.at)} · {t.lines.length}{" "}
                  {t.lines.length === 1 ? "item" : "items"}
                </small>
              </div>
              <span className="tag">{st}</span>
              <ChevronDown size={18} />
            </button>
            {expanded && (
              <div className="stack">
                {t.lines.map((l, i) => (
                  <div key={i} className="between record">
                    <div>
                      {productTitle(l)}
                      <small>
                        {names(l.b)} {l.pn}
                        {l.discount
                          ? " · " +
                            l.discount +
                            "% off" +
                            (l.unit ? " · " + money(l.unit) + " per unit" : "")
                          : l.onRequest
                            ? " · Enquiry rate up to " + l.onRequest + "% off"
                            : ""}
                      </small>
                    </div>
                    <b>× {l.qty}</b>
                  </div>
                ))}
                <div>
                  {t.who.name} · {t.who.mobile} · {t.who.pin}{" "}
                  {t.region ? " · " + t.region : ""}
                  <small>
                    {t.who.address} {t.message}
                  </small>
                </div>
                {t.total > 0 && (
                  <div className="notice">
                    <b>{money(t.total)} including freight</b> {t.terms}{" "}
                    {t.expires && " · Valid through " + t.expires}
                  </div>
                )}
                {t.tracking && <p>Tracking · {t.tracking}</p>}
                {t.reason && <p>Return reason · {t.reason}</p>}
                {t.reference && <p>Refund reference · {t.reference}</p>}
                <small>
                  {t.history
                    .map(([s, t]) => s + " (" + date(t) + ")")
                    .join("  /  ")}
                </small>
                <div className="line wrapline">
                  {st === "Quote ready" &&
                    (valid(t.expires) ? (
                      <button
                        className="btn primary"
                        onClick={() =>
                          open("reply", { t, status: "Order placed" })
                        }
                      >
                        Accept quote
                      </button>
                    ) : (
                      <button
                        className="btn dark"
                        onClick={() => action(t, "Checking stock")}
                      >
                        Request fresh quote
                      </button>
                    ))}
                  {st === "Delivered" && (
                    <button
                      className="btn outline"
                      onClick={() =>
                        open("reply", { t, status: "Return requested" })
                      }
                    >
                      Request return
                    </button>
                  )}
                  {[
                    "Order placed",
                    "Quote ready",
                    "Enquiry received",
                    "Checking stock",
                  ].includes(st) && (
                    <button
                      className="btn outline"
                      onClick={() =>
                        confirm("Cancel " + t.id + "?") &&
                        action(t, "Cancelled")
                      }
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    className="btn outline"
                    onClick={() =>
                      open("bulk", {
                        q: t.lines.map((l) => l.pn + ", " + l.qty).join("\n"),
                      })
                    }
                  >
                    Enquire again
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
function Reply({ t, status }) {
  const { db, post, close } = useShop();
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        if (await post("update", { ...form(e), status, id: t.id }, status))
          close();
      }}
    >
      <p>
        {t.id} · {t.who.name}
      </p>
      {status === "Order placed" && (
        <>
          <p>
            Confirm your order for {money(t.total)}. No payment will be
            collected.
          </p>
          <Field
            title="Address"
            name="address"
            defaultValue={t.who.address}
            required
          />
        </>
      )}
      {status === "Return requested" && (
        <Field title="Reason for return" name="reason" required />
      )}{" "}
      <button className="btn primary">Confirm</button>
    </form>
  );
}

function Account() {
  const { post, busy, close } = useShop();
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        if (await post("profile", form(e), "Delivery details saved")) close();
      }}
    >
      <Profile />
      <a href="/privacy">How we use your details</a>
      <button className="btn primary" disabled={busy}>
        Save details
      </button>
    </form>
  );
}
function Privacy() {
  return (
    <section className="sheet stack">
      <h1>How we use your details</h1>
      <p>
        A cookie links this browser to your state, garage, saved parts, cart and
        requests for up to 30 days. We use your name, mobile number, PIN, notes
        and delivery address to check compatibility, prepare a quote and arrange
        delivery.
      </p>
      <p>
        On a shared device, save your reference number and clear your session.
        Submitted enquiries and orders stay with the parts desk. Payments,
        supplier coordination and shipping are arranged separately.
      </p>
      <h2>Seller accounts and enquiries</h2>
      <p>
        Seller sign-in uses a separate cookie for up to 14 days. Sign out of the
        seller centre on shared devices. Clearing a buyer session leaves the
        seller session intact.
      </p>
      <p>
        The parts desk uses your business and contact details to review an
        account. Approved listings show your business name, city, state, photo,
        stock and asking price. Keep personal details out of descriptions and
        photos.
      </p>
      <p>
        For marketplace enquiries, the seller sees the requested item, quantity,
        delivery state and request status. Your name, phone number and address
        stay out of the seller dashboard.
      </p>
      <a href="/">Return to SpareBucket</a>
    </section>
  );
}

function Handoff({ lines = [], q = "" }) {
  const { db, notify } = useShop();
  const [text, edit] = useS(() =>
    lines.length
      ? lines.map((p) => [names(p.b), p.pn, "×", p.qty].join(" ")).join("\n")
      : q,
  );
  const single = lines.length === 1;
  return (
    <div className="stack">
      <p>
        {single
          ? "Check this part and its current rate on SpareBucket."
          : "Copy your list, then open Bulk enquiry on SpareBucket and paste the details."}{" "}
        Your preview cart stays in this browser.
      </p>
      <Field title="Parts list">
        <textarea
          rows={5}
          value={text}
          onChange={(e) => edit(e.target.value)}
          placeholder="Part number and quantity, one per line"
        />
      </Field>
      <button
        className="btn outline"
        disabled={!text.trim()}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            notify("Parts list copied");
          } catch {
            notify("Select the text to copy it.");
          }
        }}
      >
        Copy list
      </button>
      <a className="btn primary" href={LIVE + (single ? url(lines[0]) : "/")}>
        Continue to SpareBucket ↗
      </a>
      <small>
        Confirm {db.region || "your state"} and the quantities there. Nothing
        has been submitted.
      </small>
    </div>
  );
}
function Help() {
  return (
    <div className="stack">
      <p>
        This is a preview of the SpareBucket buyer website. If the live
        catalogue is unavailable, search covers featured parts and recently
        viewed results. Brand and vehicle totals refer to the full shop. Search
        the public catalogue, save parts, build a comparison or prepare a job
        card.
      </p>
      <p>
        Your garage, cart and delivery preference stay in this browser. Select a
        delivery state to see local brand discounts. The live shop confirms
        stock and accepts enquiries.
      </p>
      <a className="btn primary" href={LIVE}>
        Open the live shop ↗
      </a>
    </div>
  );
}
function Clear() {
  const { notify } = useShop();
  if (production)
    return (
      <div className="stack">
        <p>
          Save your reference numbers first. This browser will lose access to
          saved parts, the cart, and previous enquiries. The parts desk keeps
          submitted requests.
        </p>
        <button
          className="btn primary"
          onClick={async () => {
            try {
              await session("forget");
              for (const k of ["sb-state", "sb-car", "sb-lang", "sb-view"])
                localStorage.removeItem(k);
              for (const k of ["sb-read", "sb-recent", "sb-compare"])
                sessionStorage.removeItem(k);
              location.assign("/");
            } catch (e) {
              notify(e.message);
            }
          }}
        >
          Clear this session
        </button>
      </div>
    );

  return (
    <div className="stack">
      <p>
        Remove saved parts, preferences, the cart and recent searches from this
        preview on this device?
      </p>
      <button
        className="btn dark"
        onClick={() => {
          for (const key of ["sb-state", "sb-car", "sb-view", "sb-lang"])
            localStorage.removeItem(key);
          for (const key of ["sb-recent", "sb-compare", "sb-read"])
            sessionStorage.removeItem(key);
          location.assign("/");
        }}
      >
        {production ? "Clear buyer session" : "Clear preview data"}
      </button>
    </div>
  );
}
function Product({ id }) {
  const { v, db } = useShop();
  const snapshot = !db.region && initial?.item?.id === id ? initial : null;
  const [data, set] = useS(snapshot);
  useE(() => {
    let active = true;
    get({ op: "one", id }).then((result) => {
      if (active && (!snapshot || !result.unavailable)) set(result);
    });
    return () => {
      active = false;
    };
  }, [id, v]);
  if (!data) return <p className="loading">Finding part…</p>;
  if (data.unavailable)
    return <p>Product unavailable. Please reload shortly.</p>;
  if (!data.item)
    return (
      <Empty title="Part unavailable here">
        <a className="link" href={production ? "/" : LIVE + url(id)}>
          {production ? "Return to the catalogue" : "Check the live shop ↗"}
        </a>
      </Empty>
    );
  return (
    <>
      <Detail initial={data.item} />
      {!production && (
        <a className="link" href={LIVE + url(id)}>
          Check local offers on SpareBucket ↗
        </a>
      )}
    </>
  );
}
function state() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem("sb-state")) };
  } catch {
    return defaults;
  }
}
function BrandRequest({ b }) {
  const { open } = useShop();
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        const a = form(e);
        if (!a.pn.trim()) return;
        open("checkout", {
          lines: [
            {
              pn: (names(b) + " " + a.pn.trim()).slice(0, 80),
              name: a.pn,
              b,
              qty: +a.qty,
            },
          ],
        });
      }}
    >
      <h2>{names(b)}</h2>
      <p>
        Send your part number or description to the parts desk for a price and
        availability check.
      </p>
      <Field
        title="Part number or description"
        name="pn"
        required
        maxLength={Math.max(15, 78 - names(b).length)}
      />
      <Field
        name="qty"
        title="Quantity"
        type="number"
        min="1"
        max="999"
        defaultValue="1"
        required
      />
      <button className="btn primary">Review enquiry</button>
    </form>
  );
}
const dialogs = {
  lot: ["Listing details", Lot],
  brandRequest: ["Request a part", BrandRequest],
  compare: ["Compare parts", CompareParts],
  credits: ["Photo credits", PhotoCredits],
  garage: ["My garage", Garage],
  cart: ["Your cart", Cart],
  bulk: ["Get a quote", production ? Bulk : Handoff],
  checkout: ["Review your request", production ? Checkout : Handoff],
  profile: [
    production ? "Delivery details" : "About the preview",
    production ? Account : Help,
  ],
  reset: [production ? "Clear buyer session" : "Clear preview data", Clear],
  reply: ["Update request", Reply],
  workshop: ["Workshop job card", Workshop],
};
function Store() {
  const [view, route] = useS("loading"),
    [params, setParams] = useS({}),
    [veh, vehicle] = useS(""),
    [modal, dialog] = useS(null),
    [db, put] = useS(() => {
      const init = production ? defaults : state();
      setDelivery(init.region);
      return init;
    }),
    [version, revision] = useS(""),
    [sessionError, failSession] = useS(""),
    [busy, setBusy] = useS(false),
    [toast, msg] = useS(""),
    [info, updateInfo] = useS(stats),
    [market, setMarket] = useS(null),
    [parts, show] = useS(featured),
    [hi, setHi] = useS(false);
  const v = db.region + version;
  const lock = useRef(false);
  const accept = (r) => {
    put(r.db);
    revision(r.v);
    failSession("");
  };
  useE(() => {
    if (production)
      session()
        .then(accept)
        .catch(() =>
          failSession("Your session is unavailable. Reload to try again."),
        );
  }, []);
  async function mutate(op, data, feedback) {
    if (lock.current || !version) return false;
    lock.current = true;
    setBusy(true);
    try {
      const r = await session(op, data, version);
      accept(r);
      if (feedback) notify(feedback);
      return true;
    } catch (e) {
      if (e.status === 409) {
        try {
          accept(await session());
        } catch {}
        close();
      }
      notify(e.message);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const [compare, saveCompare] = useS([]);
  useE(() => {
    try {
      saveCompare(
        JSON.parse(sessionStorage.getItem("sb-compare") || "[]")
          .filter((id) => typeof id === "string")
          .slice(0, 3),
      );
    } catch {}
  }, []);
  const setCompare = (next) => {
    saveCompare(next);
    try {
      sessionStorage.setItem("sb-compare", JSON.stringify(next));
    } catch {}
  };
  const toggleCompare = (id) => {
    if (compare.includes(id)) setCompare(compare.filter((v) => v !== id));
    else if (compare.length >= 3)
      notify(
        "Compare up to three parts. Remove a part to change the selection.",
      );
    else setCompare([...compare, id]);
  };
  const timer = useRef(null);
  const notify = (s) => {
    msg(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => msg(""), 3100);
  };
  const close = () => dialog(null),
    open = (key, extra = {}) => dialog({ key, extra });
  const go = (page, p = {}) => {
    if (page === "copied") return notify("Part number copied");
    if (!production && page === "requests")
      return location.assign(LIVE + "/?view=requests");
    close();
    route(page);
    setParams(p);
    const url =
      sbRoot +
      "/" +
      (page === "home" ? "" : "?" + new URLSearchParams({ view: page, ...p }));
    if (production && location.pathname !== "/") return location.assign(url);
    history.pushState({}, "", url);
    window.scrollTo(0, 0);
  };
  const filter = (p) => {
    const { vehicle: old, ...next } = p;
    if (p.scope !== "brand" && (old ?? veh)) next.vehicle = old ?? veh;
    go("search", next);
  };
  const setVeh = (k, stay = false) => {
    try {
      localStorage.setItem("sb-car", k);
    } catch {}
    vehicle(k);
    if (production && k && !stay && view !== "search") {
      const href = browseLink("vehicles", k, market, info);
      if (href) return location.assign(href);
    }
    if (!stay)
      filter(
        view === "search"
          ? { ...params, scope: "", page: 0, vehicle: k }
          : { vehicle: k },
      );
  };

  useE(() => {
    function sync() {
      const { view: page, ...p } = Object.fromEntries(
        new URLSearchParams(location.search),
      );
      let saved = "";
      try {
        saved = localStorage.getItem("sb-car") || "";
        setHi(localStorage.getItem("sb-lang") === "hi");
      } catch {}
      vehicle(page === "search" && p.vehicle ? p.vehicle : saved);
      const path = location.pathname;
      let next = ["search", "saved"].includes(page) ? page : "home";
      if (landing && landing.path === path) {
        const f = landing.entry?.filter || {};
        vehicle(f.vehicle || "");
        setParams({ ...f, page: landing.page || 0, scope: f.vehicle ? "" : "brand" });
        route(landing.entry ? "search" : "directory");
        close();
        return;
      }
      if (production && /^\/(market|sell)\/?$/.test(path))
        next = path.split("/")[1];
      else if (production && path === "/privacy") next = "privacy";
      else if (production && path === "/get-quote") next = "quote";
      else if (production && page === "requests") next = "requests";
      else if (path.startsWith("/part/")) {
        next = "part";
        try {
          p.id = decodeURIComponent(path.slice(6)).replace(/!(s|!)/g, (_, c) =>
            c === "s" ? "/" : "!",
          );
        } catch {
          p.id = "";
        }
      } else if (/^\/(blogs|news)\/?$/.test(path)) {
        next = path.split("/")[1];
      }
      close();
      if(path==="/" && ["workshop","garage","cart","credits"].includes(p.panel)){
        open(p.panel);
        history.replaceState({}, "", "/");
        delete p.panel;
      }
      route(next);
      setParams(p);
    }
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  useE(()=>{
    if(!production || location.pathname!=="/" || view==="loading")return;
    const home=view==="home";
    document.title=home?homeTitle:view==="search"?searchTitle(params.q):
      (view==="requests"?"My enquiries":"Saved parts")+" | SpareBucket";
    document.querySelector('meta[name="description"]')?.setAttribute("content",home?homeDesc:
      view==="search"?searchLead:"Your saved parts and requests on SpareBucket.");
    const robots=document.querySelector('meta[name="robots"]');
    const canonical=document.querySelector('link[rel="canonical"]');
    if(home){
      robots?.remove();
      if(!canonical){
        const link=document.createElement("link");
        link.rel="canonical";link.href=LIVE+"/";document.head.append(link);
      }
    }else{
      canonical?.remove();
      if(!robots){
        const meta=document.createElement("meta");
        meta.name="robots";meta.content="noindex,follow";document.head.append(meta);
      }
    }
  },[view,params]);
  useE(() => {
    let active = true;
    setMarket(null);
    get({ op: "brands" }).then((r) => {
      if (!active) return;
      setMarket(r.list);
      updateInfo({
        tataLCV: r.tataLCV,
        tataModels: r.tataModels,
        tataTrucks: r.tataTrucks,
        sample: !!r.sample,
        unavailable: r.unavailable,
        counts: r.counts,
        vehicles: r.vehicles.length ? r.vehicles : stats.vehicles,
      });
    });
    return () => {
      active = false;
    };
  }, [db.region]);
  useE(() => {
    if (view !== "home") return;
    let active = true;
    show(veh || production ? [] : featured);
    get(
      veh
        ? { vehicle: veh }
        : { op: "items", ids: featured.map((p) => p.id).join("|") },
    ).then((r) => {
      if (active && (production || r.list.length)) show(r.list);
    });
    return () => {
      active = false;
    };
  }, [veh, view, db.region]);
  function post(op, data, feedback) {
    if (production) return mutate(op, data, feedback);
    const next = { ...db };
    if (op === "save") {
      if (db.saved.length >= 40 && !db.saved.some((i) => i.id === data.id)) {
        notify("Save up to 40 parts in this preview.");
        return false;
      }
      next.saved = db.saved.some((i) => i.id === data.id)
        ? db.saved.filter((i) => i.id !== data.id)
        : [...db.saved, data];
    } else if (op === "cart") {
      next.cart = db.cart.filter((i) => i.id !== data.id);
      if (data.qty > 0) next.cart.push(data);
      if (next.cart.length > 40) {
        notify("Add up to 40 parts in this preview.");
        return false;
      }
    } else if (op === "garage") {
      next.garage = db.garage.includes(data.model)
        ? db.garage.filter((i) => i !== data.model)
        : [...db.garage, data.model];
    } else if (op === "region") next.region = data.region;
    else return false;
    setDelivery(next.region);
    put(next);
    try {
      localStorage.setItem("sb-state", JSON.stringify(next));
    } catch {
      notify("This browser could not save your changes.");
      return true;
    }
    if (feedback) notify(feedback);
    return true;
  }
  const [title, Dialog] = dialogs[modal?.key] || [];
  const brandMap = {
    ...makes,
    ...Object.fromEntries((market || []).map((i) => [i.b, names(i.b)])),
  };
  const value = {
    db,
    market,
    info,
    compare,
    toggleCompare,
    brandMap,
    v,
    busy,
    post,
    go,
    open,
    close,
    view,
    params,
    veh,
    setVeh,
    filter,
    notify,
  };
  const links = {
    t: (en, hindi) => (hi ? hindi : en),
    home: () => go("home"),
    all: () => filter({}),
    saved: () => go("saved"),
    cart: () => open("cart"),
    garage: () => open("garage"),
    work: () => open("workshop"),
    help: () => open("profile"),
    credits: () => open("credits"),
    requests: () => go("requests"),
    bulk: () => open("bulk"),
    sell: () => location.assign((production ? "" : LIVE) + "/sell"),
    stock: () =>
      location.assign((production ? "" : LIVE) + "/market?kind=Surplus"),
    used: () => location.assign((production ? "" : LIVE) + "/market?kind=Used"),
    scrap: () =>
      location.assign((production ? "" : LIVE) + "/market?kind=Scrap"),
  };
  useE(() => {
    if (version && view !== "loading") document.getElementById("catalogue-start")?.remove();
  }, [version, view]);
  // The server already supplied a complete, public catalogue. Only cart
  // and enquiry controls depend on a buyer session. Keep native links usable
  // when session storage or API access is unavailable.
  if (production && !version && document.getElementById("catalogue-start")) {
    if (!sessionError) return null;
    return (
      <div className="wrap sessionActions">
        <button type="button" className="btn primary" onClick={() => location.reload()}>
          Connect for cart and enquiries
        </button>
      </div>
    );
  }
  if (production && !version)
    return (
      <main className="wrap">
        <p className="loading">{sessionError || "Opening SpareBucket…"}</p>
        {sessionError && (
          <button className="btn primary" onClick={() => location.reload()}>
            Reload
          </button>
        )}
      </main>
    );
  return (
    <ctx.Provider value={value}>
      {!production && (
        <div className="preview">
          <div className="wrap">
            <button onClick={links.help}>
              {info.sample ? "Preview · Featured parts" : "Storefront preview"}
            </button>
            <a href={LIVE}>
              {info.sample ? "Full shop ↗" : "Order on SpareBucket ↗"}
            </a>
          </div>
        </div>
      )}
      <Header />
      <main className="wrap">
        {production && view === "requests" && <Tickets />}
        {production && view === "quote" && <QuotePage/>}
        {production && view === "privacy" && <Privacy />}
        {info.unavailable && (
          <p className="notice">
            The catalogue is temporarily unavailable. Please reload shortly.
          </p>
        )}
        {view === "sell" && <Seller />}
        {view === "market" && <Market />}
        {view === "home" && <Home featured={parts} />}
        {view === "directory" && <Directory />}
        {view === "search" && <Records />}
        {view === "saved" && <Records saved />}
        {view === "part" && <Product key={params.id} id={params.id} />}
        {["home", "blogs", "news"].includes(view) && (
          <>
            <div className="readingLang">
              <button
                className="link"
                onClick={() => {
                  setHi(!hi);
                  try {
                    localStorage.setItem("sb-lang", hi ? "en" : "hi");
                  } catch {}
                }}
              >
                {hi ? "Read in English" : "हिंदी में पढ़ें"}
              </button>
            </div>
            <div lang={hi ? "hi" : "en"}>
              <SbReading
                ctx={links}
                home={view === "home"}
                section={view}
                slug={params.post}
              />
            </div>
          </>
        )}
        {["home","blogs","news","directory","market","sell","requests"].includes(view) &&
          <BuyerHelp guide={view==="directory"?browseGuide(landing.group):{kind:view}}/>}
      </main>
      {compare.length > 0 &&
        ["home", "search", "saved", "part"].includes(view) && (
          <div className="compareTray">
            <GitCompare size={20} />
            <span>{compare.length} of 3 selected</span>
            <button className="btn primary" onClick={() => open("compare")}>
              Compare{compare.length < 2 ? " (1)" : ""}
            </button>
            <IconBtn title="Clear comparison" onClick={() => setCompare([])}>
              <X size={18} />
            </IconBtn>
          </div>
        )}
      {modal?.key === "cross" && (
        <Panel title="Compare part numbers" close={close}>
          <div className="stack">
            <p>
              Enter an original or aftermarket part number to see related numbers across brands. Confirm fit before ordering.
            </p>
            <SearchBar />
            <button className="link" onClick={() => filter({ q: "100250150", scope:"brand" })}>
              Try 100250150
            </button>
          </div>
        </Panel>
      )}
      {production && <BrowseMenu />}
      <PageFoot ctx={links} />
      {Dialog && (
        <Panel
          key={modal.key}
          title={title}
          wide={["workshop", "compare"].includes(modal.key)}
          close={close}
        >
          <Dialog {...modal.extra} />
        </Panel>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </ctx.Provider>
  );
}
createRoot(document.getElementById("app")).render(<Store />);
function Brand() {
  return (
    <a className="brand" href={sbRoot + "/"}>
      <svg viewBox="0 0 46 41" width="40" fill="currentColor">
        <path d="M15 3h30l-6.5 8H17l-4 5h22l6 7-13 15H0l6.5-8H26l4-5H9l-6-7z" />
      </svg>
      <span>
        Spare<span>Bucket</span>
      </span>
    </a>
  );
}
