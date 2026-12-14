# Double Feature — Movie Recommendation

**[Explore the live demo](https://double-feature-films.vercel.app/)**

An interactive browser demo of this project's two content-based movie recommenders. Pick a film, compare **Similar stories** (TF-IDF) with **Creative connections** (cast, director, genres and keywords), and inspect the reasons behind each match.

The prepared catalog contains 9,082 films from a historical dataset. No backend, API key, model server, account, or database is required. Original notebooks are retained.

## Run locally

```sh
python -m http.server 8080 --directory web
```

Open http://localhost:8080. Google Fonts are optional and fall back to system fonts. Use a local HTTP server rather than opening the HTML file directly: recommendations load from small static JSON files.

## Deploy free on Vercel

Import this repository, use **Other** as the framework preset, and leave Root Directory at the repository root. `vercel.json` selects `web` as output with no build command. No environment variables are needed. Pushes to the connected production branch automatically redeploy. Cloudflare Pages can also serve `web` with no build step.

## Rebuild the recommendations

```sh
python -m pip install -r requirements-demo.txt
python scripts/download_data.py
python scripts/build_demo.py
node --test tests/demo.test.cjs
```

The source download is about 231 MB and stays in ignored `.data/`. Export performs sparse vectorization and batched similarity computation. The browser loads the catalog and requests only a small recommendation shard for the selected film; it does not download a full similarity matrix. Shards are cached for the visit, requests have a timeout, and a retry control appears on failure. See [DATA_SOURCES.md](DATA_SOURCES.md) for provenance, checksums, limitations and changes from the notebooks.

Search supports titles, directors and top-billed cast. Click a recommendation title to explore its connections, filter top results by genre, or use **Surprise me**. Selected-film URLs contain a shareable `?film=` identifier. No browsing history or preferences are sent to a backend.

This historical catalog does not include recent releases or current streaming availability. Cosine similarity is not a prediction of enjoyment. Title artwork is generated typography rather than official posters.
