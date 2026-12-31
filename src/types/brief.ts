export type ReviewStatus = "confirmed" | "unclear" | "missing";

export type ProvenanceType =
  | "original_request"
  | "client_clarification"
  | "user_edited"
  | "none";

export type BriefCategory =
  | "deliverables"
  | "features"
  | "audience"
  | "design"
  | "budget"
  | "timeline"
  | "ownership"
  | "acceptance"
  | "responsibilities"
  | "constraints"
  | "dependencies"
  | "other";

export type CoverageDimensionKey =
  | "audience"
  | "deliverables"
  | "features"
  | "budget"
  | "timeline"
  | "ownership"
  | "acceptance"
  | "responsibilities"
  | "constraints"
  | "dependencies";

export type CoverageGroup = "standard" | "operational";

export interface SourceSpan {
  start: number;
  end: number;
}

export interface ReviewItem {
  id: string;
  category: BriefCategory;
  status: ReviewStatus;
  provenance: ProvenanceType;
  label: string;
  sourcePhrase: string | null;
  exactQuotedText: string | null;
  spans: SourceSpan[];
  clarificationNote: string | null;
  interpretation: string;
  userEdited: boolean;
}

export interface RejectedExtraction {
  id: string;
  category: BriefCategory;
  proposedStatus: "confirmed" | "unclear";
  label: string;
  attemptedQuote: string;
  interpretation: string;
  reason: string;
}

export interface VagueTermFlag {
  id: string;
  term: string;
  exactQuotedText: string;
  spans: SourceSpan[];
  reason: string;
  suggestedQuestion: string;
}

export interface FieldCoverageCheck {
  key: CoverageDimensionKey;
  label: string;
  group: CoverageGroup;
  status: ReviewStatus;
  note: string;
  sourcePhrase: string | null;
  linkedItemIds: string[];
}

export interface DraftBrief {
  projectTitle: string;
  summary: string;
  confirmedDetails: string;
  clientClarifications: string;
  unresolvedDetails: string;
  acceptanceCriteria: string;
  userNotes: string;
  briefUserEdited: boolean;
}

export type DeliverableStatus =
  | "confirmed"
  | "client_confirmed"
  | "user_edited"
  | "tbc";

export interface DeliverableItem {
  id: string;
  text: string;
  status: DeliverableStatus;
  sourcePhrase: string | null;
  clarificationNote: string | null;
  checked: boolean;
  userEdited: boolean;
}

export type QuestionPriority = "blocking" | "high" | "standard";

export interface ClientQuestion {
  id: string;
  text: string;
  priority: QuestionPriority;
  linkedTopic: string;
  included: boolean;
  userEdited: boolean;
}

export interface AuditStats {
  confirmedCount: number;
  clientClarifiedCount: number;
  unclearCount: number;
  missingCount: number;
  vagueTermCount: number;
  rejectedCount: number;
  userEditedCount: number;
}

export interface BriefAnalysisResult {
  originalRequest: string;
  sourceMode: "live" | "pdf-reference";
  analyzedAt: string;
  modelName: string;
  items: ReviewItem[];
  rejectedExtractions: RejectedExtraction[];
  vagueTerms: VagueTermFlag[];
  fieldChecks: FieldCoverageCheck[];
  draftBrief: DraftBrief;
  deliverables: DeliverableItem[];
  questions: ClientQuestion[];
  auditStats: AuditStats;
}
