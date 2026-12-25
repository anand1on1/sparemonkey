"use client";
import React, { useState, useEffect } from "react";
import {
  Plus,
  MapPin,
  Percent,
  Store,
  Boxes,
  ChevronRight,
  Check,
  ArrowUpRight,
  Search,
  Copy,
  X,
  Pause,
  Play,
  Tag,
  Truck,
} from "lucide-react";
import { useShop, Select, Mark } from "./store";
import {
  names,
  norm,
  tidy,
  regions,
  territory,
  covers,
  discountStatus,
  vendorNames,
  todayIndia,
  brandDiscount,
} from "../lib/common";

const input = (name, label, opts = {}) => (
  <label className="field">
    {label}
    <input name={name} {...opts} />
  </label>
);
const distinct = (rows) => [...new Set(rows)];
const flip = (arr, s) =>
  arr.includes(s) ? arr.filter((v) => v !== s) : [...arr, s];
function StateFilter({ area, setArea }) {
  return (
    <Select
      aria-label="Filter by delivery state"
      value={area}
      onChange={(e) => setArea(e.target.value)}
    >
      <option value="">All service areas</option>
      {regions.map((r) => (
        <option key={r}>{r}</option>
      ))}
    </Select>
  );
}
export function Promotions() {
  const { db, market, open, post, busy, brandMap, go, params } = useShop();
  const section = ["brands", "discounts", "vendors"].includes(params.section)
    ? params.section
    : "brands";
  const [q, search] = useState(""),
    [area, setArea] = useState("");
  useEffect(() => {
    if (
      params.new &&
      Object.hasOwn(brandMap, params.new) &&
      regions.includes(params.state) &&
      Number(params.off) > 0 &&
      Number(params.off) < 100
    ) {
      open("discount", {
        b: params.new,
        area: params.state,
        prefill: Number(params.off),
      });
    }
  }, [params]);
  const match = (s) => norm(s).includes(norm(q));
  const tabs = [
    ["brands", "Brands", Boxes, Object.keys(brandMap).length],
    ["discounts", "Discounts", Percent, db.discounts.length],
    ["vendors", "Vendors", Store, db.vendors.length],
  ];
  const jump = (id) => {
    search("");
    setArea("");
    go("admin", { tab: 4, section: id });
  };
  const deals = db.discounts.filter(
    (d) =>
      (!area || covers(d, area)) &&
      match([names(d.b), territory(d), ...vendorNames(db, d), d.off].join(" ")),
  );
  const vendors = db.vendors.filter((v) =>
    match(v.name + " " + v.city + " " + v.mobile),
  );
  const list = Object.keys(brandMap).filter(
    (b) => match(names(b)) && (!area || deals.some((d) => d.b === b)),
  );
  const openDiscount = (b, d) => open("discount", { b, d, area });
  const primary = {
    brands: ["Create brand", "brand"],
    discounts: ["Create discount", "discount"],
    vendors: ["Add vendor", "vendor"],
  }[section];
  const toggle = (d) =>
    post(
      "discount",
      { ...d, scope: d.states.length ? "states" : "india", active: !d.active },
      d.active ? "Discount paused" : "Discount activated",
    );
  return (
    <div className="stack promos">
      <div className="promoNav">
        {tabs.map(([id, t, I, n]) => (
          <button
            className={section === id ? "on" : ""}
            key={id}
            onClick={() => jump(id)}
          >
            <I size={17} />
            {t}
            <span>{n}</span>
          </button>
        ))}
      </div>
      <div className="between wrapline">
        <div className="promoIntro">
          <h3>
            {
              {
                brands: "Brand directory",
                discounts: "Customer discounts",
                vendors: "Vendor directory",
              }[section]
            }
          </h3>
          <p>
            {
              {
                brands: "Create a brand, then add discounts by delivery state.",
                discounts:
                  "Each discount applies to the whole brand. The highest eligible rate wins.",
                vendors:
                  "Assign one or more vendors to each discount. Only admins see these details.",
              }[section]
            }
          </p>
        </div>
        <button
          className="btn primary"
          onClick={() => open(primary[1], { area })}
        >
          <Plus size={18} />
          {primary[0]}
        </button>
      </div>
      <div className="promoSearch">
        <label>
          <Search size={17} />
          <input
            className="input"
            value={q}
            aria-label="Search directory"
            placeholder={
              section === "brands"
                ? "Find a brand"
                : section === "vendors"
                  ? "Find a vendor or city"
                  : "Find a brand, vendor or state"
            }
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {section !== "vendors" && <StateFilter {...{ area, setArea }} />}
      </div>
      {section === "brands" && (
        <div className="brandDirectory">
          {list.map((b) => {
            const entries = db.discounts.filter((d) => d.b === b),
              count = entries.filter(
                (d) => discountStatus(d) === "Active",
              ).length;
            const best = area ? brandDiscount(db, b, area) : null;
            return (
              <div key={b} className="directoryCard">
                <div className="between">
                  <Mark b={b} />
                  {market?.some((r) => r.b === b) && (
                    <button
                      className="icon"
                      title={"Shop " + names(b)}
                      aria-label={"Shop " + names(b)}
                      onClick={() => go("search", { brand: b, scope: "brand" })}
                    >
                      <ArrowUpRight size={17} />
                    </button>
                  )}
                </div>
                <div className="promoMeta">
                  {area
                    ? best
                      ? best.off + "% off in " + area
                      : "No active offer in " + area
                    : count
                      ? count +
                        " active " +
                        (count === 1 ? "discount" : "discounts")
                      : "No active discounts"}
                </div>
                <div className="promoActions">
                  <button className="link" onClick={() => openDiscount(b)}>
                    <Plus size={15} /> Add discount
                  </button>
                  {!!entries.length && (
                    <button
                      className="viewrules"
                      onClick={() => {
                        jump("discounts");
                        search(names(b));
                      }}
                    >
                      View {entries.length}
                      <ChevronRight size={15} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {section === "discounts" && (
        <div className="dealRows">
          {deals.map((d) => {
            const status = discountStatus(d),
              assigned = vendorNames(db, d);
            return (
              <article className="dealRow" key={d.id}>
                <div className="dealMain">
                  <div className="rateSquare">
                    {d.off}%<small>OFF MRP</small>
                  </div>
                  <div className="grow">
                    <div className="line wrapline">
                      <b>{names(d.b)}</b>
                      <span className={"statusDot " + status}>{status}</span>
                    </div>
                    <div className="promoMeta">
                      <MapPin size={15} />
                      {territory(d)}
                    </div>
                    <div className="promoMeta">
                      <Truck size={15} />
                      {assigned.join(", ") || "No vendor assigned"}
                    </div>
                  </div>
                </div>
                <div className="promoActions">
                  <small>
                    {d.starts || "Immediate"} ·{" "}
                    {d.expires ? "Until " + d.expires : "No end date"}
                  </small>
                  <div className="line wrapline">
                    {status === "Active" && (
                      <button
                        disabled={busy}
                        onClick={async () => {
                          const region = area || d.states[0] || "";
                          if (
                            db.region === region ||
                            (await post("region", { region }))
                          )
                            go("home");
                        }}
                      >
                        <ArrowUpRight size={15} /> View in{" "}
                        {area || d.states[0] || "All India"}
                      </button>
                    )}
                    {assigned.length > 0 && status !== "Expired" && (
                      <button disabled={busy} onClick={() => toggle(d)}>
                        {d.active ? <Pause size={14} /> : <Play size={14} />}
                        {d.active ? "Pause" : "Activate"}
                      </button>
                    )}
                    <button
                      onClick={() => open("discount", { d, duplicate: true })}
                    >
                      <Copy size={14} /> Copy
                    </button>
                    <button
                      className="link"
                      onClick={() => openDiscount(d.b, d)}
                    >
                      {assigned.length ? "Edit" : "Assign vendors"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {section === "vendors" && (
        <div>
          {vendors.map((v) => (
            <div className="between record" key={v.id}>
              <div className="grow">
                <b>{v.name}</b>
                <small>{[v.city, v.mobile].filter(Boolean).join(" · ")}</small>
                <small>
                  {db.discounts
                    .filter((d) => d.vendorIds.includes(v.id))
                    .map(
                      (d) => names(d.b) + " " + d.off + "% · " + territory(d),
                    )
                    .join(" / ") || "Available for assignment"}
                </small>
              </div>
              <button
                className="btn outline"
                onClick={() => open("vendor", { vendor: v })}
              >
                Edit
              </button>
            </div>
          ))}
        </div>
      )}
      {!(section === "vendors" ? vendors : section === "brands" ? list : deals)
        .length && (
        <div className="promoEmpty">
          <Tag size={27} />
          <h3>
            {q || area
              ? "No matches"
              : section === "discounts"
                ? "Create your first customer discount"
                : "Add your first vendor"}
          </h3>
          <p>
            {q || area
              ? "Change the search or state filter."
              : section === "discounts"
                ? "Choose a brand, set the percentage, select delivery states and assign vendors."
                : "You can also add vendors while creating a discount."}
          </p>
          <button
            className="btn outline"
            onClick={() => {
              if (q || area) {
                setArea("");
                search("");
              } else open(primary[1]);
            }}
          >
            {q || area ? "Reset filters" : primary[0]}
          </button>
        </div>
      )}
      <div className="explainRate">
        Supplier costs and stock agreements are managed separately in{" "}
        <button className="link" onClick={() => go("admin", { tab: 7 })}>
          Buying terms
        </button>
        .
      </div>
    </div>
  );
}
export function NewBrand() {
  const { post, open, busy, close } = useShop();
  const [name, set] = useState("");
  const save = async (e) => {
    e.preventDefault();
    const next = e.nativeEvent.submitter?.value === "next";
    if (await post("brand", { name }, "Brand created"))
      next ? open("discount", { b: tidy(name) }) : close();
  };
  return (
    <form className="stack" onSubmit={save}>
      <label className="field">
        Brand name
        <input
          value={name}
          placeholder="Enter brand name"
          maxLength={50}
          autoFocus
          required
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <small>
        Use this name when importing products or price lists. The brand appears
        in the shop once it has products or a live discount.
      </small>
      <button
        className="btn primary"
        value="next"
        disabled={busy || !tidy(name)}
      >
        Create and add discount <ChevronRight size={18} />
      </button>
      <button
        className="btn outline"
        value="save"
        disabled={busy || !tidy(name)}
      >
        Save brand only
      </button>
    </form>
  );
}
export function VendorEdit({ vendor }) {
  const { post, close, busy } = useShop();
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await post(
            "vendor",
            {
              id: vendor?.id,
              ...Object.fromEntries(new FormData(e.currentTarget)),
            },
            "Vendor saved",
          )
        )
          close();
      }}
    >
      {input("name", "Vendor name", {
        defaultValue: vendor?.name,
        maxLength: 120,
        required: true,
      })}
      {input("city", "City (optional)", {
        defaultValue: vendor?.city,
        maxLength: 70,
      })}
      {input("mobile", "Phone (optional)", {
        defaultValue: vendor?.mobile,
        inputMode: "tel",
        maxLength: 18,
      })}
      <p>These details are available to your team when reviewing enquiries.</p>
      <button className="btn primary" disabled={busy}>
        Save vendor
      </button>
    </form>
  );
}
export function DiscountEdit({
  d,
  b: initial,
  area,
  duplicate = false,
  prefill,
}) {
  const { db, brandMap, post, go, busy } = useShop();
  const [b, brand] = useState(initial || d?.b || ""),
    [off, setOff] = useState(d?.off || prefill || "");
  const [scope, choose] = useState(
    d && !duplicate ? (d.states.length ? "states" : "india") : "states",
  );
  const [states, mark] = useState(
      duplicate ? [] : d?.states || (area ? [area] : []),
    ),
    [filter, search] = useState("");
  const [picks, pick] = useState(d?.vendorIds || []),
    [vendorQuery, find] = useState(""),
    [adding, add] = useState(!db.vendors.length),
    [newName, name] = useState("");
  const [starts, start] = useState(duplicate ? "" : d?.starts || ""),
    [expires, end] = useState(duplicate ? "" : d?.expires || "");
  const [saving, setSaving] = useState(false);
  const good = !!(
    b &&
    +off > 0 &&
    +off < 100 &&
    (scope === "india" || states.length)
  );
  const save = async (e) => {
    e.preventDefault();
    const active = e.nativeEvent.submitter?.value === "activate";
    if (!good || (active && !picks.length) || busy || saving) return;
    setSaving(true);
    const saved = await post(
      "discount",
      {
        id: duplicate ? undefined : d?.id,
        b,
        off,
        scope,
        states,
        starts,
        expires,
        vendorIds: picks,
        active,
      },
      active
        ? starts > todayIndia()
          ? "Discount scheduled"
          : "Discount activated"
        : "Discount saved",
    );
    setSaving(false);
    if (saved) go("admin", { tab: 4, section: "discounts" });
  };
  const addVendor = async () => {
    if (!tidy(newName) || busy) return;
    const result = await post("vendor", { name: newName }, "Vendor added");
    if (result) {
      pick(distinct([...picks, result.vendors[0].id]));
      name("");
      add(false);
      find("");
    }
  };
  const selected = db.vendors.filter((v) => picks.includes(v.id));
  const overlaps = db.discounts.filter(
    (r) =>
      r.b === b &&
      r.active &&
      (duplicate || d?.id !== r.id) &&
      (scope === "india" ||
        !r.states.length ||
        r.states.some((t) => states.includes(t))) &&
      !(starts && r.expires && r.expires < starts) &&
      !(expires && r.starts && r.starts > expires) &&
      (!r.expires || r.expires >= todayIndia()),
  );
  return (
    <form className="discountForm stack" onSubmit={save}>
      {prefill && (
        <div className="notice">
          This is an unsaved example. Choose the vendors and activate the
          discount when you’re ready to offer it.
        </div>
      )}
      <div className="stepTitle">
        <span>1</span>Brand and customer discount
      </div>
      <div className="fields">
        <label className="field">
          Brand
          <Select
            aria-label="Discount brand"
            required
            value={b}
            onChange={(e) => brand(e.target.value)}
          >
            <option value="">Select brand</option>
            {Object.entries({
              ...brandMap,
              ...(b ? { [b]: names(b) } : {}),
            }).map(([id, t]) => (
              <option key={id} value={id}>
                {t}
              </option>
            ))}
          </Select>
        </label>
        <label className="field">
          Discount off MRP (%)
          <input
            type="number"
            placeholder="0"
            min="0.01"
            max="99.99"
            step="0.01"
            required
            value={off}
            onChange={(e) => setOff(e.target.value)}
          />
        </label>
      </div>
      <div className="stepTitle">
        <span>2</span>Delivery states
      </div>
      <div className="chooser">
        {[
          ["states", "Selected states"],
          ["india", "All India"],
        ].map(([v, t]) => (
          <button
            key={v}
            type="button"
            aria-pressed={v === scope}
            onClick={() => choose(v)}
          >
            {t}
          </button>
        ))}
      </div>
      {scope === "states" && (
        <div className="territory">
          {!!states.length && (
            <div className="statechips">
              {states.map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => mark(flip(states, t))}
                >
                  {t}
                  <X size={13} />
                </button>
              ))}
            </div>
          )}
          <input
            className="input"
            aria-label="Search states"
            placeholder="Find a state or union territory"
            value={filter}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
          />
          <div className="stategrid">
            {regions
              .filter((t) => norm(t).includes(norm(filter)))
              .map((t) => (
                <label key={t}>
                  <input
                    type="checkbox"
                    checked={states.includes(t)}
                    onChange={() => mark(flip(states, t))}
                  />
                  {t}
                </label>
              ))}
          </div>
        </div>
      )}
      <div className="stepTitle">
        <span>3</span>Assign vendors{" "}
        <button className="link" type="button" onClick={() => add(!adding)}>
          {adding ? "Close form" : "+ Add vendor"}
        </button>
      </div>
      {adding && (
        <div className="line">
          <input
            aria-label="New vendor name"
            className="input"
            placeholder="Vendor name"
            value={newName}
            maxLength={120}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addVendor();
              }
            }}
            onChange={(e) => name(e.target.value)}
          />
          <button
            type="button"
            className="btn dark"
            disabled={!tidy(newName) || busy}
            onClick={addVendor}
          >
            Add & assign
          </button>
        </div>
      )}
      {db.vendors.length > 5 && (
        <input
          className="input"
          placeholder="Find vendor"
          value={vendorQuery}
          onChange={(e) => find(e.target.value)}
        />
      )}
      {db.vendors.length > 0 && (
        <div className="vendorGrid">
          {db.vendors
            .filter((v) =>
              norm(v.name + " " + v.city).includes(norm(vendorQuery)),
            )
            .map((v) => (
              <label className="line" key={v.id}>
                <input
                  type="checkbox"
                  checked={picks.includes(v.id)}
                  onChange={() => pick(flip(picks, v.id))}
                />
                <span>
                  {v.name}
                  {v.city && <small>{v.city}</small>}
                </span>
              </label>
            ))}
        </div>
      )}
      <div className="fields">
        <label className="field">
          Starts on (optional)
          <input
            type="date"
            value={starts}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label className="field">
          Ends on (optional)
          <input
            type="date"
            value={expires}
            min={starts || undefined}
            onChange={(e) => end(e.target.value)}
          />
        </label>
      </div>
      {overlaps.length > 0 && (
        <div className="notice">
          Other offers cover this area. Buyers will receive the highest active
          discount.{" "}
          {overlaps.map((t) => t.off + "% · " + territory(t)).join(" / ")}
        </div>
      )}
      <div className="dealSummary">
        <small>Storefront preview</small>
        <div className="between">
          <b>{b ? names(b) : "Choose brand"}</b>
          <strong>{+off || 0}% off</strong>
        </div>
        <p>
          {scope === "india"
            ? "All India"
            : states.join(", ") || "Choose delivery states"}
        </p>
      </div>
      <small>
        {selected.length
          ? "Vendors for enquiries · " +
            selected.map((v) => v.name).join(", ") +
            "."
          : "Save as a draft or assign at least one vendor to activate."}{" "}
        Stock confirmation is still required for direct orders.
      </small>
      <div className="dealFooter">
        <button
          className="btn outline"
          value="draft"
          disabled={!good || busy || saving}
        >
          {d && !duplicate && picks.length ? "Save paused" : "Save draft"}
        </button>
        <button
          className="btn primary"
          value="activate"
          disabled={
            !good ||
            !picks.length ||
            busy ||
            saving ||
            !!(expires && expires < todayIndia())
          }
        >
          <Check size={17} />
          {starts > todayIndia()
            ? "Schedule discount"
            : d?.active && !duplicate
              ? "Save changes"
              : "Activate discount"}
        </button>
      </div>
    </form>
  );
}
