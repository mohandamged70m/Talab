import { test } from "node:test";
import assert from "node:assert/strict";
import { statusUrlFor } from "../src/config.js";

test("status URL sits next to the ingest URL", () => {
  assert.equal(
    statusUrlFor("https://talab.fly.dev/api/ingest/whatsapp"),
    "https://talab.fly.dev/api/ingest/whatsapp/status",
  );
});

test("trailing slashes collapse to one path segment", () => {
  assert.equal(
    statusUrlFor("http://localhost:3000/api/ingest/whatsapp/"),
    "http://localhost:3000/api/ingest/whatsapp/status",
  );
});
