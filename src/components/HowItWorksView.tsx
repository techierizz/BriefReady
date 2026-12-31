interface HowItWorksViewProps {
  onOpenWorkbench: () => void;
}

export function HowItWorksView({ onOpenWorkbench }: HowItWorksViewProps) {
  return (
    <main className="max-w-4xl mx-auto px-6 py-12 space-y-12">
      <header className="space-y-3 max-w-2xl">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F2238]">
          How BriefReady checks every requirement
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          BriefReady is built around one boundary: turn an informal client message into an
          auditable draft brief without silently assuming missing details or displaying
          unverified quotations as facts.
        </p>
      </header>

      {/* Three-Status Rule */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-[#0F2238]">
          01. Strict three-status classification
        </h2>
        <p className="text-sm text-slate-600 max-w-[68ch] leading-relaxed">
          For a message like <span className="font-medium text-[#0F2238]">“Build a modern website quickly.”</span>,
          ambiguous mentions are never mislabeled as missing.
        </p>
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Rule</th>
                <th className="py-3 px-4">Example</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-3 px-4 font-semibold text-[#0D6E61] whitespace-nowrap">
                  Confirmed
                </td>
                <td className="py-3 px-4 text-slate-700">
                  Explicitly stated, unambiguous, and backed by a verified verbatim quote.
                </td>
                <td className="py-3 px-4 text-slate-600">“website” (type requested)</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-[#B45309] whitespace-nowrap">
                  Unclear
                </td>
                <td className="py-3 px-4 text-slate-700">
                  Mentioned with a verified quote, but subjective, relative, or incomplete.
                </td>
                <td className="py-3 px-4 text-slate-600">“modern” and “quickly”</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-[#9F1239] whitespace-nowrap">
                  Missing
                </td>
                <td className="py-3 px-4 text-slate-700">
                  Not mentioned anywhere in the original request; rendered as “To be confirmed”.
                </td>
                <td className="py-3 px-4 text-slate-600">
                  Page count, audience, budget, approver, acceptance criteria
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Six-Stage Analysis Pipeline */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-[#0F2238]">
          02. Six-stage evidence pipeline
        </h2>
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {[
            {
              step: "1. Input gate",
              desc: "Validates non-empty length bounds (8–12,000 characters), applies per-session rate limiting, and isolates pasted text as untrusted data against prompt-injection instructions.",
            },
            {
              step: "2. Structured extraction",
              desc: "Calls the server-side Gemini model with a strict JSON schema so candidate items, quotes, deliverables, and questions arrive in a predictable format.",
            },
            {
              step: "3. Schema validation",
              desc: "Runtime Zod validation checks every returned category, allowed status, string bound, and required field before the frontend renders anything.",
            },
            {
              step: "4. Index-mapped evidence gate",
              desc: "Normalizes whitespace, line breaks, and smart punctuation while keeping a character-by-character map back to exact original offsets. Both Confirmed and Unclear quotes must match verbatim. Unverified extractions are rejected into a separate review tray rather than shown as evidence.",
            },
            {
              step: "5. 10-dimension & vague-term audit",
              desc: "Audits 7 standard brief fields (audience, deliverables, features, budget, timeline, content/approver, acceptance criteria) plus 3 operational dimensions (responsibilities, constraints, dependencies), alongside a deterministic scanner for subjective words.",
            },
            {
              step: "6. Provenance-aware draft brief",
              desc: "Keeps Confirmed (original request), Confirmed by client clarification, User-edited, and To be confirmed visibly distinct across editing, copy exports, and printable PDFs.",
            },
          ].map((row) => (
            <div key={row.step} className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-6">
              <h3 className="text-sm font-semibold text-[#0F2238]">{row.step}</h3>
              <p className="sm:col-span-2 text-sm text-slate-700 leading-relaxed">{row.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Privacy & Boundaries */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-[#0F2238]">
          03. Privacy, transparency, and human oversight
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <h3 className="text-sm font-semibold text-[#0F2238]">Session-only handling</h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              No login, user accounts, or database are used. Your pasted request and edits live
              only in browser memory for the active session and clear when you start a new review
              or refresh the page.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <h3 className="text-sm font-semibold text-[#0F2238]">Model provider disclosure</h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              Live analysis sends your pasted text server-side to the Gemini API with{" "}
              <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">
                store: false
              </code>{" "}
              to avoid storing interaction history for chaining where supported. Data-use and
              retention at the provider level follow the provider’s current terms; BriefReady does
              not promise zero provider-side retention.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <h3 className="text-sm font-semibold text-[#0F2238]">Human approval boundary</h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              BriefReady drafts structured reviews and client questions for human inspection. It
              never sends messages, accepts work, sets pricing, or commits to deadlines on your
              behalf.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <h3 className="text-sm font-semibold text-[#0F2238]">Protected manual edits</h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              Manual edits without a verified original quote are clearly labeled{" "}
              <span className="font-medium text-[#0F2238]">User-edited</span>. Follow-up answers
              received outside the original message are labeled{" "}
              <span className="font-medium text-[#0F2238]">
                Confirmed by client clarification
              </span>
              .
            </p>
          </div>
        </div>
      </section>

      <div className="pt-2">
        <button
          type="button"
          onClick={onOpenWorkbench}
          className="px-5 py-2.5 text-sm font-medium text-white bg-[#0D6E61] hover:bg-[#0A584D] rounded-lg cursor-pointer"
        >
          Back to workbench
        </button>
      </div>
    </main>
  );
}
