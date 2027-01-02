import {Whatsapp} from "./Whatsapp.jsx";
import React, { useState as state, useEffect as effect } from "react";
import {
  Store,
  ArrowUpRight,
  ChevronRight,
  PackagePlus,
  Recycle,
  Boxes,
  Wrench,
  MapPin,
  Camera,
  Check,
  Copy,
  ShieldCheck,
  Plus,
  CircleAlert,
  Search,
  KeyRound,
} from "lucide-react";
import { money, regions, names } from "./common.js";
import { production, LIVE } from "./catalogue.js";
import { picture, dataPhoto, copyKey } from "../../client/shop/lib/picture.js";
import { useShop } from "./main.jsx";
const kinds = ["Used", "Scrap", "Surplus", "New"];
const titles = {
  Used: "Used spare parts",
  Scrap: "Scrap parts",
  Surplus: "Surplus stock",
  New: "New vendor stock",
};
const icons = {
  Used: Wrench,
  Scrap: Recycle,
  Surplus: Boxes,
  New: PackagePlus,
};
const addr = (kind) => "/market" + (kind ? "?kind=" + kind : "");
const link = (path) => (production ? path : LIVE + path);
const photo = (id) => link("/api/market?op=photo&id=" + encodeURIComponent(id));
async function request(op, data, params = {}) {
  const r = await fetch(
    "/api/market" + (data ? "" : "?" + new URLSearchParams({ op, ...params })),
    {
      method: data ? "POST" : "GET",
      body: data ? JSON.stringify({ op, data }) : undefined,
      cache: "no-store",
      headers: { "Content-Type": "application/json", "X-Store": "1" },
      redirect: "error",
    },
  );
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "Try again in a moment.");
  return result;
}
const fields = (e) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
};
const states = (
  <>
    <option value="">Choose state</option>
    {regions.map((s) => (
      <option key={s}>{s}</option>
    ))}
  </>
);
function Label({ title, children, ...a }) {
  return (
    <label className="sbLabel">
      <span>{title}</span>
      {children || <input required {...a} />}
    </label>
  );
}
function Listing({ item: p }) {
  const { open } = useShop();
  return (
    <article className="exchangeCard">
    <button className="lotOpen" onClick={() => open("lot", { p })}>
      <div className="exchangeShot">
        <img loading="lazy" src={photo(p.image)} alt={p.title} />
        <span>{p.kind}</span>
      </div>
      <div className="exchangeInfo">
        <small>
          {p.brand}
          {p.pn && " · " + p.pn}
        </small>
        <b>{p.title}</b>
        <strong>
          {money(p.price)} <small>/ {p.unit}</small>
        </strong>
        <span>
          <MapPin size={14} />
          {p.city}, {p.state}
        </span>
      </div>
    </button>
    <Whatsapp p={p} listing small/>
    </article>
  );
}
export function Lot({ p }) {
  const { open } = useShop(),
    [qty, set] = state(1);
  return (
    <div className="stack sbLot">
      <img src={photo(p.image)} alt={p.title} />
      <div>
        <small>
          {p.kind} · {p.brand} {p.pn}
        </small>
        <h2>{p.title}</h2>
        <p>{p.model}</p>
      </div>
      <b>
        {money(p.price)} per {p.unit} · {p.qty} available
      </b>
      <p>{p.notes}</p>
      <small>
        {p.shop} · {p.city}, {p.state}
      </small>
      {p.kind === "Scrap" && (
        <p className="notice">
          Sold for scrap or recycling. Not offered as a working replacement
          part.
        </p>
      )}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          open("checkout", {
            listing: p.id,
            listingVersion: p.revision,
            lines: [
              {
                id: "",
                b: p.brand,
                pn: p.pn || p.kind,
                name: p.title + " · " + p.kind + " · " + p.unit,
                qty: +qty,
              },
            ],
          });
        }}
      >
        <Label
          title={"Quantity in " + p.unit + " units"}
          type="number"
          min="1"
          max={p.qty}
          value={qty}
          onChange={(e) => set(e.target.value)}
        />
        <button className="btn primary">Request a quote</button>
        <Whatsapp p={p} listing qty={qty}/>
        <small>
          SpareBucket will check availability and freight with the seller. Your
          contact details stay with the parts desk.
        </small>
      </form>
    </div>
  );
}
export function MarketStrip() {
  const [data, set] = state({});
  effect(() => {
    if (production)
      request("shelves")
        .then((r) => set(r.shelves))
        .catch(() => {});
  }, []);
  return (
    <section className="sbExchange block">
      <div className="exchangeTitle">
        <div>
          <div className="sbKicker">
            <Store size={16} /> Seller marketplace
          </div>
          <h2>Parts from workshops & suppliers</h2>
        </div>
        <a className="btn primary" href={link("/sell")}>
          <Plus size={18} />
          Sell parts
        </a>
      </div>
      <div className="exchangeLinks">
        {kinds.map((k) => {
          const Icon = icons[k];
          return (
            <a key={k} href={link(addr(k))}>
              <Icon size={23} />
              <span>{titles[k]}</span>
              <ArrowUpRight size={18} />
            </a>
          );
        })}
      </div>
      {kinds.map((k) =>
        !data[k]?.length ? null : (
          <div key={k} className="exchangeRow">
            <div className="between">
              <h3>{titles[k]}</h3>
              <a className="link" href={addr(k)}>
                View all <ChevronRight size={15} />
              </a>
            </div>
            <div className="exchangeSlider">
              {data[k].map((p) => (
                <Listing item={p} key={p.id} />
              ))}
            </div>
          </div>
        ),
      )}
    </section>
  );
}
export function Market() {
  const opts = new URLSearchParams(location.search);
  const selected=opts.get("id")||"";
  const [kind, choose] = state(
      kinds.includes(opts.get("kind")) ? opts.get("kind") : "",
    ),
    [area, region] = state(""),
    [q, search] = state(""),
    [page, move] = state(0),
    [data, set] = state(null);
  effect(() => {
    let on = true;
    set(null);
    const id = setTimeout(
      () =>
        request("browse", null, selected?{id:selected}:{ kind, state: area, q, page })
          .then((r) => {
            if (on) set(r);
          })
          .catch(() => {
            if (on) set({ error: true });
          }),
      190,
    );
    return () => {
      on = false;
      clearTimeout(id);
    };
  }, [q, area, page, kind,selected]);
  if(selected)return <section className="sbMarket block">
    <a className="link" href="/market">← All seller listings</a>
    {!data?<p>Opening listing…</p>:data.error?<p role="alert">Unable to open listing. Please reload.</p>:data.items[0]?.id===selected?
      <div className="singleLot"><Lot p={data.items[0]}/></div>:<h2>This listing is no longer available.</h2>}
  </section>;
  return (
    <div className="sbMarket block">
      <div className="crumb">
        <a href="/">Home</a>
        <ChevronRight />
        Seller marketplace
      </div>
      <div className="exchangeTitle">
        <div>
          <h1>{titles[kind] || "Seller marketplace"}</h1>
          <p>{kind==="Scrap" ? "Get a quote for scrap and recycling material. These listings are for recovery only." :
            "Buy from reviewed listings. Check the condition and get a quote for your delivery location."}</p>
        </div>
        <a className="btn primary" href="/sell">
          <Store size={19} />
          Sell parts
        </a>
      </div>
      <div className="marketTabs">
        {["", ...kinds].map((k) => (
          <button
            key={k}
            aria-pressed={k === kind}
            onClick={() => {
              choose(k);
              move(0);
              history.replaceState(null, "", addr(k));
            }}
          >
            {titles[k] || "All listings"}
          </button>
        ))}
      </div>
      <div className="exchangeFilters">
        <label className="exchangeSearch">
          <Search size={18} />
          <input
            value={q}
            onChange={(e) => {
              search(e.target.value);
              move(0);
            }}
            aria-label="Search seller listings"
            placeholder="Search part number, brand, model or city"
          />
        </label>
        <select
          aria-label="Seller state"
          value={area}
          onChange={(e) => {
            region(e.target.value);
            move(0);
          }}
        >
          <option value="">All seller states</option>
          {regions.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {!data ? (
        <p className="loading">Finding parts…</p>
      ) : data.error ? (
        <p role="alert">Unable to load listings. Please reload.</p>
      ) : data.items.length ? (
        <div className="exchangeGrid">
          {data.items.map((p) => (
            <Listing key={p.id} item={p} />
          ))}
        </div>
      ) : (
        <div className="marketEmpty">
          <Boxes size={38} />
          <h3>
            {q || area ? "No matching listings" : "No approved listings yet"}
          </h3>
          <p>
            {q || area
              ? "Try another search or seller state."
              : "Have stock to sell? Add a photo, asking price and location."}
          </p>
          <a className="btn outline" href="/sell">
            List your stock
          </a>
        </div>
      )}
      {(page > 0 || data?.more) && (
        <div className="between">
          <button
            className="btn outline"
            disabled={!page}
            onClick={() => move(page - 1)}
          >
            Previous
          </button>
          Page {page + 1}
          <button
            className="btn outline"
            disabled={!data?.more}
            onClick={() => move(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
function Access({ run, busy }) {
  const [join, create] = state(true);
  return (
    <div className="sellerAccess">
      <section>
        <div className="sbKicker">
          <Store size={17} /> Seller centre
        </div>
        <h1>Give spare parts a second life.</h1>
        <p>
          List new, used, surplus and scrap parts from your shop or workshop.
        </p>
        {[
          [
            ShieldCheck,
            "Get your business reviewed",
            "Our team checks seller details before listings go public.",
          ],
          [
            Camera,
            "Show the actual part",
            "Add a photo, location, quantity and your asking price.",
          ],
          [
            Boxes,
            "Quote through SpareBucket",
            "Reply to enquiries in your seller dashboard. The parts desk coordinates with the buyer.",
          ],
        ].map(([Icon, title, line]) => (
          <div key={title} className="sellerStep">
            <Icon size={21} />
            <div>
              <b>{title}</b>
              <p>{line}</p>
            </div>
          </div>
        ))}
      </section>
      <div className="sellerBox">
        <div className="marketTabs">
          <button aria-pressed={join} onClick={() => create(true)}>
            Create account
          </button>
          <button aria-pressed={!join} onClick={() => create(false)}>
            Sign in
          </button>
        </div>
        <form
          key={String(join)}
          className="stack"
          onSubmit={(e) => run(join ? "register" : "login", fields(e))}
        >
          {join && (
            <>
              <Label
                name="business"
                title="Shop or company name"
                maxLength="80"
                autoComplete="organization"
              />
              <Label name="contact" title="Contact name" autoComplete="name" />
            </>
          )}
          <Label
            name="email"
            type="email"
            title="Business email"
            autoComplete="username"
          />
          {join ? (
            <>
              <Label
                title="Mobile number"
                name="mobile"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                pattern="[6-9][0-9]{9}"
                placeholder="10 digits"
              />
              <div className="sellerCols">
                <Label title="City" name="city" />
                <Label title="State">
                  <select name="state" required defaultValue="">
                    {states}
                  </select>
                </Label>
              </div>
              <small>
                Save the sign-in key shown after registration. Your business
                name and listing location can appear publicly. Your mobile
                number and email stay private.{" "}
                <a className="link" href="/privacy">
                  How we use your details
                </a>
              </small>
            </>
          ) : (
            <>
              <Label
                name="key"
                title="Seller access key"
                autoComplete="current-password"
                type="password"
              />
              <small>
                Lost your key?{" "}
                <a
                  className="link"
                  href="mailto:admin@carbounty.com?subject=SpareBucket%20seller%20access"
                >
                  Contact the parts desk
                </a>{" "}
                for a verified reset.
              </small>
            </>
          )}
          <button disabled={busy} className="btn primary">
            {join ? "Create seller account" : "Sign in"}
            <ChevronRight size={17} />
          </button>
        </form>
      </div>
    </div>
  );
}
function ListingForm({ p, me, run, cancel, busy }) {
  const { brandMap } = useShop();
  const [img, show] = state(""),
    [reading, wait] = state(false),
    [err, fail] = state("");
  return (
    <form
      className="stack sellerBox"
      onSubmit={(e) => {
        const v = fields(e);
        run("submit", {
          ...v,
          id: p.id,
          updated: p.updated,
          photo: img || undefined,
        });
      }}
    >
      <div className="between">
        <h2>{p.id ? "Edit listing" : "List a part"}</h2>
        <button type="button" className="link" onClick={cancel}>
          Cancel
        </button>
      </div>
      <div className="sellerCols">
        <Label title="Stock type">
          <select name="kind" defaultValue={p.kind || "Used"}>
            {kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </Label>
        <Label
          name="brand"
          title="Brand"
          list="knownBrands"
          defaultValue={p.brand}
          maxLength={54}
        />
        <datalist id="knownBrands">
          {Object.values(brandMap).map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
      </div>
      <Label
        title="Listing title"
        name="title"
        defaultValue={p.title}
        minLength={4}
        maxLength={110}
        placeholder="e.g. Used 24 V alternator"
      />
      <div className="sellerCols">
        <Label
          title="Part number (optional)"
          name="pn"
          required={false}
          defaultValue={p.pn}
        />
        <Label
          title="Vehicle or model (optional)"
          name="model"
          required={false}
          defaultValue={p.model}
        />
      </div>
      <Label title="Condition, defects and contents">
        <textarea
          rows="3"
          name="notes"
          minLength={8}
          maxLength={600}
          required
          defaultValue={p.notes}
          placeholder="Describe wear and missing pieces. Keep contact details out of the listing."
        />
      </Label>
      <div className="sellerCols">
        <Label
          name="price"
          title="Asking price per unit (₹)"
          type="number"
          min="1"
          step=".01"
          defaultValue={p.price}
        />
        <Label title="Unit">
          <select name="unit" defaultValue={p.unit}>
            {["piece", "set", "kg", "lot"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Label>
        <Label
          title="Available quantity"
          name="qty"
          type="number"
          min={1}
          max={999}
          defaultValue={p.qty || 1}
        />
        <Label
          title="Pickup city"
          name="city"
          defaultValue={p.city || me.city}
        />
        <Label title="Pickup state">
          <select name="state" defaultValue={p.state || me.state} required>
            {states}
          </select>
        </Label>
      </div>
      <label className="sellerUpload">
        <Camera size={22} />
        <b>{reading ? "Preparing image…" : "Choose an actual part photo"}</b>
        <small>JPG, PNG or WebP up to 10 MB</small>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            wait(true);
            try {
              show(await picture(file));
              fail("");
            } catch (e) {
              fail(e.message);
            } finally {
              wait(false);
            }
          }}
        />
        {(img || p.image) && (
          <img
            alt="Listing preview"
            src={img ? dataPhoto(img) : photo(p.image)}
          />
        )}
      </label>
      {err && <p role="alert">{err}</p>}
      <small>
        Every submission goes through review. Editing removes a published
        listing from sale until reviewed again.
      </small>
      <button
        className="btn primary"
        disabled={busy || reading || !!err || (!img && !p.image)}
      >
        Submit for review
      </button>
    </form>
  );
}

export function Seller() {
  const [data, set] = state(null),
    [busy, wait] = state(false),
    [error, fail] = state(""),
    [edit, form] = state(null),
    [key, save] = state(""),
    [msg, say] = state("");
  async function run(op, a) {
    if (busy) return;
    wait(true);
    fail("");
    say("");
    try {
      if (op) {
        const x = await request(op, a);
        if (x.accessKey) save(x.accessKey);
        if (op === "logout") {
          save("");
          set(null);
        }
        form(null);
        say(
          {
            submit: "Sent for review",
            quote: "Your rate was sent to the parts desk",
            withdraw: "Listing updated",
          }[op] || "",
        );
      }
      set(await request("account"));
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  effect(() => {
    run();
  }, []);
  const m = data?.me;
  return (
    <div className="sbMarket sellerWrap">
      <div className="crumb">
        <a href="/">Home</a>
        <ChevronRight />
        <a href="/market">Marketplace</a>
        <ChevronRight />
        Seller centre
      </div>
      {error && (
        <p role="alert" className="sellerError">
          {error}
        </p>
      )}
      {key && (
        <section className="sellerBox stack">
          <h2>
            <KeyRound size={22} /> Save your access key
          </h2>
          <p>
            Keep this key in your password manager. Sign in with your business
            email and this key. It is displayed only once.
          </p>
          <code className="keyCode">{key}</code>
          <div className="line wrapline">
            <button
              className="btn primary"
              onClick={() =>
                copyKey(key).then(
                  () => say("Key copied"),
                  () => say("Select and copy the key above."),
                )
              }
            >
              <Copy size={16} /> Copy key
            </button>
            <button className="btn outline" onClick={() => save("")}>
              I’ve saved my key
            </button>
          </div>
        </section>
      )}
      {msg && (
        <p role="status" className="notice">
          {msg}
        </p>
      )}
      {!data ? (
        !error && <p>Opening seller centre…</p>
      ) : !m ? (
        <Access run={run} busy={busy} />
      ) : (
        <>
          <div className="exchangeTitle">
            <div>
              <div className="sbKicker">Seller centre · {m.city}</div>
              <h1>{m.business}</h1>
              <p>
                <b>{m.status}</b>{" "}
                {m.reason ||
                  (m.status === "Pending"
                    ? "· You can submit stock while our team reviews your account."
                    : "")}
              </p>
            </div>
            <div className="line wrapline">
              <button className="btn outline" onClick={() => run()}>
                Refresh
              </button>
              <button className="btn outline" onClick={() => run("logout", {})}>
                Sign out
              </button>
            </div>
          </div>
          {!edit && (
            <div className="between">
              <h2>My listings ({data.items.length})</h2>
              <button
                className="btn primary"
                disabled={
                  !data.settings.submissions ||
                  !["Pending", "Approved"].includes(m.status)
                }
                onClick={() => form({})}
              >
                <Plus size={18} />
                List a part
              </button>
            </div>
          )}
          {!data.settings.submissions && (
            <p>New listing submissions are currently paused.</p>
          )}
          {edit ? (
            <ListingForm
              me={m}
              p={edit}
              cancel={() => form(null)}
              busy={busy}
              run={run}
            />
          ) : (
            <>
              {!data.items.length && (
                <p className="marketEmpty">
                  Your listings and review decisions will appear here.
                </p>
              )}
              {data.items.map((p) => (
                <div className="sellerLine" key={p.id}>
                  <img alt="" src={photo(p.image)} />
                  <div className="grow">
                    <small>
                      {p.kind} · {p.status}
                    </small>
                    <h3>{p.title}</h3>
                    {p.qty} × {money(p.price)} per {p.unit}
                    {p.reason && <p>{p.reason}</p>}
                  </div>
                  <div className="line wrapline">
                    <button className="btn outline" onClick={() => form(p)}>
                      Edit
                    </button>
                    {["Paused", "Sold", "Archived"].map(
                      (status) =>
                        p.status !== status &&
                        p.status !== "Archived" && (
                          <button
                            key={status}
                            disabled={busy}
                            className="link"
                            onClick={() => {
                              if (
                                confirm(
                                  "Mark this listing " +
                                    status.toLowerCase() +
                                    "?",
                                )
                              )
                                run("withdraw", { id: p.id, status });
                            }}
                          >
                            {status === "Paused"
                              ? "Pause"
                              : status === "Sold"
                                ? "Mark sold"
                                : "Archive"}
                          </button>
                        ),
                    )}
                  </div>
                </div>
              ))}
              <h2>Buyer enquiries</h2>
              {!data.leads.length && (
                <p>
                  When someone asks for your stock, send your rate to
                  SpareBucket here.
                </p>
              )}
              {data.leads.map((l) => (
                <div key={l.ticket} className="sellerBox stack">
                  <small>
                    {l.ticket} · {l.status}
                  </small>
                  <b>
                    {l.title} × {l.qty} · {l.region || "India"}
                  </b>
                  {l.reply && (
                    <p>
                      Your total rate {money(l.reply.amount)} · {l.reply.note}
                    </p>
                  )}
                  {["Enquiry received", "Checking stock"].includes(
                    l.status,
                  ) && (
                    <form
                      className="sellerCols"
                      onSubmit={(e) =>
                        run("quote", { ...fields(e), ticket: l.ticket })
                      }
                    >
                      <Label
                        name="amount"
                        title="Your total incl. freight (₹)"
                        type="number"
                        min="1"
                        step=".01"
                      />
                      <Label
                        name="note"
                        required={false}
                        title="Availability and dispatch"
                      />
                      <button disabled={busy} className="btn primary">
                        Send rate to desk
                      </button>
                    </form>
                  )}
                </div>
              ))}
              <details className="sellerBox">
                <summary>Account security</summary>
                <p>
                  {m.email} · {m.mobile}
                </p>
                <button
                  className="link"
                  onClick={() => {
                    if (
                      confirm(
                        "Replace your sign-in key and sign out other sessions?",
                      )
                    )
                      run("renew", {});
                  }}
                >
                  Replace access key
                </button>
              </details>
            </>
          )}
        </>
      )}
    </div>
  );
}
