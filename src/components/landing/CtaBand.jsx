import { Link } from "react-router-dom";
import { ArrowRight, Code2 } from "lucide-react";

export default function CtaBand() {
  return (
    <section className="border-b border-line-soft">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-16">
        <div className="relative overflow-hidden rounded-lg border border-mint-400/20 bg-ink-900 px-6 py-10 sm:px-10">
          <div
            aria-hidden
            className="absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(ellipse_at_right,rgba(52,211,153,0.09),transparent_65%)]"
          />
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-mint-400 uppercase">
                Start with evidence
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-paper sm:text-3xl">
                Verify before you trust the number.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Investigate a token in seconds, or connect the verified report format into your
                own product. The current build runs on a clearly labelled demonstration dataset.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/app/investigate"
                className="inline-flex items-center gap-2 rounded-md bg-mint-400 px-4 py-2.5 text-sm font-semibold text-ink-950 transition hover:bg-mint-300"
              >
                Investigate a token <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link
                to="/app/developer"
                className="inline-flex items-center gap-2 rounded-md border border-line bg-ink-800 px-4 py-2.5 text-sm font-medium text-paper transition hover:border-ink-700 hover:bg-ink-750"
              >
                <Code2 className="h-4 w-4" aria-hidden /> Read the API docs
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
