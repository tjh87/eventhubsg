import { test } from "node:test";
import { strict as assert } from "node:assert";
import { matchesSearch } from "./search";
const f = ["Singapore AI Night", "Hosted by A*STAR", null, "Café Monti"];
test("words match in any order across fields", () => { assert.equal(matchesSearch("ai singapore", f), true); assert.equal(matchesSearch("night astar", f), true); });
test("punctuation, accents and case are ignored", () => { assert.equal(matchesSearch("A*STAR", f), true); assert.equal(matchesSearch("cafe", f), true); assert.equal(matchesSearch("  SINGAPORE  ", f), true); });
test("a missing word fails and empty query matches", () => { assert.equal(matchesSearch("ai fintech", f), false); assert.equal(matchesSearch("", f), true); assert.equal(matchesSearch("***", f), true); });
