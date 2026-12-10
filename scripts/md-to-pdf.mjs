// Markdown doc → achhi PDF (cover page + table of contents + page numbers).
// Usage: node scripts/md-to-pdf.mjs docs/KT.md docs/KT.pdf
// Pehli baar: pnpm exec playwright install chromium-headless-shell
import { execSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { Marked } from 'marked';
import { chromium } from 'playwright';

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error('Usage: node scripts/md-to-pdf.mjs <input.md> <output.pdf>');
  process.exit(1);
}

const markdown = await readFile(input, 'utf8');

const slug = (text) =>
  text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');

// Pehla "# Title" cover page pe jaata hai, "## Section" table of contents mein
const toc = [];
let title = path.basename(input, '.md');
const marked = new Marked({
  renderer: {
    heading({ tokens, depth, text }) {
      const html = this.parser.parseInline(tokens);
      if (depth === 1) {
        title = text;
        return '';
      }
      const id = slug(text);
      if (depth === 2) toc.push({ id, html });
      return `<h${depth} id="${id}">${html}</h${depth}>`;
    },
  },
});
const body = marked.parse(markdown);

let version = '';
try {
  version = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
} catch {
  // git nahi hai — koi baat nahi
}
const today = new Date().toLocaleDateString('en-IN', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
  :root { --brand: #0B6E5F; --ink: #1f2933; --muted: #5f6b76; --line: #dde3e8; --soft: #f3f7f6; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
         color: var(--ink); font-size: 10.5pt; line-height: 1.55; margin: 0; }
  .cover { height: 250mm; display: flex; flex-direction: column; justify-content: center;
           padding: 0 8mm; border-left: 6mm solid var(--brand); page-break-after: always; }
  .cover .kicker { color: var(--brand); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; font-size: 11pt; }
  .cover h1 { font-size: 30pt; line-height: 1.15; margin: 6mm 0 4mm; }
  .cover .meta { color: var(--muted); font-size: 11pt; }
  .toc { page-break-after: always; }
  .toc h2 { border: none; margin-top: 0; }
  .toc ol { list-style: none; padding-left: 0; }
  .toc li { margin: 2.2mm 0; font-size: 11.5pt; }
  .toc a { color: var(--ink); text-decoration: none; }
  h2 { color: var(--brand); font-size: 17pt; border-bottom: 2px solid var(--brand); padding-bottom: 2mm;
       margin: 0 0 4mm; page-break-before: always; }
  h3 { font-size: 12.5pt; margin: 6mm 0 2mm; }
  h4 { font-size: 11pt; margin: 4mm 0 1.5mm; }
  p, li { orphans: 3; widows: 3; }
  a { color: var(--brand); }
  code { font-family: Menlo, Monaco, Consolas, 'Courier New', monospace; font-size: 8.8pt;
         background: var(--soft); padding: 0.3mm 1.2mm; border-radius: 1mm; }
  pre { background: var(--soft); border: 1px solid var(--line); border-radius: 2mm; padding: 3mm 4mm;
        font-size: 7.6pt; line-height: 1.35; overflow: hidden; white-space: pre; page-break-inside: avoid; }
  /* Box-drawing lines (diagrams) ek hi monospace font se, taaki seedhi rahein */
  pre, pre code { font-family: Menlo, Monaco, 'Courier New', monospace; font-variant-ligatures: none; }
  pre code { background: none; padding: 0; font-size: inherit; }
  table { width: 100%; border-collapse: collapse; margin: 3mm 0 5mm; font-size: 9pt; page-break-inside: auto; }
  tr { page-break-inside: avoid; }
  th { background: var(--brand); color: #fff; text-align: left; font-weight: 600; }
  th, td { border: 1px solid var(--line); padding: 1.6mm 2.2mm; vertical-align: top; }
  tbody tr:nth-child(even) td { background: #fafcfb; }
  blockquote { margin: 3mm 0; padding: 2.5mm 4mm; background: #eef6f4; border-left: 1.2mm solid var(--brand);
               border-radius: 1mm; color: var(--ink); }
  blockquote p { margin: 1mm 0; }
  hr { display: none; }
</style></head>
<body>
  <section class="cover">
    <div class="kicker">Yes Broker</div>
    <h1>${escapeHtml(title)}</h1>
    <div class="meta">Generated ${today}${version ? ` · commit ${version}` : ''}</div>
  </section>
  <section class="toc">
    <h2>Vishay soochi (Contents)</h2>
    <ol>${toc.map((t) => `<li><a href="#${t.id}">${t.html}</a></li>`).join('')}</ol>
  </section>
  ${body}
</body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.pdf({
    path: output,
    format: 'A4',
    printBackground: true,
    margin: { top: '16mm', bottom: '18mm', left: '16mm', right: '16mm' },
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: `<div style="width:100%;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:8pt;color:#8a949c;padding:0 16mm;display:flex;justify-content:space-between;">
      <span>${escapeHtml(title)}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
  });
  console.log(`PDF ban gayi: ${output}`);
} finally {
  await browser.close();
}
