import { useMemo, useState } from "react";
import type { ReviewItem, SourceSpan, VagueTermFlag } from "../types/brief.ts";

type HighlightLayer = "all" | "confirmed" | "unclear" | "vague" | "raw";

interface SpanToken {
  text: string;
  start: number;
  end: number;
  kind: "plain" | "confirmed" | "unclear" | "vague";
  targetId: string | null;
  label: string | null;
}

interface SourceViewerProps {
  originalRequest: string;
  sourceMode: "live" | "pdf-reference";
  analyzedAt: string;
  items: ReviewItem[];
  vagueTerms: VagueTermFlag[];
  activeTargetId: string | null;
  onSelectTarget: (targetId: string) => void;
}

function buildSegmentedTokens(
  text: string,
  items: ReviewItem[],
  vagueTerms: VagueTermFlag[],
  layer: HighlightLayer
): SpanToken[] {
  if (layer === "raw" || !text) {
    return [{ text, start: 0, end: text.length, kind: "plain", targetId: null, label: null }];
  }

  interface Candidate {
    start: number;
    end: number;
    kind: "confirmed" | "unclear" | "vague";
    targetId: string;
    label: string;
    priority: number;
  }

  const candidates: Candidate[] = [];

  if (layer === "all" || layer === "confirmed") {
    for (const item of items) {
      if (item.status === "confirmed" && item.provenance === "original_request") {
        for (const span of item.spans) {
          addValidSpan(candidates, text.length, span, "confirmed", item.id, item.label, 3);
        }
      }
    }
  }

  if (layer === "all" || layer === "unclear") {
    for (const item of items) {
      if (item.status === "unclear") {
        for (const span of item.spans) {
          addValidSpan(candidates, text.length, span, "unclear", item.id, item.label, 2);
        }
      }
    }
  }

  if (layer === "all" || layer === "vague") {
    for (const vt of vagueTerms) {
      for (const span of vt.spans) {
        addValidSpan(candidates, text.length, span, "vague", vt.id, `Vague term: "${vt.term}"`, 1);
      }
    }
  }

  // Sort by start offset, then higher priority, then shorter precise span.
  candidates.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.end - a.start - (b.end - b.start);
  });

  // Resolve overlaps cleanly using highest-priority / earliest non-overlapping spans.
  const accepted: Candidate[] = [];
  for (const c of candidates) {
    const overlaps = accepted.some((a) => c.start < a.end && c.end > a.start);
    if (!overlaps) {
      accepted.push(c);
    }
  }
  accepted.sort((a, b) => a.start - b.start);

  const tokens: SpanToken[] = [];
  let cursor = 0;

  for (const span of accepted) {
    if (span.start > cursor) {
      tokens.push({
        text: text.slice(cursor, span.start),
        start: cursor,
        end: span.start,
        kind: "plain",
        targetId: null,
        label: null,
      });
    }
    tokens.push({
      text: text.slice(span.start, span.end),
      start: span.start,
      end: span.end,
      kind: span.kind,
      targetId: span.targetId,
      label: span.label,
    });
    cursor = span.end;
  }

  if (cursor < text.length) {
    tokens.push({
      text: text.slice(cursor),
      start: cursor,
      end: text.length,
      kind: "plain",
      targetId: null,
      label: null,
    });
  }

  return tokens;
}

function addValidSpan(
  list: Array<{
    start: number;
    end: number;
    kind: "confirmed" | "unclear" | "vague";
    targetId: string;
    label: string;
    priority: number;
  }>,
  maxLen: number,
  span: SourceSpan,
  kind: "confirmed" | "unclear" | "vague",
  targetId: string,
  label: string,
  priority: number
): void {
  const start = Math.max(0, Math.min(maxLen, span.start));
  const end = Math.max(0, Math.min(maxLen, span.end));
  if (end <= start) return;
  list.push({ start, end, kind, targetId, label, priority });
}

export function SourceViewer({
  originalRequest,
  sourceMode,
  analyzedAt,
  items,
  vagueTerms,
  activeTargetId,
  onSelectTarget,
}: SourceViewerProps) {
  const [layer, setLayer] = useState<HighlightLayer>("all");

  const tokens = useMemo(
    () => buildSegmentedTokens(originalRequest, items, vagueTerms, layer),
    [originalRequest, items, vagueTerms, layer]
  );

  const wordCount = useMemo(
    () => originalRequest.trim().split(/\s+/).filter(Boolean).length,
    [originalRequest]
  );

  const layers: Array<{ id: HighlightLayer; label: string }> = [
    { id: "all", label: "All" },
    { id: "confirmed", label: "Confirmed" },
    { id: "unclear", label: "Unclear" },
    { id: "vague", label: "Vague" },
    { id: "raw", label: "Plain" },
  ];

  const activeItemMatches = useMemo(() => {
    if (!activeTargetId) return null;
    const item = items.find((i) => i.id === activeTargetId);
    if (item && item.exactQuotedText) {
      return {
        label: item.label,
        quote: item.exactQuotedText,
        span: item.spans[0] ?? null,
        kind: item.status === "confirmed" ? "Confirmed" : "Unclear",
      };
    }
    const vt = vagueTerms.find((v) => v.id === activeTargetId);
    if (vt) {
      return {
        label: `Vague term: "${vt.term}"`,
        quote: vt.exactQuotedText,
        span: vt.spans[0] ?? null,
        kind: "Vague term",
      };
    }
    return null;
  }, [activeTargetId, items, vagueTerms]);

  return (
    <aside className="bg-white border border-slate-200 rounded-xl p-5 lg:sticky lg:top-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-200">
        <h2 className="text-sm font-semibold text-[#0F2238] tracking-tight">
          Original request
        </h2>
        <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
          <span>{wordCount} words</span>
          <span aria-hidden="true">·</span>
          <span>{originalRequest.length} chars</span>
        </div>
      </div>

      {sourceMode === "pdf-reference" ? (
        <p className="mt-3 text-xs text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-lg px-3 py-2 leading-relaxed">
          Static reference example from {analyzedAt}. Not a live model run.
        </p>
      ) : (
        <p className="mt-3 text-xs text-slate-500">
          Preserved verbatim for line-by-line comparison · click any highlight to inspect.
        </p>
      )}

      <div
        role="tablist"
        aria-label="Highlight layer filter"
        className="mt-3 flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
      >
        {layers.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={layer === tab.id}
            onClick={() => setLayer(tab.id)}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              layer === tab.id
                ? "bg-white text-[#0F2238] shadow-xs"
                : "text-slate-600 hover:text-[#0F2238]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-4 bg-[#F8FAFC] border border-slate-200 rounded-lg p-4 max-h-[52vh] overflow-y-auto">
        <p className="text-[15px] leading-7 text-[#0F2238] whitespace-pre-wrap break-words font-normal">
          {tokens.map((tok, idx) => {
            if (tok.kind === "plain" || !tok.targetId) {
              return <span key={`${tok.start}-${idx}`}>{tok.text}</span>;
            }

            const isActive = activeTargetId === tok.targetId;
            const colorClass =
              tok.kind === "confirmed"
                ? isActive
                  ? "bg-[#0D6E61] text-white"
                  : "bg-[#D5ECE7] text-[#0A584D] hover:bg-[#BFE3DB] underline decoration-[#0D6E61]/70 underline-offset-4"
                : tok.kind === "unclear"
                  ? isActive
                    ? "bg-[#B45309] text-white"
                    : "bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A] underline decoration-[#B45309]/70 underline-offset-4"
                  : isActive
                    ? "bg-[#92400E] text-white"
                    : "bg-[#FFEDD5] text-[#9A3412] hover:bg-[#FED7AA] underline decoration-dotted decoration-[#B45309] underline-offset-4";

            return (
              <mark
                key={`${tok.start}-${idx}`}
                data-span-target={tok.targetId}
                title={tok.label ?? undefined}
                onClick={() => onSelectTarget(tok.targetId!)}
                className={`rounded-sm px-0.5 py-0.5 cursor-pointer transition-colors duration-150 ${colorClass}`}
              >
                {tok.text}
              </mark>
            );
          })}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
        <span>
          <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#D5ECE7] border border-[#0D6E61]/50 mr-1.5 align-middle" />
          Confirmed quote
        </span>
        <span>
          <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#FEF3C7] border border-[#B45309]/50 mr-1.5 align-middle" />
          Unclear wording
        </span>
        <span>
          <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#FFEDD5] border border-[#B45309]/40 mr-1.5 align-middle" />
          Vague term
        </span>
      </div>

      {activeItemMatches && (
        <div className="mt-4 pt-3 border-t border-slate-200 text-xs">
          <div className="flex items-center justify-between gap-2 text-slate-500">
            <span className="font-medium text-[#0F2238]">{activeItemMatches.kind} match</span>
            {activeItemMatches.span && (
              <span className="font-mono tabular-nums text-[11px] text-slate-500">
                chars {activeItemMatches.span.start}–{activeItemMatches.span.end}
              </span>
            )}
          </div>
          <p className="mt-1 text-slate-700 leading-relaxed">
            “{activeItemMatches.quote}”
          </p>
        </div>
      )}
    </aside>
  );
}
