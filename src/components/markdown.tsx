import { Fragment } from "react";

/** Minimal, safe Markdown renderer for AI replies (no raw HTML). */
function inline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? <strong key={i} className="font-semibold text-fg">{p.slice(2, -2)}</strong>
      : p.startsWith("`") && p.endsWith("`") ? <code key={i} className="rounded bg-white/10 px-1 font-mono text-[0.9em]">{p.slice(1, -1)}</code>
        : <Fragment key={i}>{p}</Fragment>,
  );
}

export function Markdown({ text }: { text: string }) {
  const lines = text.split("\n");
  const out: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const L = list.ordered ? "ol" : "ul";
    out.push(<L key={out.length} className={`my-2 space-y-1 pl-5 ${list.ordered ? "list-decimal" : "list-disc"} marker:text-violet-soft`}>{list.items.map((it, i) => <li key={i}>{inline(it)}</li>)}</L>);
    list = null;
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    const ul = line.match(/^\s*[-*•]\s+(.*)/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)/);
    if (ul || ol) {
      const ordered = !!ol;
      if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] }; }
      list.items.push((ul ?? ol)![1]);
      continue;
    }
    flush();
    const h = line.match(/^#{1,4}\s+(.*)/);
    if (h) out.push(<div key={out.length} className="mt-3 mb-1 font-display text-sm font-semibold uppercase tracking-wider text-violet-200">{inline(h[1])}</div>);
    else if (line.trim() === "") out.push(<div key={out.length} className="h-2" />);
    else out.push(<p key={out.length} className="leading-relaxed">{inline(line)}</p>);
  }
  flush();
  return <div className="text-sm text-fg/90">{out}</div>;
}
