"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import type { HintLevel } from "@/lib/wordle-hints";
import DailyHintCard from "@/components/wordle/DailyHintCard";
import WordleGameLoader from "@/components/wordle/WordleGameLoader";
import { ArrowRight, Eye, Gamepad2, Lightbulb, Sparkles } from "lucide-react";

interface HeroWorkbenchProps {
  puzzleId?: number;
  formattedDate?: string;
  hints: HintLevel[] | null;
  /** Optional custom footer inside the left hints card (replaces default homepage links). */
  hintsFooter?: ReactNode;
  /** Which hint levels start expanded (default [1]). */
  initialRevealed?: number[];
}

const QUICK_LENGTHS = [4, 6, 7, 8];
const DESKTOP_QUERY = "(min-width: 1024px)";

function subscribeDesktop(onStoreChange: () => void) {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener("change", onStoreChange);
  return () => mq.removeEventListener("change", onStoreChange);
}

function getDesktopSnapshot() {
  return window.matchMedia(DESKTOP_QUERY).matches;
}

function getDesktopServerSnapshot() {
  return false;
}

export default function HeroWorkbench({
  puzzleId,
  formattedDate,
  hints,
  hintsFooter,
  initialRevealed = [1],
}: HeroWorkbenchProps) {
  const [activeTab, setActiveTab] = useState<"hints" | "play">("hints");
  const isDesktop = useSyncExternalStore(
    subscribeDesktop,
    getDesktopSnapshot,
    getDesktopServerSnapshot
  );

  const keyboardEnabled = isDesktop || activeTab === "play";

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6">
      {/* Mobile / tablet tab switcher (< lg) */}
      <div
        role="tablist"
        aria-label="Wordle Hint and Play switcher"
        className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-muted/60 p-1 lg:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "hints"}
          onClick={() => setActiveTab("hints")}
          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-all ${
            activeTab === "hints"
              ? "bg-card text-foreground shadow-sm ring-1 ring-border"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Lightbulb className="h-4 w-4 text-primary" />
          Today&apos;s Hints
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "play"}
          onClick={() => setActiveTab("play")}
          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-all ${
            activeTab === "play"
              ? "bg-card text-foreground shadow-sm ring-1 ring-border"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Gamepad2 className="h-4 w-4 text-wordle-correct" />
          Play Wordle
        </button>
      </div>

      {/* Desktop 2-column workbench / Mobile tab panels */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)] lg:items-stretch">
        {/* Left column: Today's Interactive Hints */}
        <div
          className={`${
            activeTab === "hints" ? "flex" : "hidden"
          } min-w-0 flex-col justify-between rounded-2xl border border-primary/25 bg-card p-4 shadow-sm sm:p-5 lg:flex lg:p-6`}
        >
          <div>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-foreground sm:text-xl">
                  Wordle Hint Today
                </h2>
                {puzzleId && formattedDate ? (
                  <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                    Puzzle #{puzzleId} — {formattedDate}
                  </p>
                ) : null}
              </div>
              <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
                <Sparkles className="h-3 w-3" />
                No Spoilers
              </span>
            </div>

            {hints ? (
              <DailyHintCard
                hints={hints}
                initialRevealed={initialRevealed}
                compact
              />
            ) : (
              <div className="rounded-xl border border-border bg-muted/30 p-6 text-center">
                <Lightbulb className="mx-auto h-8 w-8 text-primary/40" />
                <p className="mt-3 text-sm text-muted-foreground">
                  Today&apos;s Wordle hints are being prepared. Check back soon!
                </p>
              </div>
            )}
          </div>

          {/* Action footer: custom slot (e.g. inline answer reveal on /wordle-hint-today) or homepage CTAs */}
          {hintsFooter ? (
            <div className="mt-4 border-t border-border/70 pt-4">{hintsFooter}</div>
          ) : (
            <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-border/70 pt-4">
              <Link
                href="/wordle-hint-today"
                className="group inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-cta px-4 py-2.5 text-sm font-bold text-cta-foreground shadow-sm shadow-cta/20 transition-all hover:bg-cta/90"
              >
                <Lightbulb className="h-4 w-4" />
                Full Wordle Hint Today
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/todays-wordle-answer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm font-semibold text-amber-700 transition-colors hover:bg-amber-500/20 dark:text-amber-300"
              >
                <Eye className="h-4 w-4" />
                Today&apos;s Answer
              </Link>
            </div>
          )}
        </div>

        {/* Right column: Playable 5-Letter Wordle Practice */}
        <div
          className={`${
            activeTab === "play" ? "flex" : "hidden"
          } min-w-0 flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5 lg:flex lg:p-6`}
        >
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="truncate font-heading text-base font-bold text-foreground sm:text-xl">
                Play 5-Letter Wordle
              </h2>
              <Link
                href="/wordle-unlimited"
                className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 text-xs font-semibold text-primary transition-colors hover:text-primary/80"
              >
                Unlimited
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <WordleGameLoader
              wordLength={5}
              compact
              keyboardEnabled={keyboardEnabled}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground">
            <span>More word lengths:</span>
            <div className="flex items-center gap-1.5">
              {QUICK_LENGTHS.map((len) => (
                <Link
                  key={len}
                  href={`/${len}-letters`}
                  className="rounded-md border border-border bg-muted/40 px-2 py-0.5 font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  {len}L
                </Link>
              ))}
              <Link
                href="/5-letters"
                className="ml-1 font-semibold text-primary hover:underline"
              >
                Full screen →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
