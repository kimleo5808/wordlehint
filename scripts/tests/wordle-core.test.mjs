import assert from "node:assert/strict";
import test from "node:test";
import { feedback } from "../../lib/wordle-feedback.ts";
import { reviewWordle } from "../../lib/wordle-analyzer.ts";
import { fitsTrap, splitTrap, trapFamilies, trapFromReview } from "../../lib/wordle-traps.ts";
import { checkDraft, decodeChallenge, encodeChallenge } from "../../lib/custom-wordle.ts";
import { generateHints } from "../../lib/wordle-hints.ts";

test("feedback applies Wordle two-pass duplicate letter scoring accurately", () => {
  assert.equal(feedback("CRANE", "CRANE"), "GGGGG");
  assert.equal(feedback("SLUMP", "CRANE"), "BBBBB");
  // Duplicate E in guess, single E in answer at pos 4: first E gets yellow, second E gets black, D gets yellow
  assert.equal(feedback("SPEED", "ABIDE"), "BBYBY");
  // Single E in answer at pos 4 matched by pos 4 green -> earlier Es stay black, R at pos 2 is yellow
  assert.equal(feedback("EERIE", "CRANE"), "BBYBG");
  // Two Es in answer (CREPE at pos 2 & 4): both greens claim all Es, earlier E stays black
  assert.equal(feedback("GEESE", "CREPE"), "BBGBG");
  // Three Es in GEESE (pos 1,2,4): pos 1 & 4 are green, pos 0 claims the remaining E at pos 2 as yellow
  assert.equal(feedback("EERIE", "GEESE"), "YGBBG");
  // Duplicate L in guess vs single L in answer: pos 1 green claims the only L, pos 0 stays black, pos 2 A is green
  assert.equal(feedback("LLAMA", "PLANT"), "BGGBB");
  // A(pos0)->Y, L(pos1)->G (consumes only L), L(pos2)->B
  assert.equal(feedback("ALLOY", "PLANT"), "YGBBB");
});

test("reviewWordle narrows candidates step-by-step and caps sample arrays", () => {
  const pool = [
    "CRANE", "SLATE", "CRATE", "TRACE", "GRACE", "BRACE",
    "PLACE", "SPACE", "FLAME", "BLAME", "SHAME", "FRAME",
    "DRAPE", "GRAPE", "SHAPE", "STAGE", "STALE", "SCALE",
  ];
  const turns = reviewWordle("CRANE", ["SLATE", "CRATE", "CRANE"], pool);

  assert.equal(turns.length, 3);
  assert.equal(turns[0].pattern, "BBGBG");
  assert.equal(turns[0].before, pool.length);
  assert.ok(turns[0].after < turns[0].before);
  assert.ok(turns[0].removed.length <= 6);
  assert.ok(turns[0].remaining.length <= 10);
  assert.ok(turns[0].remaining.includes("CRANE"));

  assert.equal(turns[1].pattern, "GGGBG");
  assert.equal(turns[1].after, 1);
  assert.deepEqual(turns[1].remaining, ["CRANE"]);

  assert.equal(turns[2].pattern, "GGGGG");
  assert.equal(turns[2].before, 1);
  assert.equal(turns[2].after, 1);
});

test("wordle-traps matches trap families, sorts split buckets, and detects traps from turns", () => {
  assert.equal(fitsTrap("LIGHT", "_IGHT"), true);
  assert.equal(fitsTrap("SIGHT", "_IGHT"), true);
  assert.equal(fitsTrap("LATER", "_IGHT"), false);

  const candidates = ["FIGHT", "LIGHT", "MIGHT", "NIGHT", "RIGHT", "SIGHT", "TIGHT"];
  const buckets = splitTrap("FERNS", candidates);
  // All buckets sum back to total candidate count
  const total = buckets.reduce((n, [, words]) => n + words.length, 0);
  assert.equal(total, candidates.length);
  // Sorted descending by bucket size, tie-broken alphabetically by pattern
  for (let i = 1; i < buckets.length; i++) {
    const [prevPat, prevWords] = buckets[i - 1];
    const [currPat, currWords] = buckets[i];
    assert.ok(
      prevWords.length > currWords.length ||
        (prevWords.length === currWords.length && prevPat.localeCompare(currPat) <= 0),
    );
  }

  const detected = trapFromReview([
    { guess: "SLATE", pattern: "BGBBB" },
    { guess: "FIGHT", pattern: "BGGGG" },
  ]);
  assert.equal(detected?.id, trapFamilies[0].id);

  assert.equal(trapFromReview([{ guess: "CRANE", pattern: "GBBBB" }]), undefined);
});

test("custom-wordle validates drafts and round-trips challenge tokens safely", () => {
  assert.equal(checkDraft("APPLE", "A crisp orchard fruit"), "");
  assert.match(checkDraft("APP", ""), /exactly five letters/i);
  assert.match(checkDraft("APP1E", ""), /exactly five letters/i);
  assert.match(checkDraft("APPLE", "x".repeat(101)), /100 characters/i);
  assert.match(checkDraft("APPLE", "This is an apple pie"), /spells out the answer/i);

  const encoded = encodeChallenge({ answer: "APPLE", clue: "Crisp autumn fruit 🍎" });
  assert.match(encoded.id, /^[0-9a-f]{16}$/);
  assert.ok(encoded.token.startsWith("v1."));

  const decoded = decodeChallenge(encoded.token);
  assert.deepEqual(decoded, {
    id: encoded.id,
    answer: "APPLE",
    clue: "Crisp autumn fruit 🍎",
  });

  // Reject malformed, wrong version, oversized, or spoiler-leaking tokens
  assert.equal(decodeChallenge("v2.abc"), null);
  assert.equal(decodeChallenge("v1.!!!"), null);
  assert.equal(decodeChallenge("v1." + "A".repeat(1100)), null);
  const badPayload = Buffer.from(JSON.stringify(["0123456789abcdef", "APPLE", "Eat an apple"])).toString("base64url");
  assert.equal(decodeChallenge("v1." + badPayload), null);
});

test("generateHints produces 5 progressive hints covering vowels, doubles, Y-only, and articles", () => {
  const puzzle = { date: "2026-10-20", id: 1584, answer: "EERIE" };
  const hints = generateHints(puzzle, "adjective");
  assert.equal(hints.length, 5);
  assert.match(hints[0].hint, /an adjective/);
  assert.match(hints[0].hint, /4 vowels, 1 consonant, has a repeated letter/);
  assert.equal(hints[1].hint, "Vowels: E (3 times), I");
  assert.equal(hints[2].hint, 'The word starts with "E"');
  assert.equal(hints[3].hint, 'The word ends with "E"');
  assert.equal(hints[4].hint, "E _ _ _ E");

  const yOnly = generateHints({ date: "2026-10-21", id: 1585, answer: "GLYPH" }, "noun");
  assert.match(yOnly[0].hint, /a noun/);
  assert.match(yOnly[1].hint, /Y does the vowel's job/);

  const noVowel = generateHints({ date: "2026-10-22", id: 1586, answer: "CWMTH" });
  assert.equal(noVowel[0].label, "Letter Composition");
  assert.equal(noVowel[1].hint, "Contains no vowels");
});
