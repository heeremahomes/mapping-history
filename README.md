# History Mapped

A map of the world with history built in. Scroll the map, slide through the years, and pins fade in and out as their time comes and goes.

## How to open it

Double-click `index.html`. It opens in your browser. You need an internet connection, because the map and the live events load from the web.

## What's in it now

- **Real map** of the whole world, from OpenStreetMap through OpenFreeMap. It's free and needs no account.
- **Timeline** from 3000 BCE to today. The ± control sets how many years either side of the slider are shown.
- **Live events from Wikidata**, the open database behind Wikipedia:
  - At any zoom you get well-known battles, sieges, disasters, earthquakes, eruptions, treaties, revolutions, shipwrecks and major city foundings.
  - Zoom in closer than about a region and you also get everything nearby with a date: buildings, bridges, local events and foundings.
  - Click one to see the Wikipedia summary and picture.
- **Our own curated events**, currently the Grand Rapids set in `js/curated.js`.
- **Trust levels**: Sourced (blue), Wikipedia (teal), Questionable (amber), Story / memory (pink ring).
- **Add a memory** and **comments**. For now these are saved in your own browser only.

## Files

| File | What it does |
|---|---|
| `index.html` | The page |
| `css/app.css` | Look and layout |
| `js/curated.js` | Hand-checked events, with sources |
| `js/wikidata.js` | Pulls live events from Wikidata and summaries from Wikipedia |
| `js/store.js` | Saves your memories and comments in the browser |
| `js/app.js` | Map, timeline, side panel |

## Roadmap

1. Put it online: free static hosting such as Cloudflare Pages or GitHub Pages.
2. A shared database and accounts, so memories and comments are public: Supabase or similar.
3. A contributor application process, and moderation of the trust levels.
4. Photo uploads on places.
5. Our own events database, seeded from Wikidata and corrected by contributors.
