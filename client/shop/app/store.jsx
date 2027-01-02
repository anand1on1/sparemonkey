import React, {
  useState as useS,
  useEffect as useE,
  useRef,
  createContext,
  useContext,
} from "react";
import {
  House,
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
  Store as Shop,
  ArrowUpRight,
  FileText,
  Settings2,
  Send,
  Clock,
  CheckCircle2,
  CircleAlert,
  Boxes,
  FileUp,
  Warehouse,
  Percent,
  GitCompare,
  ShoppingBag,
  RefreshCcw,
  ContactRound,
  ClipboardCheck,
  Copy,
  Info,
  CarFront,
  History,
  Image as Img,
} from "lucide-react";
import {
  refKey,
  cats,
  makes,
  names,
  fmt,
  money,
  tidy,
  label,
  pic,
  url,
  date,
  defaults,
  valid,
  price,
  norm,
  productTitle,
  covers,
  territory,
  offersFor,
  regions,
} from "../lib/common";
import MarketDesk from "./market-desk";
import Importer from "./upload";
import { Promotions, NewBrand, DiscountEdit, VendorEdit } from "./promotions";
const ctx = createContext(null),
  sbRoot = "/shop";
export const useShop = () => useContext(ctx);
const form = (e) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
};
const fnum = (v) => Number(v) || 0;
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
      src={
        "https://sparebucket-storefront.piyushaanand-anand9.workers.dev/sb-store/part-" +
        i +
        ".webp"
      }
      loading="lazy"
      referrerPolicy="no-referrer"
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
export function Mark({ b }) {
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
function Tickets({ desk = false }) {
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
      {!desk && (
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
      )}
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
          sub={
            desk
              ? "Buyer requests will appear here."
              : "Request a quote on any part to follow its progress here."
          }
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
                {desk && !!t.routing?.length && (
                  <div className="vendorRoute">
                    <b>Assigned vendors by discount</b>
                    {t.routing.map((r) => (
                      <small key={r.line}>
                        {t.lines[r.line]?.pn} · {names(r.brand)} {r.off}% ·{" "}
                        {r.assigned || r.vendors.join(", ")}
                      </small>
                    ))}
                  </div>
                )}
                {desk && t.vendor && (
                  <div>
                    Supplier · {t.vendor} {t.notes}{" "}
                    {t.cost > 0 && " · Cost " + money(t.cost)}
                  </div>
                )}
                {desk && t.market && (
                  <div className="sbPanel">
                    <b>
                      {t.market.business} · {money(t.market.price)} /{" "}
                      {t.market.unit}
                    </b>
                    {t.vendorRate ? (
                      <span>
                        Vendor total {money(t.vendorRate.amount)} ·{" "}
                        {t.vendorRate.note}
                      </span>
                    ) : (
                      <small>Awaiting vendor rate</small>
                    )}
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
                  {desk &&
                    [
                      "Enquiry received",
                      "Checking stock",
                      "Quote ready",
                    ].includes(st) && (
                      <>
                        <button
                          className="btn outline"
                          onClick={() =>
                            open("reply", { t, status: "Checking stock" })
                          }
                        >
                          Assign vendor
                        </button>
                        <button
                          className="btn primary"
                          onClick={() =>
                            open("reply", { t, status: "Quote ready" })
                          }
                        >
                          Enter quote
                        </button>
                      </>
                    )}
                  {!desk &&
                    st === "Quote ready" &&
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
                  {desk && st === "Order placed" && (
                    <button
                      className="btn primary"
                      onClick={() => open("reply", { t, status: "Dispatched" })}
                    >
                      Record dispatch
                    </button>
                  )}
                  {desk &&
                    [
                      "Dispatched",
                      "Return requested",
                      "Return approved",
                      "Returned",
                    ].includes(st) && (
                      <button
                        className="btn primary"
                        onClick={() =>
                          st === "Returned"
                            ? open("reply", { t, status: "Refund recorded" })
                            : action(
                                t,
                                {
                                  Dispatched: "Delivered",
                                  "Return requested": "Return approved",
                                  "Return approved": "Returned",
                                }[st],
                              )
                        }
                      >
                        {
                          {
                            Dispatched: "Mark delivered",
                            "Return requested": "Approve return",
                            "Return approved": "Mark returned",
                            Returned: "Record refund",
                          }[st]
                        }
                      </button>
                    )}
                  {!desk && st === "Delivered" && (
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
  const assignments = [
    ...new Map((t.routing || []).map((row) => [row.discountId, row])).values(),
  ];
  const assigned = assignments[0]?.vendors || [];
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
      {["Quote ready", "Checking stock"].includes(status) &&
        (assignments.length > 1 ? (
          assignments.map((row) => (
            <Field
              key={row.discountId}
              title={names(row.brand) + " · " + row.off + "% vendor"}
            >
              <Select
                required
                name={"vendor_" + row.discountId}
                defaultValue={row.assigned || row.vendors[0]}
              >
                {row.vendors.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </Select>
            </Field>
          ))
        ) : assigned.length ? (
          <Field title="Assigned vendor">
            <Select
              name="vendor"
              required
              defaultValue={t.vendor || assigned[0]}
            >
              {assigned.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </Select>
          </Field>
        ) : (
          <Field
            title="Vendor"
            name="vendor"
            defaultValue={t.vendor || t.market?.business}
            required
            list="vendors"
          />
        ))}
      <datalist id="vendors">
        {db.vendors.map((o) => (
          <option key={o.id}>{o.name}</option>
        ))}
      </datalist>
      {status === "Quote ready" && (
        <>
          <Field
            title="Vendor cost (₹)"
            name="cost"
            type="number"
            min="0"
            step=".01"
            required
          />
          <Field
            title="Total delivered price (₹)"
            name="total"
            type="number"
            min=".01"
            step=".01"
            required
          />
          <Field title="Valid through" type="date" name="expires" required />
          <Field title="Confirmed stock, fit and dispatch terms">
            <textarea name="terms" required />
          </Field>
        </>
      )}
      {status === "Checking stock" && (
        <>
          <Field title="Internal notes" name="notes" />
          <p>
            Assignment is internal. Share the requirement separately with your
            vendor.
          </p>
          <button
            type="button"
            className="link"
            onClick={(e) => {
              navigator.clipboard.writeText(
                t.lines.map((l) => l.pn + " × " + l.qty).join("\n") +
                  "\nDestination PIN " +
                  t.who.pin,
              );
              e.currentTarget.innerText = "Copied requirement";
            }}
          >
            Copy vendor requirement
          </button>
        </>
      )}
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
      {status === "Dispatched" && (
        <Field title="Carrier and tracking number" name="tracking" required />
      )}
      {status === "Return requested" && (
        <Field title="Reason for return" name="reason" required />
      )}
      {status === "Refund recorded" && (
        <Field title="External refund reference" name="reference" required />
      )}
      <button className="btn primary">Confirm</button>
    </form>
  );
}
function Patterns({ b, set, allow = true }) {
  const { brandMap } = useShop();
  return (
    <Field title="Brand">
      <Select value={b} onChange={(e) => set(e.target.value)}>
        {Object.entries({
          ...brandMap,
          ...(b && b !== "custom" ? { [b]: names(b) } : {}),
        }).map(([k, v]) => (
          <option value={k} key={k}>
            {v}
          </option>
        ))}
        {allow && <option value="custom">Another brand</option>}
      </Select>
      {b === "custom" && (
        <input name="brandname" required placeholder="Brand name" />
      )}
    </Field>
  );
}
function ProductEdit({ p }) {
  const { post, close } = useShop(),
    [b, set] = useS(p?.b || "T");
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        let f = form(e);
        if (
          await post(
            "product",
            {
              ...f,
              b: f.brandname || b,
              pn: p?.pn || f.pn,
              edit: !!p,
              hidden: f.hidden === "on",
            },
            "Product saved",
          )
        )
          close();
      }}
    >
      <div className="fields">
        {p ? (
          <Field title="Brand" value={names(b)} readOnly />
        ) : (
          <Patterns {...{ b, set }} />
        )}
        <Field
          title="Part number"
          name="pn"
          defaultValue={p?.pn}
          readOnly={!!p}
          required
        />
        <label className="field span">
          Product name
          <input name="name" defaultValue={p?.name} required />
        </label>
        <Field title="Category">
          <Select name="cat" defaultValue={p?.cat ?? 11}>
            {cats.map((c, i) => (
              <option key={i} value={i}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          title="Vehicle / model"
          name="vehicle"
          defaultValue={p?.vehicle}
        />
        <Field
          title="Reference MRP (₹)"
          type="number"
          step="0.01"
          min="0"
          name="mrp"
          defaultValue={p?.mrp}
        />
        <Field
          title="Purchase / DAP / dealer (₹)"
          name="cost"
          type="number"
          step=".01"
          min="0"
          defaultValue={p?.cost}
        />
      </div>
      <label className="line">
        <input type="checkbox" name="hidden" defaultChecked={p?.hidden} /> Hide
        this part from the shop
      </label>
      <div className="notice">
        Manual edits take priority over file imports. A price change pauses an
        existing offer until reconfirmed.
      </div>
      <button className="btn primary">Save product</button>
    </form>
  );
}
function Pricing() {
  const { db, open, go } = useShop(),
    [area, filter] = useS(""),
    [q, change] = useS("");
  const active = db.rules.filter((r) => valid(r.expires));
  const list = db.rules.filter(
    (r) =>
      (!area || covers(r, area)) &&
      norm(r.vendor + " " + names(r.b)).includes(norm(q)),
  );
  return (
    <div className="stack">
      <div className="regionintro">
        <div>
          <h3>Vendor agreements</h3>
          <p>
            Set purchase costs and stock terms. Use Brands & discounts for
            customer offers by state.
          </p>
        </div>
        <button className="btn primary" onClick={() => open("rule")}>
          <Plus size={19} /> Add agreement
        </button>
      </div>
      <div className="batchnumbers">
        {[
          [active.length, "Active agreements"],
          [active.filter((r) => !r.states?.length).length, "All India"],
          [active.filter((r) => r.states?.length).length, "Regional"],
          [new Set(active.map((r) => r.b)).size, "Brands"],
        ].map(([v, k]) => (
          <div key={k}>
            <b>{v}</b>
            <small>{k}</small>
          </div>
        ))}
      </div>
      <div className="fields">
        <input
          className="input"
          placeholder="Search vendor or brand"
          aria-label="Search vendor or brand"
          value={q}
          onChange={(e) => change(e.target.value)}
        />
        <Select
          aria-label="Filter coverage"
          value={area}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All service areas</option>
          {regions.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      </div>
      {!list.length && (
        <Empty
          icon={Percent}
          title={
            db.rules.length
              ? "No matching discounts"
              : "Add your first buying agreement"
          }
          sub="Advertise a brand-wide MRP discount on enquiry, or confirm stock in Products to offer immediate ordering."
        />
      )}
      {list.map((r) => (
        <div className="agreement" key={r.id}>
          <div className="between">
            <div>
              <b>
                {names(r.b)} · {r.vendor}
              </b>
              <small>
                {valid(r.expires) ? "Valid through " : "Expired "}
                {r.expires}
              </small>
            </div>
            <button className="btn outline" onClick={() => open("rule", { r })}>
              Edit
            </button>
          </div>
          <div className="scope">
            <MapPin size={15} />
            {territory(r)}
            {r.advertise ? " · On enquiry" : ""}
          </div>
          <div className="rates">
            <span>
              Buying{" "}
              <b>
                {r.basis === "Net"
                  ? r.pn + " · " + money(r.net)
                  : r.discount + "% off " + r.basis}
              </b>
            </span>
            <span>
              Retail <b>{r.retail}% off</b>
            </span>
            <span>
              Trade <b>{r.trade}% off</b>
            </span>
          </div>
        </div>
      ))}
      <div className="notice">
        Customer discounts use MRP. Vendor costs stay private. For immediate
        ordering,{" "}
        <button className="link" onClick={() => go("admin", { tab: 1 })}>
          confirm stock in Products
        </button>{" "}
        under Vendor offers.
      </div>
    </div>
  );
}
function Rule({ r, p }) {
  const [scope, chooseScope] = useS(
      r ? (r.states?.length ? "local" : "india") : "",
    ),
    [states, mark] = useS(r?.states || []),
    [find, search] = useS("");
  const {
      post,
      close,
      db: { vendors: buyingVendors },
    } = useShop(),
    [b, set] = useS(r?.b || p?.b || "T"),
    [basis, choose] = useS(r?.basis || "MRP");
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        let a = form(e);
        if (
          await post(
            "rule",
            {
              ...a,
              advertise: a.advertise === "on",
              states: scope === "local" ? states : [],
              local: scope === "local",
              b: a.brandname || b,
              basis,
              id: r?.id,
              discount: a.discount || 0,
            },
            "Agreement saved",
          )
        )
          close();
      }}
    >
      <div className="fields">
        <Field
          title="Vendor name"
          name="vendor"
          required
          defaultValue={r?.vendor}
          list="buyingvendors"
        />
        <datalist id="buyingvendors">
          {buyingVendors.map((v) => (
            <option key={v.id} value={v.name} />
          ))}
        </datalist>
        <Patterns {...{ b, set }} />
        <div className="span territory">
          <Field title="Delivery coverage">
            <Select
              aria-label="Delivery coverage"
              value={scope}
              required
              onChange={(e) => chooseScope(e.target.value)}
            >
              <option value="" disabled>
                Choose coverage
              </option>
              <option value="local">
                Selected states and union territories
              </option>
              <option value="india">All India</option>
            </Select>
          </Field>
          {scope === "local" && (
            <>
              <div className="statechips">
                {states.map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => mark(states.filter((v) => v !== t))}
                  >
                    {t}
                    <X size={13} />
                  </button>
                ))}
              </div>
              <input
                className="input"
                placeholder="Search states and union territories"
                value={find}
                onChange={(e) => search(e.target.value)}
              />
              <div className="stategrid">
                {regions
                  .filter((t) => norm(t).includes(norm(find)))
                  .map((t) => (
                    <label key={t}>
                      <input
                        type="checkbox"
                        checked={states.includes(t)}
                        onChange={() =>
                          mark(
                            states.includes(t)
                              ? states.filter((s) => s !== t)
                              : [...states, t],
                          )
                        }
                      />
                      {t}
                    </label>
                  ))}
              </div>
              <small>
                {states.length
                  ? states.length + " selected"
                  : "Select at least one state or union territory."}
              </small>
            </>
          )}
        </div>
        <Field title="Buying basis">
          <Select value={basis} onChange={(e) => choose(e.target.value)}>
            <option value="MRP">Off MRP</option>
            <option value="Dealer">Off purchase / DAP / dealer</option>
            <option value="Net">Fixed net per part</option>
          </Select>
        </Field>
        {basis === "Net" ? (
          <>
            <Field
              title="Exact part number"
              name="pn"
              defaultValue={r?.pn || p?.pn}
              required
            />
            <Field
              title="Net cost (₹)"
              name="net"
              type="number"
              min=".01"
              step=".01"
              defaultValue={r?.net}
              required
            />
          </>
        ) : (
          <Field
            title="Vendor discount (%)"
            name="discount"
            type="number"
            min="0"
            max="99.99"
            step=".01"
            defaultValue={r?.discount}
            required
          />
        )}
        <Field
          title="Other cost per unit (₹)"
          name="freight"
          type="number"
          min="0"
          step=".01"
          defaultValue={r?.freight || 0}
          required
        />
        <Field
          title="Agreement valid through"
          type="date"
          name="expires"
          required
          defaultValue={r?.expires}
        />
        {["retail", "trade"].map((key) => (
          <Field
            key={key}
            title={label(key) + " off MRP (%)"}
            type="number"
            name={key}
            min="0"
            max="99.99"
            step=".01"
            required
            defaultValue={r?.[key] || 0}
          />
        ))}
      </div>
      {basis === "MRP" && (
        <label className="enquiryRate">
          <input
            type="checkbox"
            name="advertise"
            defaultChecked={r?.advertise}
          />
          <div>
            <b>Show brand discount on enquiry</b>
            <small>
              Display the rate across this brand before stock is confirmed.
              Requires zero fixed cost per unit. Buyers must request a quote to
              get this rate.
            </small>
          </div>
        </label>
      )}
      <div className="notice">
        Only retail and trade discounts appear to buyers. Editing these terms
        pauses existing offers until stock is reconfirmed.
      </div>
      <button
        disabled={!scope || (scope === "local" && !states.length)}
        className="btn primary"
      >
        Save agreement
      </button>
    </form>
  );
}
function Offer({ p }) {
  const { db, open, post, close } = useShop(),
    offers = offersFor(db, p.id);
  const rules = db.rules
    .filter(
      (r) =>
        r.b === p.b && valid(r.expires) && (r.basis !== "Net" || r.pn === p.pn),
    )
    .map((r) => ({ ...r, ...price(p, r, db.tier === "Trade") }))
    .sort((a, b) => a.landed - b.landed);
  const [choice, choose] = useS(rules[0]?.id),
    r = rules.find((r) => r.id === choice),
    o = offers.find((v) => v.rule === choice);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        if (
          await post(
            "offer",
            { ...form(e), id: p.id, rule: r.id },
            "Offer confirmed",
          )
        )
          close();
      }}
    >
      <div>
        <b>{productTitle(p)}</b>
        <small>
          {p.pn} · MRP {money(p.mrp)} · Dealer basis {money(p.cost)}
        </small>
      </div>
      <div className="between">
        <h3>Vendor comparison</h3>
        <button
          type="button"
          className="link"
          onClick={() => open("rule", { p })}
        >
          Add agreement
        </button>
      </div>
      {!rules.length && (
        <p>
          No active agreement covers this part. Add one and reopen this product.
        </p>
      )}
      {rules.map((a) => (
        <label key={a.id} className="line record">
          <input
            type="radio"
            checked={a.id === choice}
            onChange={() => choose(a.id)}
          />
          <div>
            <b>{a.vendor}</b>
            <small className="orange">
              {territory(a)}
              {offers.some((v) => v.rule === a.id) ? " · Saved stock" : ""}
            </small>
            <small>
              {a.basis === "Net"
                ? "Fixed net"
                : a.discount + "% off " + a.basis}{" "}
              · Cost incl. extras {money(a.landed)}
            </small>
          </div>
          <div style={{ marginLeft: "auto" }}>
            <b>{money(a.sell)}</b>
            <small>{a.margin.toFixed(1)}% margin</small>
          </div>
        </label>
      ))}
      {r && (
        <>
          <div className="fields" key={r.id}>
            <Field
              title="Confirmed stock"
              type="number"
              name="qty"
              min="1"
              required
              defaultValue={o?.qty}
            />
            <Field
              title="Stock valid through"
              type="date"
              name="expires"
              required
              defaultValue={o?.expires}
            />
            <Field
              title="Dispatch estimate"
              name="dispatch"
              required
              defaultValue={o?.dispatch}
              placeholder="Within 2 days"
            />
            <Field
              name="ship"
              title="Freight per line (₹)"
              type="number"
              min="0"
              step=".01"
              required
              defaultValue={o?.ship ?? 0}
            />
          </div>
          <label key={choice} className="line">
            <input type="checkbox" required /> I checked the current price list,
            terms and stock.
          </label>
          <button
            className="btn primary"
            disabled={r.margin < db.minMargin || !r.cost}
          >
            {r.margin < db.minMargin
              ? "Below " + db.minMargin + "% minimum margin"
              : !r.cost
                ? "Missing price basis"
                : "Confirm offer"}
          </button>
        </>
      )}
      {o && (
        <button
          className="btn outline"
          type="button"
          onClick={async () => {
            if (
              await post(
                "offer",
                { id: p.id, rule: choice, remove: true },
                "Offer paused",
              )
            )
              close();
          }}
        >
          Pause offer
        </button>
      )}
    </form>
  );
}
function Products() {
  const { open, v } = useShop(),
    [q, set] = useS(""),
    [page, pg] = useS(0),
    [res, show] = useS(null);
  useE(() => {
    let ok = true;
    let t = setTimeout(
      () =>
        get({ q, page, desk: 1 }).then((d) => {
          if (ok) show(d);
        }),
      220,
    );
    return () => {
      clearTimeout(t);
      ok = false;
    };
  }, [q, page, v]);
  return (
    <div className="stack">
      <div className="line">
        <input
          className="input"
          value={q}
          placeholder="Part name or number"
          onChange={(e) => {
            set(e.target.value);
            pg(0);
          }}
        />
        <button className="btn primary" onClick={() => open("product")}>
          <Plus /> New part
        </button>
      </div>
      {res &&
        res.list.map((p) => (
          <div className="between record wrapline" key={p.id}>
            <div className="grow">
              <b>{productTitle(p)}</b>
              <small>
                {names(p.b)} · {p.pn} ·{" "}
                {p.listPrice
                  ? "Catalogue " +
                    money(p.listPrice) +
                    (p.priceHigh ? " – " + money(p.priceHigh) : "")
                  : "MRP " + money(p.mrp)}
                {p.edition ? " · " + p.edition : ""}{" "}
                {p.hidden
                  ? " · Hidden"
                  : p.sale
                    ? " · " + p.stock + " in stock · " + money(p.sale)
                    : ""}
              </small>
            </div>
            <button
              className="btn outline"
              onClick={() => open("product", { p })}
            >
              Edit
            </button>
            <button className="btn dark" onClick={() => open("offer", { p })}>
              Vendor offers
            </button>
          </div>
        ))}
      {res && !res.list.length && <p>No matches.</p>}
      <div className="paging">
        <button disabled={!page} onClick={() => pg(page - 1)}>
          Previous
        </button>
        <span>Page {page + 1}</span>
        <button disabled={!res?.more} onClick={() => pg(page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
function Review() {
  const { db, review, post } = useShop();
  const [type, toggle] = useS("links"),
    [q, set] = useS(""),
    [num, more] = useS(25),
    [status, change] = useS("Pending");
  if (!review) return <p>Loading…</p>;
  const refs = type === "links";
  const list = review[type]
    .map((r) => ({
      r,
      key: refs ? refKey(r) : "Tata row " + r[2],
    }))
    .filter(
      ({ r, key }) =>
        (!status || (db.decisions[key] || "Pending") === status) &&
        (r.join(" ") + (refs ? " " + names(r[5] || "T") : ""))
          .toLowerCase()
          .includes(q.toLowerCase()),
    );
  return (
    <div className="stack">
      <div className="line wrapline">
        <button
          className={"btn " + (refs ? "dark" : "outline")}
          onClick={() => {
            toggle("links");
            change("Pending");
          }}
        >
          References ({review.links.length})
        </button>
        <button
          className={"btn " + (!refs ? "dark" : "outline")}
          onClick={() => {
            toggle("flags");
            change("Pending");
          }}
        >
          Tata flags ({review.flags.length})
        </button>
      </div>
      <div className="notice">
        {refs
          ? "Approval publishes a number comparison. It does not confirm fitment or change the part ordered. Individual rejections take priority over bulk approval."
          : "Flagged rows remain outside the shop. Create a corrected part in Products once the original source is verified."}
      </div>
      <div className="line">
        <input
          className="input"
          placeholder="Search codes or source"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        <Select value={status} onChange={(e) => change(e.target.value)}>
          <option value="">All statuses</option>
          {(refs
            ? ["Pending", "Approved", "Rejected"]
            : ["Pending", "Reviewed"]
          ).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      </div>
      <small>{list.length} results</small>
      {list.slice(0, num).map(({ r, key }) => (
        <div className="between record wrapline" key={key}>
          <div className="grow">
            <b>
              {refs
                ? names(r[5] || "T") + " " + r[1] + " / " + r[0] + " " + r[2]
                : r[0] + " · " + r[1]}
            </b>
            <small>
              {refs
                ? r[4] +
                  " · " +
                  r[3] +
                  (r[3] === 1 ? " occurrence" : " occurrences")
                : key + " · " + money(r[3] / 100) + " · " + r[4].join(", ")}
            </small>
            {refs && (
              <small className="red">
                Check specifications and vehicle compatibility before approval.
              </small>
            )}
          </div>
          <Select
            value={db.decisions[key] || "Pending"}
            onChange={(e) => {
              const value = e.target.value;
              if (
                value !== "Approved" ||
                confirm(
                  "Approve this pair for number comparison in the shop?",
                )
              )
                post("decision", { value, key }, "Review saved");
            }}
          >
            {(refs
              ? ["Pending", "Approved", "Rejected"]
              : ["Pending", "Reviewed"]
            ).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </div>
      ))}
      {num < list.length && (
        <button className="btn outline" onClick={() => more(num + 25)}>
          Load more
        </button>
      )}
    </div>
  );
}
const tabs = [
  ["Overview", LayoutGrid],
  ["Products", Boxes],
  ["Import centre", UploadCloud],
  ["Review queue", ClipboardCheck],
  ["Brands & discounts", Percent],
  ["Enquiries & orders", ClipboardList],
  ["Settings", Settings2],
  ["Buying terms", Warehouse],
  ["Marketplace", Shop],
  ["Brand images", Img],
];
function Admin() {
  const { db, open, post, go, params, review } = useShop(),
    tab =
      +params.tab >= 0 &&
      +params.tab < tabs.length &&
      Number.isInteger(+params.tab)
        ? Number(params.tab)
        : 0,
    activeCatalogue = db.imports?.find((i) => i.enabled && i.directory),
    jump = (tab) => go("admin", { tab });
  if (db.manager === false)
    return (
      <Empty title="Administrator access required">
        <a className="btn dark" href={sbRoot + "/admin"}>
          Admin sign in
        </a>
      </Empty>
    );
  if (!review) return <p className="loading">Opening admin centre…</p>;
  return (
    <div className="console">
      <div className="between">
        <h1>Admin centre</h1>
        <button className="btn outline" onClick={() => go("home")}>
          <Shop size={18} /> Storefront
        </button>
      </div>
      <div className="workspace">
        <aside>
          {tabs.map(([t, I], i) => (
            <button
              key={i}
              className={i === tab ? "active" : ""}
              onClick={() => jump(i)}
            >
              <I size={18} />
              {t}
            </button>
          ))}
        </aside>
        <div className="desk">
          <h2>{tabs[tab]?.[0]}</h2>
          {[0,2,3,5,6].includes(tab) && <div className="line wrapline" style={{marginBottom:20}}>
            <a href="/shop/references" className="btn outline">Comparison library</a>
            <a href="/shop/references#approve" className="btn primary">Approve all comparisons</a>
            <a href="/shop/references#alerts" className="btn outline">Email alerts</a>
          </div>}
          {tab === 0 && (
            <div className="stack">
              <div className="metrics">
                {[
                  ["Catalogue parts", fmt(review.catalogueTotal), 1],
                  [
                    "Pending flags",
                    review.flags.length -
                      Object.keys(db.decisions).filter(
                        (s) =>
                          s.startsWith("Tata row") &&
                          db.decisions[s] !== "Pending",
                      ).length,
                    3,
                  ],
                  [
                    "Open enquiries",
                    db.tickets.filter((t) =>
                      ["Enquiry received", "Checking stock"].includes(t.status),
                    ).length,
                    5,
                  ],
                  ["Brand discounts", db.discounts.length, 4],
                ].map(([n, x, i]) => (
                  <button key={n} onClick={() => jump(i)}>
                    <small>{n}</small>
                    <strong>{x}</strong>
                  </button>
                ))}
              </div>
              <div className="between">
                <h3>Catalogue sources</h3>
                <button className="link" onClick={() => jump(2)}>
                  Import a file
                </button>
              </div>
              {[
                ...(activeCatalogue
                  ? [
                      [
                        activeCatalogue.file,
                        fmt(activeCatalogue.count) + " parts",
                        fmt(activeCatalogue.priced) + " with reference prices",
                      ],
                    ]
                  : []),
                [
                  "Tata Motors price list",
                  "2,25,171 passed basic checks",
                  "355 on hold",
                ],
                [
                  "Tata 2518 catalogue",
                  "1,483 exact price matches",
                  "107 PDF entries held for review",
                ],
                ["Reference queue", fmt(review.links.length) + " pairs", fmt(review.links.filter(r=>db.decisions[refKey(r)]==="Approved").length) + " approved"],
                ["FG HCV & LCV", "397 distinct parts", "Reference prices"],
                ["Setco LIPE", "184 distinct parts", "1 July 2024"],
                ["BharatBenz 2528C", "2,651 distinct parts", "Catalogue only"],
              ].map(([t, c, s]) => (
                <div key={t} className="record between">
                  <div>
                    <b>{t}</b>
                    <small>{c}</small>
                  </div>
                  <small>{s}</small>
                </div>
              ))}
              <div className="notice">
                Open Brands & discounts to set customer prices by state. Add
                buying terms for confirmed stock. Orders and refunds are
                recorded here without sending messages, moving money or booking
                deliveries.
              </div>
            </div>
          )}
          {tab === 1 && <Products />}
          {tab === 2 && <Importer />}
          {tab === 3 && <Review />}
          {tab === 4 && (
            <>
              <button className="link" onClick={() => jump(9)}>
                Manage brand images
              </button>
              <Promotions />
            </>
          )}
          {tab === 8 && <MarketDesk key="market" />}
          {tab === 9 && <MarketDesk key="logo" media />}
          {tab === 7 && <Pricing />}
          {tab === 5 && <Tickets desk />}
          {tab === 6 && (
            <form
              className="stack"
              onSubmit={(e) =>
                post("settings", form(e), "Pricing preferences saved")
              }
            >
              <Field
                title="Minimum gross margin (%)"
                type="number"
                step=".1"
                name="minMargin"
                min="0"
                max="99"
                defaultValue={db.minMargin}
                required
              />
              <Field title="Price tier in your admin preview">
                <Select name="tier" defaultValue={db.tier}>
                  <option>Retail</option>
                  <option>Trade</option>
                </Select>
              </Field>
              <p>
                Trade pricing is available here for owner testing. The selected
                tier uses its own MRP discount on confirmed offers.
              </p>
              <button className="btn primary">Save settings</button>
              <a className="link" href={sbRoot + "/launch"}>
                Website launch and search visibility
              </a>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
const dialogs = {
  brand: ["Create brand", NewBrand],
  discount: ["Brand discount", DiscountEdit],
  vendor: ["Vendor details", VendorEdit],
  rule: ["Buying agreement", Rule],
  product: ["Product details", ProductEdit],
  offer: ["Stock & pricing", Offer],
  reply: ["Update request", Reply],
};

import { createRoot } from "react-dom/client";
async function get(p) {
  const res = await fetch("/shop/api/store?" + new URLSearchParams(p), {
    cache: "no-store",
    redirect: "error",
  });
  if (!res.ok)
    throw Error("Could not load the shop. Check your sign-in and refresh.");
  return res.json();
}
function Desk() {
  const [snapshot, render] = useS(null),
    [params, route] = useS(
      Object.fromEntries(new URLSearchParams(location.search)),
    ),
    [toast, msg] = useS(""),
    [busy, wait] = useS(false),
    [modal, dialog] = useS(null),
    [error, fail] = useS("");
  const lock = useRef(false),
    timer = useRef();
  const notify = (text) => {
    msg(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => msg(""), 4200);
  };
  const close = () => dialog(null),
    open = (key, extra = {}) => dialog({ key, extra });
  const go = (view, p = {}) => {
    if (view === "home") return location.assign("https://sparebucket.in/");
    route(p);
    history.replaceState(null, "", "/shop?" + new URLSearchParams(p));
    close();
  };
  useE(() => {
    get({ op: "state" })
      .then(render)
      .catch((e) => fail(e.message));
  }, []);
  const post = async (op, data, feedback) => {
    if (lock.current) return false;
    lock.current = true;
    wait(true);
    try {
      const res = await fetch("/shop/api/store", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-sparebucket-write": "1",
        },
        redirect: "error",
        body: JSON.stringify({ op, data, version: snapshot.v }),
      });
      const r = await res.json();
      if (r.error) throw Error(r.error);
      if (!r.db) throw Error("Sign in again and refresh the page.");
      render(r);
      if (feedback) notify(feedback);
      return r.db;
    } catch (e) {
      notify(e.message);
      return false;
    } finally {
      lock.current = false;
      wait(false);
    }
  };
  if (!snapshot)
    return (
      <main className="wrap">
        <p role="status">{error || "Opening private shop…"}</p>
      </main>
    );
  const { db, review, v } = snapshot,
    brandMap = {
      ...makes,
      ...Object.fromEntries(db.brands.map((b) => [b, b])),
    };
  const [title, Dialog] = dialogs[modal?.key] || [];
  return (
    <ctx.Provider
      value={{
        db,
        v,
        params,
        brandMap,
        review,
        busy,
        post,
        go,
        open,
        close,
        notify,
      }}
    >
      <main className="wrap">
        <div className="between" style={{ padding: "20px 0", gap: 12 }}>
          <a className="link" href="/">
            ← Parts finder
          </a>
          <b>SpareBucket · Private shop</b>
          <a className="link" href="/cdn-cgi/access/logout">
            Sign out
          </a>
          <a className="link" href="/migration">
            Snapshots
          </a>
        </div>
        <Admin />
      </main>
      {Dialog && (
        <Panel
          key={modal.key}
          title={modal.key === "reply" ? modal.extra.status : title}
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
      {busy && <div className="progress" />}
    </ctx.Provider>
  );
}
createRoot(document.getElementById("root")).render(<Desk />);
