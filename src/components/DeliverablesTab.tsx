import { Check, Copy, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { getDeliverableStatusLabel } from "../lib/evidence.ts";
import { type CopyFormat, formatDeliverables } from "../lib/export.ts";
import type { BriefAnalysisResult, DeliverableItem } from "../types/brief.ts";
import { type ProvenanceDecision, ProvenanceModal } from "./ProvenanceModal.tsx";

interface DeliverablesTabProps {
  result: BriefAnalysisResult;
  onToggleChecked: (id: string) => void;
  onEditText: (id: string, text: string) => void;
  onPromote: (id: string, decision: ProvenanceDecision) => void;
  onMarkTbc: (id: string) => void;
  onDelete: (id: string) => void;
  onAdd: (text: string) => void;
}

export function DeliverablesTab({
  result,
  onToggleChecked,
  onEditText,
  onPromote,
  onMarkTbc,
  onDelete,
  onAdd,
}: DeliverablesTabProps) {
  const [newText, setNewText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [promoting, setPromoting] = useState<DeliverableItem | null>(null);
  const [copiedMode, setCopiedMode] = useState<CopyFormat | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (newText.trim().length < 2) return;
    onAdd(newText.trim());
    setNewText("");
  };

  const commitEdit = (id: string) => {
    if (editDraft.trim().length < 2) return;
    onEditText(id, editDraft.trim());
    setEditingId(null);
  };

  const handleCopy = async (format: CopyFormat) => {
    try {
      await navigator.clipboard.writeText(formatDeliverables(result, format));
      setCopiedMode(format);
      window.setTimeout(() => setCopiedMode(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const statusColor = (status: DeliverableItem["status"]) => {
    switch (status) {
      case "confirmed":
        return "text-[#0D6E61]";
      case "client_confirmed":
        return "text-[#0E7490]";
      case "user_edited":
        return "text-[#475569]";
      case "tbc":
        return "text-[#B45309]";
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-2 text-xs text-slate-600 tabular-nums">
          <span className="font-semibold text-[#0F2238]">Deliverables checklist</span>
          <span aria-hidden="true">·</span>
          <span>
            {result.deliverables.filter((d) => d.checked).length} of{" "}
            {result.deliverables.length} checked
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy("text")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2238] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            {copiedMode === "text" ? (
              <Check className="w-3.5 h-3.5 text-[#0D6E61]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedMode === "text" ? "Copied text" : "Copy text"}
          </button>
          <button
            type="button"
            onClick={() => handleCopy("markdown")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2238] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            {copiedMode === "markdown" ? (
              <Check className="w-3.5 h-3.5 text-[#0D6E61]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedMode === "markdown" ? "Copied Markdown" : "Copy Markdown"}
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {result.deliverables.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No deliverables listed yet. Add an item below.
          </div>
        ) : (
          result.deliverables.map((item) => {
            const isEditing = editingId === item.id;
            return (
              <div key={item.id} className="p-4 flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => onToggleChecked(item.id)}
                  aria-label={`Mark "${item.text}" complete`}
                  className="mt-1 h-4 w-4 accent-[#0D6E61] rounded border-slate-300 cursor-pointer shrink-0"
                />

                <div className="flex-1 min-w-0">
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-[#0F2238]"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-500">
                          Saving unverified wording labels it “User-edited”.
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => commitEdit(item.id)}
                            className="px-2.5 py-1 text-xs font-medium text-white bg-[#0D6E61] hover:bg-[#0A584D] rounded-md cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p
                        className={`text-sm leading-relaxed ${
                          item.checked ? "line-through text-slate-400" : "text-[#0F2238]"
                        }`}
                      >
                        {item.text}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs">
                        <span className={`font-semibold ${statusColor(item.status)}`}>
                          {getDeliverableStatusLabel(item.status)}
                        </span>
                        {item.sourcePhrase && item.status === "confirmed" && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="text-slate-500">Quote: “{item.sourcePhrase}”</span>
                          </>
                        )}
                        {item.clarificationNote && item.status === "client_confirmed" && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="text-slate-500">{item.clarificationNote}</span>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {!isEditing && (
                  <div className="flex items-center gap-3 text-xs shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(item.id);
                        setEditDraft(item.text);
                      }}
                      className="text-slate-600 hover:text-[#0F2238] cursor-pointer"
                    >
                      Edit
                    </button>
                    {item.status !== "confirmed" && item.status !== "client_confirmed" ? (
                      <button
                        type="button"
                        onClick={() => setPromoting(item)}
                        className="font-medium text-[#0D6E61] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onMarkTbc(item.id)}
                        className="text-[#B45309] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Mark TBC
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label={`Delete ${item.text}`}
                      className="text-slate-400 hover:text-[#9F1239] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          placeholder="Add a deliverable item (saved as User-edited)..."
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F2238]"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F2238] hover:bg-[#17314E] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Add deliverable
        </button>
      </form>

      {promoting && (
        <ProvenanceModal
          title={`Confirm deliverable: “${promoting.text}”`}
          originalRequest={result.originalRequest}
          initialQuote={promoting.sourcePhrase ?? ""}
          onCancel={() => setPromoting(null)}
          onConfirm={(decision) => {
            onPromote(promoting.id, decision);
            setPromoting(null);
          }}
        />
      )}
    </div>
  );
}
