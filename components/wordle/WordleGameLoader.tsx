"use client";

import dynamic from "next/dynamic";

function CompactWordleSkeleton() {
  return (
    <div className="flex flex-col items-center gap-3" aria-hidden="true">
      <div className="flex flex-col gap-1.5">
        {Array.from({ length: 6 }).map((_, r) => (
          <div key={r} className="flex gap-1.5">
            {Array.from({ length: 5 }).map((_, c) => (
              <div
                key={c}
                className="h-11 w-11 rounded-md border-2 border-slate-300/70 bg-muted/20 sm:h-[46px] sm:w-[46px] dark:border-slate-700/70"
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-0.5 flex w-full max-w-[356px] flex-col gap-1">
        {[10, 9, 9].map((count, r) => (
          <div
            key={r}
            className={`flex w-full justify-center gap-1 ${r === 1 ? "px-3" : ""}`}
          >
            {Array.from({ length: count }).map((_, k) => (
              <div
                key={k}
                className="h-10 min-w-0 flex-1 max-w-[32px] rounded-md bg-slate-200/70 dark:bg-slate-700/60"
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-0.5 flex gap-2.5">
        <div className="h-7 w-24 rounded-lg bg-primary/20" />
        <div className="h-7 w-20 rounded-lg bg-muted/50" />
      </div>
    </div>
  );
}

const WordleGame = dynamic(() => import("@/components/wordle/WordleGame"), {
  ssr: false,
  loading: () => <CompactWordleSkeleton />,
});

export default function WordleGameLoader({
  wordLength,
  hideControls,
  compact,
  keyboardEnabled,
}: {
  wordLength: number;
  hideControls?: boolean;
  compact?: boolean;
  keyboardEnabled?: boolean;
}) {
  return (
    <WordleGame
      wordLength={wordLength}
      hideControls={hideControls}
      compact={compact}
      keyboardEnabled={keyboardEnabled}
    />
  );
}
