import type { AnswerEntry } from "@/lib/wordle-answers";

export type AnswerMode = "today" | "yesterday";

export interface SingleFaq {
  question: string;
  answer: string;
}

/**
 * FAQ copy for the single-answer pages.
 * For "today" we deliberately avoid printing the solution word in plain text
 * so the page stays spoiler-safe above the reveal; "yesterday" can name it.
 */
export function buildFaq(mode: AnswerMode, entry: AnswerEntry): SingleFaq[] {
  if (mode === "today") {
    return [
      {
        question: "What is today's Wordle answer?",
        answer:
          `Today's Wordle answer for puzzle #${entry.id} is ${entry.answer}. You can also see its definition, difficulty rating, and links to progressive hints right on this page.`,
      },
      {
        question: "What does today's Wordle answer mean?",
        answer:
          entry.definition
            ? `${entry.answer} (${entry.partOfSpeech ?? "word"}): ${entry.definition}`
            : `See the definition card above for the full meaning and usage of ${entry.answer}.`,
      },
      {
        question: "I don't want the answer — can I get a hint instead?",
        answer:
          "Yes. Today's Wordle hints reveal the solution one clue at a time — letter count, vowels, the first letter, and more — so you can solve it yourself without spoiling the challenge.",
      },
      {
        question: "When does the Wordle answer change?",
        answer:
          "A new Wordle and a new answer go live at midnight in your local timezone, following The New York Times' daily rollover. This page updates automatically each day.",
      },
      {
        question: "Where can I see past Wordle answers?",
        answer:
          "Browse the full archive of past Wordle answers — every solution with its date, puzzle number, and definition — on our Past Wordle Answers page.",
      },
    ];
  }

  return [
    {
      question: "What was yesterday's Wordle answer?",
      answer: `Yesterday's Wordle answer was ${entry.answer} (puzzle #${entry.id}). You can see its meaning and that day's full hints on this page.`,
    },
    {
      question: `What does ${entry.answer} mean?`,
      answer: entry.definition
        ? `${entry.answer} (${entry.partOfSpeech ?? "word"}): ${entry.definition}`
        : `See the definition card on this page for the meaning of ${entry.answer}.`,
    },
    {
      question: "What is today's Wordle answer?",
      answer:
        "You can see today's Wordle answer directly on our Today's Wordle Answer page, complete with its definition and difficulty rating.",
    },
    {
      question: "Where can I see every past Wordle answer?",
      answer:
        "Our Past Wordle Answers archive lists every tracked solution with its date, puzzle number, and definition, and it's searchable by word.",
    },
  ];
}

export function buildCopy(
  mode: AnswerMode,
  entry: AnswerEntry,
  formattedDate: string
) {
  if (mode === "today") {
    return {
      badge: "Today's Wordle Answer",
      h1: `Today's Wordle Answer — ${formattedDate}`,
      intro:
        "Here's the solution to today's Wordle (puzzle #" +
        entry.id +
        ") along with its definition and difficulty rating. Prefer a clue first? Visit our spoiler-free hints page instead.",
      evergreenHeading: "About Today's Wordle Answer",
      evergreen: [
        "Every day, The New York Times publishes a new five-letter Wordle for players worldwide — and the answer is the same for everyone. This page updates automatically once the new puzzle goes live, pairing today's solution with its dictionary meaning and difficulty breakdown.",
        "If you landed here looking to confirm your final guess or keep your streak alive, the answer is displayed clearly right at the top. If you'd rather solve future puzzles with a gentler nudge, try our 5-level progressive Wordle hint today page before checking the full solution.",
      ],
    };
  }

  return {
    badge: "Yesterday's Wordle Answer",
    h1: `Yesterday's Wordle Answer — ${formattedDate}`,
    intro: `Yesterday's Wordle answer was ${entry.answer}, puzzle #${entry.id}. Below you'll find what it means, how tricky it was, and a link to that day's full set of hints.`,
    evergreenHeading: "About Yesterday's Wordle Answer",
    evergreen: [
      `Missed yesterday's puzzle or just want to confirm the solution? Yesterday's Wordle answer was ${entry.answer}. Like every NYT Wordle, it was a five-letter word shared by players everywhere that day.`,
      "If you're here to keep your streak going, head to today's answer or today's hints. And to look further back, our searchable archive holds every past Wordle answer with its definition and puzzle number.",
    ],
  };
}
