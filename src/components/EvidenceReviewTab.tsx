import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { CATEGORY_LABELS, getItemProvenanceLabel } from "../lib/evidence.ts";
import type {
  BriefCategory,
  FieldCoverageCheck,
  RejectedExtraction,
  ReviewItem,
  ReviewStatus,
  VagueTermFlag,
} from "../types/brief.ts";
import { type ProvenanceDecision, ProvenanceModal } from "./ProvenanceModal.tsx";

type FilterStatus = "all" | "confirmed" | "unclear" | "missing";

interface EvidenceReviewTabProps {
  originalRequest: string;
  items: ReviewItem[];
  rejectedExtractions: RejectedExtraction[];
  vagueTerms: VagueTermFlag[];
  fieldChecks: FieldCoverageCheck[];
  activeTargetId: string | null;
  onSelectTarget: (id: string) => void;
  onEditItem: (itemId: string, label: string, interpretation: string) => void;
  onPromoteItem: (itemId: string, decision: ProvenanceDecision) => void;
  onChangeItemStatus: (itemId: string, nextStatus: "unclear" | "missing") => void;
  onDeleteItem: (itemId: string) => void;
  onAddManualItem: (category: BriefCategory, label: string, interpretation: string) => void;
  onDiscardRejected: (rejectedId: string) => void;
  onRescueRejected: (rejectedId: string, decision: ProvenanceDecision) => void;
}

export function EvidenceReviewTab({
  originalRequest,
  items,
  rejectedExtractions,
  vagueTerms,
  fieldChecks,
  activeTargetId,
  onSelectTarget,
  onEditItem,
  onPromoteItem,
  onChangeItemStatus,
  onDeleteItem,
  onAddManualItem,
  onDiscardRejected,
  onRescueRejected,
}: EvidenceReviewTabProps) {
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editInterp, setEditInterp] = useState("");
  const [promotingItem, setPromotingItem] = useState<ReviewItem | null>(null);
  const [rescuingRejected, setRescuingRejected] = useState<RejectedExtraction | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newCategory, setNewCategory] = useState<BriefCategory>("features");
  const [newLabel, setNewLabel] = useState("");
  const [newInterp, setNewInterp] = useState("");

  const filteredItems = items.filter((item) =>
    filter === "all" ? true : item.status === filter
  );
  const missingCoverageRows = fieldChecks.filter((f) => f.status === "missing");

  const startEdit = (item: ReviewItem) => {
    setEditingId(item.id);
    setEditLabel(item.label);
    setEditInterp(item.interpretation);
  };

  const commitEdit = (itemId: string) => {
    if (editLabel.trim().length < 2 || editInterp.trim().length < 4) return;
    onEditItem(itemId, editLabel.trim(), editInterp.trim());
    setEditingId(null);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newLabel.trim().length < 2 || newInterp.trim().length < 4) return;
    onAddManualItem(newCategory, newLabel.trim(), newInterp.trim());
    setNewLabel("");
    setNewInterp("");
    setShowAddForm(false);
  };

  const statusTextColor = (status: ReviewStatus, provenance?: ReviewItem["provenance"]) => {
    if (status === "confirmed") {
      if (provenance === "client_clarification") return "text-[#0E7490]";
      if (provenance === "user_edited") return "text-[#475569]";
      return "text-[#0D6E61]";
    }
    if (status === "unclear") return "text-[#B45309]";
    return "text-[#9F1239]";
  };

  const standardChecks = fieldChecks.filter((f) => f.group === "standard");
  const operationalChecks = fieldChecks.filter((f) => f.group === "operational");

  return (
    <div className="space-y-8">
      {/* Quarantine Tray — Only shown if the evidence gate rejected unverified quotes */}
      {rejectedExtractions.length > 0 && (
        <section
          aria-label="Rejected unverified extractions"
          className="bg-[#FFF1F2] border border-[#FECDD3] rounded-xl p-4"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[#FECDD3]">
            <h3 className="text-sm font-semibold text-[#9F1239]">
              Rejected by evidence gate · {rejectedExtractions.length}{" "}
              {rejectedExtractions.length === 1 ? "extraction" : "extractions"}
            </h3>
            <span className="text-xs text-[#9F1239]">
              Excluded from Confirmed and Unclear lists
            </span>
          </div>
          <p className="mt-2 text-xs text-[#881337] leading-relaxed">
            These candidate items did not match verbatim in the original request, so their
            quotes are withheld from evidence tables. Discard them or supply verified wording.
          </p>
          <ul className="mt-3 divide-y divide-[#FECDD3]">
            {rejectedExtractions.map((rej) => (
              <li key={rej.id} className="py-3 flex flex-col gap-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-medium text-[#0F2238]">{rej.label}</span>
                  <span className="text-xs text-[#9F1239]">
                    Attempted {rej.proposedStatus} · Unverified
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{rej.reason}</p>
                <p className="text-xs text-slate-500">
                  Withheld candidate text: “{rej.attemptedQuote}”
                </p>
                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setRescuingRejected(rej)}
                    className="text-xs font-medium text-[#0D6E61] hover:underline cursor-pointer"
                  >
                    Attach verified evidence
                  </button>
                  <button
                    type="button"
                    onClick={() => onDiscardRejected(rej.id)}
                    className="text-xs font-medium text-slate-600 hover:text-[#9F1239] cursor-pointer"
                  >
                    Discard
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Filter + Add Controls */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div
            role="tablist"
            aria-label="Filter findings by status"
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {(
              [
                { id: "all", label: "All findings" },
                { id: "confirmed", label: "Confirmed" },
                { id: "unclear", label: "Unclear" },
                { id: "missing", label: "Missing" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                role="tab"
                type="button"
                aria-selected={filter === opt.id}
                onClick={() => setFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filter === opt.id
                    ? "bg-white text-[#0F2238] shadow-xs"
                    : "text-slate-600 hover:text-[#0F2238]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2238] border border-slate-300 bg-white hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add review item
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddSubmit}
            className="mb-5 bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-[#0F2238]">
                Add manual note (saved as Unclear · User-edited)
              </h4>
              <span className="text-xs text-slate-500">
                To mark Confirmed, use the provenance check after adding.
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as BriefCategory)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-[#0F2238]"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-600 mb-1">Short label</label>
                <input
                  type="text"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="e.g., Accessibility level"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0F2238]"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Explanation / next step</label>
              <textarea
                rows={2}
                value={newInterp}
                onChange={(e) => setNewInterp(e.target.value)}
                placeholder="Describe what needs clarification or verification..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0F2238]"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200/60 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F2238] hover:bg-[#17314E] rounded-lg cursor-pointer"
              >
                Add item
              </button>
            </div>
          </form>
        )}

        {/* Active Items List */}
        {filter !== "missing" && (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {filteredItems.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                No {filter === "all" ? "extracted" : filter} items to display.
              </div>
            ) : (
              filteredItems.map((item) => {
                const isActive = activeTargetId === item.id;
                const isEditing = editingId === item.id;
                const canHighlight = Boolean(item.exactQuotedText && item.spans.length > 0);

                return (
                  <article
                    key={item.id}
                    id={`review-item-${item.id}`}
                    className={`p-4 transition-colors duration-150 ${
                      isActive ? "bg-[#EDF7F5]/65" : "hover:bg-slate-50/70"
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-2.5">
                        <p className="text-xs text-slate-500">
                          Editing this text will label the item as{" "}
                          <span className="font-medium text-[#0F2238]">User-edited</span> while
                          preserving any original quote separately.
                        </p>
                        <input
                          type="text"
                          value={editLabel}
                          onChange={(e) => setEditLabel(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-[#0F2238]"
                        />
                        <textarea
                          rows={2}
                          value={editInterp}
                          onChange={(e) => setEditInterp(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-3 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => commitEdit(item.id)}
                            className="px-3 py-1 text-xs font-medium text-white bg-[#0D6E61] hover:bg-[#0A584D] rounded-md cursor-pointer"
                          >
                            Save edit
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="flex flex-wrap items-baseline gap-2 text-xs">
                            <span
                              className={`font-semibold ${statusTextColor(
                                item.status,
                                item.provenance
                              )}`}
                            >
                              {getItemProvenanceLabel(item)}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="text-slate-500">
                              {CATEGORY_LABELS[item.category]}
                            </span>
                            {item.userEdited && item.status === "confirmed" && item.provenance !== "user_edited" && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <span className="text-[#475569] font-medium">User-edited</span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-3 text-xs">
                            <button
                              type="button"
                              onClick={() => startEdit(item)}
                              className="text-slate-600 hover:text-[#0F2238] cursor-pointer"
                            >
                              Edit
                            </button>
                            {item.status !== "confirmed" && (
                              <button
                                type="button"
                                onClick={() => setPromotingItem(item)}
                                className="font-medium text-[#0D6E61] hover:underline cursor-pointer"
                              >
                                Promote to Confirmed
                              </button>
                            )}
                            {item.status === "confirmed" && (
                              <button
                                type="button"
                                onClick={() => onChangeItemStatus(item.id, "unclear")}
                                className="text-[#B45309] hover:underline cursor-pointer"
                              >
                                Mark Unclear
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteItem(item.id)}
                              aria-label={`Remove ${item.label}`}
                              className="text-slate-400 hover:text-[#9F1239] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <h4 className="text-[15px] font-semibold text-[#0F2238]">{item.label}</h4>

                        {canHighlight && (
                          <button
                            type="button"
                            onClick={() => onSelectTarget(item.id)}
                            className="self-start text-left text-xs text-[#0F2238] bg-slate-100 hover:bg-[#D5ECE7]/70 rounded-md px-2.5 py-1 transition-colors cursor-pointer"
                          >
                            Source quote: “{item.exactQuotedText}”
                          </button>
                        )}

                        {item.provenance === "client_clarification" && item.clarificationNote && (
                          <p className="text-xs text-[#0E7490] bg-[#ECFEFF] border border-[#CFFAFE] rounded-md px-2.5 py-1.5 leading-relaxed">
                            Client clarification: {item.clarificationNote}
                          </p>
                        )}

                        <p className="text-sm text-slate-700 leading-relaxed max-w-[70ch]">
                          {item.interpretation}
                        </p>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        )}

        {/* Missing Items view when filtered */}
        {filter === "missing" && (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {missingCoverageRows.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                All 10 tracked brief dimensions are at least mentioned or confirmed.
              </div>
            ) : (
              missingCoverageRows.map((row) => (
                <div key={row.key} className="p-4">
                  <div className="flex flex-wrap items-baseline gap-2 text-xs">
                    <span className="font-semibold text-[#9F1239]">Missing</span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-slate-500">
                      {row.group === "operational" ? "Operational dimension" : "Brief field"}
                    </span>
                  </div>
                  <h4 className="mt-1 text-[15px] font-semibold text-[#0F2238]">{row.label}</h4>
                  <p className="mt-1 text-sm text-slate-700 leading-relaxed">{row.note}</p>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* Vague-Term Flags */}
      {vagueTerms.length > 0 && (
        <section aria-labelledby="vague-terms-heading">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <h3 id="vague-terms-heading" className="text-base font-semibold text-[#0F2238]">
              Vague-term flags
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              {vagueTerms.length} detected in source text
            </span>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {vagueTerms.map((vt) => {
              const isActive = activeTargetId === vt.id;
              return (
                <div
                  key={vt.id}
                  id={`review-item-${vt.id}`}
                  className={`p-4 transition-colors ${
                    isActive ? "bg-[#FEF3C7]/45" : "hover:bg-slate-50/70"
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectTarget(vt.id)}
                      className="text-sm font-semibold text-[#92400E] hover:underline cursor-pointer"
                    >
                      “{vt.exactQuotedText}”
                    </button>
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      {vt.spans.length} {vt.spans.length === 1 ? "occurrence" : "occurrences"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700 leading-relaxed">{vt.reason}</p>
                  <p className="mt-1.5 text-xs text-slate-600">
                    Suggested follow-up: {vt.suggestedQuestion}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 10-Dimension Coverage Matrix */}
      <section aria-labelledby="coverage-matrix-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h3 id="coverage-matrix-heading" className="text-base font-semibold text-[#0F2238]">
            Brief coverage matrix
          </h3>
          <span className="text-xs text-slate-500">
            7 standard fields · 3 operational dimensions
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Dimension</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 hidden sm:table-cell">Evidence / quote</th>
                <th className="py-2.5 px-4">Assessment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr className="bg-slate-50/70">
                <td colSpan={4} className="py-1.5 px-4 text-xs font-medium text-slate-500">
                  Standard brief fields (7)
                </td>
              </tr>
              {standardChecks.map((row) => (
                <CoverageRow key={row.key} row={row} />
              ))}
              <tr className="bg-slate-50/70">
                <td colSpan={4} className="py-1.5 px-4 text-xs font-medium text-slate-500">
                  Operational requirements (3)
                </td>
              </tr>
              {operationalChecks.map((row) => (
                <CoverageRow key={row.key} row={row} />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {promotingItem && (
        <ProvenanceModal
          title={`Promote “${promotingItem.label}” to Confirmed`}
          originalRequest={originalRequest}
          initialQuote={promotingItem.exactQuotedText ?? ""}
          onCancel={() => setPromotingItem(null)}
          onConfirm={(decision) => {
            onPromoteItem(promotingItem.id, decision);
            setPromotingItem(null);
          }}
        />
      )}

      {rescuingRejected && (
        <ProvenanceModal
          title={`Attach verified evidence for “${rescuingRejected.label}”`}
          originalRequest={originalRequest}
          initialQuote=""
          onCancel={() => setRescuingRejected(null)}
          onConfirm={(decision) => {
            onRescueRejected(rescuingRejected.id, decision);
            setRescuingRejected(null);
          }}
        />
      )}
    </div>
  );
}

function CoverageRow({ row }: { row: FieldCoverageCheck }) {
  const statusLabel =
    row.status === "confirmed"
      ? "Confirmed"
      : row.status === "unclear"
        ? "Unclear"
        : "Missing";
  const statusClass =
    row.status === "confirmed"
      ? "text-[#0D6E61]"
      : row.status === "unclear"
        ? "text-[#B45309]"
        : "text-[#9F1239]";

  return (
    <tr className="align-top">
      <td className="py-3 px-4 font-medium text-[#0F2238] whitespace-nowrap">{row.label}</td>
      <td className={`py-3 px-3 text-xs font-semibold whitespace-nowrap ${statusClass}`}>
        {statusLabel}
      </td>
      <td className="py-3 px-3 text-xs text-slate-600 hidden sm:table-cell max-w-[200px] break-words">
        {row.sourcePhrase ? `“${row.sourcePhrase}”` : "Not stated"}
      </td>
      <td className="py-3 px-4 text-xs text-slate-700 leading-relaxed">{row.note}</td>
    </tr>
  );
}
