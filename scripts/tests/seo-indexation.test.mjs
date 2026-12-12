import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  DATE_PAGE_INDEX_WINDOW_DAYS,
  isDatePageExpired,
} from "../../lib/date-page-window.ts";
import { buildIndexNowUrlList } from "../ping-indexnow.mjs";

test("isDatePageExpired enforces the 30-day rolling indexation window", () => {
  assert.equal(DATE_PAGE_INDEX_WINDOW_DAYS, 30);
  assert.equal(isDatePageExpired("2026-12-12", "2026-12-12"), false);
  assert.equal(isDatePageExpired("2026-11-12", "2026-12-12"), false); // exactly 30 days
  assert.equal(isDatePageExpired("2026-11-11", "2026-12-12"), true);  // 31 days -> noindex, follow
  assert.equal(isDatePageExpired("2025-10-01", "2026-12-12"), true);
});

test("IndexNow key file exists and buildIndexNowUrlList never leaks future dates", () => {
  const key = "8f3a9c4e2b7d41a69e5c1d8b3f2a7e40";
  const keyFile = path.join(process.cwd(), "public", `${key}.txt`);
  assert.ok(fs.existsSync(keyFile), "IndexNow verification file must exist in public/");
  assert.equal(fs.readFileSync(keyFile, "utf8").trim(), key);

  const now = new Date("2026-12-12T12:00:00Z"); // 07:00 ET on 2026-12-12
  const urls = buildIndexNowUrlList(now);
  assert.ok(urls.includes("https://wordlehint.info/"));
  assert.ok(urls.includes("https://wordlehint.info/wordle-hint-today"));
  assert.ok(urls.includes("https://wordlehint.info/strands-answers"));
  assert.ok(urls.includes("https://wordlehint.info/spelling-bee-answers"));
  for (const u of urls) {
    assert.ok(!/2026-12-13/.test(u), `Must not submit future date: ${u}`);
  }
});
