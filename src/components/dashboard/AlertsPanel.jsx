import { Link } from "react-router-dom";
import { ArrowRight, CircleAlert, TriangleAlert } from "lucide-react";
import { Card, CardHeader, EmptyState } from "../ui.jsx";

export default function AlertsPanel({ alerts = [] }) {
  return (
    <Card id="alerts" className="scroll-mt-24">
      <CardHeader
        title="Market-data alerts"
        subtitle={`${alerts.length} open signal${alerts.length === 1 ? "" : "s"} from findings and monitoring changes`}
        action={
          <span className="inline-flex items-center gap-1.5 rounded border border-amber-warn/25 bg-amber-warn/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-amber-warn uppercase">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-amber-warn" aria-hidden />
            Alerts
          </span>
        }
      />
      {alerts.length === 0 ? (
        <EmptyState
          icon={CircleAlert}
          title="No open alerts"
          detail="Run investigations on the tokens you track, or let scheduled monitoring check them. Freshness, dispersion, liquidity and change alerts appear here with their evidence."
        />
      ) : (
        <ul className="divide-y divide-line-soft">
          {alerts.map((alert) => {
            const high = alert.severity === "high";
            return (
              <li key={alert.id}>
                <Link
                  to={`/app/report/${alert.tokenId}`}
                  className="flex items-start gap-3 px-5 py-3.5 transition hover:bg-ink-800/60"
                >
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded ${
                      high
                        ? "bg-red-fail/10 text-red-fail"
                        : "bg-amber-warn/10 text-amber-warn"
                    }`}
                  >
                    {high ? (
                      <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                    ) : (
                      <CircleAlert className="h-3.5 w-3.5" aria-hidden />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-paper">
                        {alert.title} —{" "}
                        {alert.symbol || alert.tokenId.slice(0, 6).toUpperCase()}
                      </span>
                      <span className="shrink-0 text-[10px] whitespace-nowrap text-faint">
                        {alert.time}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">
                      {alert.detail}
                    </span>
                    {(alert.previousValue !== null && alert.previousValue !== undefined) ||
                    (alert.currentValue !== null && alert.currentValue !== undefined) ||
                    alert.evidence?.findingIds?.length ? (
                      <span className="mt-1 block font-mono text-[10px] leading-relaxed text-faint">
                        {alert.previousValue !== null && alert.previousValue !== undefined ? `previous ${alert.previousValue}` : null}
                        {alert.previousValue !== null && alert.previousValue !== undefined && alert.currentValue !== null && alert.currentValue !== undefined ? " → " : null}
                        {alert.currentValue !== null && alert.currentValue !== undefined ? `current ${alert.currentValue}` : null}
                        {alert.changePct !== null && alert.changePct !== undefined
                          ? ` · ${alert.changePct > 0 ? "+" : ""}${Number(alert.changePct).toFixed(1)}%`
                          : null}
                        {alert.evidence?.findingIds?.length ? ` · evidence: ${alert.evidence.findingIds.join(", ")}` : null}
                      </span>
                    ) : null}
                  </span>
                  <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-faint" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex items-center justify-between border-t border-line-soft px-5 py-2.5 text-[10px] text-faint">
        <span>Thresholds are configurable in Settings.</span>
        <Link to="/app/settings" className="font-medium text-muted transition hover:text-paper">
          Adjust
        </Link>
      </div>
    </Card>
  );
}
