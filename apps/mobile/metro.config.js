const http = require("node:http");
const { getDefaultConfig } = require("expo/metro-config");
const config = getDefaultConfig(__dirname);
const blocked = config.resolver.blockList ?? [];
config.resolver.blockList = [
  ...[blocked].flat(),
  /[/\\](?:local-data|\.git|\.tools|\.env(?:\.[^/\\]*)?)(?:[/\\]|$)/,
];

// Keep the database API on loopback. Only the explicit Expo Go task forwards pilot routes.
if (process.env.PARQNEST_EXPO_GO === "1") {
  const enhance = config.server.enhanceMiddleware;
  config.server.enhanceMiddleware = (middleware, server) => {
    const next = enhance ? enhance(middleware, server) : middleware;
    return (req, res, done) => {
      if (!/^\/v1\/pilot\/(session|search|trips(?:\/[a-f0-9-]+\/(exit|cancel))?)$/.test(req.url))
        return next(req, res, done);
      if (req.headers.origin || !["GET", "POST", "DELETE"].includes(req.method)) {
        res.writeHead(403);
        return res.end();
      }
      const upstream = http.request(
        {
          hostname: "127.0.0.1",
          port: 4000,
          method: req.method,
          path: req.url,
          headers: {
            "content-type": req.headers["content-type"] ?? "",
            authorization: req.headers.authorization ?? "",
            "x-parqnest-channel": "expo",
          },
          timeout: 10000,
        },
        (response) => {
          res.writeHead(response.statusCode, {
            "content-type": "application/json",
            "cache-control": "no-store",
          });
          response.pipe(res);
        },
      );
      upstream.on("timeout", () => upstream.destroy());
      upstream.on("error", () => {
        if (res.headersSent) return res.destroy();
        res.writeHead(503, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "Start the ParqNest API on this computer." }));
      });
      req.pipe(upstream);
    };
  };
}
module.exports = config;
