import { Link } from "react-router-dom";
import { ArrowRight, FileSearch } from "lucide-react";
import { Card, CardHeader, EmptyState, ScoreBar, ScoreBadge, TokenAvatar } from "../ui.jsx";
import { toneText, verdictTone } from "../../lib/verdict.js";
import { timeAgo } from "../../lib/format.js";

export default function ReportsPanel({ reports = [] }) {
  return (
    <Card>
      <CardHeader
        title="Latest investigation reports"
        subtitle="Most recent stored snapshots in this workspace"
        action={
          <Link
            to="/app/investigate"
            className="text-[11px] font-semibold text-mint-300 transition hover:text-mint-200"
          >
            New check
          </Link>
        }
      />
      {reports.length === 0 ? (
        <EmptyState
          icon={FileSearch}
          title="No reports yet"
          detail="Run an investigation to generate your first report."
          action={
            <Link to="/app/investigate" className="text-xs font-semibold text-mint-300">
              Investigate a token
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-line-soft">
          {reports.map((report) => (
            <li key={report.id}>
              <Link
                to={`/app/report/${report.id}`}
                className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-ink-800/60"
              >
                <TokenAvatar token={report} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-paper">
                    {report.name}{" "}
                    <span className="font-medium text-faint">{report.symbol}</span>
                  </span>
                  <span className={`block truncate text-[11px] ${toneText[verdictTone(report.score)]}`}>
                    {report.verdict}
                  </span>
                </span>
                <span className="hidden w-24 sm:block">
                  <ScoreBar score={report.score} />
                </span>
                <ScoreBadge score={report.score} />
                <span className="hidden w-16 text-right text-[10px] text-faint md:block">
                  {timeAgo(report.updatedMinsAgo)}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-faint" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
