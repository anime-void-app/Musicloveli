# Musicloveli

A responsive music discovery and listening concept with original interface artwork.

## Search and playback

The current prototype uses Apple's public iTunes Search API to find songs. Results include catalog artwork and playable 30-second preview clips when available. Full-length playback, catalog availability, and artwork use are controlled by the catalog provider; this prototype does not provide unrestricted access to complete commercial tracks.

## Run locally

Open `index.html` in a browser, or start a local static server:

```bash
python3 -m http.server 4173 --bind 0.0.0.0
```

The catalog query is sent from the browser to the iTunes Search API in `app.js`. No API key is currently configured.
