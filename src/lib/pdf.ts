import { getDeliverableStatusLabel, getItemProvenanceLabel } from "./evidence.ts";
import { formatClientQuestionsMessage, type QuestionTone } from "./export.ts";
import type { BriefAnalysisResult } from "../types/brief.ts";

type RGB = [number, number, number];

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_L = 44;
const MARGIN_R = 44;
const CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R;
const TOP_Y = PAGE_H - 52;
const BOT_Y = 54;

const NAVY: RGB = [15 / 255, 34 / 255, 56 / 255];
const TEAL: RGB = [13 / 255, 110 / 255, 97 / 255];
const TEAL_LIGHT: RGB = [237 / 255, 247 / 255, 245 / 255];
const TEAL_BORDER: RGB = [181 / 255, 222 / 255, 214 / 255];
const CYAN_DARK: RGB = [14 / 255, 116 / 255, 144 / 255];
const AMBER: RGB = [180 / 255, 83 / 255, 9 / 255];
const ROSE: RGB = [159 / 255, 18 / 255, 57 / 255];
const SLATE_DARK: RGB = [51 / 255, 65 / 255, 85 / 255];
const SLATE_MUTED: RGB = [100 / 255, 116 / 255, 139 / 255];
const SLATE_BG: RGB = [248 / 255, 250 / 255, 252 / 255];
const SLATE_LINE: RGB = [226 / 255, 232 / 255, 240 / 255];
const WHITE: RGB = [1, 1, 1];

function pdfEsc(input: string): string {
  const normalized = input
    .replace(/[\u2014]/g, "--")
    .replace(/[\u2013]/g, "-")
    .replace(/[\u2018\u2019\u2032]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/[\u2022]/g, "*")
    .replace(/[\u2026]/g, "...")
    .replace(/[\u2192]/g, "->")
    .replace(/[\u00B7]/g, "|")
    .replace(/[\u00A0]/g, " ");

  let out = "";
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    const ch = normalized[i];
    if (code < 32 || code > 126) {
      out += " ";
    } else if (ch === "\\" || ch === "(" || ch === ")") {
      out += `\\${ch}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function approxTextWidth(text: string, size: number, bold = false): number {
  let w = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if ("ilIj.,:;|!'`".includes(ch)) w += 0.27;
    else if ("()[]{}frt ".includes(ch)) w += 0.34;
    else if ("mwMW@%".includes(ch)) w += 0.85;
    else if (ch >= "A" && ch <= "Z") w += 0.68;
    else if (ch >= "0" && ch <= "9") w += 0.56;
    else if ("-_+=/<>\"*".includes(ch)) w += 0.45;
    else w += 0.53;
  }
  return w * size * (bold ? 1.07 : 1.0);
}

function wrapLines(text: string, maxW: number, size: number, bold = false): string[] {
  const result: string[] = [];
  const paragraphs = text.replace(/\r\n/g, "\n").split("\n");

  for (const para of paragraphs) {
    if (!para.trim()) {
      result.push("");
      continue;
    }
    const words = para.split(/\s+/);
    let cur = "";
    for (const word of words) {
      const trial = cur ? `${cur} ${word}` : word;
      if (approxTextWidth(trial, size, bold) <= maxW) {
        cur = trial;
      } else {
        if (cur) result.push(cur);
        if (approxTextWidth(word, size, bold) > maxW) {
          let chunk = "";
          for (const ch of word) {
            if (approxTextWidth(chunk + ch, size, bold) <= maxW) {
              chunk += ch;
            } else {
              if (chunk) result.push(chunk);
              chunk = ch;
            }
          }
          cur = chunk;
        } else {
          cur = word;
        }
      }
    }
    if (cur) result.push(cur);
  }
  return result;
}

class SimplePdfDoc {
  private pages: string[][] = [];
  private cur: string[] = [];
  private y = TOP_Y;

  constructor() {
    this.cur = [];
  }

  private newPage(): void {
    this.pages.push(this.cur);
    this.cur = [];
    this.y = TOP_Y;
  }

  private ensureSpace(h: number): void {
    if (this.y - h < BOT_Y) {
      this.newPage();
    }
  }

  private rectCmd(x: number, y: number, w: number, h: number, fill?: RGB, stroke?: RGB, lw = 0.6): string {
    const parts: string[] = [];
    if (fill) {
      parts.push(`${fill[0].toFixed(3)} ${fill[1].toFixed(3)} ${fill[2].toFixed(3)} rg`);
      parts.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    }
    if (stroke) {
      parts.push(`${lw.toFixed(2)} w ${stroke[0].toFixed(3)} ${stroke[1].toFixed(3)} ${stroke[2].toFixed(3)} RG`);
      parts.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
    }
    return parts.join("\n");
  }

  private lineCmd(x1: number, y1: number, x2: number, y2: number, color: RGB = SLATE_LINE, lw = 0.6): string {
    return `${lw.toFixed(2)} w ${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`;
  }

  private textCmd(x: number, y: number, text: string, size: number, color: RGB, bold = false): string {
    const f = bold ? "F2" : "F1";
    return `BT ${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} rg /${f} ${size.toFixed(2)} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${pdfEsc(text)}) Tj ET`;
  }

  gap(pts: number): void {
    this.y -= pts;
  }

  titleBlock(title: string, subtitle: string, tag: string): void {
    this.cur.push(this.rectCmd(MARGIN_L, this.y - 3, CONTENT_W, 3, NAVY));
    this.y -= 24;
    this.cur.push(this.textCmd(MARGIN_L, this.y, "BRIEF", 16, NAVY, true));
    const bw = approxTextWidth("BRIEF", 16, true);
    this.cur.push(this.textCmd(MARGIN_L + bw - 1.5, this.y, "READY", 16, TEAL, true));
    const tagW = approxTextWidth(tag, 7.6);
    this.cur.push(this.textCmd(MARGIN_L + CONTENT_W - tagW, this.y + 3, tag, 7.6, SLATE_MUTED, false));
    this.y -= 26;

    const titleLines = wrapLines(title, CONTENT_W, 18, true);
    for (const ln of titleLines) {
      this.cur.push(this.textCmd(MARGIN_L, this.y, ln, 18, NAVY, true));
      this.y -= 22;
    }
    if (subtitle.trim()) {
      const subLines = wrapLines(subtitle, CONTENT_W, 9.2, false);
      for (const ln of subLines) {
        this.cur.push(this.textCmd(MARGIN_L, this.y, ln, 9.2, SLATE_DARK, false));
        this.y -= 13;
      }
    }
    this.y -= 6;
    this.cur.push(this.lineCmd(MARGIN_L, this.y, MARGIN_L + CONTENT_W, this.y, TEAL, 1.0));
    this.y -= 14;
  }

  sectionHeading(label: string, color: RGB = NAVY): void {
    this.ensureSpace(32);
    this.gap(4);
    this.cur.push(this.textCmd(MARGIN_L, this.y - 10, label, 10.2, color, true));
    this.y -= 15;
    this.cur.push(this.lineCmd(MARGIN_L, this.y, MARGIN_L + CONTENT_W, this.y, SLATE_LINE, 0.7));
    this.y -= 9;
  }

  paragraph(text: string, size = 8.6, leading = 12.2, color: RGB = SLATE_DARK): void {
    const lines = wrapLines(text, CONTENT_W, size, false);
    for (const ln of lines) {
      this.ensureSpace(leading + 4);
      if (ln) {
        this.cur.push(this.textCmd(MARGIN_L, this.y - size, ln, size, color, false));
      }
      this.y -= leading;
    }
    this.y -= 6;
  }

  callout(label: string, body: string, fill: RGB = SLATE_BG, stroke: RGB = SLATE_LINE, labelColor: RGB = TEAL): void {
    const pad = 10;
    const innerW = CONTENT_W - pad * 2;
    const lines = wrapLines(body, innerW, 8.6, false);
    const boxH = pad + 12 + lines.length * 12.2 + pad - 2;
    if (boxH < 300) {
      this.ensureSpace(boxH + 8);
      const yBot = this.y - boxH;
      this.cur.push(this.rectCmd(MARGIN_L, yBot, CONTENT_W, boxH, fill, stroke, 0.7));
      this.cur.push(this.textCmd(MARGIN_L + pad, this.y - pad - 7, label, 7.4, labelColor, true));
      let ty = this.y - pad - 19;
      for (const ln of lines) {
        this.cur.push(this.textCmd(MARGIN_L + pad, ty, ln, 8.6, NAVY, false));
        ty -= 12.2;
      }
      this.y = yBot - 10;
    } else {
      this.sectionHeading(label, labelColor);
      this.paragraph(body, 8.6, 12.2, NAVY);
    }
  }

  table(
    headers: string[],
    rows: Array<Array<{ text: string; color?: RGB; bold?: boolean } | string>>,
    colFracs: number[],
    fontSize = 7.6
  ): void {
    const colWs = colFracs.map((f) => f * CONTENT_W);
    const padX = 6;
    const padY = 4.6;
    const leading = fontSize + 2.7;
    const headerH = 19;

    const drawHeader = () => {
      const yBot = this.y - headerH;
      this.cur.push(this.rectCmd(MARGIN_L, yBot, CONTENT_W, headerH, NAVY, NAVY, 0.5));
      let cx = MARGIN_L;
      headers.forEach((h, i) => {
        this.cur.push(this.textCmd(cx + padX, yBot + 6.5, h, 7.2, WHITE, true));
        cx += colWs[i];
      });
      this.y = yBot;
    };

    this.ensureSpace(headerH + 26);
    drawHeader();

    rows.forEach((row, rIdx) => {
      const cells = row.map((cell, cIdx) => {
        const text = typeof cell === "string" ? cell : cell.text;
        const bold = typeof cell === "string" ? cIdx === 0 : Boolean(cell.bold);
        const color = typeof cell === "string" ? (cIdx === 0 ? NAVY : SLATE_DARK) : cell.color || SLATE_DARK;
        const lines = wrapLines(text, colWs[cIdx] - padX * 2, fontSize, bold);
        return { lines, bold, color };
      });
      const maxLines = Math.max(1, ...cells.map((c) => c.lines.length));
      const rowH = Math.max(18, maxLines * leading + padY * 2 - 1.5);

      if (this.y - rowH < BOT_Y) {
        this.newPage();
        drawHeader();
      }

      const yBot = this.y - rowH;
      const bg = rIdx % 2 === 0 ? WHITE : SLATE_BG;
      this.cur.push(this.rectCmd(MARGIN_L, yBot, CONTENT_W, rowH, bg, SLATE_LINE, 0.5));

      let cx = MARGIN_L;
      cells.forEach((cell, cIdx) => {
        let ty = this.y - padY - fontSize + 0.5;
        for (const ln of cell.lines) {
          if (ln) {
            this.cur.push(this.textCmd(cx + padX, ty, ln, fontSize, cell.color, cell.bold));
          }
          ty -= leading;
        }
        cx += colWs[cIdx];
      });
      this.y = yBot;
    });
    this.y -= 10;
  }

  toUint8Array(): Uint8Array {
    this.pages.push(this.cur);
    const total = this.pages.length;
    const enc = new TextEncoder();

    const objects: string[] = [];
    const addObj = (body: string): number => {
      objects.push(body);
      return objects.length;
    };

    const catalogId = addObj("");
    const pagesId = addObj("");
    const f1 = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    const f2 = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");

    const pageIds: number[] = [];

    this.pages.forEach((cmds, idx) => {
      const pNum = idx + 1;
      const headerFooter: string[] = [
        this.lineCmd(MARGIN_L, 36, PAGE_W - MARGIN_R, 36, SLATE_LINE, 0.6),
        this.textCmd(MARGIN_L, 23, "BriefReady  |  Evidence-first project brief draft", 7.3, SLATE_MUTED, false),
      ];
      const pageLabel = `Page ${pNum} / ${total}`;
      headerFooter.push(
        this.textCmd(PAGE_W - MARGIN_R - approxTextWidth(pageLabel, 7.3), 23, pageLabel, 7.3, SLATE_MUTED, false)
      );
      if (pNum > 1) {
        headerFooter.push(this.lineCmd(MARGIN_L, PAGE_H - 34, PAGE_W - MARGIN_R, PAGE_H - 34, SLATE_LINE, 0.6));
        headerFooter.push(this.textCmd(MARGIN_L, PAGE_H - 27, "BRIEF", 7.3, NAVY, true));
        headerFooter.push(
          this.textCmd(MARGIN_L + approxTextWidth("BRIEF", 7.3, true) - 1, PAGE_H - 27, "READY", 7.3, TEAL, true)
        );
      }

      const streamBody = [...headerFooter, ...cmds].join("\n");
      const contentId = addObj(`<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream`);
      const pid = addObj(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] ` +
          `/Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${contentId} 0 R >>`
      );
      pageIds.push(pid);
    });

    objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

    let pdf = "%PDF-1.4\n";
    const offsets: number[] = [0];
    objects.forEach((obj, idx) => {
      offsets.push(pdf.length);
      pdf += `${idx + 1} 0 obj\n${obj}\nendobj\n`;
    });

    const xrefPos = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += "0000000000 65535 f \n";
    for (let i = 1; i < offsets.length; i++) {
      pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

    return enc.encode(pdf);
  }
}

export function buildBriefPdfBytes(
  result: BriefAnalysisResult,
  tone: QuestionTone
): Uint8Array {
  const doc = new SimplePdfDoc();
  const b = result.draftBrief;
  const tag =
    result.sourceMode === "pdf-reference"
      ? "Static Reference Example"
      : "Draft Brief Report";
  const title = b.briefUserEdited ? `${b.projectTitle} (User-edited)` : b.projectTitle;

  doc.titleBlock(title, b.summary, tag);

  doc.callout(
    "ORIGINAL CLIENT REQUEST (QUOTED VERBATIM)",
    `"${result.originalRequest}"`,
    SLATE_BG,
    SLATE_LINE,
    NAVY
  );

  doc.sectionHeading("Confirmed (original request)", TEAL);
  doc.paragraph(b.confirmedDetails, 8.5, 12.0, NAVY);

  if (b.clientClarifications.trim()) {
    doc.sectionHeading("Confirmed by client clarification", CYAN_DARK);
    doc.paragraph(b.clientClarifications, 8.5, 12.0, NAVY);
  }

  doc.sectionHeading("Unresolved -- To be confirmed", AMBER);
  doc.paragraph(b.unresolvedDetails, 8.4, 11.8, SLATE_DARK);

  doc.sectionHeading("Acceptance criteria / definition of done", NAVY);
  doc.paragraph(b.acceptanceCriteria, 8.5, 12.0, SLATE_DARK);

  if (b.userNotes.trim()) {
    doc.sectionHeading("Reviewer notes (User-edited)", SLATE_DARK);
    doc.paragraph(b.userNotes, 8.4, 11.8, SLATE_DARK);
  }

  doc.sectionHeading("10-dimension coverage audit", NAVY);
  const coverageRows = result.fieldChecks.map((f) => {
    const statusColor = f.status === "confirmed" ? TEAL : f.status === "unclear" ? AMBER : ROSE;
    const statusLabel =
      f.status === "confirmed" ? "Confirmed" : f.status === "unclear" ? "Unclear" : "Missing";
    return [
      f.label,
      { text: statusLabel, color: statusColor, bold: true },
      f.sourcePhrase ? `"${f.sourcePhrase}"` : "Not stated",
      f.note,
    ];
  });
  doc.table(
    ["DIMENSION", "STATUS", "SOURCE QUOTE", "ASSESSMENT"],
    coverageRows,
    [0.24, 0.13, 0.19, 0.44],
    7.4
  );

  if (result.items.length > 0) {
    doc.sectionHeading("Evidence review items", NAVY);
    const itemRows = result.items.map((item) => {
      const prov = getItemProvenanceLabel(item);
      const provColor =
        item.status === "confirmed"
          ? item.provenance === "client_clarification"
            ? CYAN_DARK
            : item.provenance === "user_edited"
              ? SLATE_DARK
              : TEAL
          : item.status === "unclear"
            ? AMBER
            : ROSE;
      const ev =
        item.provenance === "client_clarification" && item.clarificationNote
          ? item.clarificationNote
          : item.exactQuotedText
            ? `"${item.exactQuotedText}"`
            : "None";
      return [
        { text: prov, color: provColor, bold: true },
        item.label,
        ev,
        item.interpretation,
      ];
    });
    doc.table(
      ["STATUS / PROVENANCE", "ITEM", "QUOTE / NOTE", "INTERPRETATION"],
      itemRows,
      [0.20, 0.21, 0.19, 0.40],
      7.3
    );
  }

  doc.sectionHeading("Deliverables checklist", NAVY);
  const delRows = result.deliverables.map((d) => {
    const label = getDeliverableStatusLabel(d.status);
    const color =
      d.status === "confirmed"
        ? TEAL
        : d.status === "client_confirmed"
          ? CYAN_DARK
          : d.status === "user_edited"
            ? SLATE_DARK
            : AMBER;
    return [
      d.checked ? "[x]" : "[ ]",
      d.text,
      { text: label, color, bold: true },
    ];
  });
  doc.table(["DONE", "DELIVERABLE", "STATUS"], delRows, [0.09, 0.65, 0.26], 7.7);

  doc.callout(
    "PRIORITISED CLIENT QUESTIONS",
    formatClientQuestionsMessage(result.questions, result.originalRequest, tone, "text"),
    TEAL_LIGHT,
    TEAL_BORDER,
    TEAL
  );

  return doc.toUint8Array();
}

export function downloadBriefPdf(
  result: BriefAnalysisResult,
  tone: QuestionTone
): void {
  const bytes = buildBriefPdfBytes(result, tone);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);

  const safeSlug = result.draftBrief.projectTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "briefready-draft";

  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeSlug}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
