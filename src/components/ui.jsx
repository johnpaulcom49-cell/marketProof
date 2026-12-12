import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CircleAlert,
  CircleMinus,
  Copy,
  FlaskConical,
  XCircle,
} from "lucide-react";
import { toneStyles, verdictTone } from "../lib/verdict.js";

/* ------------------------------------------------------------------ */
/* Surface primitives                                                  */
/* ------------------------------------------------------------------ */

export function Card({ className = "", children, ...props }) {
  return (
    <section
      {...props}
      className={`rounded-lg border border-line-soft bg-ink-850 shadow-card ${className}`}
    >
      {children}
    </section>
  );
}

export function CardHeader({ title, subtitle, action, id }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line-soft px-5 py-4">
      <div className="min-w-0">
        <h2 id={id} className="text-sm font-semibold tracking-tight text-paper">
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 text-xs leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-md bg-mint-400 px-4 py-2 text-sm font-semibold text-ink-950 transition hover:bg-mint-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-300 disabled:cursor-not-allowed disabled:opacity-50";
export const btnSecondary =
  "inline-flex items-center justify-center gap-2 rounded-md border border-line bg-ink-800 px-4 py-2 text-sm font-medium text-paper transition hover:border-ink-700 hover:bg-ink-750 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-400";
export const btnGhost =
  "inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-muted transition hover:bg-ink-800 hover:text-paper focus-visible:outline-2 focus-visible:outline-mint-400";

/* ------------------------------------------------------------------ */
/* Page & section headers                                              */
/* ------------------------------------------------------------------ */

export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="mb-1.5 text-[11px] font-semibold tracking-[0.14em] text-mint-400 uppercase">
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-semibold tracking-tight text-paper">{title}</h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SectionHeading({ eyebrow, title, description, align = "left", className = "" }) {
  return (
    <div className={`${align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"} ${className}`}>
      {eyebrow && (
        <p className="mb-2 text-[11px] font-semibold tracking-[0.16em] text-mint-400 uppercase">
          {eyebrow}
        </p>
      )}
      <h2 className="text-2xl font-semibold tracking-tight text-paper sm:text-[28px]">{title}</h2>
      {description && (
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-[15px]">{description}</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Badges, status & verdicts                                           */
/* ------------------------------------------------------------------ */

export function SampleBadge({ className = "" }) {
  return (
    <span
      title="Demonstration data — not live market data"
      className={`inline-flex items-center gap-1 rounded border border-amber-warn/30 bg-amber-warn/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-amber-warn uppercase ${className}`}
    >
      <FlaskConical className="h-3 w-3" aria-hidden /> Sample data
    </span>
  );
}

export function ScoreBadge({ score }) {
  if (score == null || Number.isNaN(score)) {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-line bg-ink-800 px-2 py-0.5 text-xs font-semibold text-faint tabular-nums">
        — <span className="font-normal opacity-70">/ 100</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold tabular-nums ${toneStyles[verdictTone(score)]}`}
    >
      {score}
      <span className="font-normal opacity-70">/ 100</span>
    </span>
  );
}

export function StatusIcon({ status, className = "h-4 w-4" }) {
  if (status === "pass" || status === "verified")
    return <CheckCircle2 className={`${className} text-mint-400`} aria-label="Verified" />;
  if (status === "warn" || status === "warning")
    return <AlertTriangle className={`${className} text-amber-warn`} aria-label="Warning" />;
  if (status === "fail" || status === "attention_required")
    return <XCircle className={`${className} text-red-fail`} aria-label="Attention required" />;
  if (status === "not_enough_data")
    return <CircleAlert className={`${className} text-amber-warn`} aria-label="Not enough data" />;
  if (status === "not_checked")
    return <CircleMinus className={`${className} text-faint`} aria-label="Not checked" />;
  return <CircleMinus className={`${className} text-faint`} aria-label="Unknown" />;
}

const STATUS_LABEL = {
  pass: "Verified",
  verified: "Verified",
  warn: "Warning",
  warning: "Warning",
  fail: "Attention required",
  attention_required: "Attention required",
  not_enough_data: "Not enough data",
  not_checked: "Not checked",
};
const STATUS_PILL = {
  pass: "border-mint-400/25 bg-mint-400/10 text-mint-300",
  verified: "border-mint-400/25 bg-mint-400/10 text-mint-300",
  warn: "border-amber-warn/25 bg-amber-warn/10 text-amber-warn",
  warning: "border-amber-warn/25 bg-amber-warn/10 text-amber-warn",
  fail: "border-red-fail/25 bg-red-fail/10 text-red-fail",
  attention_required: "border-red-fail/25 bg-red-fail/10 text-red-fail",
  not_enough_data: "border-amber-warn/25 bg-amber-warn/10 text-amber-warn",
  not_checked: "border-line bg-ink-800 text-muted",
};

export function StatusPill({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${STATUS_PILL[status] || STATUS_PILL.warn}`}
    >
      <span className="h-1 w-1 rounded-full bg-current" aria-hidden />
      {STATUS_LABEL[status] || status}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Token identity                                                      */
/* ------------------------------------------------------------------ */

const AVATAR_BG = [
  "bg-emerald-500/12 text-emerald-300",
  "bg-teal-500/12 text-teal-300",
  "bg-lime-500/12 text-lime-300",
  "bg-cyan-500/12 text-cyan-300",
  "bg-green-600/12 text-green-300",
];

export function TokenAvatar({ token, size = "md" }) {
  const symbol = token?.symbol || token?.id || "?";
  const idx = [...symbol].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_BG.length;
  const dims =
    size === "sm" ? "h-7 w-7 text-[10px]" : size === "lg" ? "h-11 w-11 text-[13px]" : "h-9 w-9 text-xs";
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-md font-bold tracking-wide ${dims} ${AVATAR_BG[idx]}`}
    >
      {symbol.slice(0, 4)}
    </span>
  );
}

export function TokenLink({ token, children }) {
  return (
    <Link
      to={`/app/report/${token.id}`}
      className="font-semibold text-paper transition hover:text-mint-300"
    >
      {children || token.symbol}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Data visualisation primitives                                       */
/* ------------------------------------------------------------------ */

export function ScoreBar({ score, label, className = "", animate = true }) {
  const safeScore = Number.isFinite(score) ? score : 0;
  const tone = verdictTone(safeScore);
  const color = tone === "strong" ? "bg-mint-400" : tone === "caution" ? "bg-amber-warn" : "bg-red-fail";
  return (
    <div className={className}>
      {label && (
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          <span className="text-xs font-medium text-muted">{label}</span>
          <span className="ml-auto text-xs font-semibold text-paper tabular-nums">{safeScore}</span>
        </div>
      )}
      <div
        className="h-1.5 overflow-hidden rounded-full bg-ink-700"
        role="img"
        aria-label={`${label || "Score"} ${safeScore} out of 100`}
      >
        <div
          className={`h-full rounded-full ${color} ${animate ? "score-fill" : ""}`}
          style={{ width: `${Math.max(0, Math.min(100, safeScore))}%` }}
        />
      </div>
    </div>
  );
}

export function ScoreRing({ score, size = 120, strokeWidth = 7, label = "Finding balance" }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const tone = verdictTone(score);
  const stroke = tone === "strong" ? "#34d399" : tone === "caution" ? "#f2b44c" : "#f07373";
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${score} out of 100`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#222a29"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - score / 100)}
          style={{ transition: "stroke-dashoffset .8s cubic-bezier(.22,.61,.36,1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl leading-none font-bold tracking-tight text-paper tabular-nums">
          {score}
        </span>
        <span className="mt-1 text-[10px] font-semibold tracking-[0.14em] text-faint uppercase">
          / 100
        </span>
      </div>
    </div>
  );
}

export function Sparkline({ values, width = 96, height = 28, positive = true }) {
  if (!values?.length) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const pts = values
    .map(
      (v, i) =>
        `${(i / (values.length - 1)) * width},${height - 2 - ((v - min) / range) * (height - 4)}`,
    )
    .join(" ");
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden
      className="shrink-0"
    >
      <polyline
        points={`${pts} ${width},${height} 0,${height}`}
        fill={positive ? "rgba(52,211,153,.08)" : "rgba(240,115,115,.08)"}
        stroke="none"
      />
      <polyline
        points={pts}
        fill="none"
        stroke={positive ? "#34d399" : "#f07373"}
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Form controls                                                       */
/* ------------------------------------------------------------------ */

export function Toggle({ checked, onChange, label, description, disabled = false }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-medium text-paper">{label}</span>
        {description && <span className="mt-0.5 block text-xs leading-relaxed text-muted">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={(e) => {
          e.preventDefault();
          onChange(!checked);
        }}
        className={`mt-0.5 h-5.5 w-10 shrink-0 rounded-full p-0.5 transition ${
          checked ? "bg-mint-400" : "bg-ink-700"
        } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
      >
        <span
          className={`block h-4.5 w-4.5 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-4.5" : "translate-x-0"
          }`}
        />
      </button>
    </label>
  );
}

export function SegmentedControl({ options, value, onChange, label }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-md border border-line bg-ink-900 p-0.5"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`rounded px-2.5 py-1 text-[11px] font-semibold transition ${
            value === option.value
              ? "bg-ink-750 text-paper shadow-sm"
              : "text-faint hover:text-muted"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Utility components                                                  */
/* ------------------------------------------------------------------ */

export function CopyButton({ value, label = "Copy", className = "" }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const input = document.createElement("textarea");
      input.value = value;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <button
      type="button"
      onClick={copy}
      className={`inline-flex items-center gap-1.5 rounded-md border border-line bg-ink-800 px-2 py-1 text-[11px] font-medium text-muted transition hover:border-ink-700 hover:text-paper ${className}`}
      aria-live="polite"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-mint-400" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      {copied ? "Copied" : label}
    </button>
  );
}

export function DemoNotice({ children, className = "" }) {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-md border border-amber-warn/20 bg-amber-warn/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-amber-warn ${className}`}
      role="note"
    >
      <FlaskConical className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
      <p>{children}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, detail, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {Icon && <Icon className="mb-3 h-8 w-8 text-faint" aria-hidden />}
      <p className="text-sm font-semibold text-paper">{title}</p>
      {detail && <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">{detail}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Logo({ compact = false }) {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5" aria-label="MarketProof home">
      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-mint-400 text-ink-950">
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M4.5 12.5l4.5 4.5L19.5 6.5" />
        </svg>
      </span>
      {!compact && (
        <span className="text-[15px] font-bold tracking-tight text-paper">
          Market<span className="text-mint-400">Proof</span>
        </span>
      )}
    </Link>
  );
}
