import { test } from "node:test";
import assert from "node:assert/strict";
import { read } from "../client/shop/app/read.js";
import { productTitle, brandCode } from "../client/shop/lib/common.js";
test("PDF model extraction keeps a source page and releases the loading task", async () => {
  let released = 0;
  const source = {
    name: "2528C.pdf",
    size: 64,
    arrayBuffer: async () => new ArrayBuffer(0),
  };
  const word = (str, x, y) => ({
    str,
    transform: [1, 0, 0, 1, x, y],
    width: 50,
  });
  const sheet = {
    view: [0, 0, 600, 800],
    cleanup() {},
    async getTextContent() {
      return {
        items: [
          word("BHARATBENZ MODEL NAME: 2528C", 30, 720),
          word("Part Number", 100, 680),
          word("Description", 280, 680),
          word("Qty", 450, 680),
          word("A000987", 100, 644),
          word("Alternator", 280, 644),
          word("1", 450, 644),
        ],
      };
    },
  };
  let numPages = 1;
  globalThis.window = {
    pdfjsLib: {
      GlobalWorkerOptions: {},
      getDocument() {
        return {
          promise: Promise.resolve({ numPages, getPage: async () => sheet }),
          async destroy() {
            released++;
          },
        };
      },
    },
  };
  try {
    const { catalog } = await read(source);
    const row = catalog.products[0];
    assert.equal(row.pn, "A000987");
    assert.equal(row.evidence[0][0], 1);
    assert.equal(
      productTitle({
        ...row,
        b: brandCode(catalog.brand),
        vehicle: catalog.model,
      }),
      "Alternator for BharatBenz 2528C",
    );
    assert.equal(released, 1);
    numPages = 601;
    await assert.rejects(read(source), /600 pages/);
    assert.equal(released, 2);
  } finally {
    delete globalThis.window;
  }
});
