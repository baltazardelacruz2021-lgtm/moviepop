# Reelgood

A React + Vite + Tailwind CSS movie-discovery frontend that browses the supplied VidAPI ID lists and opens movie, TV, and episode embeds in a Vaplayer dialog.

## Run locally

```sh
npm install
npm run dev
```

## Deploy on Vercel

The local `.env.local` file is ignored by Git and is not uploaded to Vercel. In the Vercel project, open **Settings → Environment Variables** and add `TMDB_API_KEY` with the TMDB API Key (v3) value. Enable it for the environments you deploy (Production, Preview, and/or Development), save, and redeploy so the serverless function receives the new variable. Do not prefix this server-only key with `VITE_`.

To check the deployed proxy, open `/api/tmdb/configuration/countries?language=en-US` on the deployed domain. A `503` response means `TMDB_API_KEY` is missing from that deployment environment; a `401` means TMDB rejected the configured key. A successful response returns the country list.

## Catalogs and player

The app's History API router is implemented in `src/route.jsx`, separately from the page UI. Routes include `/` for Movies, `/tv` for TV shows, `/search?q=...` for search, `/genre/{genre}` for genre filters, `/country/{code}` for country filters, `/movie/{id}` and `/show/{id}` for title details, and `/watchlist`. Browser back/forward updates the displayed route. The previous query-string links (`?q=...`, `?movie=...&type=...`, and `?view=watchlist`) are redirected to the matching app route. Watchlist items are saved in this browser so the view survives a reload; sharing the Watchlist URL does not share the browser's saved items.

The Movies and TV shows navigation buttons open the corresponding latest catalog and scroll to its poster list. The catalog displays 30 posters per page with numbered pagination. VidAPI provides real titles, posters, ratings, genres, and episode names without requiring a TMDB API key. The navbar's Country filter uses TMDB country discovery, combined with the selected movie/TV type and genre. TMDB-ID movies are resolved to their IMDb ID before opening the player, with a TMDB-ID fallback when no IMDb ID is available. On narrow screens, the hamburger opens the navigation, search, and watchlist controls.

The Movies catalog also shows TMDB's weekly trending titles above the latest catalog; choose **See more** to append another page. The header search filters loaded catalogs and searches movie/TV titles through TMDB's multi-search API; title search waits until two characters are entered. Use the genre menu in the navbar to filter titles by available metadata. The Vite dev and preview servers provide a local `/api/tmdb` proxy. To use it, create a `.env.local` file with `TMDB_API_KEY=your_key` and restart the server; the key stays server-side. Create a key in [TMDB account settings](https://www.themoviedb.org/settings/api). Alternatively, enter a browser API key in Search settings; that key is stored in the browser's local storage and sent directly to TMDB.

All six files are stored in `public/id-lists/` and loaded on demand:

- `movie_list_imdb.txt` — movie IMDb IDs
- `tv_list_imdb.txt` — TV IMDb IDs
- `eps_list_tmdb.txt` — episode TMDB IDs in `showId_seasonxepisode` format
- `movie_list_tmdb.txt` — movie TMDB IDs
- `tv_list_tmdb.txt` — TV TMDB IDs
- `eps_list_imdb.txt` — episode IMDb IDs in `showId_seasonxepisode` format

The supplied IMDb episode, TMDB movie, and TMDB TV lists are stored in `public/id-lists/` alongside the other catalogs. All ID catalogs load on demand and display 30 entries per page. The lists contain IDs only, not titles or posters, so those entries are ID-labeled. Movie IDs open `/embed/movie/{id}`. TV IDs prompt for season and episode before opening `/embed/tv/{id}/{season}/{episode}`; episode IDs open that same episode format directly. Latest TV-show entries also prompt for an episode, while latest episode entries play directly.

The player dialog uses a responsive 16:9 Vaplayer iframe and displays the synopsis, cast, and an available YouTube trailer below it. TV episode details and season listings also come from TMDB. The player uses the cinematic skin and red accent with autoplay disabled, and playback progress is saved locally. If the embed is blocked, whitelist the site domain in VidAPI's allowed-sites settings.

Replace the files in `public/id-lists/` to update the locally hosted catalogs; VidAPI says the source lists are updated daily.

The supplied VidAPI docs describe listing endpoints, embeds, and player events, but do not document a title-search endpoint or individual metadata lookup for every ID; the site uses TMDB for title search, and ID-only entries remain ID-labeled. The provider also requires the deployed site's domain to be whitelisted in its dashboard before embeds will work. Only use sources you are authorized to embed and distribute; confirm applicable rights and provider terms before publishing or monetizing.
