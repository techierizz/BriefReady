import { getDeliverableStatusLabel, getItemProvenanceLabel } from "../lib/evidence.ts";
import { formatClientQuestionsMessage, type QuestionTone } from "../lib/export.ts";
import type { BriefAnalysisResult } from "../types/brief.ts";

interface PrintBriefDocumentProps {
  result: BriefAnalysisResult;
  tone: QuestionTone;
}

export function PrintBriefDocument({ result, tone }: PrintBriefDocumentProps) {
  const b = result.draftBrief;
  const standardFields = result.fieldChecks.filter((f) => f.group === "standard");
  const operationalFields = result.fieldChecks.filter((f) => f.group === "operational");

  return (
    <div className="print-only text-[#0F2238] space-y-6">
      <header className="pb-4 border-b border-slate-300">
        <div className="flex items-baseline justify-between gap-4">
          <div className="text-xl font-extrabold tracking-tight">
            <span className="text-[#0F2238]">BRIEF</span>
            <span className="text-[#0D6E61]">READY</span>
          </div>
          <span className="text-xs text-slate-500">
            {result.sourceMode === "pdf-reference"
              ? "Static Reference Example · Round 1 PDF Section 4.1"
              : "Evidence-first draft brief"}
          </span>
        </div>
        <h1 className="mt-3 text-2xl font-bold text-[#0F2238]">
          {b.projectTitle}
          {b.briefUserEdited ? " (User-edited)" : ""}
        </h1>
        <p className="mt-1 text-sm text-slate-700 leading-relaxed">{b.summary}</p>
      </header>

      <section className="print-break-inside-avoid border border-slate-300 rounded-lg p-3.5 bg-[#F8FAFC]">
        <h2 className="text-xs font-semibold text-slate-600 mb-1">
          Original request (quoted verbatim)
        </h2>
        <p className="text-sm whitespace-pre-wrap leading-relaxed">
          “{result.originalRequest}”
        </p>
      </section>

      <section className="print-break-inside-avoid space-y-2">
        <h2 className="text-sm font-bold text-[#0D6E61]">Confirmed (original request)</h2>
        <p className="text-sm whitespace-pre-wrap leading-relaxed">{b.confirmedDetails}</p>
      </section>

      {b.clientClarifications.trim() && (
        <section className="print-break-inside-avoid space-y-2">
          <h2 className="text-sm font-bold text-[#0E7490]">
            Confirmed by client clarification
          </h2>
          <p className="text-sm whitespace-pre-wrap leading-relaxed">
            {b.clientClarifications}
          </p>
        </section>
      )}

      <section className="print-break-inside-avoid space-y-2">
        <h2 className="text-sm font-bold text-[#B45309]">Unresolved — To be confirmed</h2>
        <p className="text-sm whitespace-pre-wrap leading-relaxed">{b.unresolvedDetails}</p>
      </section>

      <section className="print-break-inside-avoid space-y-2">
        <h2 className="text-sm font-bold text-[#0F2238]">Acceptance criteria</h2>
        <p className="text-sm whitespace-pre-wrap leading-relaxed">{b.acceptanceCriteria}</p>
      </section>

      {b.userNotes.trim() && (
        <section className="print-break-inside-avoid space-y-2">
          <h2 className="text-sm font-bold text-[#475569]">Reviewer notes (User-edited)</h2>
          <p className="text-sm whitespace-pre-wrap leading-relaxed">{b.userNotes}</p>
        </section>
      )}

      <section className="print-break-inside-avoid space-y-2">
        <h2 className="text-sm font-bold text-[#0F2238]">
          10-dimension coverage audit
        </h2>
        <table className="w-full text-left border-collapse text-xs border border-slate-300">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300">
              <th className="py-2 px-2.5">Dimension</th>
              <th className="py-2 px-2.5">Status</th>
              <th className="py-2 px-2.5">Source quote</th>
              <th className="py-2 px-2.5">Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {[...standardFields, ...operationalFields].map((f) => (
              <tr key={f.key}>
                <td className="py-1.5 px-2.5 font-medium">{f.label}</td>
                <td className="py-1.5 px-2.5 capitalize">{f.status}</td>
                <td className="py-1.5 px-2.5">
                  {f.sourcePhrase ? `“${f.sourcePhrase}”` : "Not stated"}
                </td>
                <td className="py-1.5 px-2.5">{f.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="print-break-inside-avoid space-y-2">
        <h2 className="text-sm font-bold text-[#0F2238]">Evidence review items</h2>
        <ul className="space-y-1.5 text-xs">
          {result.items.map((item) => (
            <li key={item.id}>
              <strong>[{getItemProvenanceLabel(item)}]</strong> {item.label}
              {item.exactQuotedText ? ` (“${item.exactQuotedText}”)` : ""} —{" "}
              {item.interpretation}
            </li>
          ))}
        </ul>
      </section>

      <section className="print-break-inside-avoid space-y-2">
        <h2 className="text-sm font-bold text-[#0F2238]">Deliverables checklist</h2>
        <ul className="space-y-1 text-xs">
          {result.deliverables.map((d) => (
            <li key={d.id}>
              {d.checked ? "[x]" : "[ ]"} {d.text} — {getDeliverableStatusLabel(d.status)}
            </li>
          ))}
        </ul>
      </section>

      <section className="print-break-inside-avoid space-y-2">
        <h2 className="text-sm font-bold text-[#0F2238]">Prioritised client questions</h2>
        <pre className="text-xs whitespace-pre-wrap font-sans leading-relaxed">
          {formatClientQuestionsMessage(
            result.questions,
            result.originalRequest,
            tone,
            "text"
          )}
        </pre>
      </section>
    </div>
  );
}
