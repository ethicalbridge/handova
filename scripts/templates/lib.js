// Shared building blocks for the Handova Word templates.
// A fill-in is yellow-highlighted text in [brackets]; a note is a Word comment from "Handova" in the margin.
const fs = require("fs");
const d = require("docx");
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle, AlignmentType,
  Header, Footer, PageNumber, ImageRun, LevelFormat, CommentRangeStart, CommentRangeEnd, CommentReference, TableLayoutType, VerticalAlign } = d;

const C = { ink: "10302C", deep: "123E3A", teal: "0F6F63", mint: "DCEBE6", mint2: "EAF3EF", line: "DDD6C7", muted: "55625F",
  ochre: "C68A2E", ochreBg: "F6E8CC", ochreInk: "7A4F0E", clay: "B85C38", onDeep: "C9DDD6", peach: "E8A27C", paper: "FFFDF8" };
const SERIF = "Georgia", SANS = "Arial";
const PAGE_W = 11906, MARGIN = 1134, BODY_W = PAGE_W - 2 * MARGIN; // A4, 2 cm margins
const LOGO = fs.readFileSync(__dirname + "/logo.png");

function makeDoc(meta) {
  let nextId = 0;
  const comments = [];
  const note = (text) => { const id = nextId++; comments.push({ id, author: "Handova", initials: "H", date: new Date("2026-12-21T09:00:00Z"), children: text.split("\n").map((t) => new Paragraph({ children: [new TextRun(t)] })) }); return id; };

  // Inline parts: "text", {b}, {i}, {fill}, {note, parts}, {color}
  const runs = (parts, base = {}) => {
    const out = [];
    for (const p of [].concat(parts).flat(Infinity)) {
      if (p == null || p === "") continue;
      if (typeof p === "string") { out.push(new TextRun({ text: p, ...base })); continue; }
      if (p.fill != null) { out.push(new TextRun({ text: `[${p.fill}]`, ...base, highlight: "yellow", color: "10302C", ...(p.style || {}) })); continue; }
      if (p.note) {
        const id = note(p.note);
        out.push(new CommentRangeStart(id), ...runs(p.parts || [], base), new CommentRangeEnd(id), new TextRun({ children: [new CommentReference(id)], ...base }));
        continue;
      }
      if (p.b != null) { out.push(...runs(p.b, { ...base, bold: true })); continue; }
      if (p.i != null) { out.push(...runs(p.i, { ...base, italics: true })); continue; }
      if (p.color != null) { out.push(...runs(p.text, { ...base, color: p.color })); continue; }
    }
    return out;
  };
  const P = (parts, opt = {}) => new Paragraph({ children: runs(parts, opt.run || {}), spacing: { after: opt.after ?? 120, before: opt.before ?? 0, line: 288 }, keepNext: !!opt.keep, ...(opt.p || {}) });
  const H1 = (parts) => new Paragraph({ children: [new TextRun({ text: "● ", color: C.clay, font: SANS, size: 20 }), ...runs(parts, { font: SERIF, size: 32, color: C.deep })], spacing: { before: 280, after: 120 }, keepNext: true, heading: d.HeadingLevel.HEADING_1 });
  const H2 = (parts) => new Paragraph({ children: runs(parts, { font: SANS, size: 17, bold: true, color: C.teal, characterSpacing: 40, allCaps: true }), spacing: { before: 220, after: 100 }, keepNext: true, heading: d.HeadingLevel.HEADING_2 });
  const bullet = (parts) => new Paragraph({ children: runs(parts), numbering: { reference: "dots", level: 0 }, spacing: { after: 80, line: 276 } });
  const num = (parts, ref = "nums") => new Paragraph({ children: runs(parts), numbering: { reference: ref, level: 0 }, spacing: { after: 80, line: 276 } });
  const check = (parts) => new Paragraph({ children: [new TextRun({ text: "☐  ", color: C.teal, size: 24 }), ...runs(parts)], spacing: { after: 90, line: 276 }, indent: { left: 360, hanging: 360 } });

  const border = { style: BorderStyle.SINGLE, size: 4, color: C.line };
  const borders = { top: border, bottom: border, left: border, right: border };
  const cell = (content, w, opt = {}) => new TableCell({
    width: { size: w, type: WidthType.DXA }, borders, shading: opt.fill ? { type: ShadingType.CLEAR, color: "auto", fill: opt.fill } : undefined,
    margins: { top: 90, bottom: 90, left: 120, right: 120 }, verticalAlign: VerticalAlign.TOP,
    children: (Array.isArray(content) && content.length && content[0] instanceof Paragraph ? content : [new Paragraph({ children: runs(content, opt.run || {}), spacing: { after: 0, line: 264 } })]),
  });
  // rows: array of arrays of cell contents; widths sum to BODY_W (scaled if not)
  const table = (head, rows, widths, opt = {}) => {
    const sum = widths.reduce((a, b) => a + b, 0), W = widths.map((w) => Math.round((w / sum) * BODY_W));
    W[W.length - 1] += BODY_W - W.reduce((a, b) => a + b, 0);
    const trs = [];
    if (head) trs.push(new TableRow({ tableHeader: true, children: head.map((h, i) => cell({ b: h }, W[i], { fill: C.mint, run: { color: C.deep, size: 19 } })) }));
    rows.forEach((r) => trs.push(new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, W[i], { fill: (opt.firstBold && i === 0) ? undefined : (opt.answerCol === i ? C.mint2 : undefined), run: opt.firstBold && i === 0 ? { bold: true, color: C.deep } : {} })) })));
    return [new Table({ width: { size: BODY_W, type: WidthType.DXA }, columnWidths: W, layout: TableLayoutType.FIXED, rows: trs }), new Paragraph({ children: [], spacing: { after: 120 } })];
  };
  const box = (paras, fill = C.ochreBg, edge = C.ochre) => [new Table({ width: { size: BODY_W, type: WidthType.DXA }, columnWidths: [BODY_W], layout: TableLayoutType.FIXED, rows: [new TableRow({ children: [new TableCell({ width: { size: BODY_W, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, color: "auto", fill }, margins: { top: 140, bottom: 140, left: 220, right: 220 }, borders: { top: { style: BorderStyle.NONE, size: 0, color: "auto" }, bottom: { style: BorderStyle.NONE, size: 0, color: "auto" }, right: { style: BorderStyle.NONE, size: 0, color: "auto" }, left: { style: BorderStyle.SINGLE, size: 24, color: edge } }, children: paras })] })] }), new Paragraph({ children: [], spacing: { after: 160 } })];

  // The deep-green band at the top: eyebrow, title with an accent part, subtitle, meta lines.
  const band = ({ eyebrow, title, accent, subtitle, metaRows = [] }) => {
    const kids = [
      new Paragraph({ children: [new ImageRun({ type: "png", data: LOGO, transformation: { width: 22, height: 22 } }), new TextRun({ text: "  Handova", font: SERIF, size: 26, bold: true, color: "FFFFFF" })], spacing: { after: 200 } }),
      new Paragraph({ children: runs(eyebrow, { font: SANS, size: 16, bold: true, color: C.peach, characterSpacing: 60, allCaps: true }), spacing: { after: 60 } }),
      new Paragraph({ children: [...runs(title, { font: SERIF, size: 44, color: "FFFFFF" }), ...runs(accent || [], { font: SERIF, size: 44, color: C.peach, italics: true })], spacing: { before: 40, after: 100 } }),
      ...(subtitle ? [new Paragraph({ children: runs(subtitle, { font: SANS, size: 20, color: C.onDeep }), spacing: { after: 120 } })] : []),
      ...metaRows.map(([k, v]) => new Paragraph({ children: [...runs(k, { font: SANS, size: 17, bold: true, color: C.peach, allCaps: true }), new TextRun({ text: "  " }), ...runs(v, { font: SANS, size: 18, color: "FFFFFF" })], spacing: { after: 40 } })),
    ];
    const none = { style: BorderStyle.NONE, size: 0, color: "auto" };
    return [new Table({ width: { size: BODY_W, type: WidthType.DXA }, columnWidths: [BODY_W], layout: TableLayoutType.FIXED, rows: [new TableRow({ children: [new TableCell({ width: { size: BODY_W, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, color: "auto", fill: C.deep }, margins: { top: 240, bottom: 240, left: 360, right: 360 }, borders: { top: none, bottom: none, left: none, right: none }, children: kids })] })] }), new Paragraph({ children: [], spacing: { after: 200 } })];
  };

  // "How to use this template" box, shown first in every template.
  const howTo = (lines) => box([
    new Paragraph({ children: [new TextRun({ text: "HOW TO USE THIS TEMPLATE", font: SANS, size: 17, bold: true, color: C.ochreInk, characterSpacing: 40 })], spacing: { after: 80 } }),
    ...[
      [{ fill: "Yellow text in brackets" }, " is for you to fill in or adjust. Replace it, then remove the highlight."],
      ["Comments in the margin explain each part. Read them, then delete them all before you share the document (Review › Delete › Delete all comments)."],
      ...lines,
      ["Keep personal data about the people the organisation serves out of every document. Delete this box before sharing."],
    ].map((l) => new Paragraph({ children: [new TextRun({ text: "–  ", color: C.ochreInk }), ...runs(l, { size: 19, color: C.ink })], spacing: { after: 50, line: 264 }, indent: { left: 240, hanging: 240 } })),
  ]);

  const build = (children, out) => {
    const doc = new Document({
      creator: "Handova", title: meta.title, description: meta.description,
      comments: { children: comments },
      styles: {
        default: { document: { run: { font: SANS, size: 20, color: C.ink } } },
        paragraphStyles: [
          { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: SERIF, size: 32, color: C.deep }, paragraph: { spacing: { before: 320, after: 140 }, keepNext: true, outlineLevel: 0 } },
          { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: SANS, size: 17, bold: true, color: C.teal }, paragraph: { spacing: { before: 220, after: 100 }, keepNext: true, outlineLevel: 1 } },
        ],
      },
      numbering: { config: [
        { reference: "dots", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { run: { color: C.clay }, paragraph: { indent: { left: 360, hanging: 260 } } } }] },
        ...["nums", "nums2", "nums3", "nums4"].map((reference) => ({ reference, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { run: { color: C.clay, bold: true }, paragraph: { indent: { left: 360, hanging: 300 } } } }] })),
      ] },
      sections: [{
        properties: { page: { size: { width: PAGE_W, height: 16838 }, margin: { top: 1134, bottom: 1134, left: MARGIN, right: MARGIN, header: 560, footer: 560 } } },
        headers: { default: new Header({ children: [new Paragraph({ children: [new ImageRun({ type: "png", data: LOGO, transformation: { width: 14, height: 14 } }), new TextRun({ text: "  Handova", font: SERIF, bold: true, size: 19, color: C.deep }), new TextRun({ text: "   " + meta.header, size: 16, color: C.muted })], border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: C.line, space: 6 } } })] }) },
        footers: { default: new Footer({ children: [new Paragraph({ border: { top: { style: BorderStyle.SINGLE, size: 4, color: C.line, space: 6 } }, children: [new TextRun({ text: "handova.org", bold: true, size: 16, color: C.teal }), new TextRun({ text: "   Skills handed over. Capability that stays.      Page ", size: 16, color: C.muted }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: C.muted }), new TextRun({ text: " of ", size: 16, color: C.muted }), new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: C.muted })] })] }) },
        children,
      }],
    });
    return Packer.toBuffer(doc).then((buf) => fs.writeFileSync(out, buf));
  };
  return { P, H1, H2, bullet, num, check, table, box, band, howTo, build, runs, note, C };
}
module.exports = { makeDoc, C };
