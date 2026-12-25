import React, { useState } from "react";
const jobs = [
  ["Clutch plate replacement", "क्लच प्लेट बदलना"],
  ["Pressure plate replacement", "प्रेशर प्लेट बदलना"],
  ["Brake service", "ब्रेक सर्विस"],
  ["Air filter change", "एयर फ़िल्टर बदलना"],
  ["Oil change", "ऑयल बदलना"],
  ["Alternator repair", "अल्टरनेटर की मरम्मत"],
  ["Other job", "अन्य काम"],
];
const rupees = (n) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export function Workshop() {
  const [lang, choose] = useState(0),
    [lines, set] = useState([{ kind: 0, amount: "" }]);
  const t = (en, hi) => (lang ? hi : en);
  const patch = (i, v) =>
    set(lines.map((line, n) => (n === i ? { ...line, ...v } : line)));
  const total =
    lines.reduce((s, x) => s + Math.round(100 * Number(x.amount)), 0) / 100;
  const title = t("Labour quotation", "मज़दूरी का अनुमान");
  const quote = [
    title,
    ...lines.map(
      ({ kind, name, amount }) =>
        (name || jobs[kind][lang]) + " — " + rupees(+amount),
    ),
    t("Total", "कुल") + " " + rupees(total),
    t("Parts extra", "पुर्ज़े अलग से"),
  ].join("\n");
  const valid = lines.every(
    (x) =>
      x.amount !== "" &&
      +x.amount >= 0 &&
      +x.amount <= 10000000 &&
      (+x.kind !== jobs.length - 1 || x.name?.trim()),
  );
  return (
    <section className="stack jobs" lang={t("en", "hi")}>
      <div className="between">
        <h3>{title}</h3>
        <button className="link" onClick={() => choose(1 - lang)}>
          {t("हिंदी", "English")}
        </button>
      </div>
      {lines.map((line, i) => (
        <div key={i} className="job">
          <label>
            {t("Job", "काम")} {i + 1}
            <select
              value={line.kind}
              onChange={(e) => patch(i, { kind: +e.target.value, name: "" })}
            >
              {jobs.map((j, n) => (
                <option value={n} key={n}>
                  {j[lang]}
                </option>
              ))}
            </select>
            {line.kind === jobs.length - 1 && (
              <input
                value={line.name || ""}
                maxLength={60}
                placeholder={t("Job name", "काम का नाम")}
                onChange={(e) => patch(i, { name: e.target.value })}
              />
            )}
          </label>
          <label>
            {t("Labour", "मज़दूरी")} (₹)
            <input
              type="number"
              min="0"
              max="10000000"
              step="0.01"
              placeholder="0"
              inputMode="decimal"
              value={line.amount}
              onChange={(e) => patch(i, { amount: e.target.value })}
            />
          </label>
          <button
            className="icon"
            aria-label={t("Remove job", "काम हटाएं")}
            disabled={lines.length === 1}
            onClick={() => set(lines.filter((_, n) => n !== i))}
          >
            ×
          </button>
        </div>
      ))}
      <div className="between">
        <button
          className="link"
          disabled={lines.length >= 12}
          onClick={() => set([...lines, { kind: 1, amount: "" }])}
        >
          {t("+ Add job", "+ काम जोड़ें")}
        </button>
        <strong>
          {t("Total", "कुल")} {rupees(total)}
        </strong>
      </div>
      <p>
        {t(
          "Enter a rate for each job. Parts are extra. Closing this window clears the draft.",
          "हर काम की मज़दूरी भरें। पुर्ज़े अलग से। विंडो बंद करने से ड्राफ़्ट हट जाएगा।",
        )}
      </p>
      {valid && (
        <>
          <pre>{quote}</pre>
          <a
            className="btn primary"
            href={"https://wa.me/?text=" + encodeURIComponent(quote)}
            rel="noreferrer"
            target="_blank"
          >
            {t("Open WhatsApp draft", "WhatsApp ड्राफ़्ट खोलें")}
          </a>
          <button className="btn outline" onClick={() => window.print()}>
            {t("Print or save PDF", "प्रिंट या PDF सेव करें")}
          </button>
        </>
      )}
    </section>
  );
}
