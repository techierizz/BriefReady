import { X } from "lucide-react";
import { useState } from "react";
import { verifyQuoteInSource } from "../lib/evidence.ts";

export interface ProvenanceDecision {
  provenance: "original_request" | "client_clarification";
  verifiedQuote: string | null;
  clarificationNote: string | null;
}

interface ProvenanceModalProps {
  title: string;
  originalRequest: string;
  initialQuote?: string;
  onCancel: () => void;
  onConfirm: (decision: ProvenanceDecision) => void;
}

export function ProvenanceModal({
  title,
  originalRequest,
  initialQuote = "",
  onCancel,
  onConfirm,
}: ProvenanceModalProps) {
  const [mode, setMode] = useState<"original_request" | "client_clarification">(
    initialQuote ? "original_request" : "client_clarification"
  );
  const [quoteInput, setQuoteInput] = useState(initialQuote);
  const [clarificationInput, setClarificationInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === "original_request") {
      const match = verifyQuoteInSource(originalRequest, quoteInput, false);
      if (!match) {
        setError(
          "This phrase could not be verified verbatim in the original request. Paste an exact phrase from the source text, or switch to Client clarification."
        );
        return;
      }
      onConfirm({
        provenance: "original_request",
        verifiedQuote: match.exactQuotedText,
        clarificationNote: null,
      });
      return;
    }

    const note = clarificationInput.trim();
    if (note.length < 6) {
      setError(
        "Please record how the client confirmed this (at least 6 characters, e.g., follow-up email or call note)."
      );
      return;
    }

    onConfirm({
      provenance: "client_clarification",
      verifiedQuote: null,
      clarificationNote: note,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2238]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="provenance-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3
              id="provenance-modal-title"
              className="text-base font-semibold text-[#0F2238]"
            >
              Evidence required to mark Confirmed
            </h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              {title}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="p-1.5 text-slate-400 hover:text-[#0F2238] rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-4 text-xs text-slate-600 leading-relaxed">
          Unsupported assumptions cannot be promoted silently to Confirmed. Choose
          one verifiable source below:
        </p>

        <div className="mt-3 flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setMode("original_request");
              setError(null);
            }}
            className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mode === "original_request"
                ? "bg-white text-[#0F2238] shadow-xs"
                : "text-slate-600 hover:text-[#0F2238]"
            }`}
          >
            Original request quote
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("client_clarification");
              setError(null);
            }}
            className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mode === "client_clarification"
                ? "bg-white text-[#0F2238] shadow-xs"
                : "text-slate-600 hover:text-[#0F2238]"
            }`}
          >
            Client clarification
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {mode === "original_request" ? (
            <div>
              <label
                htmlFor="verified-quote-input"
                className="block text-xs font-medium text-[#0F2238] mb-1.5"
              >
                Exact phrase from original request
              </label>
              <textarea
                id="verified-quote-input"
                rows={3}
                value={quoteInput}
                onChange={(e) => setQuoteInput(e.target.value)}
                placeholder="Paste a verbatim substring from the left panel..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0F2238] focus:border-[#0D6E61] outline-none"
              />
              <p className="mt-1.5 text-xs text-slate-500">
                Verified immediately against the original wording before saving.
              </p>
            </div>
          ) : (
            <div>
              <label
                htmlFor="client-clarification-input"
                className="block text-xs font-medium text-[#0F2238] mb-1.5"
              >
                Follow-up confirmation note
              </label>
              <textarea
                id="client-clarification-input"
                rows={3}
                value={clarificationInput}
                onChange={(e) => setClarificationInput(e.target.value)}
                placeholder="e.g., Confirmed by client email on 12 Jan: 5 core pages (Home, About, Services, Case Studies, Contact)."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0F2238] focus:border-[#0D6E61] outline-none"
              />
              <p className="mt-1.5 text-xs text-slate-500">
                Stored and exported distinctly as “Confirmed by client clarification”.
              </p>
            </div>
          )}

          {error && (
            <p className="text-xs text-[#9F1239] bg-[#FFF1F2] border border-[#FECDD3] rounded-lg px-3 py-2 leading-relaxed">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-[#0D6E61] hover:bg-[#0A584D] rounded-lg cursor-pointer whitespace-nowrap"
            >
              {mode === "original_request"
                ? "Verify & mark Confirmed"
                : "Save as client clarification"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
