// Daily snapshot of public GitHub numbers for my projects.
// Writes data/latest.json, appends to data/history.json and writes one
// shields.io endpoint badge per repo in badges/. Public data only.
import { readFile, writeFile } from "node:fs/promises";

const OWNER = "antomanc";
const REPOS = JSON.parse(await readFile(new URL("../repos.json", import.meta.url)));
const headers = {
  Accept: "application/vnd.github+json",
  "User-Agent": "antomanc-stats",
  ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
};

async function gh(path) {
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

async function allReleases(repo) {
  const out = [];
  for (let page = 1; ; page++) {
    const batch = await gh(`/repos/${OWNER}/${repo}/releases?per_page=100&page=${page}`);
    out.push(...batch);
    if (batch.length < 100) return out;
  }
}

const today = new Date().toISOString().slice(0, 10);
const repos = [];
for (const { name, kind, tagline } of REPOS) {
  const info = await gh(`/repos/${OWNER}/${name}`);
  const releases = (await allReleases(name))
    .filter((r) => !r.draft)
    .map((r) => ({
      tag: r.tag_name,
      date: (r.published_at || r.created_at).slice(0, 10),
      prerelease: r.prerelease,
      downloads: r.assets.reduce((n, a) => n + a.download_count, 0),
    }));
  repos.push({
    name,
    kind,
    tagline: tagline || info.description || "",
    url: info.html_url,
    homepage: info.homepage || null,
    archived: info.archived,
    stars: info.stargazers_count,
    forks: info.forks_count,
    downloads: releases.reduce((n, r) => n + r.downloads, 0),
    latest: releases[0] ? { tag: releases[0].tag, date: releases[0].date } : null,
    releases,
  });
}

await writeFile(
  new URL("../data/latest.json", import.meta.url),
  JSON.stringify({ generated: new Date().toISOString(), owner: OWNER, repos }, null, 2) + "\n",
);

const historyUrl = new URL("../data/history.json", import.meta.url);
let history = {};
try {
  history = JSON.parse(await readFile(historyUrl));
} catch {}
for (const r of repos) {
  const rows = (history[r.name] ||= []).filter((row) => row.date !== today);
  rows.push({ date: today, stars: r.stars, forks: r.forks, downloads: r.downloads });
  history[r.name] = rows.sort((a, b) => a.date.localeCompare(b.date));
}
await writeFile(historyUrl, JSON.stringify(history, null, 1) + "\n");

const fmt = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));
for (const r of repos) {
  await writeFile(
    new URL(`../badges/${r.name}.json`, import.meta.url),
    JSON.stringify({
      schemaVersion: 1,
      label: "downloads",
      message: fmt(r.downloads),
      color: "2f6b3f",
      cacheSeconds: 21600,
    }) + "\n",
  );
}
console.log(repos.map((r) => `${r.name}: ${r.downloads} downloads, ${r.stars} stars`).join("\n"));
