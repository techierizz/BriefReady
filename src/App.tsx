import { Check, Copy, Download, RotateCcw } from "lucide-react";
import { useCallback, useState } from "react";
import { DeliverablesTab } from "./components/DeliverablesTab.tsx";
import { DraftBriefTab } from "./components/DraftBriefTab.tsx";
import { EvidenceReviewTab } from "./components/EvidenceReviewTab.tsx";
import { HowItWorksView } from "./components/HowItWorksView.tsx";
import { PrintBriefDocument } from "./components/PrintBriefDocument.tsx";
import type { ProvenanceDecision } from "./components/ProvenanceModal.tsx";
import { QuestionsTab } from "./components/QuestionsTab.tsx";
import { SourceViewer } from "./components/SourceViewer.tsx";
import { buildPdfWorkedExample, SAMPLE_REQUESTS } from "./data/samples.ts";
import {
  buildFieldCoverageChecks,
  computeAuditStats,
  synthesizeDraftBriefFromState,
  verifyQuoteInSource,
} from "./lib/evidence.ts";
import {
  type CopyFormat,
  formatFullBriefPack,
  type QuestionTone,
} from "./lib/export.ts";
import { downloadBriefPdf } from "./lib/pdf.ts";
import type {
  BriefAnalysisResult,
  BriefCategory,
  DraftBrief,
  QuestionPriority,
  ReviewItem,
} from "./types/brief.ts";

type AppView = "workbench" | "how-it-works";
type WorkspaceTab = "review" | "brief" | "deliverables" | "questions";

const MIN_CHARS = 8;
const MAX_CHARS = 12_000;

const LOADING_STAGES = [
  "Validating request and checking length limits…",
  "Extracting candidate requirements with structured schema…",
  "Running index-mapped evidence verification gate…",
  "Auditing 10 coverage dimensions and vague terms…",
];

function recomputeDerivedState(
  prev: BriefAnalysisResult,
  items: ReviewItem[],
  rejectedExtractions = prev.rejectedExtractions,
  autoSyncBrief = false
): BriefAnalysisResult {
  const fieldChecks = buildFieldCoverageChecks(items);
  const auditStats = computeAuditStats(
    items,
    fieldChecks,
    prev.vagueTerms,
    rejectedExtractions.length
  );
  const draftBrief = autoSyncBrief
    ? synthesizeDraftBriefFromState(prev.draftBrief, items, fieldChecks)
    : prev.draftBrief;

  return {
    ...prev,
    items,
    rejectedExtractions,
    fieldChecks,
    draftBrief,
    auditStats,
  };
}

export default function App() {
  const [view, setView] = useState<AppView>("workbench");
  const [requestInput, setRequestInput] = useState("");
  const [result, setResult] = useState<BriefAnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("review");
  const [activeTargetId, setActiveTargetId] = useState<string | null>(null);
  const [questionTone, setQuestionTone] = useState<QuestionTone>("neutral");

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [loadingStageIdx, setLoadingStageIdx] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedPack, setCopiedPack] = useState<CopyFormat | null>(null);

  const handleNewReview = useCallback(() => {
    setResult(null);
    setRequestInput("");
    setErrorMessage(null);
    setActiveTargetId(null);
    setActiveTab("review");
    setView("workbench");
  }, []);

  const handleSelectTarget = useCallback(
    (targetId: string) => {
      setActiveTargetId(targetId);
      if (activeTab !== "review") {
        setActiveTab("review");
      }
      window.setTimeout(() => {
        const el = document.getElementById(`review-item-${targetId}`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 40);
    },
    [activeTab]
  );

  const handleAnalyze = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = requestInput.trim();
    if (cleaned.length < MIN_CHARS) {
      setErrorMessage(
        `Please paste at least ${MIN_CHARS} characters describing the project request.`
      );
      return;
    }
    if (cleaned.length > MAX_CHARS) {
      setErrorMessage(
        `Please shorten the pasted request to under ${MAX_CHARS.toLocaleString()} characters.`
      );
      return;
    }

    setErrorMessage(null);
    setIsAnalyzing(true);
    setLoadingStageIdx(0);

    const stageTimer = window.setInterval(() => {
      setLoadingStageIdx((prev) =>
        prev < LOADING_STAGES.length - 1 ? prev + 1 : prev
      );
    }, 1100);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestText: cleaned }),
      });

      const payload = (await response.json().catch(() => null)) as
        | BriefAnalysisResult
        | { error?: string }
        | null;

      if (!response.ok) {
        const msg =
          payload && "error" in payload && payload.error
            ? payload.error
            : `Analysis request failed (HTTP ${response.status}). Please try again.`;
        setErrorMessage(msg);
        return;
      }

      if (!payload || !("originalRequest" in payload)) {
        setErrorMessage("Received an unexpected response from the server. Please retry.");
        return;
      }

      setResult(payload);
      setActiveTab("review");
      setActiveTargetId(null);
      setView("workbench");
    } catch {
      setErrorMessage(
        "Could not reach the BriefReady server. Check your connection and try again."
      );
    } finally {
      window.clearInterval(stageTimer);
      setIsAnalyzing(false);
    }
  };

  const handleLoadPdfReference = () => {
    const sample = buildPdfWorkedExample();
    setRequestInput(sample.originalRequest);
    setResult(sample);
    setErrorMessage(null);
    setActiveTab("review");
    setActiveTargetId(null);
    setView("workbench");
  };

  const handleCopyFullPack = async (format: CopyFormat) => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(
        formatFullBriefPack(result, questionTone, format)
      );
      setCopiedPack(format);
      window.setTimeout(() => setCopiedPack(null), 2200);
    } catch {
      // Clipboard API unavailable
    }
  };

  // Review item handlers
  const handleEditItem = (itemId: string, label: string, interpretation: string) => {
    setResult((prev) => {
      if (!prev) return prev;
      const items = prev.items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              label,
              interpretation,
              userEdited: true,
              provenance:
                item.status === "confirmed" && !item.exactQuotedText && item.provenance !== "client_clarification"
                  ? ("user_edited" as const)
                  : item.provenance,
            }
          : item
      );
      return recomputeDerivedState(prev, items);
    });
  };

  const handlePromoteItem = (itemId: string, decision: ProvenanceDecision) => {
    setResult((prev) => {
      if (!prev) return prev;
      const items = prev.items.map((item) => {
        if (item.id !== itemId) return item;
        if (decision.provenance === "original_request" && decision.verifiedQuote) {
          const match = verifyQuoteInSource(prev.originalRequest, decision.verifiedQuote, false);
          if (!match) return item;
          return {
            ...item,
            status: "confirmed" as const,
            provenance: "original_request" as const,
            sourcePhrase: match.exactQuotedText,
            exactQuotedText: match.exactQuotedText,
            spans: match.spans,
            clarificationNote: null,
          };
        }
        return {
          ...item,
          status: "confirmed" as const,
          provenance: "client_clarification" as const,
          clarificationNote: decision.clarificationNote,
          userEdited: true,
        };
      });
      return recomputeDerivedState(prev, items, prev.rejectedExtractions, true);
    });
  };

  const handleChangeItemStatus = (itemId: string, nextStatus: "unclear" | "missing") => {
    setResult((prev) => {
      if (!prev) return prev;
      const items = prev.items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              status: nextStatus,
              clarificationNote: null,
              provenance:
                nextStatus === "missing"
                  ? ("none" as const)
                  : item.exactQuotedText
                    ? ("original_request" as const)
                    : ("user_edited" as const),
              userEdited: true,
            }
          : item
      );
      return recomputeDerivedState(prev, items, prev.rejectedExtractions, true);
    });
  };

  const handleDeleteItem = (itemId: string) => {
    setResult((prev) => {
      if (!prev) return prev;
      const items = prev.items.filter((item) => item.id !== itemId);
      if (activeTargetId === itemId) setActiveTargetId(null);
      return recomputeDerivedState(prev, items, prev.rejectedExtractions, true);
    });
  };

  const handleAddManualItem = (
    category: BriefCategory,
    label: string,
    interpretation: string
  ) => {
    setResult((prev) => {
      if (!prev) return prev;
      const newItem: ReviewItem = {
        id: `manual-${Date.now()}`,
        category,
        status: "unclear",
        provenance: "user_edited",
        label,
        sourcePhrase: null,
        exactQuotedText: null,
        spans: [],
        clarificationNote: null,
        interpretation,
        userEdited: true,
      };
      return recomputeDerivedState(prev, [...prev.items, newItem]);
    });
  };

  const handleDiscardRejected = (rejectedId: string) => {
    setResult((prev) => {
      if (!prev) return prev;
      const rejected = prev.rejectedExtractions.filter((r) => r.id !== rejectedId);
      return recomputeDerivedState(prev, prev.items, rejected);
    });
  };

  const handleRescueRejected = (rejectedId: string, decision: ProvenanceDecision) => {
    setResult((prev) => {
      if (!prev) return prev;
      const target = prev.rejectedExtractions.find((r) => r.id === rejectedId);
      if (!target) return prev;

      let rescued: ReviewItem;
      if (decision.provenance === "original_request" && decision.verifiedQuote) {
        const match = verifyQuoteInSource(prev.originalRequest, decision.verifiedQuote, false);
        if (!match) return prev;
        rescued = {
          id: `rescued-${Date.now()}`,
          category: target.category,
          status: target.proposedStatus,
          provenance: "original_request",
          label: target.label,
          sourcePhrase: match.exactQuotedText,
          exactQuotedText: match.exactQuotedText,
          spans: match.spans,
          clarificationNote: null,
          interpretation: target.interpretation,
          userEdited: true,
        };
      } else {
        rescued = {
          id: `rescued-${Date.now()}`,
          category: target.category,
          status: "confirmed",
          provenance: "client_clarification",
          label: target.label,
          sourcePhrase: null,
          exactQuotedText: null,
          spans: [],
          clarificationNote: decision.clarificationNote,
          interpretation: target.interpretation,
          userEdited: true,
        };
      }

      const rejected = prev.rejectedExtractions.filter((r) => r.id !== rejectedId);
      return recomputeDerivedState(prev, [...prev.items, rescued], rejected, true);
    });
  };

  // Draft brief handlers
  const handleUpdateDraftBrief = (patch: Partial<DraftBrief>) => {
    setResult((prev) =>
      prev ? { ...prev, draftBrief: { ...prev.draftBrief, ...patch } } : prev
    );
  };

  const handleSyncFromReview = () => {
    setResult((prev) => {
      if (!prev) return prev;
      const synced = synthesizeDraftBriefFromState(null, prev.items, prev.fieldChecks);
      synced.projectTitle = prev.draftBrief.projectTitle;
      synced.userNotes = prev.draftBrief.userNotes;
      return { ...prev, draftBrief: synced };
    });
  };

  // Deliverables handlers
  const handleToggleDeliverable = (id: string) => {
    setResult((prev) =>
      prev
        ? {
            ...prev,
            deliverables: prev.deliverables.map((d) =>
              d.id === id ? { ...d, checked: !d.checked } : d
            ),
          }
        : prev
    );
  };

  const handleEditDeliverable = (id: string, text: string) => {
    setResult((prev) =>
      prev
        ? {
            ...prev,
            deliverables: prev.deliverables.map((d) =>
              d.id === id
                ? {
                    ...d,
                    text,
                    status:
                      d.status === "client_confirmed" ? "client_confirmed" : "user_edited",
                    userEdited: true,
                  }
                : d
            ),
          }
        : prev
    );
  };

  const handlePromoteDeliverable = (id: string, decision: ProvenanceDecision) => {
    setResult((prev) =>
      prev
        ? {
            ...prev,
            deliverables: prev.deliverables.map((d) => {
              if (d.id !== id) return d;
              if (decision.provenance === "original_request" && decision.verifiedQuote) {
                return {
                  ...d,
                  status: "confirmed",
                  sourcePhrase: decision.verifiedQuote,
                  clarificationNote: null,
                };
              }
              return {
                ...d,
                status: "client_confirmed",
                clarificationNote: decision.clarificationNote,
                userEdited: true,
              };
            }),
          }
        : prev
    );
  };

  const handleMarkDeliverableTbc = (id: string) => {
    setResult((prev) =>
      prev
        ? {
            ...prev,
            deliverables: prev.deliverables.map((d) =>
              d.id === id ? { ...d, status: "tbc", clarificationNote: null, userEdited: true } : d
            ),
          }
        : prev
    );
  };

  const handleDeleteDeliverable = (id: string) => {
    setResult((prev) =>
      prev ? { ...prev, deliverables: prev.deliverables.filter((d) => d.id !== id) } : prev
    );
  };

  const handleAddDeliverable = (text: string) => {
    setResult((prev) =>
      prev
        ? {
            ...prev,
            deliverables: [
              ...prev.deliverables,
              {
                id: `del-user-${Date.now()}`,
                text,
                status: "user_edited",
                sourcePhrase: null,
                clarificationNote: null,
                checked: false,
                userEdited: true,
              },
            ],
          }
        : prev
    );
  };

  // Question handlers
  const handleToggleQuestion = (id: string) => {
    setResult((prev) =>
      prev
        ? {
            ...prev,
            questions: prev.questions.map((q) =>
              q.id === id ? { ...q, included: !q.included } : q
            ),
          }
        : prev
    );
  };

  const handleEditQuestion = (id: string, text: string) => {
    setResult((prev) =>
      prev
        ? {
            ...prev,
            questions: prev.questions.map((q) =>
              q.id === id ? { ...q, text, userEdited: true } : q
            ),
          }
        : prev
    );
  };

  const handleMoveQuestion = (id: string, direction: "up" | "down") => {
    setResult((prev) => {
      if (!prev) return prev;
      const idx = prev.questions.findIndex((q) => q.id === id);
      if (idx === -1) return prev;
      const swapIdx = direction === "up" ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= prev.questions.length) return prev;
      const next = [...prev.questions];
      [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
      return { ...prev, questions: next };
    });
  };

  const handleDeleteQuestion = (id: string) => {
    setResult((prev) =>
      prev ? { ...prev, questions: prev.questions.filter((q) => q.id !== id) } : prev
    );
  };

  const handleAddQuestion = (
    text: string,
    priority: QuestionPriority,
    linkedTopic: string
  ) => {
    setResult((prev) =>
      prev
        ? {
            ...prev,
            questions: [
              ...prev.questions,
              {
                id: `q-user-${Date.now()}`,
                text,
                priority,
                linkedTopic,
                included: true,
                userEdited: true,
              },
            ],
          }
        : prev
    );
  };

  const trimmedLen = requestInput.trim().length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F2238]">
      {/* Exact 3-Zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setView("workbench")}
            className="text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="text-[#0F2238]">BRIEF</span>
            <span className="text-[#0D6E61]">READY</span>
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setView("workbench")}
              className={`py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 ${
                view === "workbench"
                  ? "text-[#0F2238] border-[#0D6E61]"
                  : "text-slate-600 border-transparent hover:text-[#0F2238]"
              }`}
            >
              Workbench
            </button>
            <button
              type="button"
              onClick={() => setView("how-it-works")}
              className={`py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 ${
                view === "how-it-works"
                  ? "text-[#0F2238] border-[#0D6E61]"
                  : "text-slate-600 border-transparent hover:text-[#0F2238]"
              }`}
            >
              How it works
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleNewReview}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F2238] hover:bg-[#17314E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New review
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 no-print">
        {view === "how-it-works" ? (
          <HowItWorksView onOpenWorkbench={() => setView("workbench")} />
        ) : !result ? (
          /* Entry State — Direct Paste-In Review Workbench */
          <main className="max-w-4xl mx-auto px-6 py-12 sm:py-16">
            <div className="max-w-2xl mb-8">
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#0F2238] leading-[1.1]">
                From vague requests to shared understanding
              </h1>
              <p className="mt-4 text-base text-slate-600 leading-relaxed">
                Paste an informal client email, chat, or message. BriefReady separates
                verified requirements from ambiguous wording and missing decisions—before you
                quote, commit, or start work.
              </p>
            </div>

            <form
              onSubmit={handleAnalyze}
              className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <label
                  htmlFor="client-request-input"
                  className="text-sm font-semibold text-[#0F2238]"
                >
                  Paste client project request
                </label>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {trimmedLen.toLocaleString()} / {MAX_CHARS.toLocaleString()} chars
                </span>
              </div>

              <textarea
                id="client-request-input"
                rows={7}
                value={requestInput}
                onChange={(e) => {
                  setRequestInput(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="Paste the client's exact email, Slack note, or message here. Example: Build a modern website quickly."
                className="w-full rounded-lg border border-slate-300 bg-[#F8FAFC] focus:bg-white px-4 py-3 text-[15px] leading-relaxed text-[#0F2238] placeholder:text-slate-400 focus:border-[#0D6E61] transition-colors"
              />

              {/* Sample loaders */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-500 mr-1">Try a sample:</span>
                {SAMPLE_REQUESTS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => {
                      setRequestInput(sample.text);
                      setErrorMessage(null);
                    }}
                    className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-[#F8FAFC] hover:border-[#0D6E61] hover:text-[#0D6E61] text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>

              {/* Sensitive-data reminder */}
              <p className="text-xs text-slate-600 bg-[#F8FAFC] border border-slate-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
                Before analyzing, remove passwords, payment details, personal identifiers, or
                confidential material not needed for scoping. Live requests are processed
                server-side by the Gemini API with{" "}
                <code className="font-mono text-[11px] bg-white px-1 py-0.5 border border-slate-200 rounded">
                  store: false
                </code>{" "}
                (subject to the provider’s retention terms). No account or database is used.
              </p>

              {errorMessage && (
                <div
                  role="alert"
                  className="text-sm text-[#9F1239] bg-[#FFF1F2] border border-[#FECDD3] rounded-lg px-4 py-3 leading-relaxed"
                >
                  {errorMessage}
                </div>
              )}

              {isAnalyzing && (
                <div
                  aria-live="polite"
                  className="text-sm text-[#0D6E61] bg-[#EDF7F5] border border-[#D5ECE7] rounded-lg px-4 py-3"
                >
                  {LOADING_STAGES[loadingStageIdx]}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleLoadPdfReference}
                  disabled={isAnalyzing}
                  className="text-xs font-medium text-slate-600 hover:text-[#0F2238] underline underline-offset-4 cursor-pointer disabled:opacity-50"
                >
                  Preview static PDF worked example (Section 4.1)
                </button>

                <div className="flex items-center gap-3">
                  {requestInput.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRequestInput("");
                        setErrorMessage(null);
                      }}
                      disabled={isAnalyzing}
                      className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-[#0F2238] cursor-pointer disabled:opacity-50"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={isAnalyzing || trimmedLen < MIN_CHARS}
                    className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0D6E61] hover:bg-[#0A584D] disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {isAnalyzing ? "Analyzing request…" : "Analyze request"}
                  </button>
                </div>
              </div>
            </form>

            {/* Quiet evidence summary row */}
            <div className="mt-10 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs text-slate-600 leading-relaxed">
              <div>
                <h2 className="font-semibold text-[#0F2238] mb-1">Exact quote gate</h2>
                Every Confirmed and Unclear finding must match verbatim in the pasted text;
                unverified quotes are quarantined instead of displayed.
              </div>
              <div>
                <h2 className="font-semibold text-[#0F2238] mb-1">Ambiguous vs. missing</h2>
                Words like “modern” and “quickly” are flagged Unclear, while absent fields
                remain Missing (“To be confirmed”).
              </div>
              <div>
                <h2 className="font-semibold text-[#0F2238] mb-1">Protected human edits</h2>
                Follow-up answers are labeled “Confirmed by client clarification” and manual
                edits without quotes are labeled “User-edited”.
              </div>
            </div>
          </main>
        ) : (
          /* Reviewed State — Balanced Side-by-Side Workbench */
          <main className="max-w-7xl mx-auto px-6 py-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
              <div>
                <h1 className="text-2xl font-bold text-[#0F2238] tracking-tight">
                  {result.draftBrief.projectTitle}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
                  <span className="font-semibold text-[#0D6E61]">
                    {result.auditStats.confirmedCount} Confirmed
                  </span>
                  {result.auditStats.clientClarifiedCount > 0 && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-semibold text-[#0E7490]">
                        {result.auditStats.clientClarifiedCount} Client clarified
                      </span>
                    </>
                  )}
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="font-semibold text-[#B45309]">
                    {result.auditStats.unclearCount} Unclear
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="font-semibold text-[#9F1239]">
                    {result.auditStats.missingCount} Missing
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-slate-600">
                    {result.auditStats.vagueTermCount} vague terms
                  </span>
                  {result.auditStats.rejectedCount > 0 && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-semibold text-[#9F1239]">
                        {result.auditStats.rejectedCount} rejected by gate
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyFullPack("text")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F2238] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  {copiedPack === "text" ? (
                    <Check className="w-3.5 h-3.5 text-[#0D6E61]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedPack === "text" ? "Copied pack" : "Copy full pack"}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyFullPack("markdown")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F2238] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  {copiedPack === "markdown" ? (
                    <Check className="w-3.5 h-3.5 text-[#0D6E61]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedPack === "markdown" ? "Copied MD" : "Copy Markdown"}
                </button>
                <button
                  type="button"
                  onClick={() => downloadBriefPdf(result, questionTone)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#0F2238] hover:bg-[#17314E] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download brief PDF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(300px,38%)_minmax(0,1fr)] gap-6 items-start">
              <SourceViewer
                originalRequest={result.originalRequest}
                sourceMode={result.sourceMode}
                analyzedAt={result.analyzedAt}
                items={result.items}
                vagueTerms={result.vagueTerms}
                activeTargetId={activeTargetId}
                onSelectTarget={handleSelectTarget}
              />

              <section className="min-w-0 space-y-6">
                {/* Workspace Tabs */}
                <div
                  role="tablist"
                  aria-label="Review sections"
                  className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl w-full sm:w-fit"
                >
                  {(
                    [
                      { id: "review", label: "Evidence review" },
                      { id: "brief", label: "Draft brief" },
                      { id: "deliverables", label: "Deliverables" },
                      { id: "questions", label: "Client questions" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={activeTab === tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        activeTab === tab.id
                          ? "bg-white text-[#0F2238] shadow-xs"
                          : "text-slate-600 hover:text-[#0F2238]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {activeTab === "review" && (
                  <EvidenceReviewTab
                    originalRequest={result.originalRequest}
                    items={result.items}
                    rejectedExtractions={result.rejectedExtractions}
                    vagueTerms={result.vagueTerms}
                    fieldChecks={result.fieldChecks}
                    activeTargetId={activeTargetId}
                    onSelectTarget={handleSelectTarget}
                    onEditItem={handleEditItem}
                    onPromoteItem={handlePromoteItem}
                    onChangeItemStatus={handleChangeItemStatus}
                    onDeleteItem={handleDeleteItem}
                    onAddManualItem={handleAddManualItem}
                    onDiscardRejected={handleDiscardRejected}
                    onRescueRejected={handleRescueRejected}
                  />
                )}

                {activeTab === "brief" && (
                  <DraftBriefTab
                    result={result}
                    onUpdateDraftBrief={handleUpdateDraftBrief}
                    onSyncFromReview={handleSyncFromReview}
                    onPrint={() => downloadBriefPdf(result, questionTone)}
                  />
                )}

                {activeTab === "deliverables" && (
                  <DeliverablesTab
                    result={result}
                    onToggleChecked={handleToggleDeliverable}
                    onEditText={handleEditDeliverable}
                    onPromote={handlePromoteDeliverable}
                    onMarkTbc={handleMarkDeliverableTbc}
                    onDelete={handleDeleteDeliverable}
                    onAdd={handleAddDeliverable}
                  />
                )}

                {activeTab === "questions" && (
                  <QuestionsTab
                    result={result}
                    tone={questionTone}
                    onChangeTone={setQuestionTone}
                    onToggleInclude={handleToggleQuestion}
                    onEditQuestion={handleEditQuestion}
                    onMoveQuestion={handleMoveQuestion}
                    onDeleteQuestion={handleDeleteQuestion}
                    onAddQuestion={handleAddQuestion}
                  />
                )}
              </section>
            </div>
          </main>
        )}
      </div>

      {/* Print-Only Client Brief Document */}
      {result && <PrintBriefDocument result={result} tone={questionTone} />}

      {/* Quiet Footer */}
      <footer className="no-print border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>BriefReady · Evidence-first project brief review</span>
          <span>Session-only in memory · Review all outputs before sharing</span>
        </div>
      </footer>
    </div>
  );
}
