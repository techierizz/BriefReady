import { getDeliverableStatusLabel, getItemProvenanceLabel } from "./evidence.ts";
import type { BriefAnalysisResult, ClientQuestion } from "../types/brief.ts";

export type CopyFormat = "text" | "markdown";
export type QuestionTone = "concise" | "neutral" | "collaborative";

export function formatClientQuestionsMessage(
  questions: ClientQuestion[],
  originalRequest: string,
  tone: QuestionTone,
  format: CopyFormat
): string {
  const included = questions.filter((q) => q.included);
  const intro =
    tone === "concise"
      ? "Before I confirm scope, timeline, and pricing, please clarify these points:"
      : tone === "collaborative"
        ? "Thanks for sharing this request. To make sure we build the exact outcome you have in mind and avoid surprises, could you confirm a few quick details?"
        : "Thank you for your message. To prepare an accurate scope, estimate, and timeline, please clarify the following items:";

  const quotePreview =
    originalRequest.length > 260
      ? `${originalRequest.slice(0, 260).trim()}...`
      : originalRequest.trim();

  const headerLine =
    format === "markdown"
      ? `> ${quotePreview.replace(/\n+/g, "\n> ")}`
      : `Original request: "${quotePreview}"`;

  const lines = included.map((q, idx) =>
    format === "markdown"
      ? `${idx + 1}. **[${q.priority.toUpperCase()}]** ${q.text}`
      : `${idx + 1}. [${q.priority.toUpperCase()}] ${q.text}`
  );

  if (included.length === 0) {
    return `${intro}\n\n(No questions selected.)`;
  }

  return `${intro}\n\n${headerLine}\n\n${lines.join("\n")}`;
}

export function formatDraftBrief(
  result: BriefAnalysisResult,
  format: CopyFormat
): string {
  const b = result.draftBrief;
  const editedTag = b.briefUserEdited ? " (User-edited)" : "";

  if (format === "markdown") {
    const sections: string[] = [
      `# ${b.projectTitle}${editedTag}`,
      "",
      `> **Original request:** ${result.originalRequest.replace(/\n+/g, "\n> ")}`,
      "",
      "## Summary",
      b.summary,
      "",
      "## Confirmed (Original Request)",
      b.confirmedDetails,
    ];
    if (b.clientClarifications.trim()) {
      sections.push("", "## Confirmed by Client Clarification", b.clientClarifications);
    }
    sections.push(
      "",
      "## Unresolved — To Be Confirmed",
      b.unresolvedDetails,
      "",
      "## Acceptance Criteria",
      b.acceptanceCriteria
    );
    if (b.userNotes.trim()) {
      sections.push("", "## Reviewer Notes (User-edited)", b.userNotes);
    }
    return sections.join("\n");
  }

  const sections: string[] = [
    `${b.projectTitle.toUpperCase()}${editedTag}`,
    `Original request: "${result.originalRequest}"`,
    "",
    "SUMMARY",
    b.summary,
    "",
    "CONFIRMED (ORIGINAL REQUEST)",
    b.confirmedDetails,
  ];
  if (b.clientClarifications.trim()) {
    sections.push("", "CONFIRMED BY CLIENT CLARIFICATION", b.clientClarifications);
  }
  sections.push(
    "",
    "UNRESOLVED — TO BE CONFIRMED",
    b.unresolvedDetails,
    "",
    "ACCEPTANCE CRITERIA",
    b.acceptanceCriteria
  );
  if (b.userNotes.trim()) {
    sections.push("", "REVIEWER NOTES (USER-EDITED)", b.userNotes);
  }
  return sections.join("\n");
}

export function formatDeliverables(
  result: BriefAnalysisResult,
  format: CopyFormat
): string {
  if (format === "markdown") {
    return [
      "## Deliverables Checklist",
      ...result.deliverables.map((d) => {
        const mark = d.checked ? "x" : " ";
        const label = getDeliverableStatusLabel(d.status);
        const quote =
          d.sourcePhrase && d.status === "confirmed" ? ` · Quote: "${d.sourcePhrase}"` : "";
        return `- [${mark}] ${d.text} (${label}${quote})`;
      }),
    ].join("\n");
  }

  return [
    "DELIVERABLES CHECKLIST",
    ...result.deliverables.map((d) => {
      const mark = d.checked ? "[x]" : "[ ]";
      const label = getDeliverableStatusLabel(d.status);
      return `${mark} ${d.text} — ${label}`;
    }),
  ].join("\n");
}

export function formatFullBriefPack(
  result: BriefAnalysisResult,
  tone: QuestionTone,
  format: CopyFormat
): string {
  const modeNote =
    result.sourceMode === "pdf-reference"
      ? "Static reference example (Round 1 PDF Section 4.1)"
      : "Live BriefReady review";

  const reviewLines = result.items.map((item) => {
    const prov = getItemProvenanceLabel(item);
    const ev =
      item.provenance === "client_clarification" && item.clarificationNote
        ? `Clarification: ${item.clarificationNote}`
        : item.exactQuotedText
          ? `Quote: "${item.exactQuotedText}"`
          : "No quote attached";
    return format === "markdown"
      ? `- **${prov}** — ${item.label} (${ev}): ${item.interpretation}`
      : `[${prov}] ${item.label} (${ev}): ${item.interpretation}`;
  });

  const coverageLines = result.fieldChecks.map((f) => {
    const statusLabel =
      f.status === "confirmed"
        ? "Confirmed"
        : f.status === "unclear"
          ? "Unclear"
          : "Missing";
    const groupLabel = f.group === "operational" ? "Operational" : "Brief field";
    return format === "markdown"
      ? `| ${f.label} | ${groupLabel} | ${statusLabel} | ${f.sourcePhrase ? `"${f.sourcePhrase}"` : "Not stated"} | ${f.note} |`
      : `- ${f.label} (${groupLabel}): ${statusLabel} — ${f.note}`;
  });

  const briefText = formatDraftBrief(result, format);
  const delivText = formatDeliverables(result, format);
  const qText = formatClientQuestionsMessage(
    result.questions,
    result.originalRequest,
    tone,
    format
  );

  if (format === "markdown") {
    return [
      briefText,
      "",
      `_${modeNote}_`,
      "",
      "## Evidence Review Items",
      ...(reviewLines.length > 0 ? reviewLines : ["No verified items recorded."]),
      "",
      "## 10-Dimension Coverage Matrix",
      "| Dimension | Group | Status | Evidence | Note |",
      "| :--- | :--- | :--- | :--- | :--- |",
      ...coverageLines,
      "",
      delivText,
      "",
      "## Client Questions",
      qText,
    ].join("\n");
  }

  return [
    briefText,
    `(${modeNote})`,
    "",
    "EVIDENCE REVIEW ITEMS",
    ...(reviewLines.length > 0 ? reviewLines : ["No verified items recorded."]),
    "",
    "10-DIMENSION COVERAGE MATRIX",
    ...coverageLines,
    "",
    delivText,
    "",
    "CLIENT QUESTIONS",
    qText,
  ].join("\n");
}
