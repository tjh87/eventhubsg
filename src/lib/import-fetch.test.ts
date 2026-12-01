import { strict as assert } from "node:assert";
import { test } from "node:test";
import { fetchImport } from "./import-fetch.server";

test("import requests use Worker-supported manual redirects and retain request options", async () => {
  const original = globalThis.fetch;
  const signal = new AbortController().signal;
  globalThis.fetch = async (_input, init) => {
    assert.equal(init?.redirect, "manual");
    assert.equal(init?.method, "POST");
    assert.equal(init?.body, "example payload");
    assert.equal(init?.signal, signal);
    return new Response("ok");
  };
  try {
    assert.equal(await (await fetchImport("https://example.com", { method: "POST", body: "example payload", signal })).text(), "ok");
  } finally { globalThis.fetch = original; }
});

test("import redirects are rejected without following or exposing their destination", async () => {
  const original = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async () => {
    requests++;
    return Response.redirect("https://example.com/private-destination");
  };
  try {
    await assert.rejects(fetchImport("https://example.com"), { message: "Import endpoint returned an unexpected redirect (HTTP 302)" });
    assert.equal(requests, 1);
  } finally { globalThis.fetch = original; }
});

test("provider failures retain their HTTP status for existing import handling", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response("limited", { status: 429 });
  try { assert.equal((await fetchImport("https://example.com")).status, 429); }
  finally { globalThis.fetch = original; }
});