import { useCallback, useEffect, useState } from "react";

const BASE_PATH = import.meta.env.BASE_URL.replace(/\/+$/, "");

function getApplicationPath(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (BASE_PATH && path.startsWith(`${BASE_PATH}/`)) {
    return path.slice(BASE_PATH.length) || "/";
  }
  if (BASE_PATH && path === BASE_PATH) return "/";
  return path;
}

function decodePathSegment(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return "";
  }
}

function getRouteFromLocation(location) {
  const parameters = new URLSearchParams(location.search);
  const path = getApplicationPath(location.pathname);
  const search = parameters.get("q") || "";
  const legacyMovieId = parameters.get("movie") || "";
  if (path === "/" && /^(?:tt\d+|\d+)$/i.test(legacyMovieId)) {
    return {
      page: parameters.get("type") === "tv" ? "show" : "movie",
      movie: {
        id: legacyMovieId,
        mediaType: parameters.get("type") === "tv" ? "tv" : "movie",
      },
      search: "",
      showSaved: false,
    };
  }

  if (path === "/movie" || path.startsWith("/movie/")) {
    const id = decodePathSegment(path.slice("/movie/".length));
    if (/^(?:tt\d+|\d+)$/i.test(id)) {
      return { page: "movie", movie: { id, mediaType: "movie" }, search: "", showSaved: false };
    }
  }

  if (path === "/show" || path.startsWith("/show/")) {
    const id = decodePathSegment(path.slice("/show/".length));
    if (/^(?:tt\d+|\d+)$/i.test(id)) {
      return { page: "show", movie: { id, mediaType: "tv" }, search: "", showSaved: false };
    }
  }

  if (path === "/watchlist" || parameters.get("view") === "watchlist") {
    return { page: "watchlist", search: "", showSaved: true };
  }

  if (path === "/tv") {
    return { page: "catalog", catalogType: "tv", search, showSaved: false };
  }

  if (path === "/search" || search) {
    return { page: "search", search, showSaved: false };
  }

  if (path === "/genre" || path.startsWith("/genre/")) {
    const genre = path === "/genre" ? "" : decodePathSegment(path.slice("/genre/".length));
    return {
      page: "catalog",
      catalogType: parameters.get("type") === "tv" ? "tv" : "movies",
      genre,
      search: "",
      showSaved: false,
    };
  }

  if (path === "/country" || path.startsWith("/country/")) {
    const countryCode = path === "/country" ? "" : decodePathSegment(path.slice("/country/".length)).toUpperCase();
    return {
      page: "catalog",
      catalogType: parameters.get("type") === "tv" ? "tv" : "movies",
      countryCode: /^[A-Z]{2}$/.test(countryCode) ? countryCode : "",
      genre: parameters.get("genre") || "",
      search: "",
      showSaved: false,
    };
  }

  if (path === "/discover") {
    return {
      page: "catalog",
      catalogType: parameters.get("type") === "tv" ? "tv" : "movies",
      genre: parameters.get("genre") || "",
      countryCode: /^[A-Z]{2}$/.test(parameters.get("country") || "")
        ? parameters.get("country").toUpperCase()
        : "",
      search: "",
      showSaved: false,
    };
  }

  return { page: "home", catalogType: "movies", search, showSaved: false };
}

function buildRouteUrl(route) {
  let path = "/";
  const parameters = new URLSearchParams();

  if (route.page === "movie" && route.id) {
    path = `/movie/${encodeURIComponent(route.id)}`;
  } else if (route.page === "show" && route.id) {
    path = `/show/${encodeURIComponent(route.id)}`;
  } else if (route.page === "watchlist") {
    path = "/watchlist";
  } else if (route.page === "search") {
    path = "/search";
    if (route.search) parameters.set("q", route.search);
  } else if (route.countryCode || route.genre) {
    if (route.countryCode) {
      path = `/country/${encodeURIComponent(route.countryCode.toUpperCase())}`;
      if (route.genre) parameters.set("genre", route.genre);
    } else {
      path = `/genre/${encodeURIComponent(route.genre)}`;
    }
    if (route.catalogType === "tv") parameters.set("type", "tv");
  } else if (route.catalogType === "tv") {
    path = "/tv";
    if (route.search) parameters.set("q", route.search);
  } else if (route.search) {
    path = "/search";
    parameters.set("q", route.search);
  }

  const basePath = `${BASE_PATH}${path === "/" ? "/" : path}`;
  const query = parameters.toString();
  return `${basePath}${query ? `?${query}` : ""}`;
}

export function useAppRouter() {
  const [route, setRoute] = useState(() => getRouteFromLocation(window.location));

  useEffect(() => {
    const legacyParameters = new URLSearchParams(window.location.search);
    const hasLegacyRoute = legacyParameters.has("movie") || legacyParameters.has("view") ||
      Boolean(legacyParameters.get("q")) && getApplicationPath(window.location.pathname) !== "/search";
    if (hasLegacyRoute) {
      const currentRoute = getRouteFromLocation(window.location);
      window.history.replaceState(
        { ...(window.history.state || {}), moviePopRoute: true, moviePopMovie: false },
        "",
        buildRouteUrl(currentRoute.movie
          ? {
            page: currentRoute.movie.mediaType === "tv" ? "show" : "movie",
            id: currentRoute.movie.id,
          }
          : currentRoute.showSaved
            ? { page: "watchlist" }
            : currentRoute.search
              ? { page: "search", search: currentRoute.search }
              : { page: "home" }),
      );
      setRoute(getRouteFromLocation(window.location));
    }

    function syncRoute() {
      setRoute(getRouteFromLocation(window.location));
    }

    window.addEventListener("popstate", syncRoute);
    return () => window.removeEventListener("popstate", syncRoute);
  }, []);

  const navigate = useCallback((nextRoute, { replace = false } = {}) => {
    const url = buildRouteUrl(nextRoute);
    const isMovieRoute = nextRoute.page === "movie" || nextRoute.page === "show";
    const state = {
      ...(window.history.state || {}),
      moviePopRoute: true,
      moviePopMovie: isMovieRoute,
    };
    if (replace) {
      window.history.replaceState(state, "", url);
    } else {
      window.history.pushState(state, "", url);
    }
    setRoute(getRouteFromLocation(window.location));
  }, []);

  const closeMovie = useCallback(() => {
    if (window.history.state?.moviePopMovie) {
      window.history.back();
      return;
    }
    navigate({ page: "home" }, { replace: true });
  }, [navigate]);

  const href = useCallback((nextRoute) => buildRouteUrl(nextRoute), []);

  return { route, navigate, closeMovie, href };
}
