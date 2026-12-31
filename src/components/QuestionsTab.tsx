import { ArrowDown, ArrowUp, Check, Copy, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import {
  type CopyFormat,
  formatClientQuestionsMessage,
  type QuestionTone,
} from "../lib/export.ts";
import type { BriefAnalysisResult, ClientQuestion, QuestionPriority } from "../types/brief.ts";

interface QuestionsTabProps {
  result: BriefAnalysisResult;
  tone: QuestionTone;
  onChangeTone: (tone: QuestionTone) => void;
  onToggleInclude: (id: string) => void;
  onEditQuestion: (id: string, text: string) => void;
  onMoveQuestion: (id: string, direction: "up" | "down") => void;
  onDeleteQuestion: (id: string) => void;
  onAddQuestion: (text: string, priority: QuestionPriority, linkedTopic: string) => void;
}

export function QuestionsTab({
  result,
  tone,
  onChangeTone,
  onToggleInclude,
  onEditQuestion,
  onMoveQuestion,
  onDeleteQuestion,
  onAddQuestion,
}: QuestionsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [newText, setNewText] = useState("");
  const [newPriority, setNewPriority] = useState<QuestionPriority>("high");
  const [copiedMode, setCopiedMode] = useState<CopyFormat | null>(null);

  const messagePreview = useMemo(
    () =>
      formatClientQuestionsMessage(
        result.questions,
        result.originalRequest,
        tone,
        "text"
      ),
    [result.questions, result.originalRequest, tone]
  );

  const handleCopy = async (format: CopyFormat) => {
    const content = formatClientQuestionsMessage(
      result.questions,
      result.originalRequest,
      tone,
      format
    );
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMode(format);
      window.setTimeout(() => setCopiedMode(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (newText.trim().length < 6) return;
    onAddQuestion(newText.trim(), newPriority, "Custom question");
    setNewText("");
  };

  const priorityClass = (p: ClientQuestion["priority"]) => {
    if (p === "blocking") return "text-[#9F1239]";
    if (p === "high") return "text-[#B45309]";
    return "text-slate-600";
  };

  const priorityLabel = (p: ClientQuestion["priority"]) => {
    if (p === "blocking") return "Blocking";
    if (p === "high") return "High priority";
    return "Standard";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-2 text-xs text-slate-600 tabular-nums">
          <span className="font-semibold text-[#0F2238]">Prioritised client questions</span>
          <span aria-hidden="true">·</span>
          <span>
            {result.questions.filter((q) => q.included).length} included in message
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy("text")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0D6E61] hover:bg-[#0A584D] rounded-lg cursor-pointer whitespace-nowrap"
          >
            {copiedMode === "text" ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedMode === "text" ? "Copied message" : "Copy message"}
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
        {result.questions.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No questions listed yet. Add one below.
          </div>
        ) : (
          result.questions.map((q, idx) => {
            const isEditing = editingId === q.id;
            return (
              <div key={q.id} className="p-4 flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={q.included}
                  onChange={() => onToggleInclude(q.id)}
                  aria-label={`Include question ${idx + 1} in message`}
                  className="mt-1 h-4 w-4 accent-[#0D6E61] cursor-pointer shrink-0"
                />

                <div className="flex-1 min-w-0">
                  {isEditing ? (
                    <div className="space-y-2">
                      <textarea
                        rows={2}
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-[#0F2238]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editDraft.trim().length >= 6) {
                              onEditQuestion(q.id, editDraft.trim());
                              setEditingId(null);
                            }
                          }}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-[#0D6E61] hover:bg-[#0A584D] rounded-md cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-baseline gap-x-2 text-xs mb-1">
                        <span className="font-mono tabular-nums text-slate-400">
                          {String(idx + 1).padStart(2, "0")}.
                        </span>
                        <span className={`font-semibold ${priorityClass(q.priority)}`}>
                          {priorityLabel(q.priority)}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-slate-500">{q.linkedTopic}</span>
                        {q.userEdited && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="text-[#475569] font-medium">User-edited</span>
                          </>
                        )}
                      </div>
                      <p
                        className={`text-sm leading-relaxed ${
                          q.included ? "text-[#0F2238]" : "text-slate-400 line-through"
                        }`}
                      >
                        {q.text}
                      </p>
                    </>
                  )}
                </div>

                {!isEditing && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(q.id);
                        setEditDraft(q.text);
                      }}
                      className="text-xs text-slate-600 hover:text-[#0F2238] px-1.5 py-1 cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveQuestion(q.id, "up")}
                      aria-label={`Move question ${idx + 1} up`}
                      className="p-1 text-slate-500 hover:text-[#0F2238] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === result.questions.length - 1}
                      onClick={() => onMoveQuestion(q.id, "down")}
                      aria-label={`Move question ${idx + 1} down`}
                      className="p-1 text-slate-500 hover:text-[#0F2238] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteQuestion(q.id)}
                      aria-label={`Delete question ${idx + 1}`}
                      className="p-1 text-slate-400 hover:text-[#9F1239] cursor-pointer"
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

      {/* Add custom question */}
      <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2">
        <select
          value={newPriority}
          onChange={(e) => setNewPriority(e.target.value as QuestionPriority)}
          aria-label="New question priority"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0F2238] shrink-0"
        >
          <option value="blocking">Blocking</option>
          <option value="high">High priority</option>
          <option value="standard">Standard</option>
        </select>
        <input
          type="text"
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          placeholder="Add a custom question for the client..."
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F2238]"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F2238] hover:bg-[#17314E] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Add question
        </button>
      </form>

      {/* Copy-ready preview */}
      <section className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-[#0F2238]">
            Ready-to-send message preview
          </h3>
          <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
            {(["concise", "neutral", "collaborative"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onChangeTone(t)}
                className={`px-2.5 py-1 text-xs font-medium capitalize rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  tone === t
                    ? "bg-[#0F2238] text-white"
                    : "text-slate-600 hover:text-[#0F2238]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <pre className="text-xs leading-relaxed text-[#0F2238] whitespace-pre-wrap font-sans bg-white border border-slate-200 rounded-lg p-3.5">
          {messagePreview}
        </pre>
      </section>
    </div>
  );
}
