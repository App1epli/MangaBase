# MangaBase

A quiet place to find manga and read it.

MangaBase is a catalogue and online reader in one: search across thousands of titles, filter by genre, open a title and start reading in the browser — your place in every series is remembered.

## Features

- **Catalogue** — full-text search, combinable genre filters, year, status and chapter-count filters, infinite scroll.
- **Title pages** — synopsis, tags, stats and the complete chapter list with search, ordering and read markers.
- **Reader** — continuous strip or page-by-page mode, adjustable strip width, original or data-saver quality, chapter switcher and keyboard navigation.
- **Progress** — the last page of every series is saved; “Continue reading” picks up exactly where you stopped.
- **Accounts** — favourites and personal ratings.

### Reader shortcuts

| Key | Action |
| --- | --- |
| `←` `→` | Previous / next page |
| `[` `]` | Previous / next chapter |
| `F` | Hide the interface |
| `/` | Focus search (outside the reader) |

## Stack

| Part | Technology |
| --- | --- |
| Frontend | Angular 21, signals, SSR / prerendering |
| Manga API | Node.js, MangaDex API |
| Accounts | Django REST Framework, JWT |
| Hosting | Vercel (static app + serverless API) |

## Project structure

```
manga-catalogue/   Angular application
mangahook-api/     Manga API: catalogue, search, chapters, image proxy
api/               Vercel serverless entry for the manga API
backend/           Django service for accounts, reviews and reading lists
```

## Running locally

Requires Node.js 20+ and Python 3.10+.

**Manga API** — `http://localhost:3000`

```bash
cd mangahook-api/server
npm install
npm start
```

**Frontend** — `http://localhost:4200`

```bash
cd manga-catalogue
npm install
npm start
```

**Accounts service** (optional) — `http://localhost:8000`

```bash
cd backend
python -m venv venv
source venv/Scripts/activate   # macOS / Linux: source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

The development server proxies `/api/mangahook` to the manga API and `/api/auth` to the accounts service (see `manga-catalogue/proxy.conf.json`).

## Deployment

Import the repository into Vercel with the repository root as the project root — everything else is configured in `vercel.json`.

- The Angular app is built and served as static files with an SPA fallback.
- The manga API runs as a serverless function at `/api/mangahook/*`; no separate server is needed.
- The accounts service is not part of the Vercel build and should be hosted separately if registration is required.

## API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/mangahook/mangaList?page=&category=` | Catalogue page |
| `GET` | `/api/mangahook/search/:query?page=` | Search by title |
| `GET` | `/api/mangahook/manga/:id` | Title details and chapter list |
| `GET` | `/api/mangahook/manga/:id/:chapterId` | Chapter pages and neighbouring chapters |
| `GET` | `/api/mangahook/image?url=` | Chapter image proxy |

Manga data and images are provided by [MangaDex](https://mangadex.org).
