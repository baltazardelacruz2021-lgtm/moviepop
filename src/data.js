export const catalogTypes = [
  { id: "movies", label: "Movies", type: "movie" },
  { id: "tv", label: "TV shows", type: "tv" },
  { id: "episodes", label: "Episodes", type: "episode" },
];
export const idCatalogs = [
  { id: "movies-imdb", label: "Movies · IMDb", fileName: "movie_list_imdb.txt", type: "movie", idKind: "imdb" },
  { id: "movies-tmdb", label: "Movies · TMDB", fileName: "movie_list_tmdb.txt", type: "movie", idKind: "tmdb" },
  { id: "tv-imdb", label: "TV shows · IMDb", fileName: "tv_list_imdb.txt", type: "tv", idKind: "imdb" },
  { id: "tv-tmdb", label: "TV shows · TMDB", fileName: "tv_list_tmdb.txt", type: "tv", idKind: "tmdb" },
  { id: "episodes-tmdb", label: "Episodes · TMDB", fileName: "eps_list_tmdb.txt", type: "episode", idKind: "tmdb" },
  { id: "episodes-imdb", label: "Episodes · IMDb", fileName: "eps_list_imdb.txt", type: "episode", idKind: "imdb" },
];
const latestCatalogPaths = {
  movies: "movies",
  tv: "tvshows",
  episodes: "episodes",
};
export const PAGE_SIZE = 30;
const VIDAPI_PAGE_SIZE = 24;
const VIDAPI_BASE_URL = "https://vidapi.ru";
export const TMDB_API_KEY_STORAGE = "reelgood:tmdb-api-key";
export const WATCHLIST_STORAGE = "moviepop:watchlist";
export const tmdbGenres = {
  movie: {
    12: "Adventure",
    14: "Fantasy",
    16: "Animation",
    18: "Drama",
    27: "Horror",
    28: "Action",
    35: "Comedy",
    36: "History",
    37: "Western",
    53: "Thriller",
    80: "Crime",
    99: "Documentary",
    878: "Science Fiction",
    9648: "Mystery",
    10402: "Music",
    10749: "Romance",
    10751: "Family",
    10752: "War",
    10770: "TV Movie",
  },
  tv: {
    16: "Animation",
    18: "Drama",
    35: "Comedy",
    37: "Western",
    80: "Crime",
    99: "Documentary",
    9648: "Mystery",
    10751: "Family",
    10759: "Action & Adventure",
    10762: "Kids",
    10763: "News",
    10764: "Reality",
    10765: "Sci-Fi & Fantasy",
    10766: "Soap",
    10767: "Talk",
    10768: "War & Politics",
  },
};

export function readSavedFilms() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(WATCHLIST_STORAGE) || "[]");
    if (!Array.isArray(stored)) return [];
    return stored.filter((film) =>
      film &&
      typeof film.id === "string" &&
      typeof film.title === "string" &&
      typeof film.providerId === "string" &&
      ["movie", "tv", "tv-episode"].includes(film.mediaType),
    );
  } catch {
    return [];
  }
}

export function makeCatalogItem(catalogType, rawId) {
  const spec = idCatalogs.find((type) => type.id === catalogType);
  if (spec.type === "episode") {
    const match = spec.idKind === "imdb"
      ? /^(tt\d+)_(\d+)x(\d+)$/i.exec(rawId)
      : /^(\d+)_(\d+)x(\d+)$/i.exec(rawId);
    if (!match) return null;
    const [, showId, season, episode] = match;
    return {
      id: `${catalogType}:${rawId}`,
      title: `${spec.idKind.toUpperCase()} ${showId} · S${season.padStart(2, "0")} E${episode.padStart(2, "0")}`,
      genre: "TV episode",
      rating: "",
      description: `Episode from the VidAPI ${spec.idKind.toUpperCase()} list (${rawId}).`,
      providerId: showId,
      mediaType: "tv-episode",
      season: Number(season),
      episode: Number(episode),
      progressKey: `reelgood:progress:${catalogType}:${rawId}`,
      playerPath: `/embed/tv/${encodeURIComponent(showId)}/${season}/${episode}`,
    };
  }

  const isMovie = spec.type === "movie";
  return {
    id: `${catalogType}:${rawId}`,
    title: `${spec.idKind.toUpperCase()} ${isMovie ? "movie" : "TV show"} · ${rawId}`,
    genre: isMovie ? "Movie" : "TV show",
    rating: "",
    description: `${isMovie ? "Movie" : "TV show"} from the VidAPI ${spec.idKind.toUpperCase()} list (${rawId}).`,
    providerId: rawId,
    mediaType: spec.type,
    progressKey: `reelgood:progress:${catalogType}:${rawId}`,
    playerPath: isMovie ? `/embed/movie/${encodeURIComponent(rawId)}` : null,
  };
}

function validProviderId(imdbId, tmdbId) {
  if (typeof imdbId === "string" && /^tt\d+$/.test(imdbId)) return imdbId;
  if (/^\d+$/.test(String(tmdbId || ""))) return String(tmdbId);
  return null;
}

export function isProviderIdQuery(query) {
  return /^(?:tt\d+|\d+(?:_\d+x\d+)?|tt\d+_\d+x\d+)$/i.test(query.trim());
}

export function getPaginationItems(page, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const start = Math.max(2, Math.min(page - 1, totalPages - 2));
  const end = Math.min(totalPages - 1, Math.max(page + 1, 3));
  const items = [1];
  if (start > 2) items.push("start-ellipsis");
  for (let number = start; number <= end; number += 1) items.push(number);
  if (end < totalPages - 1) items.push("end-ellipsis");
  items.push(totalPages);
  return items;
}

function mapLatestItem(catalogType, item, index) {
  if (!item || typeof item !== "object") return null;

  if (catalogType === "episodes") {
    const showId = validProviderId(item.show_imdb_id, item.show_tmdb_id);
    const season = Number(item.season_number);
    const episode = Number(item.episode_number);
    if (!showId || !Number.isInteger(season) || season < 0 || !Number.isInteger(episode) || episode < 1) {
      return null;
    }

    const showTitle = typeof item.show_title === "string" ? item.show_title : `TMDB ${item.show_tmdb_id}`;
    const episodeTitle = typeof item.episode_title === "string" ? item.episode_title : "";
    const progressKey = `reelgood:progress:latest:${catalogType}:${showId}:${season}:${episode}`;
    return {
      id: `latest:${catalogType}:${showId}:${season}:${episode}`,
      title: `${showTitle} · S${String(season).padStart(2, "0")} E${String(episode).padStart(2, "0")}${episodeTitle ? ` · ${episodeTitle}` : ""}`,
      genre: "TV episode",
      rating: "",
      year: typeof item.air_date === "string" ? item.air_date.slice(0, 4) : "",
      description: episodeTitle || `Episode from ${showTitle}.`,
      providerId: showId,
      mediaType: "tv-episode",
      season,
      episode,
      progressKey,
      playerPath: `/embed/tv/${encodeURIComponent(showId)}/${season}/${episode}`,
    };
  }

  const isMovie = catalogType === "movies";
  const providerId = validProviderId(item.imdb_id, item.tmdb_id);
  if (!providerId || typeof item.title !== "string" || !item.title.trim()) return null;

  const genres = typeof item.genre === "string"
    ? item.genre.split(",").map((genre) => genre.trim()).filter(Boolean)
    : [];
  const image = typeof item.poster_url === "string" && item.poster_url.startsWith("https://")
    ? item.poster_url
    : null;
  return {
    id: `latest:${catalogType}:${providerId || index}`,
    title: item.title.trim(),
    year: String(item.year || ""),
    genre: genres[0] || (isMovie ? "Movie" : "TV show"),
    rating: Number.isFinite(Number(item.rating)) ? Number(item.rating).toFixed(1) : "",
    image,
    genres,
    description: `${item.title.trim()}${item.year ? ` (${item.year})` : ""}`,
    hasSynopsis: false,
    providerId,
    mediaType: isMovie ? "movie" : "tv",
    progressKey: `reelgood:progress:latest:${catalogType}:${providerId}`,
    playerPath: isMovie ? `/embed/movie/${encodeURIComponent(providerId)}` : null,
  };
}

export async function fetchLatestCatalog(catalogType, page, signal) {
  const endpoint = latestCatalogPaths[catalogType];
  async function fetchSourcePage(sourcePage) {
    const response = await fetch(`${VIDAPI_BASE_URL}/${endpoint}/latest/page-${sourcePage}.json`, {
      signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      throw new Error(`VidAPI returned HTTP ${response.status} for the ${catalogType} catalog.`);
    }

    const payload = await response.json();
    if (!payload || !Array.isArray(payload.items)) {
      throw new Error("VidAPI returned an unexpected catalog response.");
    }
    return payload;
  }

  const startIndex = (page - 1) * PAGE_SIZE;
  const sourcePage = Math.floor(startIndex / VIDAPI_PAGE_SIZE) + 1;
  const sourceOffset = startIndex % VIDAPI_PAGE_SIZE;
  const firstPayload = await fetchSourcePage(sourcePage);
  let sourceItems = firstPayload.items;
  const sourceTotalPages = Number(firstPayload.total_pages) || 1;
  if (sourceOffset + PAGE_SIZE > sourceItems.length && sourcePage < sourceTotalPages) {
    const nextPayload = await fetchSourcePage(sourcePage + 1);
    sourceItems = [...sourceItems, ...nextPayload.items];
  }

  const items = sourceItems
    .map((item, index) => mapLatestItem(catalogType, item, startIndex + index))
    .filter(Boolean)
    .slice(sourceOffset, sourceOffset + PAGE_SIZE);
  const total = Number(firstPayload.total) || items.length;
  return {
    items,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function fetchIdList(catalogType, signal) {
  const spec = idCatalogs.find((type) => type.id === catalogType);
  const baseUrl = new URL(import.meta.env.BASE_URL, window.location.origin);
  const url = new URL(`id-lists/${encodeURIComponent(spec.fileName)}`, baseUrl);
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Could not load ${spec.fileName} (HTTP ${response.status}).`);
  }

  const contents = await response.text();
  const isValidId = spec.type === "episode"
    ? spec.idKind === "imdb" ? /^tt\d+_\d+x\d+$/i : /^\d+_\d+x\d+$/i
    : spec.idKind === "imdb" ? /^tt\d+$/ : /^\d+$/;
  const ids = contents.split(/\r?\n/).map((id) => id.trim()).filter((id) => isValidId.test(id));
  if (ids.length === 0) {
    throw new Error(`${spec.fileName} did not contain any valid IDs.`);
  }
  return ids;
}

export function mapTmdbSearchItem(item) {
  if (
    !item ||
    !["movie", "tv"].includes(item.media_type) ||
    !Number.isInteger(Number(item.id))
  ) {
    return null;
  }

  const isMovie = item.media_type === "movie";
  const title = String(isMovie ? item.title || "" : item.name || "").trim();
  if (!title) return null;

  const image = typeof item.poster_path === "string" && item.poster_path.startsWith("/")
    ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
    : null;
  const year = String(isMovie ? item.release_date || "" : item.first_air_date || "").slice(0, 4);
  const genreIds = Array.isArray(item.genre_ids)
    ? item.genre_ids
    : Array.isArray(item.genres)
      ? item.genres.map((genre) => genre?.id)
      : [];
  const genres = genreIds.map((id) => tmdbGenres[item.media_type][id]).filter(Boolean);
  return {
    id: `tmdb-search:${item.media_type}:${item.id}`,
    title,
    year,
    genre: isMovie ? "Movie" : "TV show",
    genres,
    rating: Number.isFinite(Number(item.vote_average)) ? Number(item.vote_average).toFixed(1) : "",
    image,
    description: typeof item.overview === "string" && item.overview.trim()
      ? item.overview.trim()
      : `${title}${year ? ` (${year})` : ""}`,
    hasSynopsis: typeof item.overview === "string" && Boolean(item.overview.trim()),
    providerId: String(item.id),
    mediaType: item.media_type,
    progressKey: `reelgood:progress:tmdb-search:${item.media_type}:${item.id}`,
    playerPath: isMovie ? `/embed/movie/${encodeURIComponent(item.id)}` : null,
  };
}

export async function searchTmdb(query, apiKey, signal) {
  const payload = await tmdbRequest("/search/multi", apiKey, signal, {
    query,
    include_adult: "false",
    language: "en-US",
    page: "1",
  }, "TMDB search failed");
  if (!payload || !Array.isArray(payload.results)) {
    throw new Error("TMDB returned an unexpected search response.");
  }

  return payload.results.map(mapTmdbSearchItem).filter(Boolean);
}

export async function fetchTrendingMovies(page, apiKey, signal) {
  const payload = await tmdbRequest(
    "/trending/movie/week",
    apiKey,
    signal,
    { language: "en-US", page: String(page) },
    "Trending movies failed",
  );
  if (!payload || !Array.isArray(payload.results)) {
    throw new Error("TMDB returned an unexpected trending movies response.");
  }
  return {
    items: payload.results
      .map((item) => mapTmdbSearchItem({ ...item, media_type: "movie" }))
      .filter(Boolean),
    totalPages: Number(payload.total_pages) || 1,
  };
}

export async function fetchCountries(apiKey, signal) {
  const payload = await tmdbRequest(
    "/configuration/countries",
    apiKey,
    signal,
    { language: "en-US" },
    "Country list failed",
  );
  if (!Array.isArray(payload)) {
    throw new Error("TMDB returned an unexpected country list response.");
  }

  return payload
    .filter((country) =>
      typeof country?.iso_3166_1 === "string" &&
      /^[A-Z]{2}$/.test(country.iso_3166_1) &&
      typeof country.english_name === "string" &&
      country.english_name.trim(),
    )
    .map((country) => ({
      code: country.iso_3166_1,
      name: country.english_name.trim(),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchCountryCatalog(mediaType, countryCode, genre, page, apiKey, signal) {
  const genreId = genre
    ? Object.entries(tmdbGenres[mediaType]).find(([, name]) => name === genre)?.[0]
    : "";
  if (genre && !genreId) {
    throw new Error(`TMDB does not support the selected ${mediaType === "tv" ? "TV" : "movie"} genre.`);
  }

  const startIndex = (page - 1) * PAGE_SIZE;
  const sourcePage = Math.floor(startIndex / 20) + 1;
  const sourceOffset = startIndex % 20;
  const params = {
    language: "en-US",
    page: String(sourcePage),
    sort_by: "popularity.desc",
    with_origin_country: countryCode,
  };
  if (genreId) params.with_genres = genreId;

  async function fetchSourcePage(nextPage) {
    const payload = await tmdbRequest(
      `/discover/${mediaType}`,
      apiKey,
      signal,
      { ...params, page: String(nextPage) },
      "Country catalog failed",
    );
    if (!payload || !Array.isArray(payload.results)) {
      throw new Error("TMDB returned an unexpected country catalog response.");
    }
    return payload;
  }

  const firstPayload = await fetchSourcePage(sourcePage);
  let sourceItems = firstPayload.results;
  const totalResults = Number(firstPayload.total_results) || 0;
  if (
    sourceOffset + PAGE_SIZE > sourceItems.length &&
    startIndex + sourceItems.length < totalResults &&
    sourcePage < 500
  ) {
    const nextPayload = await fetchSourcePage(sourcePage + 1);
    sourceItems = [...sourceItems, ...nextPayload.results];
  }

  const items = sourceItems
    .map((item) => mapTmdbSearchItem({ ...item, media_type: mediaType }))
    .filter(Boolean)
    .slice(sourceOffset, sourceOffset + PAGE_SIZE);
  return {
    items,
    total: totalResults,
    totalPages: Math.min(333, Math.max(1, Math.ceil(totalResults / PAGE_SIZE))),
  };
}

export async function fetchRecommendations(film, apiKey, signal) {
  const isTv = film.mediaType === "tv";
  let tmdbId = film.providerId;
  if (tmdbId.startsWith("tt")) {
    const match = await tmdbRequest(
      `/find/${encodeURIComponent(tmdbId)}`,
      apiKey,
      signal,
      { external_source: "imdb_id" },
    );
    const candidates = isTv ? match?.tv_results : match?.movie_results;
    tmdbId = candidates?.[0]?.id;
    if (!tmdbId) return [];
  }

  const mediaType = isTv ? "tv" : "movie";
  const payload = await tmdbRequest(
    `/${mediaType}/${encodeURIComponent(tmdbId)}/recommendations`,
    apiKey,
    signal,
    { language: "en-US", page: "1" },
    "TMDB couldn't load recommendations",
  );
  if (!payload || !Array.isArray(payload.results)) {
    throw new Error("TMDB returned an unexpected recommendations response.");
  }

  return payload.results
    .map((item) => mapTmdbSearchItem({ ...item, media_type: mediaType }))
    .filter((item) => item && item.providerId !== film.providerId)
    .slice(0, 6);
}

export function buildPlayerUrl(film) {
  const url = new URL(film.playerPath, "https://vaplayer.ru");
  url.searchParams.set("skin", "cinematic");
  url.searchParams.set("color", "e50914");
  url.searchParams.set("autoplay", "0");
  if (film.title) url.searchParams.set("title", film.title);
  if (film.image) url.searchParams.set("poster", film.image);
  const resumeAt = Number(film.resumeAt);
  if (Number.isFinite(resumeAt) && resumeAt > 0) {
    url.searchParams.set("resumeAt", String(resumeAt));
  }
  return url.href;
}

export async function tmdbRequest(path, apiKey, signal, params = {}, failureMessage = "TMDB request failed") {
  const url = apiKey
    ? new URL(`https://api.themoviedb.org/3${path}`)
    : new URL(`/api/tmdb${path}`, window.location.origin);
  if (apiKey) url.searchParams.set("api_key", apiKey);
  for (const [name, value] of Object.entries(params)) {
    url.searchParams.set(name, String(value));
  }
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) {
    if (response.status === 404) return null;
    const payload = await response.json().catch(() => null);
    throw new Error(
      response.status === 401
        ? apiKey
          ? "TMDB rejected this API key. Check it in Search settings."
          : payload?.error || "TMDB rejected the server API key."
        : payload?.error || `${failureMessage} (HTTP ${response.status}).`,
    );
  }
  return response.json();
}

export async function fetchMovieImdbId(tmdbId, apiKey, signal) {
  const externalIds = await tmdbRequest(
    `/movie/${encodeURIComponent(tmdbId)}/external_ids`,
    apiKey,
    signal,
    {},
    "TMDB couldn't resolve this movie ID",
  );
  if (externalIds === null) return "";
  if (typeof externalIds?.imdb_id === "string" && /^tt\d+$/.test(externalIds.imdb_id)) {
    return externalIds.imdb_id;
  }
  return "";
}

async function resolveTmdbTvId(providerId, apiKey, signal) {
  if (!providerId.startsWith("tt")) return providerId;
  const match = await tmdbRequest(
    `/find/${encodeURIComponent(providerId)}`,
    apiKey,
    signal,
    { external_source: "imdb_id" },
  );
  const tmdbId = match?.tv_results?.[0]?.id;
  return tmdbId ? String(tmdbId) : "";
}

export async function fetchTvSeasons(film, apiKey, signal) {
  const tmdbId = await resolveTmdbTvId(film.providerId, apiKey, signal);
  if (!tmdbId) return [];
  const metadata = await tmdbRequest(`/tv/${encodeURIComponent(tmdbId)}`, apiKey, signal);
  return Array.isArray(metadata?.seasons)
    ? metadata.seasons
      .filter((season) => Number.isInteger(Number(season.season_number)) && Number(season.season_number) > 0)
      .map((season) => ({
        number: Number(season.season_number),
        name: typeof season.name === "string" ? season.name : `Season ${season.season_number}`,
        episodeCount: Number(season.episode_count) || 0,
      }))
    : [];
}

export async function fetchTvSeasonEpisodes(film, season, apiKey, signal) {
  const tmdbId = await resolveTmdbTvId(film.providerId, apiKey, signal);
  if (!tmdbId) return [];
  const metadata = await tmdbRequest(
    `/tv/${encodeURIComponent(tmdbId)}/season/${season}`,
    apiKey,
    signal,
  );
  return Array.isArray(metadata?.episodes)
    ? metadata.episodes
      .filter((episode) => Number.isInteger(Number(episode.episode_number)))
      .map((episode) => ({
        number: Number(episode.episode_number),
        name: typeof episode.name === "string" && episode.name.trim()
          ? episode.name.trim()
          : `Episode ${episode.episode_number}`,
        overview: typeof episode.overview === "string" ? episode.overview.trim() : "",
        airDate: typeof episode.air_date === "string" ? episode.air_date : "",
        runtime: Number(episode.runtime) || 0,
        still: typeof episode.still_path === "string"
          ? `https://image.tmdb.org/t/p/w300${episode.still_path}`
          : null,
      }))
    : [];
}

export async function fetchTmdbDetails(film, apiKey, signal) {
  const isEpisode = film.mediaType === "tv-episode";
  const isTv = film.mediaType === "tv" || isEpisode;
  let tmdbId = film.providerId;
  if (tmdbId.startsWith("tt")) {
    const match = await tmdbRequest(
      `/find/${encodeURIComponent(tmdbId)}`,
      apiKey,
      signal,
      { external_source: "imdb_id" },
    );
    const candidates = isTv ? match?.tv_results : match?.movie_results;
    tmdbId = candidates?.[0]?.id;
    if (!tmdbId) return { overview: "", cast: [], trailer: null, tags: [] };
  }

  const titlePath = `/${isTv ? "tv" : "movie"}/${encodeURIComponent(tmdbId)}`;
  const titleMetadata = await tmdbRequest(
    titlePath,
    apiKey,
    signal,
    { append_to_response: "credits,videos,keywords" },
    "TMDB couldn't load title details",
  );
  const episodeMetadata = isEpisode
    ? await tmdbRequest(
      `${titlePath}/season/${film.season}/episode/${film.episode}`,
      apiKey,
      signal,
      { append_to_response: "credits,videos" },
      "TMDB couldn't load episode details",
    )
    : null;
  const castSource = episodeMetadata?.credits?.cast || titleMetadata?.credits?.cast || [];
  const videoSource = episodeMetadata?.videos?.results?.length
    ? episodeMetadata.videos.results
    : titleMetadata?.videos?.results || [];
  const trailer = videoSource.find((video) =>
    video.site === "YouTube" && video.type === "Trailer" && video.key,
  ) || videoSource.find((video) => video.site === "YouTube" && video.key);
  const keywordSource = isTv
    ? titleMetadata?.keywords?.results
    : titleMetadata?.keywords?.keywords;

  return {
    overview: typeof (episodeMetadata?.overview || titleMetadata?.overview) === "string"
      ? (episodeMetadata?.overview || titleMetadata?.overview).trim()
      : "",
    cast: castSource
      .filter((person) => person && typeof person.name === "string")
      .slice(0, 10)
      .map((person) => ({
        id: person.id,
        name: person.name,
      })),
    tags: Array.isArray(keywordSource)
      ? [...new Set(keywordSource
        .filter((keyword) => keyword && typeof keyword.name === "string")
        .map((keyword) => keyword.name.trim())
        .filter(Boolean))]
        .slice(0, 12)
      : [],
    trailer: trailer ? { key: trailer.key, name: trailer.name || "Official trailer" } : null,
  };
}

export async function fetchTmdbTrailer(film, apiKey, signal) {
  const isTv = film.mediaType === "tv";
  let tmdbId = film.providerId;
  if (tmdbId.startsWith("tt")) {
    const match = await tmdbRequest(
      `/find/${encodeURIComponent(tmdbId)}`,
      apiKey,
      signal,
      { external_source: "imdb_id" },
    );
    const candidates = isTv ? match?.tv_results : match?.movie_results;
    tmdbId = candidates?.[0]?.id;
    if (!tmdbId) return null;
  }

  const metadata = await tmdbRequest(
    `/${isTv ? "tv" : "movie"}/${encodeURIComponent(tmdbId)}/videos`,
    apiKey,
    signal,
    { language: "en-US" },
    "TMDB couldn't load the featured trailer",
  );
  if (!Array.isArray(metadata?.results)) {
    throw new Error("TMDB returned an unexpected trailer response.");
  }

  const trailer = metadata.results.find((video) =>
    video.site === "YouTube" && video.type === "Trailer" && video.key,
  ) || metadata.results.find((video) => video.site === "YouTube" && video.key);

  return trailer ? { key: trailer.key, name: trailer.name || "Official trailer" } : null;
}
