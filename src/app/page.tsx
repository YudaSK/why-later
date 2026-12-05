const SLOGAN =
  '"You\'re not a procrastinator, you have a HABIT of procrastinating" — Mel Robbins';

export default function Home() {
  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center text-center">
      <h1 className="text-4xl font-semibold tracking-tight">Why Later?</h1>
      <p className="mt-6 max-w-sm text-balance text-lg leading-relaxed text-[var(--whylater-ink-soft)]">
        {SLOGAN}
      </p>
    </main>
  );
}
