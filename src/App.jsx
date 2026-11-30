import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import popcornLogo from "./assets/popcorn-logo.png";
import { useAppRouter } from "./route.jsx";
import {
  buildPlayerUrl,
  catalogTypes,
  fetchCountries,
  fetchCountryCatalog,
  fetchIdList,
  fetchLatestCatalog,
  fetchMovieImdbId,
  fetchRecommendations,
  fetchTmdbDetails,
  fetchTmdbTrailer,
  fetchTrendingMovies,
  fetchTvSeasonEpisodes,
  fetchTvSeasons,
  getPaginationItems,
  idCatalogs,
  isProviderIdQuery,
  makeCatalogItem,
  mapTmdbSearchItem,
  PAGE_SIZE,
  readSavedFilms,
  searchTmdb,
  tmdbGenres,
  tmdbRequest,
  TMDB_API_KEY_STORAGE,
  WATCHLIST_STORAGE,
} from "./data.js";

const playerOrigins = new Set([
  "https://vaplayer.ru",
  "https://nextgencloudfabric.com",
]);
let youtubeIframeApiPromise;

function loadYouTubeIframeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeIframeApiPromise) return youtubeIframeApiPromise;

  youtubeIframeApiPromise = new Promise((resolve, reject) => {
    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      resolve(window.YT);
      previousCallback?.();
    };

    let script = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!script) {
      script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      document.head.appendChild(script);
    }

    script.addEventListener("error", () => {
      youtubeIframeApiPromise = null;
      reject(new Error("YouTube's video player couldn't be loaded."));
    }, { once: true });
  });

  return youtubeIframeApiPromise;
}

function HeroTrailer({ trailer, title, poster, onError }) {
  const containerRef = useRef(null);
  const onErrorRef = useRef(onError);
  const [hasStartedPlaying, setHasStartedPlaying] = useState(false);
  onErrorRef.current = onError;

  useEffect(() => {
    let active = true;
    let player;
    setHasStartedPlaying(false);

    loadYouTubeIframeApi()
      .then((youtube) => {
        if (!active || !containerRef.current) return;
        player = new youtube.Player(containerRef.current, {
          height: "100%",
          width: "100%",
          videoId: trailer.key,
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            loop: 1,
            playlist: trailer.key,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              event.target.mute();
              event.target.playVideo();
            },
            onStateChange: (event) => {
              if (event.data === youtube.PlayerState.PLAYING) {
                setHasStartedPlaying(true);
              } else if (event.data === youtube.PlayerState.ENDED) {
                event.target.seekTo(0);
                event.target.playVideo();
              } else if (event.data === youtube.PlayerState.PAUSED) {
                event.target.playVideo();
              }
            },
            onError: (event) => {
              if (active) {
                onErrorRef.current(new Error(`YouTube couldn't play the trailer (${event.data}).`));
              }
            },
          },
        });
      })
      .catch((error) => {
        if (active) onErrorRef.current(error);
      });

    return () => {
      active = false;
      player?.destroy();
    };
  }, [trailer.key]);

  return (
    <div className={`hero-trailer${hasStartedPlaying ? " is-playing" : ""}`} title={`${title} trailer`}>
      {!hasStartedPlaying && poster && <img className="hero-trailer-poster" src={poster} alt="" />}
      <div ref={containerRef} className="hero-trailer-player" />
    </div>
  );
}

function Icon({ name, size = 18 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };

  if (name === "search") {
    return (
      <svg {...common}>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </svg>
    );
  }
  if (name === "menu") {
    return (
      <svg {...common}>
        <path d="M4 7h16M4 12h16M4 17h16" />
      </svg>
    );
  }
  if (name === "chevron-down") {
    return (
      <svg {...common}>
        <path d="m7 10 5 5 5-5" />
      </svg>
    );
  }
  if (name === "chevron-left" || name === "chevron-right") {
    return (
      <svg {...common}>
        <path d={name === "chevron-left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
      </svg>
    );
  }
  if (name === "play") {
    return (
      <svg {...common} fill="currentColor" stroke="none">
        <path d="M8 5.8c0-.8.9-1.3 1.6-.9l9.1 5.3a1 1 0 0 1 0 1.7l-9.1 5.3a1 1 0 0 1-1.6-.9V5.8Z" />
      </svg>
    );
  }
  if (name === "plus") {
    return (
      <svg {...common}>
        <path d="M12 5v14M5 12h14" />
      </svg>
    );
  }
  if (name === "check") {
    return (
      <svg {...common}>
        <path d="m5 12 4 4L19 6" />
      </svg>
    );
  }
  if (name === "close") {
    return (
      <svg {...common}>
        <path d="m18 6-12 12M6 6l12 12" />
      </svg>
    );
  }
  return null;
}

function MovieCard({ film, saved, onToggleSave, onOpen }) {
  return (
    <article className="movie-card">
      <button
        className="poster-button"
        type="button"
        onClick={() => onOpen(film)}
        aria-label={`View ${film.title}`}
      >
        <PosterArtwork src={film.image} title={film.title} className="poster" />
        <span className="poster-shade" />
        <span className="poster-play">
          <Icon name="play" size={20} />
        </span>
      </button>
      <button
        className={`save-button ${saved ? "is-saved" : ""}`}
        type="button"
        onClick={() => onToggleSave(film.id, film)}
        aria-label={saved ? `Remove ${film.title} from watchlist` : `Add ${film.title} to watchlist`}
        title={saved ? "Remove from watchlist" : "Add to watchlist"}
      >
        <Icon name={saved ? "check" : "plus"} size={16} />
      </button>
      <div className="movie-meta">
        <div className="movie-title-row">
          <h3>{film.title}</h3>
          {film.rating && <span className="rating">★ {film.rating}</span>}
        </div>
        <p>{film.genre}{film.year && ` · ${film.year}`}</p>
      </div>
    </article>
  );
}

function PosterArtwork({ src, title, className = "" }) {
  const [unavailable, setUnavailable] = useState(!src);

  useEffect(() => {
    setUnavailable(!src);
  }, [src]);

  if (unavailable || !src) {
    return (
      <span className={`poster-placeholder ${className}`} role="img" aria-label={`${title}: poster not available`}>
        <span>Poster not available</span>
      </span>
    );
  }

  return (
    <img
      className={className}
      src={src}
      alt=""
      loading="lazy"
      onError={() => setUnavailable(true)}
    />
  );
}

function PlayerDialog({ film, onClose, onPlay, onOpenFilm, onToggleSave, saved, tmdbApiKey }) {
  if (!film) return null;
  return createPortal(
    <ActivePlayerDialog
      film={film}
      onClose={onClose}
      onPlay={onPlay}
      onOpenFilm={onOpenFilm}
      onToggleSave={onToggleSave}
      saved={saved}
      tmdbApiKey={tmdbApiKey}
    />,
    document.body,
  );
}

function ActivePlayerDialog({ film, onClose, onPlay, onOpenFilm, onToggleSave, saved, tmdbApiKey }) {
  const iframeRef = useRef(null);
  const [progressError, setProgressError] = useState("");
  const [season, setSeason] = useState(String(film.season || ""));
  const [tvSeasons, setTvSeasons] = useState([]);
  const [tvEpisodes, setTvEpisodes] = useState([]);
  const [seasonDataFilmId, setSeasonDataFilmId] = useState("");
  const [seasonStatus, setSeasonStatus] = useState("loading");
  const [seasonError, setSeasonError] = useState("");
  const [episodeStatus, setEpisodeStatus] = useState("idle");
  const [episodeError, setEpisodeError] = useState("");
  const [seasonAttempt, setSeasonAttempt] = useState(0);
  const [episodeAttempt, setEpisodeAttempt] = useState(0);
  const [synopsis, setSynopsis] = useState(film.description || "");
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);
  const [cast, setCast] = useState([]);
  const [tags, setTags] = useState([]);
  const [trailer, setTrailer] = useState(null);
  const [trailerExpanded, setTrailerExpanded] = useState(false);
  const [synopsisStatus, setSynopsisStatus] = useState("idle");
  const [synopsisError, setSynopsisError] = useState("");
  const [recommendations, setRecommendations] = useState([]);
  const [recommendationsStatus, setRecommendationsStatus] = useState("idle");
  const [recommendationsError, setRecommendationsError] = useState("");
  const [recommendationsAttempt, setRecommendationsAttempt] = useState(0);
  const playerUrl = film.playerPath ? buildPlayerUrl(film) : "";

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    setSeason(String(film.season || ""));
    setProgressError("");
  }, [film.progressKey]);

  useEffect(() => {
    setSynopsis(film.description || "");
    setSynopsisExpanded(false);
    setCast([]);
    setTags([]);
    setTrailer(null);
    setTrailerExpanded(false);
    setSynopsisError("");
    if (!film.providerId) {
      setSynopsisStatus("idle");
      return undefined;
    }

    const controller = new AbortController();
    setSynopsisStatus("loading");
    setSynopsisError("");
    fetchTmdbDetails(film, tmdbApiKey, controller.signal)
      .then((details) => {
        if (details.overview) {
          setSynopsis(details.overview);
        } else {
          setSynopsisStatus("unavailable");
        }
        setCast(details.cast);
        setTags(details.tags);
        setTrailer(details.trailer);
        if (details.overview) setSynopsisStatus("loaded");
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setSynopsisStatus("error");
        setSynopsisError(error.message);
      });

    return () => controller.abort();
  }, [film, tmdbApiKey]);

  useEffect(() => {
    if (film.mediaType !== "tv" || film.playerPath) return undefined;
    setTvSeasons([]);
    setTvEpisodes([]);
    setSeasonDataFilmId("");
    setSeasonError("");
    setEpisodeError("");
    const controller = new AbortController();
    setSeasonStatus("loading");
    setEpisodeStatus("idle");
    fetchTvSeasons(film, tmdbApiKey, controller.signal)
      .then((seasons) => {
        setTvSeasons(seasons);
        setSeasonDataFilmId(film.id);
        const defaultSeason = seasons.find((item) => item.number === Number(film.season)) || seasons[0];
        setSeason(defaultSeason ? String(defaultSeason.number) : "");
        setSeasonStatus(seasons.length ? "loaded" : "empty");
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setSeasonStatus("error");
        setSeasonError(error.message);
      });

    return () => controller.abort();
  }, [film, tmdbApiKey, seasonAttempt]);

  useEffect(() => {
    if (
      film.mediaType !== "tv" ||
      film.playerPath ||
      seasonDataFilmId !== film.id ||
      !tvSeasons.some((item) => item.number === Number(season))
    ) {
      return undefined;
    }

    const controller = new AbortController();
    setTvEpisodes([]);
    setEpisodeStatus("loading");
    setEpisodeError("");
    fetchTvSeasonEpisodes(film, Number(season), tmdbApiKey, controller.signal)
      .then((episodes) => {
        setTvEpisodes(episodes);
        setEpisodeStatus(episodes.length ? "loaded" : "empty");
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setEpisodeStatus("error");
        setEpisodeError(error.message);
      });

    return () => controller.abort();
  }, [film, season, seasonDataFilmId, tvSeasons, tmdbApiKey, episodeAttempt]);

  useEffect(() => {
    if (!film.providerId || !film.playerPath) return undefined;

    function handlePlayerMessage(event) {
      if (
        event.source !== iframeRef.current?.contentWindow ||
        !playerOrigins.has(event.origin)
      ) {
        return;
      }

      const message = event.data;
      const eventData = message?.data;
      const status = eventData?.player_status;
      const progress = eventData?.player_progress;
      const info = eventData?.player_info;
      const eventId = film.providerId.startsWith("tt") ? info?.imdb : info?.tmdb;
      if (
        message?.type !== "PLAYER_EVENT" ||
        !["playing", "paused", "seeked", "completed"].includes(status) ||
        String(eventId || "") !== film.providerId ||
        !Number.isFinite(progress) ||
        progress < 0 ||
        (["tv", "tv-episode"].includes(film.mediaType) &&
          (Number(info?.season) !== film.season || Number(info?.episode) !== film.episode))
      ) {
        return;
      }

      try {
        const key = film.progressKey;
        if (status === "completed") {
          window.localStorage.removeItem(key);
        } else {
          window.localStorage.setItem(key, String(progress));
        }
      } catch {
        setProgressError("Playback progress couldn't be saved in this browser.");
      }
    }

    window.addEventListener("message", handlePlayerMessage);
    return () => window.removeEventListener("message", handlePlayerMessage);
  }, [film]);

  useEffect(() => {
    if (!film.providerId || !["movie", "tv"].includes(film.mediaType)) {
      setRecommendations([]);
      setRecommendationsStatus("idle");
      setRecommendationsError("");
      return undefined;
    }

    const controller = new AbortController();
    setRecommendations([]);
    setRecommendationsStatus("loading");
    setRecommendationsError("");
    fetchRecommendations(film, tmdbApiKey, controller.signal)
      .then((items) => {
        setRecommendations(items);
        setRecommendationsStatus(items.length ? "loaded" : "empty");
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setRecommendationsStatus("error");
        setRecommendationsError(error.message);
      });

    return () => controller.abort();
  }, [film, tmdbApiKey, recommendationsAttempt]);

  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <section
        className="player-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="dialog-close" type="button" onClick={onClose} aria-label="Close player">
          <Icon name="close" />
        </button>
        <div className="player-screen">
          {film.playerResolving ? (
            <div className="player-placeholder" role="status">
              <span className="loading-spinner" aria-hidden="true" />
              <p>PREPARING MOVIE</p>
              <span>Looking up the movie’s playback ID.</span>
            </div>
          ) : film.playerPath ? (
            <iframe
              ref={iframeRef}
              src={playerUrl}
              title={`${film.title} video player`}
              width="100%"
              height="600"
              allowFullScreen
              allow="autoplay; encrypted-media; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : film.playerResolveError ? (
            <div className="player-placeholder" role="alert">
              <span className="placeholder-play"><Icon name="close" size={23} /></span>
              <p>PLAYER ID UNAVAILABLE</p>
              <span>{film.playerResolveError}</span>
            </div>
          ) : (
            <div className="player-placeholder">
              <span className="placeholder-play">
                <Icon name="play" size={23} />
              </span>
              <p>SELECT AN EPISODE</p>
              <span>Choose a season and episode below to start playback.</span>
            </div>
          )}
        </div>
        {(film.playerNotice || film.resumeWarning || progressError) && (
          <p className="progress-error" role="status">
            {progressError || film.resumeWarning || film.playerNotice}
          </p>
        )}
        <div className={`movie-detail-layout ${film.image || trailer ? "has-sidebar" : ""}`}>
          {(film.image || trailer) && (
            <aside className="movie-detail-sidebar">
              {film.image && (
                <img className="movie-detail-poster" src={film.image} alt={`${film.title} poster`} />
              )}
            {trailer && (
              <section className="trailer-section" aria-label="Trailer">
                <button
                  className="trailer-preview"
                  type="button"
                  aria-label={`Play trailer: ${trailer.name}`}
                  onClick={() => setTrailerExpanded(true)}
                >
                  <img
                    src={`https://i.ytimg.com/vi/${encodeURIComponent(trailer.key)}/hqdefault.jpg`}
                    alt=""
                    loading="lazy"
                  />
                  <span className="trailer-preview-play"><Icon name="play" size={24} /></span>
                  <span className="trailer-preview-label">Trailer</span>
                </button>
              </section>
            )}
            </aside>
          )}
          <div className="movie-detail-content">
            <section className="dialog-details">
              <div>
                <h2 id="dialog-title">
                  {film.title} {film.year && <span className="dialog-year">({film.year})</span>}
                </h2>
                <div className="dialog-meta">
                  {film.rating && <span className="dialog-rating">★ {film.rating}</span>}
                  {film.year && <span>{film.year}</span>}
                  <span>{film.mediaType === "tv" ? "TV show" : "Movie"}</span>
                </div>
                {(film.genres?.length || film.genre) && (
                  <div className="dialog-genres">
                    {(film.genres?.length ? film.genres : [film.genre])
                      .filter((genre) => !["movie", "tv show", "tv episode"].includes(genre.toLowerCase()))
                      .map((genre) => <span className="dialog-genre" key={genre}>{genre}</span>)}
                  </div>
                )}
                {synopsisStatus === "loading" ? (
                  <div className="synopsis-loading" role="status" aria-label="Loading description">
                    <span className="loading-spinner" aria-hidden="true" />
                  </div>
                ) : (
                  <p className={`dialog-synopsis ${synopsisExpanded ? "is-expanded" : ""}`}>
                    {synopsis || "No description is available for this title."}
                  </p>
                )}
                {synopsisStatus !== "loading" && synopsis.length > 260 && (
                  <button
                    className="synopsis-toggle"
                    type="button"
                    aria-expanded={synopsisExpanded}
                    onClick={() => setSynopsisExpanded((expanded) => !expanded)}
                  >
                    {synopsisExpanded ? "Read Less" : "Read More"}
                  </button>
                )}
                {synopsisStatus === "unavailable" && (
                  <p className="synopsis-note">TMDB has no synopsis for this title.</p>
                )}
                {synopsisStatus === "error" && (
                  <p className="synopsis-note" role="alert">{synopsisError}</p>
                )}
                {tags.length > 0 && (
                  <section className="tag-section" aria-label="Tags">
                    <h3>Tags</h3>
                    <div className="tag-list">
                      {tags.map((tag) => <span className="tag-chip" key={tag}>{tag}</span>)}
                    </div>
                  </section>
                )}
              </div>
            </section>
            {cast.length > 0 && (
              <section className="cast-section" aria-label="Cast">
                <h3>Cast</h3>
                <div className="cast-list">
                  {cast.map((person) => (
                    <span className="cast-name" key={person.id || person.name}>{person.name}</span>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
        {film.mediaType === "tv" && !film.playerPath && (
          <div className="tv-episode-picker">
            <p className="eyebrow">CHOOSE AN EPISODE</p>
            {seasonStatus === "loading" ? (
              <p className="episode-picker-message" role="status">Loading seasons…</p>
            ) : seasonStatus === "error" ? (
              <div className="episode-picker-message" role="alert">
                <p>{seasonError}</p>
                <button className="text-button" type="button" onClick={() => setSeasonAttempt((attempt) => attempt + 1)}>
                  Try again <span>→</span>
                </button>
              </div>
            ) : seasonStatus === "empty" ? (
              <p className="episode-picker-message">No season information is available for this show.</p>
            ) : (
              <>
                <label className="season-select-label" htmlFor="tv-season-select">
                  Season
                  <select
                    id="tv-season-select"
                    value={season}
                    onChange={(event) => setSeason(event.target.value)}
                  >
                    {tvSeasons.map((item) => (
                      <option key={item.number} value={item.number}>{item.name}</option>
                    ))}
                  </select>
                </label>
                <section className="episode-list" aria-label={`Episodes in season ${season}`}>
                  {episodeStatus === "loading" ? (
                    <p className="episode-picker-message" role="status">Loading episodes…</p>
                  ) : episodeStatus === "error" ? (
                    <div className="episode-picker-message" role="alert">
                      <p>{episodeError}</p>
                      <button className="text-button" type="button" onClick={() => setEpisodeAttempt((attempt) => attempt + 1)}>
                        Try again <span>→</span>
                      </button>
                    </div>
                  ) : episodeStatus === "empty" ? (
                    <p className="episode-picker-message">No episodes are available for this season.</p>
                  ) : (
                    <div className="episode-list-items">
                      {tvEpisodes.map((item) => (
                        <button
                          className="episode-card"
                          key={item.number}
                          type="button"
                          onClick={() => onPlay(film, Number(season), item.number)}
                        >
                          <span className="episode-thumbnail">
                            {item.still && <img src={item.still} alt="" loading="lazy" />}
                            <span className="episode-thumbnail-play"><Icon name="play" size={18} /></span>
                          </span>
                          <span className="episode-card-content">
                            <span className="episode-card-heading">
                              <span>EPISODE {String(item.number).padStart(2, "0")}</span>
                              {item.airDate && <span>{item.airDate}</span>}
                            </span>
                            <strong>{item.name}</strong>
                            <span className="episode-description">
                              {item.overview || "No episode description is available."}
                            </span>
                            <span className="episode-card-footer">
                              {item.runtime ? `${item.runtime} min` : ""}
                              <span><Icon name="play" size={14} /> Play episode</span>
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}
        {["movie", "tv"].includes(film.mediaType) && (
          <section className="recommendations-section" aria-labelledby="recommendations-title">
            <h3 id="recommendations-title">You May Also Like</h3>
            {recommendationsStatus === "loading" ? (
              <div className="loading-state" role="status" aria-label="Loading recommendations">
                <span className="loading-spinner" aria-hidden="true" />
              </div>
            ) : recommendationsStatus === "error" ? (
              <div className="recommendations-error" role="alert">
                <p>{recommendationsError}</p>
                <button className="text-button" type="button" onClick={() => setRecommendationsAttempt((attempt) => attempt + 1)}>
                  Try again <span>→</span>
                </button>
              </div>
            ) : recommendations.length > 0 ? (
              <div className="recommendations-grid">
                {recommendations.map((item) => (
                  <MovieCard
                    key={item.id}
                    film={item}
                    saved={saved.includes(item.id)}
                    onToggleSave={onToggleSave}
                    onOpen={onOpenFilm}
                  />
                ))}
              </div>
            ) : (
              <p className="recommendations-empty">No recommendations are available.</p>
            )}
          </section>
        )}
      </section>
      {trailerExpanded && trailer && (
        <div
          className="trailer-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`${trailer.name} trailer`}
          onMouseDown={(event) => {
            event.stopPropagation();
            if (event.target === event.currentTarget) setTrailerExpanded(false);
          }}
        >
          <button className="trailer-overlay-close" type="button" onClick={() => setTrailerExpanded(false)} aria-label="Close trailer">
            <Icon name="close" />
          </button>
          <div className="trailer-overlay-frame" onMouseDown={(event) => event.stopPropagation()}>
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(trailer.key)}?autoplay=1`}
              title={trailer.name}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const router = useAppRouter();
  const { route } = router;
  const [catalogType, setCatalogType] = useState("movies");
  const [idCatalog, setIdCatalog] = useState("movies-imdb");
  const [catalogSource, setCatalogSource] = useState("latest");
  const [search, setSearch] = useState(route.search || "");
  const [savedFilms, setSavedFilms] = useState(readSavedFilms);
  const [saved, setSaved] = useState(() => readSavedFilms().map((film) => film.id));
  const [showSaved, setShowSaved] = useState(route.page === "watchlist");
  const [routeMovieError, setRouteMovieError] = useState("");
  const [watchlistStorageError, setWatchlistStorageError] = useState("");
  const [selectedGenre, setSelectedGenre] = useState(route.genre || "");
  const [selectedCountryCode, setSelectedCountryCode] = useState(route.countryCode || "");
  const [countries, setCountries] = useState([]);
  const [countriesStatus, setCountriesStatus] = useState("loading");
  const [countriesError, setCountriesError] = useState("");
  const [countriesAttempt, setCountriesAttempt] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedFilm, setSelectedFilm] = useState(null);
  const [catalogCache, setCatalogCache] = useState({});
  const [latestCatalog, setLatestCatalog] = useState({ items: [], total: 0, totalPages: 1 });
  const [catalogStatus, setCatalogStatus] = useState("loading");
  const [catalogError, setCatalogError] = useState("");
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [tmdbApiKey, setTmdbApiKey] = useState("");
  const [tmdbApiKeyDraft, setTmdbApiKeyDraft] = useState("");
  const [tmdbSettingsOpen, setTmdbSettingsOpen] = useState(false);
  const [tmdbKeyError, setTmdbKeyError] = useState("");
  const [tmdbSearchResults, setTmdbSearchResults] = useState([]);
  const [tmdbSearchStatus, setTmdbSearchStatus] = useState("idle");
  const [tmdbSearchError, setTmdbSearchError] = useState("");
  const [trendingMovies, setTrendingMovies] = useState([]);
  const [trendingPage, setTrendingPage] = useState(1);
  const [trendingTotalPages, setTrendingTotalPages] = useState(1);
  const [trendingStatus, setTrendingStatus] = useState("idle");
  const [trendingError, setTrendingError] = useState("");
  const [trendingAttempt, setTrendingAttempt] = useState(0);
  const [trendingMoreLoading, setTrendingMoreLoading] = useState(false);
  const [trendingMoreError, setTrendingMoreError] = useState("");
  const [heroCarouselIndex, setHeroCarouselIndex] = useState(0);
  const [heroTrailer, setHeroTrailer] = useState(null);
  const [heroTrailerError, setHeroTrailerError] = useState("");
  const [page, setPage] = useState(1);
  const currentSpec = catalogTypes.find((type) => type.id === catalogType);
  const catalogCacheRef = useRef(new Map());
  const catalogSectionRef = useRef(null);
  const playerResolveAttempt = useRef(0);
  const playerResolveController = useRef(null);
  const loadedRouteMovieRef = useRef("");

  useEffect(() => {
    setSearch(route.search || "");
    setShowSaved(route.page === "watchlist");
    setSelectedGenre(route.genre || "");
    setSelectedCountryCode(route.countryCode || "");
    if (route.catalogType) setCatalogType(route.catalogType);
    setRouteMovieError("");
    if (!route.movie) {
      loadedRouteMovieRef.current = "";
      playerResolveAttempt.current += 1;
      playerResolveController.current?.abort();
      playerResolveController.current = null;
      setSelectedFilm(null);
    }
  }, [route]);
  const routeMovie = route.movie;

  useEffect(() => {
    try {
      window.localStorage.setItem(WATCHLIST_STORAGE, JSON.stringify(savedFilms));
      setWatchlistStorageError("");
    } catch {
      setWatchlistStorageError("The watchlist couldn't be saved in this browser.");
    }
  }, [savedFilms]);

  useEffect(() => {
    if (!routeMovie) {
      setRouteMovieError("");
      return undefined;
    }
    if (
      selectedFilm?.providerId === routeMovie.id &&
      selectedFilm.mediaType === routeMovie.mediaType
    ) {
      loadedRouteMovieRef.current = `${routeMovie.mediaType}:${routeMovie.id}`;
      setRouteMovieError("");
      return undefined;
    }

    const routeKey = `${routeMovie.mediaType}:${routeMovie.id}`;
    if (loadedRouteMovieRef.current === routeKey) return undefined;
    const controller = new AbortController();
    setRouteMovieError("");
    const loadMovie = async () => {
      let tmdbId = routeMovie.id;
      if (tmdbId.startsWith("tt")) {
        const found = await tmdbRequest(
          `/find/${encodeURIComponent(tmdbId)}`,
          tmdbApiKey,
          controller.signal,
          { external_source: "imdb_id" },
          "Movie link lookup failed",
        );
        const results = routeMovie.mediaType === "tv" ? found?.tv_results : found?.movie_results;
        tmdbId = results?.[0]?.id ? String(results[0].id) : "";
        if (!tmdbId) throw new Error("TMDB couldn't find this title from its IMDb ID.");
      }
      const details = await tmdbRequest(
        `/${routeMovie.mediaType}/${encodeURIComponent(tmdbId)}`,
        tmdbApiKey,
        controller.signal,
        { language: "en-US" },
        "Movie link lookup failed",
      );
      if (!details) throw new Error("TMDB couldn't find this title.");
      const film = mapTmdbSearchItem({ ...details, media_type: routeMovie.mediaType });
      if (!film) throw new Error("TMDB returned invalid title details.");
      return film;
    };

    loadMovie()
      .then((film) => {
        if (controller.signal.aborted) return;
        loadedRouteMovieRef.current = routeKey;
        if (film.mediaType === "movie") {
          playFilm(film);
        } else {
          setSelectedFilm(film);
        }
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setRouteMovieError(error.message);
      });

    return () => controller.abort();
  }, [routeMovie, selectedFilm, tmdbApiKey]);

  useEffect(() => {
    try {
      const storedKey = window.localStorage.getItem(TMDB_API_KEY_STORAGE) || "";
      setTmdbApiKey(storedKey);
      setTmdbApiKeyDraft(storedKey);
    } catch {
      setTmdbKeyError("Browser storage is unavailable. The TMDB key cannot be saved here.");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setCountriesStatus("loading");
    setCountriesError("");
    fetchCountries(tmdbApiKey, controller.signal)
      .then((result) => {
        setCountries(result);
        setCountriesStatus("loaded");
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setCountriesStatus("error");
        setCountriesError(error.message);
      });

    return () => controller.abort();
  }, [tmdbApiKey, countriesAttempt]);

  useEffect(() => {
    if (catalogSource === "latest") {
      const controller = new AbortController();
      setCatalogStatus("loading");
      setCatalogError("");
      setLatestCatalog({ items: [], total: 0, totalPages: 1 });
      const request = selectedCountryCode
        ? fetchCountryCatalog(
          currentSpec.type,
          selectedCountryCode,
          selectedGenre,
          page,
          tmdbApiKey,
          controller.signal,
        )
        : fetchLatestCatalog(catalogType, page, controller.signal);
      request
        .then((result) => {
          setLatestCatalog(result);
          setCatalogStatus("loaded");
        })
        .catch((error) => {
          if (error.name === "AbortError") return;
          setCatalogStatus("error");
          setCatalogError(error.message);
        });
      return () => controller.abort();
    }

    const cachedIds = catalogCacheRef.current.get(idCatalog);
    if (cachedIds) {
      setCatalogCache((current) => ({ ...current, [idCatalog]: cachedIds }));
      setCatalogStatus("loaded");
      setCatalogError("");
      return undefined;
    }

    const controller = new AbortController();
    setCatalogStatus("loading");
    setCatalogError("");
    fetchIdList(idCatalog, controller.signal)
      .then((ids) => {
        catalogCacheRef.current.set(idCatalog, ids);
        setCatalogCache((current) => ({ ...current, [idCatalog]: ids }));
        setCatalogStatus("loaded");
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setCatalogStatus("error");
        setCatalogError(error.message);
      });

    return () => controller.abort();
  }, [catalogSource, catalogType, currentSpec.type, idCatalog, catalogAttempt, page, selectedCountryCode, selectedGenre, tmdbApiKey]);

  useEffect(() => {
    const query = search.trim();
    if (query.length < 2 || isProviderIdQuery(query)) {
      setTmdbSearchResults([]);
      setTmdbSearchStatus("idle");
      setTmdbSearchError("");
      return undefined;
    }
    const controller = new AbortController();
    setTmdbSearchStatus("loading");
    setTmdbSearchError("");
    const timeout = window.setTimeout(() => {
      searchTmdb(query, tmdbApiKey, controller.signal)
        .then((results) => {
          setTmdbSearchResults(results);
          setTmdbSearchStatus("loaded");
        })
        .catch((error) => {
          if (error.name === "AbortError") return;
          setTmdbSearchResults([]);
          setTmdbSearchError(error.message);
          setTmdbSearchStatus("error");
        });
    }, 350);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [search, tmdbApiKey]);

  useEffect(() => {
    if (
      catalogType !== "movies" ||
      catalogSource !== "latest" ||
      routeMovie ||
      selectedCountryCode ||
      selectedGenre ||
      showSaved ||
      search.trim()
    ) {
      setTrendingStatus("idle");
      return undefined;
    }

    const controller = new AbortController();
    setTrendingMovies([]);
    setTrendingPage(1);
    setTrendingTotalPages(1);
    setTrendingStatus("loading");
    setTrendingError("");
    setTrendingMoreError("");
    fetchTrendingMovies(1, tmdbApiKey, controller.signal)
      .then((result) => {
        setTrendingMovies(result.items);
        setTrendingTotalPages(result.totalPages);
        setTrendingStatus("loaded");
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setTrendingStatus("error");
        setTrendingError(error.message);
      });

    return () => controller.abort();
  }, [catalogType, catalogSource, routeMovie, selectedCountryCode, selectedGenre, showSaved, search, tmdbApiKey, trendingAttempt]);

  const currentIdSpec = idCatalogs.find((type) => type.id === idCatalog);
  const activeLabel = catalogSource === "latest" ? currentSpec.label : currentIdSpec.label;
  const currentIds = catalogCache[idCatalog] || [];
  const activeGenreType = catalogSource === "latest"
    ? currentSpec.type
    : currentIdSpec.type === "episode" ? "tv" : currentIdSpec.type;
  const selectedCountry = countries.find((country) => country.code === selectedCountryCode);
  const availableGenres = useMemo(() => {
    if (selectedCountryCode) return Object.values(tmdbGenres[activeGenreType]);
    const genres = [
      ...Object.values(tmdbGenres[activeGenreType]),
      ...latestCatalog.items
        .filter((item) => item.mediaType !== "tv-episode")
        .flatMap((item) => item.genres || [])
        .filter((genre) => !["movie", "tv show", "tv episode"].includes(genre.toLowerCase())),
      ...tmdbSearchResults
        .filter((item) => item.mediaType === activeGenreType)
        .flatMap((item) => item.genres || [])
        .filter((genre) => !["movie", "tv show", "tv episode"].includes(genre.toLowerCase())),
    ];
    return [...new Set(genres.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  }, [activeGenreType, latestCatalog.items, selectedCountryCode, tmdbSearchResults]);
  const filteredIds = useMemo(() => {
    const query = search.trim().toLowerCase();
    return currentIds.filter((rawId) => {
      const id = `${idCatalog}:${rawId}`;
      const idGenre = currentIdSpec.type === "movie"
        ? "Movie"
        : currentIdSpec.type === "tv" ? "TV show" : "TV episode";
      const matchesGenre = !selectedGenre || idGenre.toLowerCase() === selectedGenre.toLowerCase();
      return (!showSaved || saved.includes(id)) &&
        (!query || rawId.toLowerCase().includes(query)) &&
        matchesGenre;
    });
  }, [currentIdSpec.type, idCatalog, currentIds, saved, search, selectedGenre, showSaved]);
  const filteredLatestItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return latestCatalog.items.filter((item) => {
      const matchesSaved = !showSaved || saved.includes(item.id);
      const matchesSearch = !query ||
        `${item.title} ${item.providerId} ${item.year} ${item.genre}`.toLowerCase().includes(query);
      const genres = item.genres?.length ? item.genres : [item.genre];
      const categoryGenre = item.mediaType === "movie"
        ? "Movie"
        : item.mediaType === "tv" ? "TV show" : "TV episode";
      const matchesGenre = !selectedGenre ||
        genres.some((genre) => genre.toLowerCase() === selectedGenre.toLowerCase()) ||
        categoryGenre.toLowerCase() === selectedGenre.toLowerCase();
      return matchesSaved && matchesSearch && matchesGenre;
    });
  }, [latestCatalog.items, saved, search, selectedGenre, showSaved]);
  const filteredTmdbSearchResults = useMemo(
    () => tmdbSearchResults.filter((item) => {
      const genres = item.genres?.length ? item.genres : [item.genre];
      const matchesGenre = !selectedGenre ||
        genres.some((genre) => genre.toLowerCase() === selectedGenre.toLowerCase()) ||
        item.genre.toLowerCase() === selectedGenre.toLowerCase();
      return (!showSaved || saved.includes(item.id)) &&
        matchesGenre;
    }),
    [tmdbSearchResults, saved, selectedGenre, showSaved],
  );
  const filteredTrendingMovies = useMemo(
    () => trendingMovies.filter((film) => (
      !selectedGenre || film.genres.some((genre) => genre.toLowerCase() === selectedGenre.toLowerCase())
    )),
    [trendingMovies, selectedGenre],
  );
  const filteredSavedFilms = useMemo(() => {
    const query = search.trim().toLowerCase();
    return savedFilms.filter((film) => {
      const matchesSearch = !query ||
        `${film.title} ${film.providerId} ${film.year || ""} ${film.genre || ""}`.toLowerCase().includes(query);
      const genres = film.genres?.length ? film.genres : [film.genre || ""];
      const matchesGenre = !selectedGenre ||
        genres.some((genre) => typeof genre === "string" && genre.toLowerCase() === selectedGenre.toLowerCase());
      return matchesSearch && matchesGenre;
    });
  }, [savedFilms, search, selectedGenre]);
  useEffect(() => {
    setHeroCarouselIndex((index) => Math.min(index, Math.max(0, filteredTrendingMovies.length - 1)));
  }, [filteredTrendingMovies.length]);
  const isTmdbSearch = search.trim().length >= 2 && !isProviderIdQuery(search);
  const visibleFilms = useMemo(
    () => showSaved
      ? filteredSavedFilms
      : isTmdbSearch
        ? tmdbSearchStatus === "loaded" ? filteredTmdbSearchResults : []
      : catalogSource === "latest"
        ? filteredLatestItems
        : filteredIds
          .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
          .map((rawId) => makeCatalogItem(idCatalog, rawId))
          .filter(Boolean),
    [showSaved, filteredSavedFilms, catalogSource, idCatalog, filteredIds, filteredLatestItems, filteredTmdbSearchResults, isTmdbSearch, page, tmdbSearchStatus],
  );
  const totalPages = catalogSource === "latest"
    ? latestCatalog.totalPages
    : Math.max(1, Math.ceil(filteredIds.length / PAGE_SIZE));
  const paginationItems = useMemo(
    () => getPaginationItems(page, totalPages),
    [page, totalPages],
  );
  const featuredFilm = visibleFilms[0];
  const isCatalogFiltered = Boolean(selectedGenre || selectedCountryCode);
  const filteredCatalogTitle = [
    selectedGenre,
    selectedCountry ? `${activeLabel} from ${selectedCountry.name}` : activeLabel,
  ].filter(Boolean).join(" ");
  const isTrendingLanding = catalogType === "movies" &&
    catalogSource === "latest" &&
    !routeMovie &&
    !selectedCountryCode &&
    !selectedGenre &&
    !showSaved &&
    !search.trim();
  const heroFilm = isTrendingLanding && trendingStatus === "loaded" && filteredTrendingMovies.length
    ? filteredTrendingMovies[heroCarouselIndex]
    : featuredFilm;
  const heroDotStart = Math.max(
    0,
    Math.min(heroCarouselIndex - 4, filteredTrendingMovies.length - 9),
  );
  const visibleHeroDots = filteredTrendingMovies.slice(heroDotStart, heroDotStart + 9);
  const showHero = routeMovie || isCatalogFiltered || showSaved
    ? false
    : isTrendingLanding
      ? trendingStatus === "loaded" ? Boolean(heroFilm) : trendingStatus === "error" && Boolean(featuredFilm)
      : Boolean(featuredFilm) || catalogStatus !== "loading";

  useEffect(() => {
    setHeroTrailer(null);
    setHeroTrailerError("");
    if (!isTrendingLanding || !heroFilm?.providerId) return undefined;

    const controller = new AbortController();
    fetchTmdbTrailer(heroFilm, tmdbApiKey, controller.signal)
      .then(setHeroTrailer)
      .catch((error) => {
        if (error.name === "AbortError") return;
        setHeroTrailerError(error.message);
      });

    return () => controller.abort();
  }, [heroFilm?.id, isTrendingLanding, tmdbApiKey]);

  function toggleSaved(id, film) {
    const removing = saved.includes(id);
    setSaved((current) => removing
      ? current.filter((savedId) => savedId !== id)
      : [...current, id]);
    if (removing) {
      setSavedFilms((current) => current.filter((savedFilm) => savedFilm.id !== id));
    } else if (film) {
      setSavedFilms((current) => [
        ...current.filter((savedFilm) => savedFilm.id !== id),
        film,
      ]);
    }
    setPage(1);
  }

  function toggleWatchlistView() {
    const nextShowSaved = !showSaved;
    setShowSaved(nextShowSaved);
    setSearch("");
    setSelectedCountryCode("");
    setPage(1);
    setMobileMenuOpen(false);
    router.navigate({ page: nextShowSaved ? "watchlist" : "home" });
  }

  function selectCatalog(type) {
    setCatalogType(type);
    setCatalogSource("latest");
    setShowSaved(false);
    setPage(1);
    setSearch("");
    setSelectedGenre("");
    setSelectedCountryCode("");
    setMobileMenuOpen(false);
    setSelectedFilm(null);
    router.navigate({ page: "catalog", catalogType: type });
    window.requestAnimationFrame(() => {
      catalogSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function selectPage(nextPage) {
    setPage(nextPage);
    window.requestAnimationFrame(() => {
      catalogSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  async function loadMoreTrendingMovies() {
    if (trendingMoreLoading || trendingPage >= trendingTotalPages) return;
    const nextPage = trendingPage + 1;
    const controller = new AbortController();
    setTrendingMoreLoading(true);
    setTrendingMoreError("");
    try {
      const result = await fetchTrendingMovies(nextPage, tmdbApiKey, controller.signal);
      setTrendingMovies((current) => {
        const existingIds = new Set(current.map((film) => film.id));
        return [...current, ...result.items.filter((film) => !existingIds.has(film.id))];
      });
      setTrendingPage(nextPage);
      setTrendingTotalPages(result.totalPages);
    } catch (error) {
      if (error.name === "AbortError") return;
      setTrendingMoreError(error.message);
    } finally {
      setTrendingMoreLoading(false);
    }
  }

  function saveTmdbApiKey(event) {
    event.preventDefault();
    const key = tmdbApiKeyDraft.trim();
    if (!key) {
      setTmdbKeyError("Enter a TMDB API key, or remove the saved key.");
      return;
    }

    try {
      window.localStorage.setItem(TMDB_API_KEY_STORAGE, key);
      setTmdbApiKey(key);
      setTmdbApiKeyDraft(key);
      setTmdbKeyError("");
      setTmdbSettingsOpen(false);
    } catch {
      setTmdbKeyError("The TMDB key couldn't be saved in this browser.");
    }
  }

  function removeTmdbApiKey() {
    try {
      window.localStorage.removeItem(TMDB_API_KEY_STORAGE);
      setTmdbApiKey("");
      setTmdbApiKeyDraft("");
      setTmdbKeyError("");
    } catch {
      setTmdbKeyError("The saved TMDB key couldn't be removed from this browser.");
    }
  }

  function playFilm(film, playerPath = film.playerPath, episode = null) {
    playerResolveAttempt.current += 1;
    playerResolveController.current?.abort();
    playerResolveController.current = null;
    const resolveAttempt = playerResolveAttempt.current;
    let resumeAt = "";
    let resumeWarning = "";
    const progressKey = episode
      ? `reelgood:progress:${film.id}:${episode.season}:${episode.episode}`
      : film.progressKey;
    if (film.providerId) {
      try {
        resumeAt = window.localStorage.getItem(progressKey) || "";
      } catch {
        resumeWarning = "Playback progress couldn't be read in this browser.";
      }
    }

    const shouldResolveMovieId = !episode &&
      film.mediaType === "movie" &&
      /^\d+$/.test(String(film.providerId || ""));
    setSelectedFilm({
      ...film,
      ...episode,
      progressKey,
      playerPath: film.providerId && !shouldResolveMovieId ? playerPath : "",
      playerResolving: shouldResolveMovieId,
      playerResolveError: "",
      playerNotice: "",
      resumeAt,
      resumeWarning,
    });

    if (!shouldResolveMovieId) return;

    const controller = new AbortController();
    playerResolveController.current = controller;
    fetchMovieImdbId(film.providerId, tmdbApiKey, controller.signal)
      .then((imdbId) => {
        if (resolveAttempt !== playerResolveAttempt.current) return;
        playerResolveController.current = null;
        setSelectedFilm((current) => current?.id === film.id
          ? {
            ...current,
            playerPath: `/embed/movie/${encodeURIComponent(imdbId || film.providerId)}`,
            playerResolving: false,
            playerNotice: imdbId
              ? ""
              : "TMDB has no IMDb ID for this title; trying its TMDB ID instead.",
          }
          : current);
      })
      .catch((error) => {
        if (error.name === "AbortError" || resolveAttempt !== playerResolveAttempt.current) return;
        playerResolveController.current = null;
        setSelectedFilm((current) => current?.id === film.id
          ? {
            ...current,
            playerPath: `/embed/movie/${encodeURIComponent(film.providerId)}`,
            playerResolving: false,
            playerNotice: `${error.message} Trying the TMDB ID instead.`,
          }
          : current);
      });
  }

  function openFilm(film) {
    if (["movie", "tv"].includes(film.mediaType) && film.providerId) {
      router.navigate({
        page: film.mediaType === "tv" ? "show" : "movie",
        id: film.providerId,
      });
      setRouteMovieError("");
      loadedRouteMovieRef.current = `${film.mediaType}:${film.providerId}`;
    }
    if (film.mediaType === "tv") {
      playerResolveAttempt.current += 1;
      playerResolveController.current?.abort();
      playerResolveController.current = null;
      setSelectedFilm(film);
      return;
    }
    playFilm(film);
  }

  function playTvEpisode(film, season, episode) {
    playFilm(
      film,
      `/embed/tv/${encodeURIComponent(film.providerId)}/${season}/${episode}`,
      {
        season,
        episode,
        progressKey: `reelgood:progress:${film.id}:${season}:${episode}`,
      },
    );
  }

  function closePlayer() {
    router.closeMovie();
    setRouteMovieError("");
    loadedRouteMovieRef.current = "";
    playerResolveAttempt.current += 1;
    playerResolveController.current?.abort();
    playerResolveController.current = null;
    setSelectedFilm(null);
  }

  return (
    <main className={`${search.trim() ? "searching " : ""}${showSaved ? "watchlist-page " : ""}${selectedGenre || selectedCountryCode ? "catalog-filtered-page" : ""}`}>
      <header className={`site-header${mobileMenuOpen ? " mobile-menu-open" : ""}`}>
        <a
          className="brand"
          href={router.href({ page: "home" })}
          aria-label="Reelgood home"
          onClick={(event) => {
            event.preventDefault();
            setPage(1);
            setMobileMenuOpen(false);
            router.navigate({ page: "home" });
          }}
        >
          <img className="brand-logo" src={popcornLogo} alt="" />
          <span>movie<span className="brand-light">pop</span></span>
        </a>
        <button
          className="mobile-menu-toggle"
          type="button"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          aria-controls="main-navigation"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          <Icon name={mobileMenuOpen ? "close" : "menu"} size={21} />
        </button>
        <nav className="main-nav" id="main-navigation" aria-label="Main navigation">
          {catalogTypes.filter((type) => type.id !== "episodes").map((type) => (
            <button
              className={`nav-link catalog-nav-link ${!showSaved && catalogSource === "latest" && catalogType === type.id ? "active" : ""}`}
              onClick={() => selectCatalog(type.id)}
              type="button"
              key={type.id}
              aria-current={!showSaved && catalogSource === "latest" && catalogType === type.id ? "page" : undefined}
            >
              {type.label}
            </button>
          ))}
          <div className="catalog-genre-menu">
            <button
              type="button"
              className={`nav-link catalog-nav-link genre-chip ${selectedGenre ? "selected" : ""}`}
              aria-haspopup="true"
              aria-label={`Select genre${selectedGenre ? `: ${selectedGenre}` : ""}`}
            >
              {selectedGenre || "Genre"} <Icon name="chevron-down" size={12} />
            </button>
            {selectedGenre && (
              <button
                type="button"
                className="filter-clear-button"
                aria-label={`Clear ${selectedGenre} genre filter`}
                title="Clear genre filter"
                onClick={() => {
                  setSelectedGenre("");
                  setPage(1);
                  setShowSaved(false);
                  router.navigate({
                    page: "catalog",
                    catalogType,
                    countryCode: selectedCountryCode,
                  }, { replace: true });
                  setMobileMenuOpen(false);
                }}
              >
                <Icon name="close" size={12} />
              </button>
            )}
            <div className="catalog-genre-options" role="menu" aria-label={`${activeGenreType === "tv" ? "TV show" : "Movie"} genres`}>
              {availableGenres.map((genre) => (
                <button
                  type="button"
                  role="menuitem"
                  className={selectedGenre === genre ? "selected" : ""}
                  key={genre}
                  onClick={() => {
                    const nextGenre = selectedGenre === genre ? "" : genre;
                    setSelectedGenre(nextGenre);
                    setPage(1);
                    setShowSaved(false);
                    router.navigate({
                      page: "catalog",
                      catalogType,
                      genre: nextGenre,
                      countryCode: selectedCountryCode,
                    }, { replace: true });
                  }}
                >
                  {genre}
                </button>
              ))}
            </div>
          </div>
          <div className="catalog-genre-menu">
            <button
              type="button"
              className={`nav-link catalog-nav-link genre-chip ${selectedCountryCode ? "selected" : ""}`}
              aria-haspopup="true"
              aria-label={`Select country${selectedCountry ? `: ${selectedCountry.name}` : ""}`}
            >
              {selectedCountry?.name || "Country"} <Icon name="chevron-down" size={12} />
            </button>
            {selectedCountryCode && (
              <button
                type="button"
                className="filter-clear-button"
                aria-label={`Clear ${selectedCountry?.name || selectedCountryCode} country filter`}
                title="Clear country filter"
                onClick={() => {
                  setSelectedCountryCode("");
                  setPage(1);
                  setShowSaved(false);
                  router.navigate({
                    page: "catalog",
                    catalogType,
                    genre: selectedGenre,
                  }, { replace: true });
                  setMobileMenuOpen(false);
                }}
              >
                <Icon name="close" size={12} />
              </button>
            )}
            <div className="catalog-genre-options country-options" role="menu" aria-label="Filter by country">
              {selectedCountryCode && (
                <button
                  type="button"
                  role="menuitem"
                  className="country-clear-option"
                  onClick={() => {
                    const nextCountry = "";
                    setSelectedCountryCode(nextCountry);
                    setPage(1);
                    setShowSaved(false);
                    router.navigate({
                      page: "catalog",
                      catalogType,
                      genre: selectedGenre,
                    }, { replace: true });
                    setMobileMenuOpen(false);
                  }}
                >
                  All countries
                </button>
              )}
              {countriesStatus === "loading" && <span className="country-menu-status">Loading countries…</span>}
              {countriesStatus === "error" && (
                <div className="country-menu-error" role="alert">
                  <span>{countriesError}</span>
                  <button type="button" onClick={() => setCountriesAttempt((attempt) => attempt + 1)}>
                    Try again
                  </button>
                </div>
              )}
              {countriesStatus === "loaded" && countries.map((country) => (
                <button
                  type="button"
                  role="menuitem"
                  className={selectedCountryCode === country.code ? "selected" : ""}
                  key={country.code}
                  onClick={() => {
                    const nextCountry = selectedCountryCode === country.code ? "" : country.code;
                    setSelectedCountryCode(nextCountry);
                    setCatalogSource("latest");
                    setShowSaved(false);
                    setSearch("");
                    setPage(1);
                    setMobileMenuOpen(false);
                    router.navigate({
                      page: "catalog",
                      catalogType,
                      genre: selectedGenre,
                      countryCode: nextCountry,
                    }, { replace: true });
                  }}
                >
                  {country.name}
                </button>
              ))}
            </div>
          </div>
        </nav>
        <label className="search-box">
          <Icon name="search" size={17} />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              const nextSearch = event.target.value;
              setSearch(nextSearch);
              setShowSaved(false);
              if (nextSearch.trim()) setSelectedCountryCode("");
              router.navigate(
                nextSearch
                  ? { page: "search", search: nextSearch }
                  : { page: "home" },
                { replace: true },
              );
              setPage(1);
            }}
            placeholder="Search movie and TV titles..."
            aria-label="Search movie and TV titles"
          />
          <kbd>/</kbd>
        </label>
        <button className={showSaved ? "watchlist-nav-link active" : "watchlist-nav-link"} onClick={toggleWatchlistView} type="button">
          Watchlist <span className="watchlist-count">{saved.length || ""}</span>
        </button>
        {tmdbSettingsOpen && (
          <form className="tmdb-settings-panel" onSubmit={saveTmdbApiKey}>
            <label htmlFor="tmdb-api-key">TMDB API key (v3)</label>
            <input
              id="tmdb-api-key"
              type="password"
              autoComplete="off"
              value={tmdbApiKeyDraft}
              onChange={(event) => setTmdbApiKeyDraft(event.target.value)}
              placeholder="Paste your TMDB v3 API key"
            />
            <p>Your key is saved in this browser and sent directly to TMDB for title searches.</p>
            <p><a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">Get a TMDB API key <span>↗</span></a></p>
            {tmdbKeyError && <p className="tmdb-key-error" role="alert">{tmdbKeyError}</p>}
            <div className="tmdb-settings-actions">
              <button className="primary-button" type="submit">Save key</button>
              {tmdbApiKey && <button className="secondary-button" type="button" onClick={removeTmdbApiKey}>Remove key</button>}
            </div>
          </form>
        )}
      </header>

      {routeMovie && !selectedFilm && (
        <div className={`route-movie-status${routeMovieError ? " is-error" : ""}`} role={routeMovieError ? "alert" : "status"}>
          {routeMovieError ? (
            <>
              <p>{routeMovieError}</p>
              <button className="text-button" type="button" onClick={closePlayer}>Back to browsing <span>→</span></button>
            </>
          ) : (
            <>
              <span className="loading-spinner" aria-hidden="true" />
              <span>Loading movie details…</span>
            </>
          )}
        </div>
      )}

      {!search.trim() && showHero && (
        <section className="hero" aria-label="Featured trending movie">
          <div className="hero-poster">
            {heroFilm && (
              <>
                <PosterArtwork src={heroFilm.image} title={heroFilm.title} className="hero-artwork" />
                {isTrendingLanding && heroTrailer?.key && !heroTrailerError && (
                  <HeroTrailer
                    key={heroTrailer.key}
                    trailer={heroTrailer}
                    title={heroFilm.title}
                    poster={heroFilm.image || `https://i.ytimg.com/vi/${encodeURIComponent(heroTrailer.key)}/hqdefault.jpg`}
                    onError={(error) => setHeroTrailerError(error.message)}
                  />
                )}
              </>
            )}
          </div>
          <div className="hero-gradient" />
          <div className="hero-content">
            {heroFilm ? (
              <>
                <span className="feature-label">{isTrendingLanding ? "TRENDING THIS WEEK" : selectedCountry ? `${selectedCountry.name.toUpperCase()} ${currentSpec.label.toUpperCase()}` : activeLabel.toUpperCase()}</span>
                <h1>{heroFilm.title}</h1>
                <div className="hero-facts">
                  {heroFilm.year && <span>{heroFilm.year}</span>}
                  <span>{heroFilm.genres?.length > 0 ? heroFilm.genres.slice(0, 2).join(" · ") : heroFilm.genre}</span>
                </div>
                <p className="hero-description">{heroFilm.description}</p>
                {isTrendingLanding && heroTrailerError && (
                  <p className="hero-trailer-error" role="status">Trailer unavailable; showing the poster instead.</p>
                )}
                <div className="hero-actions">
                  <button className="primary-button" type="button" onClick={() => openFilm(heroFilm)}>
                    <Icon name="play" size={17} /> Watch now
                  </button>
                  <button className="secondary-button" type="button" onClick={() => toggleSaved(heroFilm.id, heroFilm)}>
                    <Icon name={saved.includes(heroFilm.id) ? "check" : "plus"} size={17} />
                    {saved.includes(heroFilm.id) ? "In your watchlist" : "Add to watchlist"}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="hero-kicker"><span className="kicker-line" /> MOVIE DISCOVERY</div>
                <h1>
                  {catalogStatus === "loading"
                    ? `Loading ${selectedCountry ? `${selectedCountry.name} ` : catalogSource === "latest" ? "latest " : ""}${activeLabel.toLowerCase()}`
                    : `Discover ${selectedCountry ? `${activeLabel.toLowerCase()} from ${selectedCountry.name}` : activeLabel.toLowerCase()}`}
                </h1>
                {catalogStatus === "error" && (
                  <>
                    <p className="hero-description">
                      {selectedCountry ? "TMDB's country catalog" : catalogSource === "latest" ? "VidAPI's latest catalog" : "The supplied ID list"} could not be loaded: {catalogError}
                    </p>
                    <button className="primary-button" type="button" onClick={() => setCatalogAttempt((attempt) => attempt + 1)}>
                      Try again
                    </button>
                  </>
                )}
              </>
            )}
          </div>
          {isTrendingLanding && trendingStatus === "loaded" && filteredTrendingMovies.length > 1 && (
            <nav className="hero-carousel-dots" aria-label="Trending movie slides">
              <button
                type="button"
                className="hero-carousel-arrow"
                aria-label="Previous trending movie"
                onClick={() => setHeroCarouselIndex((index) =>
                  (index - 1 + filteredTrendingMovies.length) % filteredTrendingMovies.length,
                )}
              >
                <Icon name="chevron-left" size={20} />
              </button>
              {visibleHeroDots.map((film, offset) => {
                const index = heroDotStart + offset;
                return (
                <button
                  type="button"
                  key={film.id}
                  className={index === heroCarouselIndex ? "active" : ""}
                  aria-label={`Show ${film.title}`}
                  aria-current={index === heroCarouselIndex ? "true" : undefined}
                  onClick={() => setHeroCarouselIndex(index)}
                />
                );
              })}
              <button
                type="button"
                className="hero-carousel-arrow"
                aria-label="Next trending movie"
                onClick={() => setHeroCarouselIndex((index) =>
                  (index + 1) % filteredTrendingMovies.length,
                )}
              >
                <Icon name="chevron-right" size={20} />
              </button>
            </nav>
          )}
        </section>
      )}

      {catalogType === "movies" && catalogSource === "latest" && !routeMovie && !isCatalogFiltered && !showSaved && !search.trim() && (
        <section className="trending-section section-wrap" aria-labelledby="trending-heading">
          <div className="section-heading">
            <div>
              <p className="section-overline">TRENDING THIS WEEK</p>
              <h2 id="trending-heading">Trending Movies</h2>
            </div>
          </div>
          {trendingStatus === "loading" ? (
            <div className="loading-state" role="status" aria-label="Loading trending movies">
              <span className="loading-spinner" aria-hidden="true" />
            </div>
          ) : trendingStatus === "error" ? (
            <div className="search-notice is-error" role="alert">
              <p>{trendingError}</p>
              <button className="text-button" type="button" onClick={() => setTrendingAttempt((attempt) => attempt + 1)}>
                Try again <span>→</span>
              </button>
            </div>
          ) : filteredTrendingMovies.length > 0 ? (
            <>
              <div className="movie-grid">
                {filteredTrendingMovies.map((film) => (
                  <MovieCard
                    key={film.id}
                    film={film}
                    saved={saved.includes(film.id)}
                    onToggleSave={toggleSaved}
                    onOpen={openFilm}
                  />
                ))}
              </div>
              {trendingMoreError && <p className="trending-error" role="alert">{trendingMoreError}</p>}
              {trendingPage < trendingTotalPages && (
                <div className="trending-more">
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={trendingMoreLoading}
                    onClick={loadMoreTrendingMovies}
                  >
                    {trendingMoreLoading ? "Loading…" : "See more"}
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="trending-empty">No trending movies match this genre.</p>
          )}
        </section>
      )}

      <section className="catalog section-wrap" ref={catalogSectionRef}>
        {showSaved && watchlistStorageError && (
          <p className="search-notice is-error" role="alert">{watchlistStorageError}</p>
        )}
        <div className="section-heading">
          <div>
            {(isTmdbSearch || search.trim() || selectedCountryCode || catalogSource !== "latest") && (
              <p className="section-overline">
                {isTmdbSearch
                  ? tmdbSearchStatus === "loading"
                    ? "SEARCHING TMDB..."
                    : `TMDB SEARCH · ${filteredTmdbSearchResults.length.toLocaleString()} RESULTS`
                  : search.trim()
                    ? `CURRENT ${catalogSource === "latest" ? "PAGE" : "ID LIST"} · ${catalogSource === "latest" ? filteredLatestItems.length : filteredIds.length} MATCHES`
                    : selectedCountry
                      ? catalogStatus === "loading"
                        ? `LOADING ${selectedCountry.name.toUpperCase()} ${activeLabel.toUpperCase()}...`
                        : `${selectedCountry.name.toUpperCase()} · ${latestCatalog.total.toLocaleString()} RESULTS`
                      : catalogStatus === "loading"
                        ? `LOADING ${activeLabel.toUpperCase()}...`
                        : `${activeLabel.toUpperCase()} · ${currentIds.length.toLocaleString()} IDS`}
              </p>
            )}
            <h2>
              {isTmdbSearch
                ? `Search results for "${search.trim()}"`
                : search.trim()
                  ? `Matches in ${catalogSource === "latest" ? `latest ${activeLabel.toLowerCase()}` : activeLabel.toLowerCase()}`
                  : showSaved ? "Your watchlist" : isCatalogFiltered ? filteredCatalogTitle : catalogSource === "latest" ? `Latest ${activeLabel.toLowerCase()}` : `Browse ${activeLabel.toLowerCase()}`}
            </h2>
          </div>
        </div>
        {search.trim().length > 0 && search.trim().length < 2 && (
          <p className="search-hint">Enter at least 2 characters to search titles. ID lists filter as you type.</p>
        )}
        {tmdbSearchStatus === "error" && (
          <div className="search-notice is-error" role="alert">
            <p>{tmdbSearchError}</p>
            <button type="button" className="text-button" onClick={() => setTmdbSettingsOpen(true)}>Check TMDB API key <span>→</span></button>
          </div>
        )}
        {isTmdbSearch && tmdbSearchStatus === "loading" ? (
          <div className="loading-state" role="status" aria-label="Searching titles">
            <span className="loading-spinner" aria-hidden="true" />
          </div>
        ) : isTmdbSearch && tmdbSearchStatus === "error" ? (
          <div className="empty-state" role="alert">
            <h3>Title search failed.</h3>
            <p>{tmdbSearchError}</p>
          </div>
        ) : isTmdbSearch && tmdbSearchStatus === "loaded" && visibleFilms.length === 0 ? (
          <div className="empty-state">
            <h3>{showSaved ? "No matching saved titles." : "No titles found."}</h3>
            <p>Try a different movie or TV show title.</p>
          </div>
        ) : (showSaved || isTmdbSearch && tmdbSearchStatus === "loaded" || !isTmdbSearch && catalogStatus === "loaded") && visibleFilms.length > 0 ? (
          <div className="movie-grid">
            {visibleFilms.map((film) => (
              <MovieCard
                key={film.id}
                film={film}
                saved={saved.includes(film.id)}
                onToggleSave={toggleSaved}
                onOpen={openFilm}
              />
            ))}
          </div>
        ) : !isTmdbSearch && catalogStatus === "loading" ? (
          <div className="loading-state" role="status" aria-label="Loading movies">
            <span className="loading-spinner" aria-hidden="true" />
          </div>
        ) : !isTmdbSearch && catalogStatus === "error" ? (
          <div className="empty-state" role="alert">
            <h3>{selectedCountry ? "TMDB country catalog is unavailable." : catalogSource === "latest" ? "VidAPI catalog is unavailable." : `The ${activeLabel.toLowerCase()} ID list is unavailable.`}</h3>
            <p>{catalogError}</p>
            <button className="text-button" type="button" onClick={() => setCatalogAttempt((attempt) => attempt + 1)}>
              Retry catalog request <span>→</span>
            </button>
          </div>
        ) : (
          <div className="empty-state">
            <h3>
              {search.trim()
                ? catalogSource === "latest" ? "No matches on this page." : "No matching IDs."
                : showSaved ? "Your watchlist is empty." : catalogSource === "ids" && currentIds.length === 0 ? "This ID list is empty." : "No matching results found."}
            </h3>
            <p>
              {search.trim()
                ? "Try another search or move to another page."
                : showSaved ? "Find a movie or show you like, then add it to your watchlist." : "Try another search or switch catalog."}
            </p>
            {showSaved && <button className="text-button" type="button" onClick={() => { setShowSaved(false); setPage(1); router.navigate({ page: "home" }, { replace: true }); }}>Discover movies & shows <span>→</span></button>}
          </div>
        )}
        {!showSaved && !isTmdbSearch && catalogStatus === "loaded" && totalPages > 1 && (
          <nav className="pagination" aria-label="Catalog pages">
            <button type="button" onClick={() => selectPage(page - 1)} disabled={page <= 1}>
              Previous
            </button>
            {paginationItems.map((item) => typeof item === "number" ? (
              <button
                type="button"
                key={item}
                className={page === item ? "current" : ""}
                aria-current={page === item ? "page" : undefined}
                aria-label={`Go to page ${item}`}
                onClick={() => selectPage(item)}
              >
                {item}
              </button>
            ) : (
              <span className="pagination-ellipsis" key={item}>…</span>
            ))}
            <button type="button" onClick={() => selectPage(page + 1)} disabled={page >= totalPages}>
              Next
            </button>
          </nav>
        )}
      </section>

      <footer className="site-footer">
        <a
          className="brand footer-brand"
          href={router.href({ page: "home" })}
          aria-label="Reelgood home"
          onClick={(event) => {
            event.preventDefault();
            setPage(1);
            router.navigate({ page: "home" });
          }}
        >
          <img className="brand-logo" src={popcornLogo} alt="" />
          <span>movie<span className="brand-light">pop</span></span>
        </a>
        <p>Browse the latest movies and TV shows, 30 posters per page.</p>
        <span className="footer-note">DISCOVER YOUR NEXT FAVORITE</span>
      </footer>
      <PlayerDialog
        film={selectedFilm}
        onClose={closePlayer}
        onPlay={playTvEpisode}
        onOpenFilm={openFilm}
        onToggleSave={toggleSaved}
        saved={saved}
        tmdbApiKey={tmdbApiKey}
      />
    </main>
  );
}
