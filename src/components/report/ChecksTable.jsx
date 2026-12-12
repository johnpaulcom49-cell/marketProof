import { useMemo, useState } from "react";
import { Card, CardHeader, SegmentedControl, StatusIcon, StatusPill } from "../ui.jsx";
import { checkClassification } from "../../lib/verdict.js";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "attention_required", label: "Attention" },
  { value: "warning", label: "Warnings" },
  { value: "could_not", label: "Could not evaluate" },
  { value: "verified", label: "Verified" },
];

export default function ChecksTable({ checks = [] }) {
  const [filter, setFilter] = useState("all");

  const counts = useMemo(
    () => ({
      all: checks.length,
      attention_required: checks.filter((check) => checkClassification(check) === "attention_required").length,
      warning: checks.filter((check) => checkClassification(check) === "warning").length,
      could_not: checks.filter((check) =>
        ["not_enough_data", "not_checked"].includes(checkClassification(check)),
      ).length,
      verified: checks.filter((check) => checkClassification(check) === "verified").length,
    }),
    [checks],
  );

  const filtered = useMemo(() => {
    if (filter === "could_not") {
      return checks.filter((check) =>
        ["not_enough_data", "not_checked"].includes(checkClassification(check)),
      );
    }
    if (filter === "all") return checks;
    return checks.filter((check) => checkClassification(check) === filter);
  }, [checks, filter]);

  return (
    <Card id="evidence" className="scroll-mt-24 overflow-hidden">
      <CardHeader
        title="Evidence findings"
        subtitle="Every finding records its classification, source, observed evidence, expected band and timestamp. Missing data is separated from contradicted evidence."
        action={
          <SegmentedControl
            label="Filter evidence findings"
            options={FILTERS.map((item) => ({
              ...item,
              label: `${item.label} ${counts[item.value]}`,
            }))}
            value={filter}
            onChange={setFilter}
          />
        }
      />

      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left">
          <thead>
            <tr className="border-b border-line-soft text-[10px] font-semibold tracking-[0.12em] text-faint uppercase">
              <th scope="col" className="py-2.5 pr-3 pl-5">Finding</th>
              <th scope="col" className="px-3 py-2.5">Classification</th>
              <th scope="col" className="px-3 py-2.5">Source</th>
              <th scope="col" className="px-3 py-2.5">Observed evidence</th>
              <th scope="col" className="px-3 py-2.5">Expected / band</th>
              <th scope="col" className="py-2.5 pr-5 pl-3 text-right">Recorded</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-xs text-muted">
                  No findings match this filter.
                </td>
              </tr>
            ) : (
              filtered.map((check) => {
                const classification = checkClassification(check);
                return (
                  <tr
                    key={check.id || check.name}
                    className="border-b border-line-soft/70 transition last:border-0 hover:bg-ink-800/50"
                  >
                    <td className="py-3 pr-3 pl-5">
                      <span className="flex items-start gap-2">
                        <StatusIcon status={classification} className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          <span className="block text-xs font-medium text-paper">{check.name}</span>
                          {check.summary && (
                            <span className="mt-0.5 block max-w-md text-[10px] leading-relaxed text-faint">
                              {check.summary}
                            </span>
                          )}
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <StatusPill status={classification} />
                    </td>
                    <td className="px-3 py-3 text-xs text-muted">{check.source}</td>
                    <td className="px-3 py-3 font-mono text-[11px] break-words text-paper">{check.observed}</td>
                    <td className="px-3 py-3 font-mono text-[11px] break-words text-faint">{check.expected}</td>
                    <td className="py-3 pr-5 pl-3 text-right text-[11px] whitespace-nowrap text-faint">
                      {check.time}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft px-5 py-2.5 text-[10px] text-faint">
        <span>Findings are recorded at snapshot time and are not continuously re-verified.</span>
        <span className="inline-flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <StatusIcon status="verified" className="h-3 w-3" /> Verified
          </span>
          <span className="inline-flex items-center gap-1">
            <StatusIcon status="attention_required" className="h-3 w-3" /> Attention required
          </span>
          <span className="inline-flex items-center gap-1">
            <StatusIcon status="warning" className="h-3 w-3" /> Warning
          </span>
          <span className="inline-flex items-center gap-1">
            <StatusIcon status="not_enough_data" className="h-3 w-3" /> Not enough data
          </span>
          <span className="inline-flex items-center gap-1">
            <StatusIcon status="not_checked" className="h-3 w-3" /> Not checked
          </span>
        </span>
      </div>
    </Card>
  );
}
