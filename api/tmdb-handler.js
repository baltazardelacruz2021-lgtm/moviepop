const allowedQueryParameters = new Set([
  "query",
  "include_adult",
  "language",
  "page",
  "sort_by",
  "with_origin_country",
  "with_genres",
  "external_source",
  "append_to_response",
  "include_image_language",
]);

function getRoutePath(request, explicitPath) {
  const rawPath = explicitPath || request.query?.path;
  const segments = Array.isArray(rawPath) ? rawPath : String(rawPath || "").split("/");
  const path = segments.filter(Boolean).join("/");
  const safeId = "(?:\\d+|tt\\d+)";
  const validRoutes = [
    /^search\/multi$/,
    /^configuration\/countries$/,
    /^discover\/(?:movie|tv)$/,
    /^trending\/movie\/(?:day|week)$/,
    new RegExp(`^find/${safeId}$`),
    new RegExp(`^movie/${safeId}/videos$`),
    new RegExp(`^movie/\\d+/external_ids$`),
    new RegExp(`^movie/${safeId}/recommendations$`),
    new RegExp(`^movie/${safeId}$`),
    new RegExp(`^tv/${safeId}/videos$`),
    new RegExp(`^tv/${safeId}/recommendations$`),
    new RegExp(`^tv/${safeId}$`),
    new RegExp(`^tv/${safeId}/season/\\d+$`),
    new RegExp(`^tv/${safeId}/season/\\d+/episode/\\d+$`),
  ];

  return validRoutes.some((route) => route.test(path)) ? path : null;
}

function getQueryParameters(query = {}) {
  const parameters = new URLSearchParams();
  for (const [name, rawValue] of Object.entries(query)) {
    if (!allowedQueryParameters.has(name) || name === "path") continue;
    const value = Array.isArray(rawValue) ? rawValue[0] : rawValue;
    if (typeof value !== "string" || value.length > 200) continue;
    if (name === "append_to_response" && !/^(?:credits|videos|keywords)(?:,(?:credits|videos|keywords))*$/.test(value)) continue;
    if (name === "page" && (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 500)) continue;
    if (name === "with_origin_country" && !/^[A-Z]{2}$/.test(value)) continue;
    if (name === "with_genres" && !/^\d+(?:,\d+)*$/.test(value)) continue;
    if (name === "sort_by" && !/^[a-z_]+\.(?:asc|desc)$/.test(value)) continue;
    if (name === "language" && !/^[a-z]{2}-[A-Z]{2}$/.test(value)) continue;
    parameters.set(name, value);
  }
  return parameters;
}

export async function handleTmdbRequest(request, response, explicitPath) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Only GET requests are supported." });
  }

  const path = getRoutePath(request, explicitPath);
  if (!path) {
    return response.status(400).json({ error: "Unsupported TMDB request." });
  }

  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    return response.status(503).json({
      error: "TMDB is not configured. Add TMDB_API_KEY to the server environment and restart the app.",
    });
  }

  const parameters = getQueryParameters(request.query);
  parameters.set("api_key", apiKey);

  try {
    const upstream = await fetch(`https://api.themoviedb.org/3/${path}?${parameters.toString()}`, {
      headers: { Accept: "application/json" },
    });
    response.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");

    if (!upstream.ok) {
      return response.status(upstream.status).json({
        error: upstream.status === 401
          ? "TMDB rejected the server API key. Check the TMDB_API_KEY setting."
          : `TMDB request failed (HTTP ${upstream.status}).`,
      });
    }

    return response.status(200).json(await upstream.json());
  } catch (error) {
    console.error("TMDB proxy request failed:", error);
    return response.status(502).json({ error: "TMDB could not be reached. Please try again." });
  }
}