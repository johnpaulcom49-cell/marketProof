export default function StatCard({ label, value, unit, hint, icon: Icon, tone = "default" }) {
  const iconTone =
    tone === "warn"
      ? "border-amber-warn/25 bg-amber-warn/10 text-amber-warn"
      : tone === "danger"
        ? "border-red-fail/25 bg-red-fail/10 text-red-fail"
        : "border-line bg-ink-900 text-mint-400";

  return (
    <div className="rounded-lg border border-line-soft bg-ink-850 p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[10px] font-semibold tracking-[0.14em] text-faint uppercase">{label}</p>
        <span className={`flex h-7 w-7 items-center justify-center rounded border ${iconTone}`}>
          <Icon className="h-3.5 w-3.5" aria-hidden />
        </span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-paper tabular-nums">
        {value}
        {unit && <span className="ml-1 text-sm font-medium text-faint">{unit}</span>}
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-faint">{hint}</p>
    </div>
  );
}
