import { Link } from "react-router-dom";
import { ArrowRight, History } from "lucide-react";
import { Card, CardHeader, EmptyState, StatusPill, TokenAvatar } from "../ui.jsx";
import { tokenVerificationStatus } from "../../lib/verdict.js";
import { entryAgeMins, timeAgo } from "../../lib/format.js";

export default function RecentPanel({ entries = [] }) {
  return (
    <Card>
      <CardHeader
        title="Recently investigated"
        subtitle="Your investigation history in this browser"
        action={
          <Link
            to="/app/investigate"
            className="text-[11px] font-semibold text-mint-300 transition hover:text-mint-200"
          >
            New check
          </Link>
        }
      />
      {entries.length === 0 ? (
        <EmptyState
          icon={History}
          title="No investigations yet"
          detail="Searches you run will appear here for quick access."
          action={
            <Link to="/app/investigate" className="text-xs font-semibold text-mint-300">
              Investigate a token
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-line-soft">
          {entries.map((entry) => {
            const token = entry.token;
            if (!token) return null;
            return (
              <li key={`${entry.tokenId}-${entry.at ?? entry.atMinsAgo}`}>
                <Link
                  to={`/app/report/${token.id}`}
                  className="flex items-center gap-3 px-5 py-3 transition hover:bg-ink-800/60"
                >
                  <TokenAvatar token={token} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-paper">
                      {token.symbol}{" "}
                      <span className="font-normal text-faint">{token.name}</span>
                    </span>
                    <span className="block text-[10px] text-faint">
                      Investigated {timeAgo(entryAgeMins(entry))}
                    </span>
                  </span>
                  <StatusPill status={tokenVerificationStatus(token) || "not_checked"} />
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-faint" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div className="border-t border-line-soft px-5 py-2.5 text-[10px] text-faint">
        History is stored locally and can be reset in Settings.
      </div>
    </Card>
  );
}
