import React, { useState } from "react";
import { useShop } from "./store";
import { prepare } from "../lib/directory.js";
import { fmt } from "../lib/common.js";

export function Catalogue() {
  const { busy, v, post } = useShop(),
    [pending, set] = useState(null),
    [progress, show] = useState(""),
    [error, fail] = useState("");
  async function load(f) {
    if (!f) return;
    set(null);
    fail("");
    show("Checking part numbers and building search indexes…");
    try {
      if (f.size > 30000000) throw Error("Select a file up to 30 MB.");
      const data = prepare(JSON.parse(await f.text()));
      set({ ...data, gen: crypto.randomUUID() });
    } catch (e) {
      fail(e.message);
    } finally {
      show("");
    }
  }
  async function publish() {
    const { gen, batches, total, priced } = pending;
    fail("");
    try {
      for (const [i, entries] of batches.entries()) {
        show("Staging catalogue · " + (i + 1) + " of " + batches.length);
        const res = await fetch("/shop/api/store", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-sparebucket-write": "1",
          },
          redirect: "error",
          body: JSON.stringify({
            op: "stageDirectory",
            version: v,
            data: { gen, entries, total },
          }),
        });
        if (!res.headers.get("content-type")?.includes("application/json"))
          throw Error("Upload paused. Check your session and try again.");
        const data = await res.json();
        if (!res.ok || data.saved !== entries.length)
          throw Error(data.error || "Unable to verify this batch.");
      }
      show("Verifying the catalogue…");
      if (
        await post(
          "publishDirectory",
          { gen, total, priced },
          "Catalogue published",
        )
      )
        set(null);
      else fail("Check the import history before retrying.");
    } catch (e) {
      fail(e.message);
    } finally {
      show("");
    }
  }
  return (
    <details className="sbPanel">
      <summary>Publish a prepared search catalogue</summary>
      <p>
        Use a reviewed .sbparts file. Part details and reference prices become
        public. Keep dealer rates and source documents private. Only the latest
        enabled search catalogue is shown alongside the base parts.
      </p>
      <input
        type="file"
        accept=".sbparts"
        disabled={busy || !!progress}
        onChange={(e) => {
          load(e.target.files[0]);
          e.target.value = "";
        }}
      />
      {pending && (
        <>
          <p>
            <b>
              {fmt(pending.total)} parts · {Object.keys(pending.counts).length}{" "}
              brands
            </b>
            <br />
            {fmt(pending.priced)} with prices ·{" "}
            {fmt(pending.total - pending.priced)} on request
          </p>
          <details>
            <summary>Check brand totals</summary>
            {Object.entries(pending.counts).map(([b, n]) => (
              <p key={b}>
                {b} · {fmt(n)}
              </p>
            ))}
          </details>
          <button
            className="btn primary"
            disabled={busy || !!progress}
            onClick={publish}
          >
            Publish to storefront
          </button>
        </>
      )}
      {progress && <p role="status">{progress}</p>}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
