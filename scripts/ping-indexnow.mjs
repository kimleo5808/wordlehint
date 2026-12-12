#!/usr/bin/env node
/**
 * Notify IndexNow (Bing / DuckDuckGo / Yahoo / Copilot / Yandex) immediately
 * after daily puzzle deploys so refreshed "today" pages and new date pages are
 * recrawled within minutes.
 *
 * Strictly uses America/New_York (and 3 AM ET for Spelling Bee) so prefetched
 * tomorrow puzzles are NEVER submitted ahead of release.
 *
 * Usage:
 *   node scripts/ping-indexnow.mjs            # live POST to api.indexnow.org
 *   node scripts/ping-indexnow.mjs --dry-run  # print payload without sending
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getSpellingBeeTodayDateString } from "../lib/spelling-bee-clock.mjs";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://wordlehint.info").replace(/\/+$/, "");
const HOST = new URL(SITE_URL).host;
const INDEXNOW_KEY = (process.env.INDEXNOW_KEY || "8f3a9c4e2b7d41a69e5c1d8b3f2a7e40").trim();
const INDEXNOW_ENDPOINT = process.env.INDEXNOW_ENDPOINT || "https://api.indexnow.org/indexnow";

function getNyTodayDateString(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function readJson(relPath) {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), relPath), "utf8"));
  } catch {
    return null;
  }
}

function hasReleasedDate(dataFile, date, startDate) {
  if (startDate && date < startDate) return false;
  const data = readJson(dataFile);
  if (!data || !Array.isArray(data.puzzles)) return false;
  return data.puzzles.some((p) => p && p.date === date);
}

export function buildIndexNowUrlList(now = new Date()) {
  const today = getNyTodayDateString(now);
  const beeToday = getSpellingBeeTodayDateString(now);
  const dateConfig = readJson("data/date-pages.json") || {};

  const paths = [
    "/",
    "/wordle-hint-today",
    "/todays-wordle-answer",
    "/yesterdays-wordle-answer",
    "/wordle-answers",
    "/wordle-hint",
    "/wordle-repeats",
    "/best-wordle-starting-words",
    "/connections-hint-today",
    "/connections-answers",
    "/strands-hint-today",
    "/strands-answers",
    "/spelling-bee-answers",
    "/spelling-bee-hints-today",
    "/pips-hint-today",
    "/pips-answers",
  ];

  if (hasReleasedDate("data/wordle-daily.json", today, dateConfig.wordle)) {
    paths.push(`/wordle-hint/${today}`);
  }
  if (hasReleasedDate("data/connections-daily.json", today, dateConfig.connections)) {
    paths.push(`/connections-answers/${today}`);
  }
  if (hasReleasedDate("data/strands-daily.json", today, dateConfig.strands)) {
    paths.push(`/strands-answers/${today}`);
  }
  if (hasReleasedDate("data/pips-daily.json", today, dateConfig.pips)) {
    paths.push(`/pips-answers/${today}`);
  }

  // Spelling Bee archive covers days strictly before beeToday (yesterday is the newest archive page)
  const beeData = readJson("data/spelling-bee-daily.json");
  if (beeData && Array.isArray(beeData.puzzles)) {
    const pastBees = beeData.puzzles
      .filter((p) => p && typeof p.date === "string" && p.date < beeToday)
      .sort((a, b) => b.date.localeCompare(a.date));
    if (pastBees[0]) {
      paths.push(`/spelling-bee-answers/${pastBees[0].date}`);
    }
  }

  return [...new Set(paths)].map((p) => (p === "/" ? `${SITE_URL}/` : `${SITE_URL}${p}`));
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const keyFilePath = path.join(process.cwd(), "public", `${INDEXNOW_KEY}.txt`);
  if (!fs.existsSync(keyFilePath)) {
    console.error(`[indexnow] Missing key verification file: ${keyFilePath}`);
    process.exit(1);
  }

  const urlList = buildIndexNowUrlList();
  const payload = {
    host: HOST,
    key: INDEXNOW_KEY,
    keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
    urlList,
  };

  if (dryRun) {
    console.log("[indexnow] Dry run payload:");
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  const res = await fetch(INDEXNOW_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });

  if (res.status === 200 || res.status === 202) {
    console.log(`[indexnow] Submitted ${urlList.length} URLs (HTTP ${res.status})`);
    return;
  }

  const body = await res.text().catch(() => "");
  console.error(`[indexnow] Unexpected HTTP ${res.status}: ${body.slice(0, 300)}`);
  process.exit(1);
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  main().catch((err) => {
    console.error("[indexnow] Failed:", err);
    process.exit(1);
  });
}
