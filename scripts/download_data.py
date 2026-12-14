"""Recover the public source data used in the original notebooks (not user data)."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlretrieve

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / '.data'
DATA.mkdir(exist_ok=True)
BASE = 'https://huggingface.co/datasets/jamil1016/Movie_Dataset/resolve/ac90a01/'

def download(name):
    path = DATA / name
    if path.exists():
        print(f'Already downloaded: {name}', flush=True)
        return
    temporary = path.with_suffix('.download')
    print(f'Downloading {name}', flush=True)
    urlretrieve(BASE + name, temporary)
    temporary.replace(path)
    print(f'Finished {name}: {path.stat().st_size:,} bytes', flush=True)

if __name__ == '__main__':
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(download, ['movies_metadata.csv', 'credits.csv', 'keywords.csv', 'links_small.csv']))
