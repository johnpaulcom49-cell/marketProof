import { CopyButton } from "../ui.jsx";

export default function CodeBlock({ label, code, className = "" }) {
  return (
    <div className={`overflow-hidden rounded-md border border-line bg-ink-975 ${className}`}>
      <div className="flex items-center justify-between gap-3 border-b border-line-soft bg-ink-900 px-3 py-2">
        <span className="font-mono text-[10px] font-semibold tracking-wide text-faint uppercase">
          {label}
        </span>
        <CopyButton value={code} label="Copy" className="border-0 bg-transparent px-1 py-0.5" />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[11px] leading-[1.7] text-muted">
        <code>{code}</code>
      </pre>
    </div>
  );
}
