// Renders index.html and llms.txt from data/*.json. Static output on purpose:
// people, search engines and AI agents read the numbers without running JS.
import { readFile, writeFile } from "node:fs/promises";

const read = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url)));
const { generated, repos } = await read("data/latest.json");
const history = await read("data/history.json");
const SITE = "https://antomanc.github.io/stats/";

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (n) => n.toLocaleString("en-US");
const day = generated.slice(0, 10);

function sparkline(rows, key) {
  const pts = rows.map((r) => r[key]);
  if (pts.length < 2) return `<p class="muted small">History starts ${esc(rows[0]?.date ?? day)}; the trend line appears after the second daily snapshot.</p>`;
  const w = 280, h = 56, max = Math.max(...pts), min = Math.min(...pts), span = max - min || 1;
  const xy = pts.map((v, i) => `${((i / (pts.length - 1)) * w).toFixed(1)},${(h - 4 - ((v - min) / span) * (h - 8)).toFixed(1)}`);
  return `<svg viewBox="0 0 ${w} ${h}" class="spark" role="img" aria-label="${esc(key)} from ${esc(rows[0].date)} to ${esc(rows.at(-1).date)}: ${pts[0]} to ${pts.at(-1)}"><polyline points="${xy.join(" ")}" /></svg>`;
}

function releaseBars(releases) {
  const shown = releases.slice(0, 8).reverse();
  if (!shown.length) return `<p class="muted small">No releases yet.</p>`;
  const max = Math.max(1, ...shown.map((r) => r.downloads));
  return `<ul class="bars">${shown
    .map(
      (r) =>
        `<li><span class="tag">${esc(r.tag)}</span><span class="bar"><span style="width:${((r.downloads / max) * 100).toFixed(1)}%"></span></span><span class="n">${num(r.downloads)}</span></li>`,
    )
    .join("")}</ul>`;
}

const totals = repos.reduce((t, r) => ({ downloads: t.downloads + r.downloads, stars: t.stars + r.stars }), { downloads: 0, stars: 0 });

const cards = repos
  .map((r) => {
    const rows = history[r.name] || [];
    return `<article class="card" id="${esc(r.name)}">
  <header><h2><a href="${esc(r.url)}">${esc(r.name)}</a></h2><span class="kind">${esc(r.kind)}</span></header>
  <p>${esc(r.tagline)}</p>
  <dl class="nums">
    <div><dt>Downloads</dt><dd>${num(r.downloads)}</dd></div>
    <div><dt>Stars</dt><dd>${num(r.stars)}</dd></div>
    <div><dt>Latest</dt><dd>${r.latest ? `${esc(r.latest.tag)}<small>${esc(r.latest.date)}</small>` : "—"}</dd></div>
  </dl>
  <h3>Downloads over time</h3>${sparkline(rows, "downloads")}
  <h3>Downloads per release</h3>${releaseBars(r.releases)}
  <p class="links"><a href="${esc(r.url)}">Source</a>${r.latest ? ` · <a href="${esc(r.url)}/releases/latest">Latest release</a>` : ""}${r.homepage ? ` · <a href="${esc(r.homepage)}">Website</a>` : ""}</p>
</article>`;
  })
  .join("\n");

const jsonld = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "Open-source projects by Antonio Mancini",
  url: SITE,
  dateModified: day,
  itemListElement: repos.map((r, i) => ({
    "@type": "ListItem",
    position: i + 1,
    item: {
      "@type": r.kind.startsWith("Android") ? "SoftwareApplication" : "SoftwareSourceCode",
      name: r.name,
      description: r.tagline,
      url: r.homepage || r.url,
      codeRepository: r.url,
      ...(r.kind.startsWith("Android") ? { operatingSystem: "Android", applicationCategory: "MobileApplication", offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" } } : {}),
      author: { "@type": "Person", name: "Antonio Mancini", url: "https://github.com/antomanc" },
    },
  })),
};

const description = `Live download and star counts for Antonio Mancini's open-source projects: ${repos.map((r) => r.name).join(", ")}. Updated daily from the GitHub API.`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Project stats · antomanc</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}">
<link rel="alternate" type="application/json" href="data/latest.json" title="Latest numbers (JSON)">
<link rel="alternate" type="text/plain" href="llms.txt" title="Summary for AI agents">
<meta property="og:type" content="website">
<meta property="og:title" content="Project stats · antomanc">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}">
<script type="application/ld+json">${JSON.stringify(jsonld)}</script>
<style>
:root{--bg:#f7f6f2;--card:#fff;--fg:#1c1b18;--muted:#6b675e;--line:#e4e1d8;--accent:#2f6b3f;--accent-soft:#d9e8dc}
@media (prefers-color-scheme:dark){:root{--bg:#121210;--card:#1b1b18;--fg:#ecebe6;--muted:#9d998e;--line:#2e2d29;--accent:#7cc08d;--accent-soft:#24382a}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1080px;margin:0 auto;padding:40px 16px 64px}
h1{font-size:clamp(1.8rem,4vw,2.6rem);line-height:1.1;margin:0 0 8px;letter-spacing:-.02em}
.lede{color:var(--muted);max-width:60ch;margin:0 0 28px}
.totals{display:flex;gap:32px;flex-wrap:wrap;margin:0 0 32px;padding:0}
.totals div{display:flex;flex-direction:column}
.totals dt,.nums dt{color:var(--muted);font-size:.8rem;text-transform:uppercase;letter-spacing:.06em}
.totals dd{margin:0;font-size:2rem;font-weight:650;font-variant-numeric:tabular-nums}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:20px;display:flex;flex-direction:column}
.card header{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.card h2{margin:0;font-size:1.25rem}
.card h2 a{color:inherit;text-decoration:none}
.card h2 a:hover{color:var(--accent)}
.card p{margin:8px 0}
.kind{font-size:.75rem;color:var(--muted);white-space:nowrap}
.nums{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0}
.nums dd{margin:0;font-size:1.3rem;font-weight:600;font-variant-numeric:tabular-nums}
.nums small{display:block;font-size:.72rem;color:var(--muted);font-weight:400}
h3{font-size:.8rem;color:var(--muted);font-weight:500;margin:14px 0 6px;text-transform:uppercase;letter-spacing:.06em}
.spark{width:100%;height:56px}
.spark polyline{fill:none;stroke:var(--accent);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
.bars{list-style:none;margin:0;padding:0;display:grid;gap:4px;font-size:.8rem;font-variant-numeric:tabular-nums}
.bars li{display:grid;grid-template-columns:72px 1fr 44px;gap:8px;align-items:center}
.bars .tag{color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bars .bar{background:var(--accent-soft);border-radius:4px;height:10px;overflow:hidden}
.bars .bar span{display:block;height:100%;background:var(--accent);border-radius:4px;min-width:2px}
.bars .n{text-align:right}
.links{margin-top:auto;padding-top:12px;font-size:.9rem}
a{color:var(--accent)}
.muted{color:var(--muted)}.small{font-size:.85rem}
footer{margin-top:40px;color:var(--muted);font-size:.85rem}
</style>
</head>
<body>
<main>
<h1>Project stats</h1>
<p class="lede">Downloads and stars for the open-source apps and tools I build. Downloads are GitHub release asset downloads; installs through stores, Obtainium updates of the same file and the TrainerBridge web flasher are counted only when they fetch a release asset.</p>
<dl class="totals">
  <div><dt>Total downloads</dt><dd>${num(totals.downloads)}</dd></div>
  <div><dt>Total stars</dt><dd>${num(totals.stars)}</dd></div>
  <div><dt>Projects</dt><dd>${repos.length}</dd></div>
</dl>
<section class="grid">
${cards}
</section>
<footer>Updated ${esc(day)} by a daily GitHub Action. Raw data: <a href="data/latest.json">latest.json</a> · <a href="data/history.json">history.json</a> · <a href="llms.txt">llms.txt</a> · <a href="https://github.com/antomanc/stats">source</a> · <a href="https://github.com/antomanc">github.com/antomanc</a></footer>
</main>
</body>
</html>
`;

const llms = `# Antonio Mancini's open-source projects

> Free, open-source apps and tools by Antonio Mancini (github.com/antomanc). The Android apps are local-first: no account, no ads, no tracking. Numbers updated ${day}.

${repos
  .map(
    (r) =>
      `## ${r.name} (${r.kind})\n${r.tagline}\n- Source: ${r.url}\n${r.homepage ? `- Website: ${r.homepage}\n` : ""}${r.latest ? `- Latest release: ${r.latest.tag} (${r.latest.date}), ${r.url}/releases/latest\n` : ""}- ${num(r.downloads)} downloads, ${num(r.stars)} stars`,
  )
  .join("\n\n")}

## Data
- ${SITE}data/latest.json
- ${SITE}data/history.json
`;

await writeFile(new URL("../index.html", import.meta.url), html);
await writeFile(new URL("../llms.txt", import.meta.url), llms);
