// Builds SwiftPro-User-Manual.docx from content/*.cjs and screenshots/*.png.
//
//   node build.cjs
//
// Each content file exports an array of blocks:
//   { h1 | h2 | h3: "text" }
//   { p: "text with **bold**" }
//   { steps: ["...", "..."] }      numbered list
//   { bullets: ["...", "..."] }
//   { note: "text" } / { tip: "text" }
//   { table: { head: [..], rows: [[..]], widths: [..] } }   widths in % of page
//   { shot: "file-name-without-ext", caption: "..." }
//   { pagebreak: true }
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell,
  HeadingLevel, AlignmentType, LevelFormat, WidthType, ShadingType, BorderStyle,
  TableOfContents, Header, Footer, PageNumber, PageBreak, VerticalAlign,
} = require("docx");

const root = path.resolve(__dirname, "..");
const shotsDir = path.join(root, "screenshots");
const contentDir = path.join(root, "content");

const FONT = "Arial";
const NAVY = "1F3A5F";
const GOLD = "C8963E";
const GREY = "5B6573";
const CONTENT_DXA = 9360; // US Letter, 1" margins
const CONTENT_PX = 624;   // 6.5in at 96dpi

const missing = [];
let listInstance = 0;

const runs = (text, base = {}) =>
  String(text).split("**").map((part, i) =>
    new TextRun({ text: part, bold: i % 2 === 1 || base.bold, font: FONT, size: base.size ?? 22, color: base.color, italics: base.italics }),
  ).filter((r, i, a) => a.length === 1 || true);

const para = (text, opts = {}) =>
  new Paragraph({ children: runs(text, opts.run), spacing: { after: 140, line: 300 }, ...opts.para });

const pngSize = (file) => {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), data: b };
};

const cellBorder = { style: BorderStyle.SINGLE, size: 4, color: "C9D1DB" };
const borders = { top: cellBorder, bottom: cellBorder, left: cellBorder, right: cellBorder };

function callout(label, text, fill, bar) {
  return new Table({
    width: { size: CONTENT_DXA, type: WidthType.DXA },
    columnWidths: [CONTENT_DXA],
    rows: [new TableRow({ children: [new TableCell({
      width: { size: CONTENT_DXA, type: WidthType.DXA },
      shading: { type: ShadingType.CLEAR, fill },
      margins: { top: 110, bottom: 110, left: 180, right: 180 },
      borders: {
        top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        left: { style: BorderStyle.SINGLE, size: 24, color: bar },
      },
      children: [new Paragraph({ spacing: { after: 0, line: 290 }, children: [
        new TextRun({ text: label + "  ", bold: true, font: FONT, size: 21, color: bar }),
        ...runs(text, { size: 21 }),
      ] })],
    })] })],
  });
}

function render(block) {
  if (block.h1) return [new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [new TextRun({ text: block.h1 })] })];
  if (block.h2) return [new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: block.h2 })] })];
  if (block.h3) return [new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text: block.h3 })] })];
  if (block.p) return [para(block.p)];
  if (block.pagebreak) return [new Paragraph({ children: [new PageBreak()] })];
  if (block.steps) {
    const instance = ++listInstance;
    return block.steps.map((s) => new Paragraph({
      numbering: { reference: "steps", level: 0, instance },
      spacing: { after: 90, line: 290 }, children: runs(s),
    }));
  }
  if (block.bullets) {
    return block.bullets.map((s) => new Paragraph({
      numbering: { reference: "bullets", level: 0 },
      spacing: { after: 80, line: 290 }, children: runs(s),
    }));
  }
  if (block.note) return [callout("Note", block.note, "FFF7E6", GOLD), new Paragraph({ spacing: { after: 100 }, children: [] })];
  if (block.tip) return [callout("Tip", block.tip, "EAF2FB", NAVY), new Paragraph({ spacing: { after: 100 }, children: [] })];
  if (block.table) {
    const { head, rows, widths } = block.table;
    const w = (widths || head.map(() => 100 / head.length)).map((p) => Math.round((CONTENT_DXA * p) / 100));
    w[w.length - 1] += CONTENT_DXA - w.reduce((a, b) => a + b, 0);
    const cell = (text, i, isHead) => new TableCell({
      width: { size: w[i], type: WidthType.DXA }, borders,
      verticalAlign: VerticalAlign.TOP,
      shading: isHead ? { type: ShadingType.CLEAR, fill: NAVY } : undefined,
      margins: { top: 70, bottom: 70, left: 110, right: 110 },
      children: [new Paragraph({ spacing: { after: 0, line: 270 }, children: runs(text, { size: 20, bold: isHead, color: isHead ? "FFFFFF" : undefined }) })],
    });
    return [
      new Table({
        width: { size: CONTENT_DXA, type: WidthType.DXA }, columnWidths: w,
        rows: [
          new TableRow({ tableHeader: true, children: head.map((t, i) => cell(t, i, true)) }),
          ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((t, i) => cell(t, i, false)) })),
        ],
      }),
      new Paragraph({ spacing: { after: 140 }, children: [] }),
    ];
  }
  if (block.shot) {
    const file = path.join(shotsDir, block.shot + ".png");
    const caption = new Paragraph({
      alignment: AlignmentType.CENTER, spacing: { before: 60, after: 220 },
      children: [new TextRun({ text: block.caption || "", italics: true, font: FONT, size: 18, color: GREY })],
    });
    if (!fs.existsSync(file)) {
      missing.push(block.shot);
      return [new Paragraph({
        alignment: AlignmentType.CENTER, spacing: { before: 120, after: 60 },
        border: { top: cellBorder, bottom: cellBorder, left: cellBorder, right: cellBorder },
        children: [new TextRun({ text: `[ Screenshot to add: ${block.caption || block.shot} ]`, font: FONT, size: 20, color: GREY })],
      }), caption];
    }
    const { w, h, data } = pngSize(file);
    const maxH = block.maxH || 520;
    let width = CONTENT_PX, height = Math.round((h / w) * CONTENT_PX);
    if (height > maxH) { height = maxH; width = Math.round((w / h) * maxH); }
    return [new Paragraph({
      alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 0 },
      border: { top: cellBorder, bottom: cellBorder, left: cellBorder, right: cellBorder },
      children: [new ImageRun({ type: "png", data, transformation: { width, height },
        altText: { title: block.caption || block.shot, description: block.caption || block.shot, name: block.shot } })],
    }), caption];
  }
  throw new Error("Unknown block: " + JSON.stringify(block));
}

const files = fs.readdirSync(contentDir).filter((f) => f.endsWith(".cjs")).sort();
const body = files.flatMap((f) => require(path.join(contentDir, f)).flatMap(render));
const meta = require(path.join(root, "manual.config.cjs"));

const logoFile = path.join(root, "assets", "logo.png");
const cover = [
  new Paragraph({ spacing: { before: 2400, after: 0 }, children: [] }),
  ...(fs.existsSync(logoFile) ? (() => {
    const { w, h, data } = pngSize(logoFile);
    return [new Paragraph({ spacing: { after: 500 }, children: [new ImageRun({ type: "png", data, transformation: { width: 220, height: Math.round((h / w) * 220) } })] })];
  })() : []),
  new Paragraph({ spacing: { after: 160 }, children: [new TextRun({ text: meta.title, font: FONT, size: 72, bold: true, color: NAVY })] }),
  new Paragraph({ spacing: { after: 500 }, border: { bottom: { style: BorderStyle.SINGLE, size: 18, color: GOLD, space: 14 } },
    children: [new TextRun({ text: meta.subtitle, font: FONT, size: 32, color: GREY })] }),
  new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: meta.audience, font: FONT, size: 22 })] }),
  new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: `Application version ${meta.appVersion}  |  Document version ${meta.docVersion}  |  ${meta.date}`, font: FONT, size: 20, color: GREY })] }),
  new Paragraph({ children: [new PageBreak()] }),
  new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: "Contents", font: FONT, size: 36, bold: true, color: NAVY })] }),
  new TableOfContents("Contents", { hyperlink: true, headingStyleRange: "1-2" }),
];

const heading = (size, color, before, after) => ({
  run: { font: FONT, size, bold: true, color },
  paragraph: { spacing: { before, after }, keepNext: true },
});

const doc = new Document({
  creator: "SwiftPro", title: meta.title, description: meta.subtitle,
  features: { updateFields: true },
  styles: {
    default: {
      document: { run: { font: FONT, size: 22 } },
      heading1: heading(40, NAVY, 0, 240),
      heading2: heading(30, NAVY, 360, 160),
      heading3: heading(24, "2B2F36", 260, 110),
    },
  },
  numbering: { config: [
    { reference: "steps", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 360 } }, run: { bold: true, color: NAVY } } }] },
    { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 300 } } } }] },
  ] },
  sections: [
    { properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } }, children: cover },
    {
      properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1200, left: 1440, right: 1440 }, pageNumbers: { start: 1 } } },
      headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "C9D1DB", space: 6 } },
        children: [new TextRun({ text: meta.title, font: FONT, size: 16, color: GREY })] })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: "Page ", font: FONT, size: 16, color: GREY }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: GREY })] })] }) },
      children: body,
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  const out = path.join(root, meta.output);
  fs.writeFileSync(out, buf);
  console.log(`Wrote ${out} (${Math.round(buf.length / 1024)} KB)`);
  if (missing.length) console.log(`Missing screenshots (${missing.length}): ${missing.join(", ")}`);
});
