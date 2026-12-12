import { StatusIcon } from "../ui.jsx";
import { priceUSD } from "../../lib/format.js";
import { checkClassification } from "../../lib/verdict.js";

function medianSpread(sources) {
  const values = sources
    .map((source) => source.priceUSD)
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((a, b) => a - b);
  if (values.length < 2) return null;
  const mid = Math.floor(values.length / 2);
  const median = values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
  if (!median) return null;
  return ((values[values.length - 1] - values[0]) / median) * 100;
}

/** Price observations returned by one provider snapshot, with dispersion. */
export default function SourceComparison({ sources = [], currency = "USD", compact = false, thresholds }) {
  const poolSources = sources.filter((source) => source.sourceType === "dex_pool");
  const priced = sources.filter((source) => Number.isFinite(source.priceUSD));
  const spread = medianSpread(poolSources.length > 1 ? poolSources : priced);
  const verifiedMax = thresholds?.spreadVerifiedMaxPct ?? 1;
  const attentionMax = thresholds?.spreadAttentionMaxPct ?? 3;
  const spreadTone =
    spread === null
      ? "text-faint"
      : spread > attentionMax
        ? "text-red-fail"
        : spread > verifiedMax
          ? "text-amber-warn"
          : "text-mint-300";

  return (
    <div>
      <div className="flex items-center justify-between gap-3 border-b border-line-soft px-5 py-3">
        <div>
          <h3 className="text-sm font-semibold text-paper">Price observations</h3>
          <p className="text-[11px] text-faint">Returned by one provider snapshot · not independent verification</p>
        </div>
        <span className={`font-mono text-xs font-semibold ${spreadTone}`}>
          {spread === null ? "—" : `${spread.toFixed(1)}% spread`}
        </span>
      </div>
      <ul className="divide-y divide-line-soft">
        {sources.map((source) => (
          <li key={source.name} className="flex items-center gap-3 px-5 py-2.5">
            <StatusIcon
              status={source.classification || checkClassification(source) || source.status}
              className="h-3.5 w-3.5 shrink-0"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium text-paper">{source.name}</span>
              {!compact && (
                <span className="block truncate text-[10px] text-faint">{source.kind}</span>
              )}
            </span>
            <span className="text-right">
              <span className="block text-xs font-medium text-paper tabular-nums">
                {priceUSD(source.priceUSD, currency)}
              </span>
              <span className="block text-[10px] text-faint">{source.freshness}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3 border-t border-line-soft px-5 py-2.5 text-[10px]">
        <span className="text-faint">
          Verified band ≤{verifiedMax}% · pools share one upstream snapshot
        </span>
        <span className={spreadTone}>
          {spread === null
            ? "Insufficient priced observations"
            : spread > verifiedMax
              ? "Above verified band"
              : "Within verified band"}
        </span>
      </div>
    </div>
  );
}
