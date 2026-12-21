import { app } from "./app.js";

const port = Number(process.env.PORT ?? 4000);
const server = app.listen(port, "127.0.0.1", () => {
  console.info("ParqNest API listening on http://127.0.0.1:" + port);
});
process.once("SIGTERM", () => server.close());
