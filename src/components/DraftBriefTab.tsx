import { Check, Copy, Download, RefreshCw } from "lucide-react";
import { useState } from "react";
import { type CopyFormat, formatDraftBrief } from "../lib/export.ts";
import type { BriefAnalysisResult, DraftBrief } from "../types/brief.ts";

interface DraftBriefTabProps {
  result: BriefAnalysisResult;
  onUpdateDraftBrief: (patch: Partial<DraftBrief>) => void;
  onSyncFromReview: () => void;
  onPrint: () => void;
}

export function DraftBriefTab({
  result,
  onUpdateDraftBrief,
  onSyncFromReview,
  onPrint,
}: DraftBriefTabProps) {
  const [copiedMode, setCopiedMode] = useState<CopyFormat | null>(null);
  const b = result.draftBrief;

  const handleCopy = async (format: CopyFormat) => {
    const text = formatDraftBrief(result, format);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(format);
      window.setTimeout(() => setCopiedMode(null), 2000);
    } catch {
      // Fallback if clipboard API blocked
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-2 text-xs text-slate-600">
          <span className="font-semibold text-[#0F2238]">Editable draft brief</span>
          <span aria-hidden="true">·</span>
          <span>Unresolved fields remain marked “To be confirmed”</span>
          {b.briefUserEdited && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#475569]">User-edited</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSyncFromReview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync from review
          </button>
          <button
            type="button"
            onClick={() => handleCopy("text")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2238] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            {copiedMode === "text" ? <Check className="w-3.5 h-3.5 text-[#0D6E61]" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedMode === "text" ? "Copied text" : "Copy text"}
          </button>
          <button
            type="button"
            onClick={() => handleCopy("markdown")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2238] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            {copiedMode === "markdown" ? <Check className="w-3.5 h-3.5 text-[#0D6E61]" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedMode === "markdown" ? "Copied Markdown" : "Copy Markdown"}
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F2238] hover:bg-[#17314E] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        {/* Quoted Original Request */}
        <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-3.5">
          <p className="text-xs font-semibold text-slate-600 mb-1">
            Original client request (quoted verbatim)
          </p>
          <p className="text-sm text-[#0F2238] whitespace-pre-wrap leading-relaxed">
            “{result.originalRequest}”
          </p>
        </div>

        <div>
          <label
            htmlFor="brief-title"
            className="block text-xs font-semibold text-[#0F2238] mb-1.5"
          >
            Project title
          </label>
          <input
            id="brief-title"
            type="text"
            value={b.projectTitle}
            onChange={(e) =>
              onUpdateDraftBrief({ projectTitle: e.target.value, briefUserEdited: true })
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-semibold text-[#0F2238] focus:border-[#0D6E61]"
          />
        </div>

        <div>
          <label
            htmlFor="brief-summary"
            className="block text-xs font-semibold text-[#0F2238] mb-1.5"
          >
            Brief summary
          </label>
          <textarea
            id="brief-summary"
            rows={3}
            value={b.summary}
            onChange={(e) =>
              onUpdateDraftBrief({ summary: e.target.value, briefUserEdited: true })
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 leading-relaxed focus:border-[#0D6E61]"
          />
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-2 mb-1.5">
            <label htmlFor="brief-confirmed" className="text-xs font-semibold text-[#0D6E61]">
              Confirmed (original request)
            </label>
            <span className="text-xs text-slate-500">Gated by verified quotes</span>
          </div>
          <textarea
            id="brief-confirmed"
            rows={4}
            value={b.confirmedDetails}
            onChange={(e) =>
              onUpdateDraftBrief({ confirmedDetails: e.target.value, briefUserEdited: true })
            }
            className="w-full rounded-lg border border-[#D5ECE7] bg-[#EDF7F5]/40 px-3 py-2 text-sm text-[#0F2238] leading-relaxed focus:border-[#0D6E61]"
          />
        </div>

        {(b.clientClarifications.trim().length > 0) && (
          <div>
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <label htmlFor="brief-clarifications" className="text-xs font-semibold text-[#0E7490]">
                Confirmed by client clarification
              </label>
              <span className="text-xs text-slate-500">Follow-up confirmations</span>
            </div>
            <textarea
              id="brief-clarifications"
              rows={3}
              value={b.clientClarifications}
              onChange={(e) =>
                onUpdateDraftBrief({ clientClarifications: e.target.value, briefUserEdited: true })
              }
              className="w-full rounded-lg border border-[#CFFAFE] bg-[#ECFEFF]/50 px-3 py-2 text-sm text-[#0F2238] leading-relaxed focus:border-[#0E7490]"
            />
          </div>
        )}

        <div>
          <div className="flex items-baseline justify-between gap-2 mb-1.5">
            <label htmlFor="brief-unresolved" className="text-xs font-semibold text-[#B45309]">
              Unresolved — To be confirmed
            </label>
            <span className="text-xs text-slate-500">Unclear & missing decisions</span>
          </div>
          <textarea
            id="brief-unresolved"
            rows={6}
            value={b.unresolvedDetails}
            onChange={(e) =>
              onUpdateDraftBrief({ unresolvedDetails: e.target.value, briefUserEdited: true })
            }
            className="w-full rounded-lg border border-[#FDE68A] bg-[#FFFBEB]/40 px-3 py-2 text-sm text-[#0F2238] leading-relaxed focus:border-[#B45309]"
          />
        </div>

        <div>
          <label
            htmlFor="brief-acceptance"
            className="block text-xs font-semibold text-[#0F2238] mb-1.5"
          >
            Acceptance criteria / definition of done
          </label>
          <textarea
            id="brief-acceptance"
            rows={2}
            value={b.acceptanceCriteria}
            onChange={(e) =>
              onUpdateDraftBrief({ acceptanceCriteria: e.target.value, briefUserEdited: true })
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 leading-relaxed focus:border-[#0D6E61]"
          />
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-2 mb-1.5">
            <label htmlFor="brief-notes" className="text-xs font-semibold text-[#475569]">
              Reviewer notes (User-edited)
            </label>
            <span className="text-xs text-slate-500">Internal reminders before sending</span>
          </div>
          <textarea
            id="brief-notes"
            rows={2}
            value={b.userNotes}
            onChange={(e) =>
              onUpdateDraftBrief({ userNotes: e.target.value, briefUserEdited: true })
            }
            placeholder="Add any internal scoping notes, risks, or assumptions to verify on the call..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 leading-relaxed focus:border-[#0D6E61]"
          />
        </div>
      </div>
    </div>
  );
}
