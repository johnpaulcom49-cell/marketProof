import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Droplets,
  Fingerprint,
  TimerReset,
  Waypoints,
} from "lucide-react";
import { Card, CardHeader, TokenAvatar } from "../ui.jsx";
import RecentPanel from "../dashboard/RecentPanel.jsx";
import { getCatalog } from "../../services/api.js";

const CHECKS = [
  { icon: Fingerprint, title: "Identity", body: "Does the mint match the token users think they are viewing?" },
  { icon: TimerReset, title: "Freshness", body: "How old is the displayed price relative to active markets?" },
  { icon: Droplets, title: "Liquidity", body: "How are returned pool reserves distributed? No execution-slippage estimate is made without quote/depth data." },
  { icon: Activity, title: "Activity", body: "Is volume broad-based or concentrated in a short burst?" },
  { icon: Waypoints, title: "Consistency", body: "How much do returned pool prices vary within one provider snapshot? This is not independent verification of that provider." },
];

export default function InvestigateIdle({ recentEntries = [] }) {
  const [catalog, setCatalog] = useState([]);

  useEffect(() => {
    let active = true;
    getCatalog()
      .then((tokens) => {
        if (active && Array.isArray(tokens)) setCatalog(tokens);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-5">
      <div className="grid items-start gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader
            title="What will be checked"
            subtitle="Five dimensions, each supported by timestamped evidence"
          />
          <ul className="divide-y divide-line-soft">
            {CHECKS.map((check) => (
              <li key={check.title} className="flex items-start gap-3 px-5 py-3.5">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-line bg-ink-900 text-mint-400">
                  <check.icon className="h-3.5 w-3.5" aria-hidden />
                </span>
                <div>
                  <p className="text-xs font-semibold text-paper">{check.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{check.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader
            title="Known Solana tokens"
            subtitle="Shortcuts into the registry. Any Solana mint address also works."
            action={
              <span className="font-mono text-[10px] text-faint">
                {catalog.length ? `${catalog.length} registry tokens` : "registry"}
              </span>
            }
          />
          <div className="grid sm:grid-cols-2">
            {catalog.map((token) => (
              <Link
                key={token.id}
                to={`/app/investigate?q=${token.id}`}
                className="group flex items-center gap-3 border-b border-line-soft px-5 py-3 transition last:border-0 hover:bg-ink-800/60 sm:odd:border-r"
              >
                <TokenAvatar token={token} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-paper">
                    {token.symbol} <span className="font-normal text-faint">{token.name}</span>
                  </span>
                  <span className="block truncate font-mono text-[10px] text-faint">
                    {token.mint}
                  </span>
                </span>
                <ArrowRight className="h-3 w-3 text-faint transition group-hover:text-muted" aria-hidden />
              </Link>
            ))}
            {!catalog.length && (
              <p className="px-5 py-6 text-xs text-muted sm:col-span-2">
                Registry unavailable. Enter any Solana mint address to investigate it directly.
              </p>
            )}
          </div>
          <div className="border-t border-line-soft px-5 py-2.5 text-[10px] text-faint">
            Each token runs through the same live evidence pipeline.
          </div>
        </Card>
      </div>

      <RecentPanel entries={recentEntries} />
    </div>
  );
}
