import {
  regions,
  tidy,
  norm,
  names,
  makes,
} from "../client/shop/lib/common.js";
const ok = (v, msg = "Please check your entries.", status = 400) => {
  if (!v) throw Object.assign(new Error(msg), { status });
};
const text = (v, n = 130) => tidy(typeof v === "string" ? v : "").slice(0, n);
const pick = (a, keys) =>
  Object.fromEntries(
    keys
      .split(" ")
      .filter((k) => Object.hasOwn(a, k))
      .map((k) => [k, a[k]]),
  );
const enc = JSON.stringify,
  parse = JSON.parse,
  uid = () => crypto.randomUUID();
const hash = async (v) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
const secret = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
const publicFields =
  "id title brand pn kind price qty unit notes model city state featured updated image revision shop";
const available = (v, p) =>
  v?.status === "Approved" && p?.status === "Published" && p.qty > 0;
const kinds = ["Used", "Scrap", "Surplus", "New"];
const read = (r) => (r ? parse(r.data) : null);
function picture(s) {
  ok(
    typeof s === "string" &&
      s.length < 238000 &&
      s.length > 180 &&
      /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(s),
    "Choose a smaller photo.",
  );
  const raw = atob(s);
  ok(raw.endsWith("\xff\xd9"), "Invalid image.");
  let i = 2;
  while (i + 9 < raw.length && raw.charCodeAt(i) === 255) {
    const w = (n) => raw.charCodeAt(n) * 256 + raw.charCodeAt(n + 1),
      len = w(i + 2),
      t = raw.charCodeAt(i + 1);
    if ([192, 193, 194].includes(t)) {
      ok(
        w(i + 5) > 0 && w(i + 7) > 0 && w(i + 5) <= 1600 && w(i + 7) <= 1600,
        "Image dimensions are too large.",
      );
      return s;
    }
    ok(len >= 2 && t !== 218 && t !== 225, "Please choose a different photo.");
    i += len + 2;
  }
  ok(false, "Invalid JPEG.");
}
export class Exchange {
  constructor(db) {
    this.db = db;
    this.sql = db.sql;
    for (const q of [
      "CREATE TABLE IF NOT EXISTS merchant(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,credential TEXT NOT NULL,data TEXT NOT NULL)",
      "CREATE TABLE IF NOT EXISTS seller_sessions(token TEXT PRIMARY KEY,owner TEXT,expires INTEGER)",
      "CREATE TABLE IF NOT EXISTS goods(id TEXT PRIMARY KEY,owner TEXT,state TEXT,updated INTEGER,data TEXT NOT NULL)",
      "CREATE INDEX IF NOT EXISTS goods_state ON goods(state,updated DESC)",
      "CREATE INDEX IF NOT EXISTS goods_owner ON goods(owner)",
      "CREATE TABLE IF NOT EXISTS photos(id TEXT PRIMARY KEY,subject TEXT,kind TEXT,body TEXT)",
      "CREATE TABLE IF NOT EXISTS market_preferences(id INTEGER PRIMARY KEY,data TEXT)",
      "CREATE TABLE IF NOT EXISTS market_history(id INTEGER PRIMARY KEY,ts INTEGER,event TEXT,details TEXT)",
      "CREATE TABLE IF NOT EXISTS sale_requests(ticket TEXT PRIMARY KEY,owner TEXT,item TEXT,created INTEGER,reply TEXT)",
      "CREATE TABLE IF NOT EXISTS market_limits(k TEXT PRIMARY KEY,until INTEGER,n INTEGER)",
      "CREATE TABLE IF NOT EXISTS brand_media(brand TEXT PRIMARY KEY,image TEXT,hidden INTEGER,priority INTEGER)",
    ])
      this.sql.exec(q);
  }
  one(q, ...a) {
    return this.db.one(q, ...a);
  }
  list(q, ...a) {
    return Array.from(this.sql.exec(q, ...a));
  }
  policies() {
    return {
      registration: true,
      submissions: true,
      visible: true,
      limit: 50,
      ...read(this.one("SELECT data FROM market_preferences WHERE id=1")),
    };
  }
  trace(event, details) {
    this.sql.exec(
      "INSERT INTO market_history(ts,event,details) VALUES(?,?,?)",
      Date.now(),
      event,
      text(details, 180),
    );
  }
  merchant(id) {
    return read(this.one("SELECT data FROM merchant WHERE id=?", id));
  }
  item(id) {
    return read(this.one("SELECT data FROM goods WHERE id=?", id));
  }
  save(p) {
    p.updated = Date.now();
    this.sql.exec(
      "INSERT OR REPLACE INTO goods VALUES(?,?,?,?,?)",
      p.id,
      p.owner,
      p.status,
      p.updated,
      enc(p),
    );
  }
  style() {
    return Object.fromEntries(
      this.list("SELECT * FROM brand_media").map((x) => [x.brand, x]),
    );
  }
  setMedia(subject, kind, photo) {
    const id = uid();
    this.sql.exec(
      "DELETE FROM photos WHERE subject=? AND kind=?",
      subject,
      kind,
    );
    if (!photo) return "";
    this.sql.exec(
      "INSERT INTO photos VALUES(?,?,?,?)",
      id,
      subject,
      kind,
      picture(photo),
    );
    return id;
  }
  checkSession(session) {
    return read(
      this.one(
        "SELECT m.data FROM merchant m JOIN seller_sessions s ON m.id=s.owner WHERE s.token=? AND s.expires>?",
        session,
        Date.now(),
      ),
    );
  }
  limit(key, n) {
    const now = Date.now();
    this.sql.exec("DELETE FROM market_limits WHERE until<=?", now);
    this.sql.exec(
      "INSERT INTO market_limits VALUES(?,?,1) ON CONFLICT(k) DO UPDATE SET n=n+1",
      key,
      now + 900000,
    );
    ok(
      this.one("SELECT n FROM market_limits WHERE k=?", key).n <= n,
      "Too many attempts. Please try again in 15 minutes.",
      429,
    );
  }
  photo(id, admin, me) {
    const x = this.one("SELECT * FROM photos WHERE id=?", id);
    ok(x, "Photo unavailable.", 404);
    if (!admin) {
      if (x.kind === "brand")
        ok(
          !this.one("SELECT hidden FROM brand_media WHERE brand=?", x.subject)
            ?.hidden,
          "Unavailable",
          404,
        );
      else {
        const p = this.item(x.subject);
        ok(
          p &&
            (me?.id === p.owner ||
              (this.policies().visible &&
                available(this.merchant(p.owner), p))),
          "Photo unavailable.",
          404,
        );
      }
    }
    return { jpeg: x.body };
  }
  browse(q) {
    const policy = this.policies(),
      limit = q.sample ? 8 : 24;
    const kind = text(q.kind, 20),
      page = Math.min(9999, Math.max(0, Math.trunc(+q.page || 0)));
    const sql = [
        "g.state='Published'",
        "json_extract(m.data,'$.status')='Approved'",
        "json_extract(g.data,'$.qty')>0",
      ],
      args = [];
    if (kind) {
      sql.push("json_extract(g.data,'$.kind')=?");
      args.push(kind);
    }
    if (q.state) {
      sql.push("json_extract(g.data,'$.state')=?");
      args.push(text(q.state, 60));
    }
    if (q.id) {
      sql.push("g.id=?");
      args.push(text(q.id, 40));
    }
    if (q.q) {
      sql.push(
        "instr(lower(json_extract(g.data,'$.title')||' '||json_extract(g.data,'$.brand')||' '||json_extract(g.data,'$.pn')||' '||json_extract(g.data,'$.model')||' '||json_extract(g.data,'$.city')),lower(?))>0",
      );
      args.push(text(q.q, 100));
    }
    const items = !policy.visible
      ? []
      : this.list(
          "SELECT g.data,m.data AS seller FROM goods g JOIN merchant m ON m.id=g.owner WHERE " +
            sql.join(" AND ") +
            " ORDER BY json_extract(g.data,'$.featured') DESC,g.updated DESC LIMIT ? OFFSET ?",
          ...args,
          limit + 1,
          page * limit,
        ).map((x) =>
          pick({ ...read(x), shop: parse(x.seller).business }, publicFields),
        );
    return { items: items.slice(0, limit), more: items.length > limit };
  }
  dashboard(me) {
    const settings = this.policies();
    if (!me) return { me: null, settings };
    const items = this.list(
      "SELECT data FROM goods WHERE owner=? ORDER BY updated DESC",
      me.id,
    ).map(read);
    const leads =
      me.status !== "Approved"
        ? []
        : this.list(
            "SELECT r.ticket,r.item,r.reply,r.created,t.data FROM sale_requests r JOIN tickets t ON r.ticket=t.id WHERE r.owner=? ORDER BY r.created DESC LIMIT 200",
            me.id,
          ).map((r) => {
            const t = read(r);
            return {
              ticket: r.ticket,
              item: r.item,
              title: t.lines[0].name,
              qty: t.lines[0].qty,
              region: t.region,
              status: t.status,
              reply: r.reply ? parse(r.reply) : null,
              at: r.created,
            };
          });
    return { me, items, settings, leads };
  }
  desk(q) {
    const page = Math.max(0, Math.min(50000, Math.floor(+q.page || 0))),
      type = text(q.section, 20);
    const list = type === "listings" ? "goods" : "merchant";
    const args = [],
      clauses = [];
    if (q.state) {
      clauses.push("json_extract(data,'$.status')=?");
      args.push(text(q.state, 26));
    }
    if (q.q) {
      clauses.push("instr(lower(data),lower(?))>0");
      args.push(text(q.q, 80));
    }
    const where = clauses.length ? " WHERE " + clauses.join(" AND ") : "";
    const rows = this.list(
      "SELECT data FROM " +
        list +
        where +
        " ORDER BY " +
        (list === "goods" ? "updated" : "rowid") +
        " DESC LIMIT 26 OFFSET ?",
      ...args,
      page * 25,
    ).map(read);
    const total = (table, test) =>
      this.one(
        "SELECT count(*) AS n FROM " +
          table +
          " WHERE json_extract(data,'$.status')=?",
        test,
      ).n;
    return {
      items: rows
        .slice(0, 25)
        .map((x) =>
          list === "goods" ? { ...x, seller: this.merchant(x.owner) } : x,
        ),
      more: rows.length > 25,
      settings: this.policies(),
      styles: this.style(),
      pending: total("merchant", "Pending"),
      review: total("goods", "In review"),
      published: total("goods", "Published"),
      history: this.list(
        "SELECT * FROM market_history ORDER BY id DESC LIMIT 100",
      ),
      responses: this.list(
        "SELECT ticket,item,reply FROM sale_requests WHERE reply IS NOT NULL ORDER BY created DESC LIMIT 100",
      ).map((x) => ({ ...x, reply: parse(x.reply) })),
    };
  }
  admin(op, a, credential) {
    const id = text(a.id),
      reason = text(a.reason, 360);
    if (op === "policy") {
      const p = pick(a, "registration submissions visible limit");
      ok(
        [p.registration, p.submissions, p.visible].every(
          (x) => typeof x === "boolean",
        ) &&
          Number.isInteger(p.limit) &&
          p.limit >= 1 &&
          p.limit <= 500,
      );
      this.sql.exec(
        "INSERT OR REPLACE INTO market_preferences VALUES(1,?)",
        enc(p),
      );
      this.trace("Marketplace settings updated", enc(p));
      return {};
    }
    if (op === "style") {
      const b = text(a.brand, 50);
      ok(norm(b) && !Object.hasOwn(Object.prototype, b));
      const current = this.one("SELECT * FROM brand_media WHERE brand=?", b);
      const image =
        a.photo === undefined
          ? current?.image || ""
          : this.setMedia(b, "brand", a.photo);
      const priority = Math.max(0, Math.min(999, Math.floor(+a.priority || 0)));
      this.sql.exec(
        "INSERT OR REPLACE INTO brand_media VALUES(?,?,?,?)",
        b,
        image,
        +!!a.hidden,
        priority,
      );
      this.trace("Brand display updated", names(b));
      return { style: { image, priority, hidden: !!a.hidden } };
    }
    if (op === "vendor" || op === "reset") {
      const m = this.merchant(id);
      ok(m, "Vendor not found.");
      if (op === "vendor")
        ok(
          m.updated === a.updated,
          "Refresh before changing this vendor.",
          409,
        );
      if (op === "reset") {
        this.sql.exec(
          "UPDATE merchant SET credential=? WHERE id=?",
          credential,
          id,
        );
        this.sql.exec("DELETE FROM seller_sessions WHERE owner=?", id);
        this.trace("Access key replaced", m.business);
        return {};
      }
      ok(["Approved", "Suspended", "Rejected", "Pending"].includes(a.status));
      ok(
        !["Suspended", "Rejected"].includes(a.status) || reason,
        "Include a reason for this decision.",
      );
      if (a.status !== "Approved") {
        this.sql.exec("DELETE FROM seller_sessions WHERE owner=?", id);
        for (const row of this.list(
          "SELECT data FROM goods WHERE owner=? AND state='Published'",
          id,
        )) {
          const p = read(row);
          p.status = "In review";
          p.reason = "Seller status changed. Review before republishing.";
          this.save(p);
        }
      }
      m.status = a.status;
      m.reason = reason;
      m.updated = Date.now();
      this.sql.exec("UPDATE merchant SET data=? WHERE id=?", enc(m), id);
      this.trace("Vendor " + a.status, m.business);
      return {};
    }
    const p = this.item(id);
    ok(p && op === "review", "Listing not found.");
    ok(
      a.updated === p.updated,
      "The listing changed. Refresh and review it again.",
      409,
    );
    ok(
      [
        "Published",
        "In review",
        "Rejected",
        "Paused",
        "Sold",
        "Archived",
      ].includes(a.status),
    );
    if (a.status === "Published")
      ok(
        p.qty > 0 && this.merchant(p.owner)?.status === "Approved" && p.image,
        "An approved vendor, a photo and stock are required.",
      );
    if (["Rejected", "Paused"].includes(a.status))
      ok(reason, "Explain the decision to the vendor.");
    p.status = a.status;
    p.reason = reason;
    p.featured = !!a.featured;
    this.save(p);
    this.trace("Listing " + p.status, p.title);
    return {};
  }

  saveItem(me, a) {
    const policy = this.policies(),
      prior = a.id ? this.item(text(a.id)) : null;
    ok(policy.submissions, "Listing submissions are paused.");
    ok(
      ["Approved", "Pending"].includes(me.status),
      "Your account cannot submit listings.",
      403,
    );
    ok(!a.id || prior?.owner === me.id, "Listing not available.", 403);
    if (prior)
      ok(
        prior.updated === a.updated,
        "Refresh before editing this listing.",
        409,
      );
    if (!prior || ["Sold", "Archived"].includes(prior.status))
      ok(
        this.one(
          "SELECT count(*) AS n FROM goods WHERE owner=? AND state NOT IN ('Archived','Sold')",
          me.id,
        ).n < policy.limit,
        "You reached the active listing limit.",
      );
    const p = {
      id: prior?.id || uid(),
      owner: me.id,
      kind: text(a.kind, 12),
      title: text(a.title, 110),
      brand: text(a.brand, 54),
      pn: text(a.pn, 80),
      model: text(a.model, 80),
      notes: text(a.notes, 600),
      price: +a.price,
      qty: +a.qty,
      unit: text(a.unit, 10),
      city: text(a.city, 60),
      state: text(a.state, 60),
      status: "In review",
      revision: uid(),
      featured: false,
    };
    ok(
      p.title.length >= 4 &&
        kinds.includes(p.kind) &&
        p.brand &&
        p.notes.length >= 8 &&
        p.city &&
        regions.includes(p.state),
      "Add a title, brand, location and details of the condition.",
    );
    ok(
      ["piece", "kg", "lot", "set"].includes(p.unit) &&
        Number.isInteger(p.qty) &&
        p.qty >= 1 &&
        p.qty <= 999 &&
        p.price >= 1 &&
        p.price <= 1e8,
      "Check the asking price, unit and quantity.",
    );
    p.price = Math.round(p.price * 100) / 100;
    p.image = a.photo ? this.setMedia(p.id, "listing", a.photo) : prior?.image;
    ok(p.image, "Include an actual photo of the part.");
    this.save(p);
    this.trace("Listing submitted", p.title);
  }
  submit(ticket, a) {
    const p = this.item(text(a.listing)),
      line = ticket.lines[0];
    ok(
      a.mode === "enquiry" &&
        ticket.lines.length === 1 &&
        !line.id &&
        this.policies().visible &&
        p &&
        available(this.merchant(p.owner), p) &&
        p.revision === a.listingVersion &&
        p.qty >= line.qty,
      "This listing changed or is no longer available. Refresh to check stock.",
      409,
    );
    ticket.lines = [
      {
        pn: p.pn || p.kind,
        b: p.brand,
        name: p.title + " · " + p.kind + " · " + p.unit,
        vehicle: p.model,
        qty: line.qty,
      },
    ];
    ticket.market = {
      id: p.id,
      owner: p.owner,
      business: this.merchant(p.owner).business,
      revision: p.revision,
      price: p.price,
      unit: p.unit,
    };
    this.sql.exec(
      "INSERT INTO sale_requests(ticket,owner,item,created) VALUES(?,?,?,?)",
      ticket.id,
      p.owner,
      p.id,
      ticket.at,
    );
  }
  transition(t, status) {
    if (!t.market) return;
    const p = this.item(t.market.id),
      qty = t.lines[0].qty;
    if (status === "Order placed" || status === "Quote ready") {
      ok(
        p &&
          p.revision === t.market.revision &&
          p.qty >= qty &&
          this.policies().visible &&
          available(this.merchant(p.owner), p),
        "Listing changed or stock is unavailable. Start a new enquiry.",
      );
      if (status === "Order placed") {
        p.qty -= qty;
        if (!p.qty) p.status = "Sold";
        this.save(p);
      }
    }
    if (
      status === "Cancelled" &&
      t.status === "Order placed" &&
      p?.revision === t.market.revision
    ) {
      p.qty += qty;
      if (p.status === "Sold") {
        p.status = "In review";
        p.reason = "Order cancelled. Confirm availability.";
      }
      this.save(p);
    }
  }
  async handle({
    admin,
    method,
    query = {},
    body = {},
    session = "",
    client = "",
  }) {
    const op = method === "GET" ? query.op : body.op,
      a = body.data || {};
    const token = session ? await hash(session) : "",
      me = token ? this.checkSession(token) : null;
    if (method === "GET") {
      if (op === "photo") return this.photo(text(query.id), admin, me);
      if (admin) return this.desk(query);
      if (op === "browse") return this.browse(query);
      if (op === "shelves")
        return {
          shelves: Object.fromEntries(
            kinds.map((kind) => [
              kind,
              this.browse({ kind, sample: true }).items,
            ]),
          ),
        };
      ok(op === "account", "Unknown action.", 404);
      return this.dashboard(me);
    }
    ok(method === "POST", "Method unavailable.", 405);
    if (!admin) {
      this.limit("market:" + client, 130);
      if (["register", "login"].includes(op)) this.limit("auth:" + client, 20);
    }
    const newKey =
      op === "register" ||
      (admin && op === "reset") ||
      (!admin && op === "renew")
        ? secret()
        : "";
    const credential = newKey
      ? await hash(newKey)
      : op === "login"
        ? await hash(text(a.key, 120).toLowerCase().replace(/[\s-]/g, ""))
        : "";
    const sessionId = secret(),
      sessionHash = await hash(sessionId);
    return this.db.storage.transactionSync(() => {
      if (admin) {
        const result = this.admin(op, a, credential);
        return { ...result, ...(op === "reset" ? { accessKey: newKey } : {}) };
      }
      if (op === "logout") {
        this.sql.exec("DELETE FROM seller_sessions WHERE token=?", token);
        return { clear: true };
      }
      let id,
        person = token ? this.checkSession(token) : null;
      if (op === "register") {
        ok(
          this.policies().registration,
          "New registrations are temporarily paused.",
        );
        const m = {
          id: uid(),
          business: text(a.business, 80),
          contact: text(a.contact, 60),
          city: text(a.city, 60),
          state: text(a.state, 60),
          mobile: text(a.mobile, 16),
          email: text(a.email, 160).toLowerCase(),
          status: "Pending",
          created: Date.now(),
        };
        ok(
          m.business.length >= 2 &&
            m.contact &&
            m.city &&
            regions.includes(m.state) &&
            /^[6-9]\d{9}$/.test(m.mobile) &&
            /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m.email),
          "Check your contact details and location.",
        );
        ok(
          !this.one("SELECT id FROM merchant WHERE email=?", m.email),
          "Email already registered. Sign in or contact SpareBucket.",
        );
        this.sql.exec(
          "INSERT INTO merchant VALUES(?,?,?,?)",
          m.id,
          m.email,
          credential,
          enc(m),
        );
        this.trace("Vendor application", m.business);
        id = m.id;
      } else if (op === "login") {
        const m = this.one(
          "SELECT id FROM merchant WHERE email=? AND credential=?",
          text(a.email, 160).toLowerCase(),
          credential,
        );
        ok(m, "Check your email and access key.", 401);
        id = m.id;
      } else {
        ok(person, "Sign into your vendor account.", 401);
        if (op === "renew") {
          this.sql.exec(
            "UPDATE merchant SET credential=? WHERE id=?",
            credential,
            person.id,
          );
          this.sql.exec("DELETE FROM seller_sessions WHERE owner=?", person.id);
          id = person.id;
        } else if (op === "submit") this.saveItem(person, a);
        else if (op === "withdraw") {
          const p = this.item(text(a.id));
          ok(p?.owner === person.id, "Listing unavailable.", 403);
          ok(["Paused", "Sold", "Archived"].includes(a.status));
          p.status = a.status;
          p.featured = false;
          p.reason = "";
          this.save(p);
          this.trace("Seller marked " + p.status, p.title);
        } else if (op === "quote") {
          const r = this.one(
            "SELECT r.item,t.data FROM sale_requests r JOIN tickets t ON t.id=r.ticket WHERE r.ticket=? AND r.owner=?",
            text(a.ticket),
            person.id,
          );
          const t = read(r),
            p = r && this.item(r.item);
          ok(
            t &&
              available(person, p) &&
              t.market.revision === p.revision &&
              ["Enquiry received", "Checking stock"].includes(t.status),
            "The request is no longer open.",
          );
          ok(+a.amount > 0 && +a.amount < 1e9, "Enter your total price.");
          this.sql.exec(
            "UPDATE sale_requests SET reply=? WHERE ticket=?",
            enc({
              amount: Math.round(+a.amount * 100) / 100,
              note: text(a.note, 240),
              at: Date.now(),
            }),
            t.id,
          );
          this.trace("Vendor rate received", t.id);
        } else ok(false, "Unknown action.", 404);
      }
      if (id) {
        this.sql.exec(
          "DELETE FROM seller_sessions WHERE expires<? OR token=?",
          Date.now(),
          token,
        );
        this.sql.exec(
          "INSERT INTO seller_sessions VALUES(?,?,?)",
          sessionHash,
          id,
          Date.now() + 1209600000,
        );
        return { sessionId, ...(newKey ? { accessKey: newKey } : {}) };
      }
      return { ok: true };
    });
  }
}
