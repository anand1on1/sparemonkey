import React, { useState as state, useEffect as effect } from "react";
import { useShop } from "./store";
import { money } from "../lib/common";
import { picture, dataPhoto } from "../lib/picture";
const endpoint = "/shop/api/market";
const photo = (id) => endpoint + "?op=photo&id=" + encodeURIComponent(id);
const statuses = {
  vendors: ["Pending", "Approved", "Suspended", "Rejected"],
  listings: [
    "In review",
    "Published",
    "Paused",
    "Rejected",
    "Sold",
    "Archived",
  ],
};
const options = (x) => x.map((t) => <option key={t}>{t}</option>);
const when = (d) => (d ? new Date(d).toLocaleString("en-IN") : "");
function Logo({ id, title, style, save, busy }) {
  const [img, show] = state(undefined),
    [error, fail] = state(""),
    [reading, wait] = state(false);
  const url = img
    ? dataPhoto(img)
    : img === undefined && style.image
      ? photo(style.image)
      : "";
  return (
    <form
      className="sbPanel logoForm"
      onSubmit={(e) => {
        e.preventDefault();
        const f = e.target;
        save("style", {
          brand: id,
          photo: img,
          hidden: !f.show.checked,
          priority: +f.priority.value,
        });
      }}
    >
      <div className="logoPreview">
        {url ? <img src={url} alt={title} /> : title}
      </div>
      <strong>{title}</strong>
      <label>
        Upload or replace
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            if (!e.target.files?.length) return;
            wait(true);
            fail("");
            try {
              show(await picture(e.target.files[0], true));
            } catch (e) {
              fail(e.message);
            } finally {
              wait(false);
            }
          }}
        />
      </label>
      {url && (
        <button
          type="button"
          className="link"
          onClick={() => {
            show("");
            fail("");
          }}
        >
          Remove image
        </button>
      )}
      {error && <small role="alert">{error}</small>}
      <label>
        Display priority
        <input
          name="priority"
          type="number"
          defaultValue={style.priority || 0}
          min="0"
          max="999"
          required
        />
      </label>
      <label>
        <input name="show" type="checkbox" defaultChecked={!style.hidden} />{" "}
        Show on homepage
      </label>
      <button className="btn dark" disabled={busy || reading || !!error}>
        Save {title}
      </button>
    </form>
  );
}
function Moderation({ x, section, save, busy }) {
  const listing = section === "listings",
    m = listing ? x.seller : x;
  return (
    <form
      className="sbPanel"
      onSubmit={(e) => {
        e.preventDefault();
        const f = e.target;
        save(listing ? "review" : "vendor", {
          id: x.id,
          updated: x.updated,
          status: f.decision.value,
          reason: f.reason.value,
          featured: !!f.featured?.checked,
        });
      }}
    >
      <div className="between">
        <strong>{listing ? x.title : m.business}</strong>
        <b>{x.status}</b>
      </div>
      {listing && (
        <div className="sbReview">
          <a href={photo(x.image)} target="_blank" rel="noreferrer">
            <img src={photo(x.image)} alt={x.title} />
          </a>
          <div>
            <b>
              {x.kind} · {x.brand} {x.pn} · {x.model}
            </b>
            <p>
              {money(x.price)} / {x.unit} · {x.qty} available
            </p>
            <p>{x.notes}</p>
            <small>
              {m.business} · {m.status}
            </small>
          </div>
        </div>
      )}
      <div>
        {m.contact} · {m.email} · {m.mobile} · {m.city}, {m.state}
      </div>
      <small>
        {x.id} · {when(x.updated || x.created)}
      </small>
      <div className="sbFields">
        <label>
          Decision
          <select name="decision" defaultValue={x.status}>
            {options(statuses[section])}
          </select>
        </label>
        <label>
          Message to vendor
          <input
            name="reason"
            maxLength={360}
            defaultValue={x.reason}
            placeholder="Explain a hold or rejection"
          />
        </label>
      </div>
      <div className="sbActions">
        {listing ? (
          <label>
            <input
              name="featured"
              type="checkbox"
              defaultChecked={!!x.featured}
            />{" "}
            Feature first
          </label>
        ) : (
          <button
            className="link"
            type="button"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  "Have you verified the owner of " +
                    m.business +
                    "? This will sign them out and replace their access key.",
                )
              )
                save("reset", { id: x.id });
            }}
          >
            Replace access key
          </button>
        )}
        <button className="btn dark" disabled={busy}>
          Save decision
        </button>
      </div>
    </form>
  );
}
export default function MarketDesk({ media = false }) {
  const { brandMap, go } = useShop(),
    [section, select] = state(media ? "media" : "vendors"),
    [filter, narrow] = state(""),
    [q, find] = state(""),
    [page, move] = state(0),
    [data, set] = state(null),
    [error, fail] = state(""),
    [r, reload] = state(0),
    [busy, wait] = state(false),
    [key, show] = state(""),
    [msg, say] = state("");
  const change = (s) => {
    select(s);
    narrow("");
    find("");
    move(0);
    show("");
    say("");
  };
  effect(() => {
    let on = true;
    set(null);
    fail("");
    const t = setTimeout(async () => {
      try {
        const res = await fetch(
          endpoint +
            "?" +
            new URLSearchParams({
              section,
              state: filter,
              q: media ? "" : q,
              page,
            }),
          { cache: "no-store" },
        );
        if (!res.ok) throw Error();
        const result = await res.json();
        if (media) {
          const catalogue = await fetch("/shop/api/store?op=brands", {
            cache: "no-store",
          });
          if (!catalogue.ok) throw Error();
          result.listed = (await catalogue.json()).list.map((x) => x.b);
        }
        if (on) set(result);
      } catch {
        if (on)
          fail("Could not open the marketplace. Refresh or sign in again.");
      }
    }, 150);
    return () => {
      on = false;
      clearTimeout(t);
    };
  }, [section, filter, media ? "" : q, page, r]);
  async function save(op, obj) {
    wait(true);
    fail("");
    say("");
    show("");
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-SpareBucket-Write": "1",
        },
        body: JSON.stringify({ op, data: obj }),
      });
      const a = await res.json();
      if (!res.ok) throw Error(a.error || "Unable to save.");
      show(a.accessKey || "");
      say("Changes saved");
      if (op === "style")
        set((prev) => ({
          ...prev,
          styles: {
            ...prev.styles,
            [obj.brand]: { ...a.style, saved: Date.now() },
          },
        }));
      else reload((x) => x + 1);
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  const rows = Object.entries(brandMap)
    .filter(([, n]) => n.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a[1].localeCompare(b[1]));
  return (
    <div className="sbDesk">
      {media ? (
        <>
          <p>
            Upload a real logo as JPG, PNG or WebP up to 10 MB. Larger priority
            numbers appear first. Tick “Show on homepage” to include an
            enquiry-only brand. Save each brand separately.
          </p>
          <div className="sbActions">
            <input
              type="search"
              placeholder="Find a brand"
              aria-label="Find a brand"
              value={q}
              onChange={(e) => find(e.target.value)}
            />
            <button className="link" onClick={() => go("admin", { tab: 4 })}>
              Brands &amp; discounts
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="sbActions">
            {Object.entries({
              vendors: "Vendors",
              listings: "Listings",
              rates: "Vendor rates",
              settings: "Controls",
              log: "Activity",
            }).map(([k, t]) => (
              <button
                key={k}
                className={"btn " + (section === k ? "dark" : "outline")}
                onClick={() => change(k)}
              >
                {t}
              </button>
            ))}
            <button className="link" onClick={() => reload(r + 1)}>
              Refresh
            </button>
          </div>
          {statuses[section] && (
            <div className="sbFields">
              <input
                type="search"
                aria-label="Search marketplace"
                placeholder="Search names, contacts or IDs"
                value={q}
                onChange={(e) => {
                  find(e.target.value);
                  move(0);
                }}
              />
              <select
                aria-label="Filter status"
                value={filter}
                onChange={(e) => {
                  narrow(e.target.value);
                  move(0);
                }}
              >
                <option value="">All statuses</option>
                {options(statuses[section])}
              </select>
            </div>
          )}
        </>
      )}
      {key && (
        <div className="sbPanel">
          <b>Share privately with the verified owner. This key appears once.</b>
          <code>{key}</code>
          <button className="link" onClick={() => show("")}>
            Dismiss
          </button>
        </div>
      )}
      {error ? (
        <div className="sbAlert" role="alert">
          {error}
        </div>
      ) : !data ? (
        <p>Loading…</p>
      ) : msg ? (
        <div className="sbAlert" role="status">
          {msg}
        </div>
      ) : null}
      {data &&
        (media ? (
          <>
            <b>
              {rows.length} brands ·{" "}
              {
                rows.filter(([b]) =>
                  data.styles[b]
                    ? !data.styles[b].hidden
                    : data.listed.includes(b),
                ).length
              }{" "}
              shown on homepage
            </b>
            <div className="sbLogos">
              {rows.map(([b, n]) => (
                <Logo
                  key={b + ":" + (data.styles[b]?.saved || 0)}
                  id={b}
                  title={n}
                  style={data.styles[b] || { hidden: !data.listed.includes(b) }}
                  save={save}
                  busy={busy}
                />
              ))}
            </div>
          </>
        ) : (
          <>
            <p>
              {data.pending} vendors pending · {data.review} listings in review
              · {data.published} published
            </p>
            {statuses[section] && (
              <>
                {!data.items.length && (
                  <div className="sbPanel">No matching {section}.</div>
                )}
                {data.items.map((x) => (
                  <Moderation
                    key={x.id + r}
                    x={x}
                    section={section}
                    save={save}
                    busy={busy}
                  />
                ))}
                <div className="sbActions">
                  <button
                    className="link"
                    disabled={!page}
                    onClick={() => move(page - 1)}
                  >
                    Previous
                  </button>
                  Page {page + 1}
                  <button
                    className="link"
                    disabled={!data.more}
                    onClick={() => move(page + 1)}
                  >
                    Next
                  </button>
                </div>
              </>
            )}
            {section === "settings" && (
              <form
                className="sbPanel"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = e.target;
                  save("policy", {
                    registration: f.registration.checked,
                    submissions: f.submissions.checked,
                    visible: f.visible.checked,
                    limit: +f.limit.value,
                  });
                }}
              >
                <h3>Marketplace controls</h3>
                {[
                  ["registration", "Allow new vendor accounts"],
                  ["submissions", "Accept listing submissions and edits"],
                  ["visible", "Show approved listings to buyers"],
                ].map(([k, t]) => (
                  <label key={k}>
                    <input
                      type="checkbox"
                      name={k}
                      defaultChecked={data.settings[k]}
                    />
                    {t}
                  </label>
                ))}
                <label>
                  Active listing limit per vendor
                  <input
                    type="number"
                    name="limit"
                    min={1}
                    max={500}
                    required
                    defaultValue={data.settings.limit}
                  />
                </label>
                <button className="btn dark" disabled={busy}>
                  Save controls
                </button>
              </form>
            )}
            {section === "log" && (
              <>
                <b>Last 100 changes</b>
                {data.history.map((x) => (
                  <div className="sbPanel" key={x.id}>
                    <strong>{x.event}</strong>
                    {x.details}
                    <small>{when(x.ts)}</small>
                  </div>
                ))}
              </>
            )}
            {section === "rates" && (
              <>
                <button
                  className="link"
                  onClick={() => go("admin", { tab: 5 })}
                >
                  Open enquiries &amp; orders
                </button>
                {!data.responses.length && <p>No vendor rates yet.</p>}
                {data.responses.map((x) => (
                  <div className="sbPanel" key={x.ticket}>
                    <b>
                      {x.ticket} · {money(x.reply.amount)}
                    </b>
                    {x.reply.note}
                    <small>
                      {when(x.reply.at)} · {x.item}
                    </small>
                  </div>
                ))}
              </>
            )}
          </>
        ))}
    </div>
  );
}
