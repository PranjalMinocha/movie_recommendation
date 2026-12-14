"""Export real content-based recommendations for static browser hosting."""
import ast
import hashlib
import json
from collections import Counter
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer, CountVectorizer

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / '.data'
WEB = ROOT / 'web'

def parsed(value):
    try:
        result = ast.literal_eval(value) if isinstance(value, str) else value
        return result if isinstance(result, list) else []
    except (ValueError, SyntaxError):
        return []

def compact(value):
    return ''.join(c for c in value.lower() if c.isalnum())

def dump(name, variable, value):
    text = json.dumps(value, separators=(',', ':'), ensure_ascii=False, allow_nan=False)
    (WEB / name).write_text(f'window.{variable}={text};\n', encoding='utf-8')
    print(f'{name}: {len(text.encode()):,} bytes', flush=True)

def main():
    metadata = pd.read_csv(DATA / 'movies_metadata.csv', low_memory=False)
    metadata['id'] = pd.to_numeric(metadata['id'], errors='coerce')
    links = pd.read_csv(DATA / 'links_small.csv')
    ids = set(pd.to_numeric(links['tmdbId'], errors='coerce').dropna().astype(int))
    metadata = metadata[metadata['id'].isin(ids) & metadata['title'].notna()].copy()
    metadata = metadata[metadata['adult'].astype(str).str.lower() != 'true']
    metadata['id'] = metadata['id'].astype(int)
    metadata = metadata.drop_duplicates('id').sort_values('id')
    wanted = set(metadata['id'])
    # Parse credits in chunks rather than materializing the 190 MB full dataset.
    credit_rows = []
    for chunk in pd.read_csv(DATA / 'credits.csv', chunksize=2000):
        credit_rows.append(chunk[chunk['id'].isin(wanted)])
    credits = pd.concat(credit_rows).drop_duplicates('id')
    keywords = pd.read_csv(DATA / 'keywords.csv').drop_duplicates('id')
    frame = metadata.merge(credits, on='id').merge(keywords, on='id').fillna('')
    movies = []
    for _, row in frame.iterrows():
        cast = [x['name'] for x in parsed(row['cast'])[:3] if 'name' in x]
        directors = [x['name'] for x in parsed(row['crew']) if x.get('job') == 'Director']
        movies.append({
            'id': int(row['id']), 'title': str(row['title']),
            'year': str(row['release_date'])[:4],
            'overview': str(row['overview']), 'tagline': str(row['tagline']),
            'genres': [x['name'] for x in parsed(row['genres']) if 'name' in x],
            'cast': cast, 'director': directors[0] if directors else '',
            'keywords': [x['name'] for x in parsed(row['keywords']) if 'name' in x],
            'votes': int(float(row['vote_count'] or 0)),
            'rating': float(row['vote_average'] or 0),
        })
    keyword_counts = Counter(k for m in movies for k in m['keywords'])
    descriptions = [' '.join([m['overview'], m['tagline']]) for m in movies]
    soups = [' '.join([compact(k) for k in m['keywords'] if keyword_counts[k] > 1]
                     + [compact(c) for c in m['cast']]
                     + ([compact(m['director'])] * 3 if m['director'] else [])
                     + [compact(g) for g in m['genres']]) for m in movies]
    models = {
        'story': (TfidfVectorizer(ngram_range=(1, 2), stop_words='english', min_df=1), descriptions),
        'creative': (CountVectorizer(ngram_range=(1, 2), stop_words='english'), soups),
    }
    results = {}
    from sklearn.preprocessing import normalize
    for mode, (vectorizer, texts) in models.items():
        print(f'Computing {mode} for {len(movies)} films', flush=True)
        matrix = normalize(vectorizer.fit_transform(texts), copy=False)
        terms = vectorizer.get_feature_names_out()
        recommendations = []
        for start in range(0, len(movies), 96):
            similarities = (matrix[start:start + 96] @ matrix.T).toarray()
            for offset, scores in enumerate(similarities):
                query = start + offset
                scores[query] = -1
                chosen = np.argsort(-scores, kind='stable')[:12]
                rows = []
                for idx in chosen:
                    if scores[idx] <= 0:
                        continue
                    shared = []
                    if mode == 'story':
                        product = matrix[query].multiply(matrix[idx]).tocoo()
                        best = np.argsort(-product.data, kind='stable')[:4]
                        shared = [str(terms[product.col[t]]) for t in best]
                    rows.append([int(idx), round(float(scores[idx]), 5), shared])
                recommendations.append(rows)
        results[mode] = recommendations
    for m in movies:
        m['keywords'] = [k for k in m['keywords'] if keyword_counts[k] > 1]
    WEB.mkdir(exist_ok=True)
    dump('catalog.js', 'MOVIES', movies)
    shards = WEB / 'recommendations'
    shards.mkdir(exist_ok=True)
    for start in range(0, len(movies), 100):
        payload = {mode: rows[start:start + 100] for mode, rows in results.items()}
        (shards / f'{start // 100}.json').write_text(json.dumps(payload, separators=(',', ':')), encoding='utf-8')
    print(f'Exported {(len(movies) + 99) // 100} recommendation shards', flush=True)
    manifest = {'count': len(movies), 'recommendationsPerFilm': 12,
                'dataset': 'The Movies Dataset — Rounak Banik (2017 snapshot)',
                'source': 'https://www.kaggle.com/datasets/rounakbanik/the-movies-dataset',
                'sha256': {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(DATA.glob('*.csv'))}}
    (WEB / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    print(f'Done: {len(movies)} films', flush=True)

if __name__ == '__main__':
    main()
