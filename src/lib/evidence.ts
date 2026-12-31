import type {
  AuditStats,
  BriefCategory,
  CoverageDimensionKey,
  CoverageGroup,
  DeliverableItem,
  DraftBrief,
  FieldCoverageCheck,
  ReviewItem,
  ReviewStatus,
  SourceSpan,
  VagueTermFlag,
} from "../types/brief.ts";

export interface CoverageDefinition {
  key: CoverageDimensionKey;
  label: string;
  group: CoverageGroup;
  missingNote: string;
}

export const COVERAGE_DEFINITIONS: CoverageDefinition[] = [
  {
    key: "audience",
    label: "Target audience",
    group: "standard",
    missingNote: "Primary users, audience segments, or customer profile not stated.",
  },
  {
    key: "deliverables",
    label: "Deliverables & scope count",
    group: "standard",
    missingNote: "Exact deliverable count, pages, screens, or asset list not stated.",
  },
  {
    key: "features",
    label: "Essential features",
    group: "standard",
    missingNote: "Required functionality or first-version features not stated.",
  },
  {
    key: "budget",
    label: "Budget / commercial range",
    group: "standard",
    missingNote: "Budget cap, range, or pricing model not stated.",
  },
  {
    key: "timeline",
    label: "Timeline & launch date",
    group: "standard",
    missingNote: "Target calendar date, milestone, or deadline not stated.",
  },
  {
    key: "ownership",
    label: "Content, assets & approver",
    group: "standard",
    missingNote: "Who supplies copy/assets and who gives final sign-off is not stated.",
  },
  {
    key: "acceptance",
    label: "Acceptance criteria",
    group: "standard",
    missingNote: "Definition of done, QA standard, or sign-off criteria not stated.",
  },
  {
    key: "responsibilities",
    label: "Responsibilities",
    group: "operational",
    missingNote: "Division of duties between client team and delivery team not stated.",
  },
  {
    key: "constraints",
    label: "Constraints",
    group: "operational",
    missingNote: "Technical, legal, platform, brand, or compliance limits not stated.",
  },
  {
    key: "dependencies",
    label: "Dependencies",
    group: "operational",
    missingNote: "External APIs, third-party accounts, approvals, or inputs required first not stated.",
  },
];

export const CATEGORY_LABELS: Record<BriefCategory, string> = {
  deliverables: "Deliverables & scope",
  features: "Essential features",
  audience: "Target audience",
  design: "Design direction",
  budget: "Budget range",
  timeline: "Timeline & dates",
  ownership: "Content & approver",
  acceptance: "Acceptance criteria",
  responsibilities: "Responsibilities",
  constraints: "Constraints",
  dependencies: "Dependencies",
  other: "Other requirement",
};

interface NormalizedTextMap {
  normalized: string;
  origStart: number[];
  origEnd: number[];
}

function isWhitespaceChar(ch: string): boolean {
  return /\s/.test(ch) || ch === "\u00A0" || ch === "\u200B";
}

function normalizeChar(ch: string): string {
  switch (ch) {
    case "\u2018":
    case "\u2019":
    case "\u2032":
      return "'";
    case "\u201C":
    case "\u201D":
    case "\u2033":
      return '"';
    case "\u2013":
    case "\u2014":
    case "\u2212":
      return "-";
    default:
      return ch.toLowerCase();
  }
}

/**
 * Normalizes raw text while preserving a parallel character-level index map
 * back to exact [start, end] offsets inside the untouched original string.
 */
export function buildNormalizedIndexMap(raw: string): NormalizedTextMap {
  const chars: string[] = [];
  const origStart: number[] = [];
  const origEnd: number[] = [];

  let i = 0;
  let pendingSpaceStart = -1;
  let pendingSpaceEnd = -1;

  while (i < raw.length) {
    const ch = raw[i];
    if (isWhitespaceChar(ch)) {
      if (chars.length > 0) {
        if (pendingSpaceStart === -1) {
          pendingSpaceStart = i;
        }
        pendingSpaceEnd = i + 1;
      }
      i += 1;
      continue;
    }

    if (pendingSpaceStart !== -1) {
      chars.push(" ");
      origStart.push(pendingSpaceStart);
      origEnd.push(pendingSpaceEnd);
      pendingSpaceStart = -1;
      pendingSpaceEnd = -1;
    }

    chars.push(normalizeChar(ch));
    origStart.push(i);
    origEnd.push(i + 1);
    i += 1;
  }

  return {
    normalized: chars.join(""),
    origStart,
    origEnd,
  };
}

function normalizeCandidatePhrase(phrase: string): string {
  const trimmed = phrase.trim().replace(/^[“"'‘]+|[”"'’]+$/g, "").trim();
  const { normalized } = buildNormalizedIndexMap(trimmed);
  return normalized.trim();
}

function isWordChar(ch: string | undefined): boolean {
  if (!ch) return false;
  return /[a-z0-9]/i.test(ch);
}

export interface VerifiedMatch {
  exactQuotedText: string;
  spans: SourceSpan[];
}

/**
 * Verifies that a quoted phrase genuinely appears in `originalRequest`,
 * using the normalized index map to return exact raw [start, end] offsets.
 * Rejects partial matches inside larger words for single-word terms.
 */
export function verifyQuoteInSource(
  originalRequest: string,
  candidatePhrase: string | null | undefined,
  findAll = false
): VerifiedMatch | null {
  if (!candidatePhrase || !originalRequest) return null;

  const needle = normalizeCandidatePhrase(candidatePhrase);
  if (!needle || needle.length < 2) return null;

  const { normalized, origStart, origEnd } = buildNormalizedIndexMap(originalRequest);
  const spans: SourceSpan[] = [];
  let cursor = 0;

  while (cursor <= normalized.length - needle.length) {
    const idx = normalized.indexOf(needle, cursor);
    if (idx === -1) break;

    const endIdx = idx + needle.length - 1;
    const beforeChar = idx > 0 ? normalized[idx - 1] : undefined;
    const afterChar = endIdx + 1 < normalized.length ? normalized[endIdx + 1] : undefined;

    const startsWithWord = isWordChar(needle[0]);
    const endsWithWord = isWordChar(needle[needle.length - 1]);
    const singleToken = !needle.includes(" ");

    const validLeft = !startsWithWord || !singleToken || !isWordChar(beforeChar);
    const validRight = !endsWithWord || !singleToken || !isWordChar(afterChar);

    if (validLeft && validRight) {
      const start = origStart[idx];
      const end = origEnd[endIdx];
      spans.push({ start, end });
      if (!findAll) break;
      cursor = endIdx + 1;
    } else {
      cursor = idx + 1;
    }
  }

  if (spans.length === 0) return null;

  return {
    exactQuotedText: originalRequest.slice(spans[0].start, spans[0].end),
    spans,
  };
}

interface VaguePattern {
  phrase: string;
  reason: string;
  question: string;
}

const VAGUE_PATTERNS: VaguePattern[] = [
  {
    phrase: "modern",
    reason: "Subjective visual descriptor with no reference style, brand system, or layout standard.",
    question: "What does “modern” mean for you—could you share 2–3 reference examples or brand guidelines?",
  },
  {
    phrase: "clean",
    reason: "Open to very different interpretations of density, typography, and visual restraint.",
    question: "Can you share examples of what feels “clean” versus too sparse or cluttered?",
  },
  {
    phrase: "simple",
    reason: "Does not specify which features, pages, or user flows are in or out of scope.",
    question: "Which exact features or pages belong in the “simple” first version, and what can wait?",
  },
  {
    phrase: "user-friendly",
    reason: "Broad usability goal without naming the target users, key tasks, or accessibility bar.",
    question: "Who are the primary users, and which core tasks must feel effortless on day one?",
  },
  {
    phrase: "intuitive",
    reason: "Subjective usability claim that cannot be tested without defined user journeys.",
    question: "Which user journeys will you test to decide if the experience feels intuitive?",
  },
  {
    phrase: "professional",
    reason: "Tone and visual maturity vary widely by industry and audience.",
    question: "Are there brand assets, tone-of-voice rules, or competitor benchmarks we should follow?",
  },
  {
    phrase: "quickly",
    reason: "Relative timing word with no calendar date, milestone, or launch window.",
    question: "What exact calendar date or milestone window should we plan around?",
  },
  {
    phrase: "asap",
    reason: "Urgency signal without a concrete deadline or priority order.",
    question: "What is the hard deadline, and which deliverables can move to a later phase if needed?",
  },
  {
    phrase: "soon",
    reason: "Unbounded timeframe that leaves delivery schedule undefined.",
    question: "Which specific week or date do you need the first review and final launch?",
  },
  {
    phrase: "fast",
    reason: "Could mean delivery speed or runtime performance (page load / response time).",
    question: "Does “fast” refer to the delivery timeline, performance targets, or both?",
  },
  {
    phrase: "lightweight",
    reason: "Does not clarify scope limits, bundle targets, or technical constraints.",
    question: "Are there specific performance targets or features we should exclude to keep it lightweight?",
  },
  {
    phrase: "affordable",
    reason: "Subjective cost expectation with no numerical range or currency.",
    question: "What budget range and currency should guide the scope proposal?",
  },
  {
    phrase: "reasonable budget",
    reason: "No numerical budget cap or payment structure is specified.",
    question: "What exact budget ceiling or range are you working within?",
  },
  {
    phrase: "scalable",
    reason: "Undefined traffic, user count, or future feature expectations.",
    question: "What expected usage volume or upcoming growth should the first version plan for?",
  },
  {
    phrase: "nice",
    reason: "Vague aesthetic preference lacking concrete direction.",
    question: "What specific visual qualities or reference examples match what you have in mind?",
  },
  {
    phrase: "easy to use",
    reason: "No specific audience skill level, workflow, or testing criteria provided.",
    question: "Who will use this regularly, and what actions should require minimal effort?",
  },
  {
    phrase: "etc.",
    reason: "Open-ended list marker that hides unstated deliverables or features.",
    question: "Could you list the exact remaining items covered by “etc.” so we can scope them accurately?",
  },
  {
    phrase: "similar to",
    reason: "References another product without stating which exact behaviors are required.",
    question: "Which specific parts of the referenced product do you want to match, and what should differ?",
  },
  {
    phrase: "mobile-friendly",
    reason: "Does not clarify responsive breakpoints, supported devices, or native vs. web scope.",
    question: "Which mobile screen sizes or browsers must be supported, and is a responsive web app sufficient?",
  },
  {
    phrase: "best-in-class",
    reason: "Aspirational wording with no measurable benchmark or acceptance test.",
    question: "What concrete outcomes or benchmarks define success for this project?",
  },
  {
    phrase: "high quality",
    reason: "Broad expectation lacking review criteria, QA scope, or acceptance checks.",
    question: "How will quality be evaluated during review and final sign-off?",
  },
  {
    phrase: "soon as possible",
    reason: "Urgency phrase without a specific launch or milestone date.",
    question: "What exact target date determines whether delivery is on time?",
  },
  {
    phrase: "basic",
    reason: "Relative scope word that varies significantly across stakeholders.",
    question: "Which exact screens, sections, or workflows must be included in the basic version?",
  },
  {
    phrase: "a few",
    reason: "Imprecise quantity that affects effort and cost estimates.",
    question: "What exact count should we budget and plan for?",
  },
];

/**
 * Returns the matching vague-term pattern when an extracted quote consists
 * purely of a known subjective, relative, or incomplete term (e.g., "modern",
 * "simple", "mobile-friendly", "quickly").
 */
export function matchPureVaguePhrase(
  phrase: string | null | undefined
): VaguePattern | null {
  if (!phrase) return null;
  const cleaned = normalizeCandidatePhrase(phrase).replace(/[.,;:!?]+$/g, "").trim();
  if (!cleaned) return null;
  for (const pattern of VAGUE_PATTERNS) {
    const normalizedPattern = normalizeCandidatePhrase(pattern.phrase)
      .replace(/[.,;:!?]+$/g, "")
      .trim();
    if (cleaned === normalizedPattern) {
      return pattern;
    }
  }
  return null;
}

/**
 * Deterministic scanner that catches subjective/relative terms directly from
 * the untouched original request text with exact index-mapped character spans.
 */
export function scanVagueTerms(originalRequest: string): VagueTermFlag[] {
  const results: VagueTermFlag[] = [];
  const seenRanges = new Set<string>();

  for (const pattern of VAGUE_PATTERNS) {
    const match = verifyQuoteInSource(originalRequest, pattern.phrase, true);
    if (!match) continue;

    const uniqueSpans = match.spans.filter((span) => {
      const key = `${span.start}:${span.end}`;
      if (seenRanges.has(key)) return false;
      seenRanges.add(key);
      return true;
    });

    if (uniqueSpans.length === 0) continue;

    results.push({
      id: `vague-${pattern.phrase.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`,
      term: pattern.phrase,
      exactQuotedText: originalRequest.slice(uniqueSpans[0].start, uniqueSpans[0].end),
      spans: uniqueSpans,
      reason: pattern.reason,
      suggestedQuestion: pattern.question,
    });
  }

  return results;
}

/**
 * Builds the 10-dimension coverage audit strictly following the 3-status rule:
 * - confirmed: explicitly stated & verified (or client clarification)
 * - unclear: mentioned in request with verified quote, but ambiguous/incomplete
 * - missing: not mentioned at all in the original request
 */
export function buildFieldCoverageChecks(
  items: ReviewItem[],
  modelMissingNotes?: Partial<Record<CoverageDimensionKey, string>>
): FieldCoverageCheck[] {
  return COVERAGE_DEFINITIONS.map((def) => {
    const linked = items.filter((item) => item.category === def.key);
    const confirmedItems = linked.filter((i) => i.status === "confirmed");
    const unclearItems = linked.filter((i) => i.status === "unclear");

    if (confirmedItems.length > 0 && unclearItems.length === 0) {
      const first = confirmedItems[0];
      return {
        key: def.key,
        label: def.label,
        group: def.group,
        status: "confirmed" as ReviewStatus,
        note: first.interpretation,
        sourcePhrase:
          first.exactQuotedText ??
          (first.provenance === "client_clarification"
            ? first.clarificationNote
            : null),
        linkedItemIds: confirmedItems.map((i) => i.id),
      };
    }

    if (unclearItems.length > 0) {
      const first = unclearItems[0];
      return {
        key: def.key,
        label: def.label,
        group: def.group,
        status: "unclear" as ReviewStatus,
        note:
          confirmedItems.length > 0
            ? `Partially confirmed, with unresolved wording: ${first.interpretation}`
            : first.interpretation,
        sourcePhrase: first.exactQuotedText,
        linkedItemIds: [...confirmedItems, ...unclearItems].map((i) => i.id),
      };
    }

    if (confirmedItems.length > 0) {
      const first = confirmedItems[0];
      return {
        key: def.key,
        label: def.label,
        group: def.group,
        status: "confirmed" as ReviewStatus,
        note: first.interpretation,
        sourcePhrase: first.exactQuotedText,
        linkedItemIds: confirmedItems.map((i) => i.id),
      };
    }

    const customNote = modelMissingNotes?.[def.key]?.trim();
    return {
      key: def.key,
      label: def.label,
      group: def.group,
      status: "missing" as ReviewStatus,
      note: customNote || def.missingNote,
      sourcePhrase: null,
      linkedItemIds: linked.filter((i) => i.status === "missing").map((i) => i.id),
    };
  });
}

export function computeAuditStats(
  items: ReviewItem[],
  fieldChecks: FieldCoverageCheck[],
  vagueTerms: VagueTermFlag[],
  rejectedCount: number
): AuditStats {
  const confirmedOrig = items.filter(
    (i) => i.status === "confirmed" && i.provenance === "original_request"
  ).length;
  const clientClarified = items.filter(
    (i) => i.status === "confirmed" && i.provenance === "client_clarification"
  ).length;
  const unclearCount = items.filter((i) => i.status === "unclear").length;
  const missingCount = fieldChecks.filter((f) => f.status === "missing").length;
  const userEditedCount = items.filter(
    (i) => i.userEdited || i.provenance === "user_edited"
  ).length;

  return {
    confirmedCount: confirmedOrig,
    clientClarifiedCount: clientClarified,
    unclearCount,
    missingCount,
    vagueTermCount: vagueTerms.length,
    rejectedCount,
    userEditedCount,
  };
}

export function synthesizeDraftBriefFromState(
  existing: DraftBrief | null,
  items: ReviewItem[],
  fieldChecks: FieldCoverageCheck[]
): DraftBrief {
  const origConfirmed = items.filter(
    (i) => i.status === "confirmed" && i.provenance === "original_request"
  );
  const clientClarified = items.filter(
    (i) => i.status === "confirmed" && i.provenance === "client_clarification"
  );
  const unclearItems = items.filter((i) => i.status === "unclear");
  const missingChecks = fieldChecks.filter((f) => f.status === "missing");

  const deliverableTitle =
    origConfirmed.find((i) => i.category === "deliverables")?.label ||
    existing?.projectTitle ||
    "Project Brief Draft";

  const confirmedDetails =
    origConfirmed.length > 0
      ? origConfirmed
          .map((i) => {
            const quote = i.exactQuotedText ? ` ("${i.exactQuotedText}")` : "";
            return `• ${i.label}${quote}: ${i.interpretation}`;
          })
          .join("\n")
      : "No requirements were explicitly confirmed with exact supporting wording in the original request.";

  const clientClarifications =
    clientClarified.length > 0
      ? clientClarified
          .map((i) => `• ${i.label} — ${i.clarificationNote || i.interpretation}`)
          .join("\n")
      : "";

  const unresolvedLines: string[] = [];
  for (const u of unclearItems) {
    const quote = u.exactQuotedText ? ` ("${u.exactQuotedText}")` : "";
    unresolvedLines.push(`• ${u.label}${quote} — To be confirmed: ${u.interpretation}`);
  }
  for (const m of missingChecks) {
    unresolvedLines.push(`• ${m.label} — To be confirmed: ${m.note}`);
  }

  const acceptanceConfirmed = origConfirmed.find((i) => i.category === "acceptance");
  const acceptanceClarified = clientClarified.find((i) => i.category === "acceptance");

  const acceptanceCriteria = acceptanceConfirmed
    ? `${acceptanceConfirmed.interpretation}${
        acceptanceConfirmed.exactQuotedText
          ? ` ("${acceptanceConfirmed.exactQuotedText}")`
          : ""
      }`
    : acceptanceClarified
      ? `Confirmed by client clarification: ${
          acceptanceClarified.clarificationNote || acceptanceClarified.interpretation
        }`
      : "To be confirmed before work begins.";

  const summary =
    existing && existing.briefUserEdited
      ? existing.summary
      : origConfirmed.length > 0
        ? `Requested work based on verified wording: ${origConfirmed
            .map((i) => i.label.toLowerCase())
            .join(", ")}. Detailed scope, constraints, and unresolved fields remain To be confirmed before quoting or starting.`
        : "Incoming request requires clarification before scope, estimate, or delivery commitments can be confirmed.";

  return {
    projectTitle: existing?.briefUserEdited ? existing.projectTitle : deliverableTitle,
    summary,
    confirmedDetails,
    clientClarifications,
    unresolvedDetails:
      unresolvedLines.length > 0
        ? unresolvedLines.join("\n")
        : "All tracked brief fields are addressed.",
    acceptanceCriteria,
    userNotes: existing?.userNotes ?? "",
    briefUserEdited: false,
  };
}

export function getDeliverableStatusLabel(status: DeliverableItem["status"]): string {
  switch (status) {
    case "confirmed":
      return "Confirmed";
    case "client_confirmed":
      return "Confirmed by client clarification";
    case "user_edited":
      return "User-edited";
    case "tbc":
      return "To be confirmed";
  }
}

export function getItemProvenanceLabel(item: ReviewItem): string {
  if (item.status === "confirmed") {
    if (item.provenance === "client_clarification") {
      return "Confirmed by client clarification";
    }
    if (item.provenance === "user_edited") {
      return "User-edited";
    }
    return "Confirmed";
  }
  if (item.status === "unclear") {
    return item.userEdited ? "Unclear · User-edited" : "Unclear";
  }
  return item.userEdited ? "Missing · User-edited" : "Missing";
}
