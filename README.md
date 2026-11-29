# Musicloveli

Musicloveli is a personal music-discovery concept: a charcoal-and-silver interface with lilac accents, an original anime listening-room illustration, responsive search, and a compact mobile player/navigation dock.

## Search and playback

Song search uses Apple's public iTunes Search API for the Netherlands storefront. Search results show catalog artwork and playable 30-second previews when available. Full-length playback and catalog/artwork availability remain subject to the provider's terms; the prototype does not offer unrestricted access to commercial recordings.

## Run locally

Open `index.html` in a browser, or start a local static server:

```bash
python3 -m http.server 4173 --bind 0.0.0.0
```

The artwork in `assets/anime-hero.webp` is an original Musicloveli visual. Search requests are made by the browser from `app.js`; no API key is configured.
