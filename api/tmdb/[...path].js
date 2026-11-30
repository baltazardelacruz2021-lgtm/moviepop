import { handleTmdbRequest } from "../tmdb-handler.js";

export default function tmdbRoute(request, response) {
  return handleTmdbRequest(request, response);
}