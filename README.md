# stats

Daily download and star counts for my open-source projects, published at **https://antomanc.github.io/stats/**.

A GitHub Action runs every morning: `scripts/collect.mjs` reads public numbers from the GitHub API (release asset downloads, stars, forks), appends them to `data/history.json`, and writes a [shields.io endpoint badge](https://shields.io/badges/endpoint-badge) per repo in `badges/`. `scripts/render.mjs` turns the data into a static `index.html` and an `llms.txt`, so people, search engines and AI agents can read the numbers without running JavaScript.

Add a project by editing `repos.json`.

## Badge

```md
![Downloads](https://img.shields.io/endpoint?url=https://antomanc.github.io/stats/badges/kateki.json)
```
