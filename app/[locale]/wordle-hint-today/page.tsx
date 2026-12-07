import { BASE_URL } from "@/config/site";
import HeroWorkbench from "@/components/home/HeroWorkbench";
import AnswerDefinition from "@/components/wordle/AnswerDefinition";
import DailyAnswerReveal from "@/components/wordle/DailyAnswerReveal";
import DailyCountdown from "@/components/wordle/DailyCountdown";
import DifficultyRatingCard from "@/components/wordle/DifficultyRating";
import PuzzleCard from "@/components/wordle/PuzzleCard";
import WordleFAQ, { WORDLE_FAQ_ITEMS } from "@/components/wordle/WordleFAQ";
import WordleStrategyContent from "@/components/wordle/WordleStrategyContent";
import YesterdayRecap from "@/components/wordle/YesterdayRecap";
import { Locale, LOCALES } from "@/i18n/routing";
import {
  articleSchema,
  breadcrumbSchema,
  faqPageSchema,
  JsonLd,
} from "@/lib/jsonld";
import { constructMetadata } from "@/lib/metadata";
import {
  getTodayPuzzle,
  getYesterdayPuzzle,
  getRecentPuzzles,
  getTodayDateString,
} from "@/lib/wordle-daily";
import { generateHints } from "@/lib/wordle-hints";
import { getDefinition } from "@/lib/wordle-definitions";
import {
  ArrowRight,
  Calendar,
  ChevronRight,
  Lightbulb,
} from "lucide-react";
import { Metadata } from "next";
import Link from "next/link";

type Params = Promise<{ locale: string }>;

export async function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { locale } = await params;
  const puzzle = getTodayPuzzle();
  const dateStr = getTodayDateString();

  return constructMetadata({
    page: "WordleHintToday",
    title: `Wordle Hint Today — ${dateStr}${puzzle ? ` (Puzzle #${puzzle.id})` : ""}`,
    description: `Get today's Wordle hint for ${dateStr}. 5 progressive clues to help you solve ${puzzle ? `Wordle #${puzzle.id}` : "today's Wordle"} without spoiling the answer. Reveal hints one at a time.`,
    keywords: [
      "wordle hint today",
      "wordle hint",
      "wordle clue today",
      "wordle answer today",
      "today wordle hint",
      "wordle help today",
      "daily wordle hint",
      `wordle ${dateStr}`,
      `wordle hint ${dateStr}`,
    ],
    locale: locale as Locale,
    path: "/wordle-hint-today",
    canonicalUrl: "/wordle-hint-today",
  });
}

export default function WordleHintTodayPage() {
  const puzzle = getTodayPuzzle();
  const yesterday = getYesterdayPuzzle();
  const today = getTodayDateString();
  const recentPuzzles = getRecentPuzzles(8);

  if (!puzzle) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-heading text-3xl font-bold text-foreground">
          Today&apos;s Wordle Hint
        </h1>
        <p className="mt-4 text-muted-foreground">
          No puzzle data available for today ({today}). Check back soon!
        </p>
        <Link
          href="/wordle-hint"
          className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-primary hover:text-primary/80"
        >
          Browse hint archive
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  const hints = generateHints(puzzle, getDefinition(puzzle.answer)?.partOfSpeech);

  const formattedDate = new Date(
    puzzle.date + "T12:00:00Z"
  ).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="w-full">
      {/* Schema.org — Breadcrumb */}
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", url: BASE_URL },
          {
            name: "Today's Wordle Hint",
            url: `${BASE_URL}/wordle-hint-today`,
          },
        ])}
      />
      {/* Schema.org — NewsArticle */}
      <JsonLd
        data={articleSchema({
          title: `Wordle Hint Today — ${formattedDate} (Puzzle #${puzzle.id})`,
          description: `5 progressive hints for Wordle #${puzzle.id} on ${formattedDate}. Reveal clues one at a time to solve today's NYT Wordle puzzle.`,
          url: `${BASE_URL}/wordle-hint-today`,
          datePublished: `${puzzle.date}T05:00:00Z`,
          dateModified: `${puzzle.date}T05:00:00Z`,
        })}
      />
      {/* Schema.org — FAQPage */}
      <JsonLd data={faqPageSchema(WORDLE_FAQ_ITEMS.slice(0, 10))} />

      {/* Compact Hero Bar — keeps hints + playable Wordle above the fold */}
      <section className="border-b border-slate-800 bg-gradient-to-b from-slate-900 to-slate-900/95 py-4 sm:py-5">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 lg:justify-start">
              <h1 className="font-heading text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-[2rem]">
                Wordle Hint Today — {formattedDate}
              </h1>
              <div className="inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                <span>Puzzle #{puzzle.id}</span>
                <span className="text-primary/50">·</span>
                <span className="text-primary/90">5 Progressive Clues</span>
              </div>
            </div>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300 [text-wrap:balance] lg:max-w-3xl">
              Get your NYT Wordle hint today without spoilers — unlock 5
              progressive clues one step at a time, or play free 5-letter Wordle
              right alongside your hints.
            </p>
          </div>
        </div>
      </section>

      {/* Above-the-fold Core Workbench: Today's Interactive Hints + Playable 5-Letter Wordle */}
      <section className="bg-background py-5 sm:py-6">
        <HeroWorkbench
          puzzleId={puzzle.id}
          formattedDate={formattedDate}
          hints={hints}
          initialRevealed={[1]}
          hintsFooter={<DailyAnswerReveal answer={puzzle.answer} compact />}
        />
      </section>

      {/* Deep-dive daily puzzle insights: Definition, Difficulty, Yesterday & Countdown */}
      <section className="border-t border-border/70 bg-muted/20 py-8">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-lg font-bold text-foreground">
              Wordle Hint Today #{puzzle.id} — Breakdown &amp; Details
            </h2>
            <Link
              href="/todays-wordle-answer"
              className="text-xs font-semibold text-primary transition-colors hover:text-primary/80"
            >
              Direct Answer Page →
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <AnswerDefinition word={puzzle.answer} />
            <DifficultyRatingCard word={puzzle.answer} />
            <YesterdayRecap puzzle={yesterday ?? null} />
            <DailyCountdown />
          </div>

          {/* Tools CTA strip */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium text-foreground">
              <Lightbulb className="h-5 w-5 shrink-0 text-primary" />
              <span>
                Need extra help with your Wordle hint today? Try our solver or
                analyzer.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/wordle-solver"
                className="inline-flex items-center gap-1.5 rounded-lg bg-cta px-4 py-2 text-xs font-bold text-cta-foreground shadow-sm transition-all hover:bg-cta/90"
              >
                Wordle Solver
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/wordle-analyzer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                Wordle Analyzer
              </Link>
              <Link
                href="/wordle-unlimited"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                Wordle Unlimited
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Recent puzzles */}
      <section className="border-t border-border bg-background py-10">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg font-bold text-foreground">
              Recent Wordle Hint Archive
            </h2>
            <Link
              href="/wordle-hint"
              className="text-sm font-medium text-primary hover:text-primary/80"
            >
              All Past Hints →
            </Link>
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {recentPuzzles
              .filter((p) => p.date !== puzzle.date)
              .slice(0, 6)
              .map((p) => (
                <PuzzleCard key={p.date} puzzle={p} />
              ))}
          </div>
        </div>
      </section>

      {/* Strategy Content (evergreen) */}
      <WordleStrategyContent />

      {/* FAQ (evergreen, 10 items) */}
      <WordleFAQ maxItems={10} />

      {/* SEO content — How Our Wordle Hint Today Works */}
      <section className="border-t border-border bg-background py-10">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="font-heading text-xl font-bold text-foreground">
            How Our Wordle Hint Today System Works
          </h2>
          <div className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
            <p>
              Every day after midnight Eastern Time, we publish 5 progressive
              clues for your{" "}
              <strong className="text-foreground">Wordle hint today</strong>.
              Each tier reveals just enough information to unblock your next
              guess without ruining the solve. Start with Hint 1 (word type and
              letter makeup) and only unlock more{" "}
              <strong className="text-foreground">Wordle hints today</strong> if
              you&apos;re still stuck — most regular players crack the puzzle in
              1–2 clues.
            </p>
            <p>
              Unlike sites that immediately spoil the answer on load, our{" "}
              <strong className="text-foreground">
                NYT Wordle hints today
              </strong>{" "}
              stay folded behind individual clue toggles. If you still want to
              check your solution, the full answer for{" "}
              <strong className="text-foreground">Wordle hint today</strong> #
              {puzzle.id} sits behind a dedicated spoiler button right under the
              clues, alongside its definition and difficulty rating.
            </p>
            <p>
              Looking for an earlier{" "}
              <strong className="text-foreground">Wordle hint</strong>? Browse
              our{" "}
              <Link
                href="/wordle-hint"
                className="font-medium text-primary hover:text-primary/80"
              >
                Wordle hint archive
              </Link>{" "}
              for past puzzles, check whether a word has appeared before on{" "}
              <Link
                href="/wordle-repeats"
                className="font-medium text-primary hover:text-primary/80"
              >
                Wordle Repeats
              </Link>
              , or read our{" "}
              <Link
                href="/best-wordle-starting-words"
                className="font-medium text-primary hover:text-primary/80"
              >
                opening word guide
              </Link>
              .
            </p>
            <p>
              Want a quick warmup alongside your{" "}
              <strong className="text-foreground">Wordle hint today</strong>?
              Play a free 5-letter round directly in the panel above, or jump to{" "}
              <Link
                href="/wordle-unlimited"
                className="font-medium text-primary hover:text-primary/80"
              >
                Wordle Unlimited
              </Link>{" "}
              for endless 4 to 11 letter puzzles before returning for tomorrow&apos;s{" "}
              <strong className="text-foreground">NYT Wordle hint today</strong>
              .
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
