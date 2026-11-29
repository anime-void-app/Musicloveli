# Musicloveli

Personal music-discovery interface: charcoal, silver, white and violet styling, original anime listening-room artwork, responsive mobile navigation, and a full-screen listening view.

## Music catalogue

Search uses the Internet Archive advanced search API. The app looks up the item metadata and only offers MP3 files whose item metadata declares a Creative Commons or public-domain license. These are full files, not 30-second previews. Popular commercial tracks may not be available; the interface links to each item's license. Streaming and artwork come from archive.org.

## Run locally

Open `index.html` in a browser, or start a static server:

```bash
python3 -m http.server 4173 --bind 0.0.0.0
```

The archive search and metadata lookups are made directly by the browser in `app.js`; the prototype uses no API key.
