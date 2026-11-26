import { test } from "node:test";
import { strict as assert } from "node:assert";
import { scrapeStatusView } from "./StatusIndicator";

test("a successful import that returned listings reads as success", () => {
  assert.deepEqual(scrapeStatusView("ok", 12), {
    icon: "success",
    tone: "text-go",
    label: "Last import succeeded",
  });
});

test("a successful import that returned nothing is flagged, not green", () => {
  const view = scrapeStatusView("ok", 0);
  assert.equal(view.icon, "empty");
  assert.equal(view.tone, "text-warn");
  assert.match(view.label, /no listings/i);
});

test("failure, stall, run-in-progress and never-run each get their own glyph", () => {
  assert.equal(scrapeStatusView("error").icon, "failed");
  assert.equal(scrapeStatusView("error").tone, "text-destructive");
  assert.equal(scrapeStatusView("timed out").icon, "stalled");
  assert.equal(scrapeStatusView("running").icon, "running");
  assert.equal(scrapeStatusView("idle").icon, "pending");
});

test("unknown statuses stay neutral instead of claiming success", () => {
  for (const status of ["unavailable", "", "weird"]) {
    const view = scrapeStatusView(status);
    assert.equal(view.tone, "text-muted-foreground");
    assert.notEqual(view.icon, "success");
  }
});

test("status casing does not change the indicator", () => {
  assert.deepEqual(scrapeStatusView("OK", 3), scrapeStatusView("ok", 3));
});
