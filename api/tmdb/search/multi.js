import { handleTmdbRequest } from "../../tmdb-handler.js";

export default function tmdbSearch(request, response) {
  return handleTmdbRequest(request, response, ["search", "multi"]);
}
