import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { handleTmdbRequest } from "./api/tmdb-handler.js";

function localTmdbApi() {
  const middleware = (request, response, next) => {
    try {
      const requestUrl = new URL(request.originalUrl || request.url || "/", "http://localhost");
      const path = requestUrl.pathname
        .replace(/^\/api\/tmdb\/?/, "")
        .replace(/^\/+/, "");
      const query = Object.fromEntries(requestUrl.searchParams.entries());
      const apiResponse = {
        setHeader(name, value) {
          response.setHeader(name, value);
          return this;
        },
        status(statusCode) {
          response.statusCode = statusCode;
          return this;
        },
        json(body) {
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify(body));
          return this;
        },
      };

      handleTmdbRequest({ method: request.method, query }, apiResponse, path).catch(next);
    } catch (error) {
      next(error);
    }
  };

  return {
    name: "local-tmdb-api",
    configureServer(server) {
      server.middlewares.use("/api/tmdb", middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use("/api/tmdb", middleware);
    },
  };
}

export default defineConfig(({ mode }) => {
  const environment = loadEnv(mode, process.cwd(), "");
  if (environment.TMDB_API_KEY) process.env.TMDB_API_KEY = environment.TMDB_API_KEY;

  return {
    plugins: [react(), localTmdbApi()],
  };
});
