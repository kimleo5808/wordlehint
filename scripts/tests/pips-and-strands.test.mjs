import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { COLS, ROWS, solveStrands } from "../../lib/strands-solver.ts";
import {
  cellValues,
  describePlacement,
  getBoardSize,
  getPipsBoardFacts,
  getPipsHints,
} from "../../lib/pips-hints.ts";
import {
  createInitialState as createConnectionsState,
  gameReducer as connectionsReducer,
} from "../../components/connections-unlimited/gameReducer.ts";
import {
  createInitialState as createStrandsState,
  gameReducer as strandsReducer,
  lockedCells,
} from "../../components/strands-unlimited/gameReducer.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

test("solveStrands tiles a real 8x6 NYT board with disjoint 8-adjacent paths and rejects malformed boards", () => {
  const strandsData = JSON.parse(
    readFileSync(join(ROOT, "data/strands-daily.json"), "utf-8"),
  );
  const sample = strandsData.puzzles[0];
  const paths = solveStrands(sample);
  assert.ok(paths, `Expected solver to tile puzzle ${sample.date}`);

  const letters = sample.board.join("");
  const usedCells = new Set();
  for (const word of [sample.spangram, ...sample.themeWords]) {
    const path = paths[word];
    assert.ok(Array.isArray(path), `Missing path for ${word}`);
    assert.equal(path.length, word.length);
    assert.equal(path.map((c) => letters[c]).join(""), word);
    for (let i = 0; i < path.length; i++) {
      assert.equal(usedCells.has(path[i]), false, "Cells must be disjoint");
      usedCells.add(path[i]);
      if (i > 0) {
        const dr = Math.abs(Math.floor(path[i] / COLS) - Math.floor(path[i - 1] / COLS));
        const dc = Math.abs((path[i] % COLS) - (path[i - 1] % COLS));
        assert.ok(dr <= 1 && dc <= 1 && dr + dc > 0, "Consecutive cells must be 8-adjacent");
      }
    }
  }
  assert.equal(usedCells.size, ROWS * COLS);

  // Malformed board length -> null
  assert.equal(solveStrands({ ...sample, board: ["SHORT"] }), null);
});

test("strands-unlimited gameReducer handles tracing, backtracking, reverse match, hints, and winning", () => {
  // Minimal synthetic playable puzzle with 1 spangram + 1 theme word
  const puzzle = {
    date: "2026-01-01",
    id: 1,
    clue: "Test",
    spangram: "SPAN",
    themeWords: ["WORD"],
    board: [
      "SPANXX",
      "WORDXX",
      "XXXXXX",
      "XXXXXX",
      "XXXXXX",
      "XXXXXX",
      "XXXXXX",
      "XXXXXX",
    ],
    paths: {
      SPAN: [0, 1, 2, 3],
      WORD: [6, 7, 8, 9],
    },
  };

  let s = createStrandsState(puzzle);
  // Trace adjacent cells + backtrack by tapping earlier cell
  for (const c of [0, 1, 2, 1]) s = strandsReducer(s, { type: "TAP_CELL", cell: c });
  assert.deepEqual(s.path, [0, 1]);

  // Too short submission
  s = strandsReducer(s, { type: "SUBMIT" });
  assert.deepEqual(s.feedback, { kind: "too-short" });

  // Non-adjacent tap resets path; trace WORD in reverse order [9,8,7,6]
  s = strandsReducer(s, { type: "USE_HINT" });
  assert.equal(s.hintWord, "WORD");
  assert.equal(s.hintsLeft, 2);

  for (const c of [9, 8, 7, 6]) s = strandsReducer(s, { type: "TAP_CELL", cell: c });
  s = strandsReducer(s, { type: "SUBMIT" });
  assert.deepEqual(s.feedback, { kind: "theme", word: "WORD" });
  assert.equal(s.hintWord, null); // Cleared once hinted word is found
  assert.equal(lockedCells(s).has(6), true);

  // Locked cell cannot be selected
  const beforeTap = s.path;
  s = strandsReducer(s, { type: "TAP_CELL", cell: 6 });
  assert.deepEqual(s.path, beforeTap);

  // Trace spangram -> win
  for (const c of [0, 1, 2, 3]) s = strandsReducer(s, { type: "TAP_CELL", cell: c });
  s = strandsReducer(s, { type: "SUBMIT" });
  assert.deepEqual(s.feedback, { kind: "spangram" });
  assert.equal(s.status, "won");
});

test("pips-hints generates deterministic 4-step hints and board facts", () => {
  const board = {
    id: 1,
    constructors: "Test",
    dominoes: [
      [5, 2],
      [6, 6],
    ],
    regions: [
      { indices: [[0, 0]], type: "sum", target: 5 },
      { indices: [[0, 1]], type: "empty" },
      { indices: [[1, 0], [1, 1]], type: "equals" },
    ],
    solution: [
      [[0, 0], [0, 1]],
      [[1, 0], [1, 1]],
    ],
  };

  assert.equal(cellValues(board).get("0,0"), 5);
  assert.equal(describePlacement(board, 0), "5–2: row 1, columns 1–2");
  assert.deepEqual(getBoardSize(board), { rows: 2, cols: 2 });

  const facts = getPipsBoardFacts(board);
  assert.equal(facts.dominoes, 2);
  assert.equal(facts.constrainedRegions, 2);
  assert.equal(facts.oneSquareSums, 1);
  assert.equal(facts.doubles, 1);

  const steps = getPipsHints(board);
  assert.deepEqual(
    steps.map((s) => s.kind),
    ["anchor", "domino", "half", "full"],
  );
  assert.deepEqual(steps[0].cells, [[0, 0]]);
  assert.match(steps[0].text, /marked 5, so it must show 5 pips/);
  assert.deepEqual(steps[1].dominoes, [0]);
  assert.equal(steps[2].dominoes.length, 1);
  assert.deepEqual(steps[3].dominoes, [0, 1]);
});

test("connections-unlimited gameReducer enforces selection limits, duplicate guard, one-away, and win/loss", () => {
  const puzzle = {
    date: "2026-01-01",
    id: 1,
    groups: [
      { level: 0, name: "FRUITS", words: ["APPLE", "PEAR", "PLUM", "KIWI"] },
      { level: 1, name: "COLORS", words: ["RED", "BLUE", "CYAN", "GOLD"] },
      { level: 2, name: "PLANETS", words: ["MARS", "VENUS", "EARTH", "SATURN"] },
      { level: 3, name: "METALS", words: ["IRON", "ZINC", "LEAD", "TIN"] },
    ],
  };

  const selectWords = (state, words) =>
    words.reduce((s, w) => connectionsReducer(s, { type: "TOGGLE_WORD", word: w }), state);

  let s = createConnectionsState(puzzle);
  assert.equal(s.gridWords.length, 16);

  // Max 4 selections
  s = selectWords(s, ["APPLE", "PEAR", "PLUM", "RED", "BLUE"]);
  assert.equal(s.selected.length, 4);

  // 3 of FRUITS + 1 wrong -> one-away, deducts 1 mistake
  s = connectionsReducer(s, { type: "SUBMIT" });
  assert.deepEqual(s.feedback, { kind: "one-away" });
  assert.equal(s.mistakesLeft, 3);

  // Duplicate guess does not cost an extra mistake
  s = connectionsReducer(s, { type: "SUBMIT" });
  assert.deepEqual(s.feedback, { kind: "duplicate" });
  assert.equal(s.mistakesLeft, 3);

  // Hint progression resets after solving a group
  s = connectionsReducer(s, { type: "USE_HINT" });
  s = connectionsReducer(s, { type: "USE_HINT" });
  s = connectionsReducer(s, { type: "USE_HINT" });
  assert.equal(s.hintTier, 3);
  assert.equal(s.hintWord, "APPLE");

  s = connectionsReducer(s, { type: "DESELECT_ALL" });
  s = selectWords(s, ["APPLE", "PEAR", "PLUM", "KIWI"]);
  s = connectionsReducer(s, { type: "SUBMIT" });
  assert.deepEqual(s.feedback, { kind: "correct", level: 0 });
  assert.equal(s.hintTier, 0);
  assert.equal(s.hintWord, null);
  assert.equal(s.gridWords.length, 12);

  // Lose by making 3 more distinct wrong guesses -> reveals all remaining groups in level order
  const wrongCombos = [
    ["RED", "MARS", "IRON", "BLUE"],
    ["RED", "MARS", "IRON", "CYAN"],
    ["RED", "MARS", "IRON", "GOLD"],
  ];
  for (const combo of wrongCombos) {
    s = connectionsReducer(s, { type: "DESELECT_ALL" });
    s = selectWords(s, combo);
    s = connectionsReducer(s, { type: "SUBMIT" });
  }
  assert.equal(s.status, "lost");
  assert.equal(s.mistakesLeft, 0);
  assert.equal(s.solvedGroups.length, 4);
  assert.deepEqual(
    s.solvedGroups.map((g) => g.level),
    [0, 1, 2, 3],
  );
});
