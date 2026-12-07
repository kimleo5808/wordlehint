import assert from "node:assert/strict";
import test from "node:test";
import {
  RANK_LADDER,
  rankForScore,
  rankThresholds,
  scoreWord,
  totalPoints,
} from "../../lib/spelling-bee-scoring.ts";
import { groupBeeWords, hiveInput, hiveKey, solveBeeHive } from "../../lib/spelling-bee-solver.ts";
import { displayPuzzleDate, lookUpBeeWord } from "../../lib/bee-word-history.ts";
import {
  currentRank,
  gameReducer,
  geniusScore,
  initialState,
  maxScore,
} from "../../components/spelling-bee-unlimited/gameReducer.ts";

test("spelling-bee-scoring follows NYT point and rank threshold rules", () => {
  assert.equal(scoreWord("hive", false), 1);
  assert.equal(scoreWord("honey", false), 5);
  assert.equal(scoreWord("harmony", true), 14); // 7 + 7 pangram bonus

  const total = totalPoints(["hive", "honey", "harmony"], ["harmony"]);
  assert.equal(total, 20);

  const thresholds = rankThresholds(200);
  assert.equal(thresholds.length, RANK_LADDER.length);
  assert.equal(thresholds.find((r) => r.name === "Genius")?.minScore, 140);
  assert.equal(thresholds.find((r) => r.name === "Queen Bee")?.minScore, 200);

  assert.equal(rankForScore(0, 200), "Beginner");
  assert.equal(rankForScore(139, 200), "Amazing");
  assert.equal(rankForScore(140, 200), "Genius");
  assert.equal(rankForScore(200, 200), "Queen Bee");
});

test("spelling-bee-solver validates hive input, matches archive hives, and groups scores", () => {
  assert.equal(hiveKey("AYRNMHO"), "AHMNORY");
  assert.deepEqual(hiveInput("a, h m n o r y"), { error: "", letters: "AHMNORY" });
  assert.match(hiveInput("AHMN1RY").error, /letters A–Z/);
  assert.match(hiveInput("AHMNOR").error, /seven letters/);
  assert.match(hiveInput("AAHMNRX").error, /repeated tile/);

  const index = {
    hives: [
      { date: "2026-05-01", center: "A", letters: "AHMNORY", pangrams: ["HARMONY"] },
      { date: "2026-05-02", center: "H", letters: "HAMNORY", pangrams: ["HARMONY"] },
    ],
    appearances: {
      ARMY: [0],
      HARMONY: [0, 1],
      HOARY: [0],
      HORN: [1],
      MORN: [1],
      ROAM: [0],
    },
  };

  // Exact hive match (even with shuffled outer letters)
  const exact = solveBeeHive(index, "AYRNMHO");
  assert.equal(exact.candidates.length, 0);
  assert.equal(exact.matches.length, 1);
  assert.equal(exact.matches[0].date, "2026-05-01");
  assert.deepEqual(exact.matches[0].words, ["ARMY", "HARMONY", "HOARY", "ROAM"]);

  // Unseen center/outer combination falls back to valid candidates across archive vocabulary
  const custom = solveBeeHive(index, "OAHMNRY");
  assert.equal(custom.matches.length, 0);
  assert.deepEqual(custom.candidates, ["HARMONY", "HOARY", "HORN", "MORN", "ROAM"]);

  const grouped = groupBeeWords(["ARMY", "ROAM", "HARMONY"]);
  assert.deepEqual(grouped.pangrams, ["HARMONY"]);
  assert.equal(grouped.points, 1 + 1 + 14);
  assert.deepEqual(grouped.lengths.get(4), ["ARMY", "ROAM"]);
  assert.deepEqual(grouped.lengths.get(7), ["HARMONY"]);
});

test("lookUpBeeWord distinguishes listed appearances from eligible omissions", () => {
  const index = {
    hives: [
      { date: "2026-05-01", center: "A", letters: "AHMNORY", pangrams: ["HARMONY"] },
      { date: "2026-05-02", center: "H", letters: "HAMNORY", pangrams: ["HARMONY"] },
      { date: "2026-05-03", center: "E", letters: "EBCDEFG", pangrams: [] },
    ],
    appearances: {
      HOARY: [0],
      HARMONY: [0, 1],
    },
  };

  const hoary = lookUpBeeWord(index, "HOARY");
  assert.equal(hoary.listed.length, 1);
  assert.equal(hoary.omissions.length, 1); // Eligible on 2026-05-02 (center H, letters subset), omitted
  assert.equal(hoary.eligible, 2);
  assert.equal(hoary.pangrams, 0);

  const harmony = lookUpBeeWord(index, "HARMONY");
  assert.equal(harmony.pangrams, 2);
  assert.equal(harmony.omissions.length, 0);

  assert.equal(displayPuzzleDate("2026-05-01"), "May 1, 2026");
});

test("spelling-bee-unlimited gameReducer enforces rules, scores words, and detects Queen Bee", () => {
  const puzzle = {
    id: 1,
    centerLetter: "a",
    outerLetters: ["h", "m", "n", "o", "r", "y"],
    pangrams: ["harmony"],
    answers: ["army", "hoary", "harmony", "marmory"],
  };

  const typeWord = (state, word) =>
    [...word].reduce((s, ch) => gameReducer(s, { type: "type", letter: ch }), state);

  let s = initialState(puzzle, { found: ["invalid-saved-word"] });
  assert.deepEqual(s.found, []);
  assert.equal(maxScore(puzzle), 27);
  assert.equal(geniusScore(puzzle), 19);
  assert.equal(currentRank(s), "Beginner");

  // Too short
  s = gameReducer(typeWord(s, "arm"), { type: "submit" });
  assert.deepEqual(s.feedback, { kind: "too-short" });
  assert.equal(s.input, "");

  // Missing center letter
  s = gameReducer(typeWord(s, "horn"), { type: "submit" });
  assert.deepEqual(s.feedback, { kind: "missing-center" });

  // Bad letter
  s = gameReducer(typeWord(s, "azzz"), { type: "submit" });
  assert.deepEqual(s.feedback, { kind: "bad-letter" });

  // Not in list
  s = gameReducer(typeWord(s, "aaaa"), { type: "submit" });
  assert.deepEqual(s.feedback, { kind: "not-in-list" });

  // Valid 4-letter word
  s = gameReducer(typeWord(s, "army"), { type: "submit" });
  assert.deepEqual(s.feedback, { kind: "good", word: "army", points: 1 });
  assert.equal(s.score, 1);

  // Duplicate
  s = gameReducer(typeWord(s, "army"), { type: "submit" });
  assert.deepEqual(s.feedback, { kind: "already-found" });

  // Valid 5-letter word + pangram -> Queen Bee
  s = gameReducer(typeWord(s, "hoary"), { type: "submit" });
  assert.deepEqual(s.feedback, { kind: "great", word: "hoary", points: 5 });
  assert.equal(s.queenBee, false);

  s = gameReducer(typeWord(s, "harmony"), { type: "submit" });
  assert.deepEqual(s.feedback, { kind: "pangram", word: "harmony", points: 14 });
  assert.equal(s.score, 20);
  assert.equal(s.queenBee, false);
  assert.equal(currentRank(s), "Genius");

  s = gameReducer(typeWord(s, "marmory"), { type: "submit" });
  assert.deepEqual(s.feedback, { kind: "amazing", word: "marmory", points: 7 });
  assert.equal(s.score, 27);
  assert.equal(s.queenBee, true);
  assert.equal(currentRank(s), "Queen Bee");
});
