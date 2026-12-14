# Data provenance and methodology

The demo rebuilds the original notebooks' content-based methods using **The Movies Dataset**, published by Rounak Banik in 2017.

- Original: https://www.kaggle.com/datasets/rounakbanik/the-movies-dataset
- Download mirror: https://huggingface.co/datasets/jamil1016/Movie_Dataset/tree/ac90a01
- Inputs: `movies_metadata.csv`, `credits.csv`, `keywords.csv`, `links_small.csv`.
- Source SHA-256 checksums: `web/manifest.json`.

The dataset combines movie metadata originally obtained from TMDB with movie identifiers from GroupLens/MovieLens. The original dataset is published under CC0; the mirror declares no separate license. This project is not endorsed by TMDB or GroupLens. No live TMDB API, poster service, or user viewing history is used. Raw inputs remain local in ignored `.data/`; the demo publishes the derived smaller catalog and recommendation results.

## Changes from the notebooks

Story mode preserves TF-IDF unigrams/bigrams and cosine similarity over overview + tagline, adding a separating space and using supported `min_df=1`. Creative mode preserves count-vector unigrams/bigrams over recurring keywords, top-three cast, director repeated three times, and genres. Names and labels are consistently normalized. Keyword stemming is omitted to avoid an extra dependency; rankings are not a byte-for-byte reproduction of the notebook.

Both models use the same deduplicated TMDB-ID-linked catalog. Adult-flagged entries are excluded, which is not a comprehensive content-rating filter. Recommendations explicitly exclude the selected film, use deterministic tie ordering, and omit zero-similarity matches. Export works in bounded batches rather than storing a full pairwise matrix.

Scores are cosine similarities, not confidence or probability of enjoyment. Story explanations show the highest-contributing shared terms. Creative explanations show actual shared metadata, not causal attribution weights. Title artwork is procedural typography, not official posters. This is a historical snapshot without recent releases or current streaming availability.
