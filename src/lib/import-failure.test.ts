import { test } from "node:test";
import { strict as assert } from "node:assert";
import { importFailureReason } from "./import-failure";

test("unsupported redirect settings are classified without exposing raw diagnostics", () => {
  assert.equal(importFailureReason('Invalid redirect value, must be one of "follow" or "manual"'), "Import could not start because of an incompatible request setting.");
});
test("timeouts and rate limits retain distinct causes", () => {
  assert.equal(importFailureReason("timed out"), "The import took too long and was stopped.");
  assert.equal(importFailureReason("Firecrawl returned HTTP 429"), "The scraping service limited requests; this import could not finish.");
});
test("unknown errors and credentials are never echoed", () => {
  const raw = "private diagnostic token=secret-example";
  assert.equal(importFailureReason(raw), "The import failed; no specific cause was available.");
  assert.equal(importFailureReason("HTTP 401 token=secret-example"), "The service rejected the import credentials.");
});