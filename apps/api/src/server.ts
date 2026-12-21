import { fileURLToPath } from "node:url";
import { app } from "./app.js";
import { pilotRoutes } from "./routes.js";
import { database } from "./store.js";

if (process.env.NODE_ENV === "production")
  throw Error("This local demo API cannot run in production.");
const port = Number(process.env.PORT ?? 4000);
const path = fileURLToPath(new URL("../../../local-data/pilot", import.meta.url));
const store = await database(path);
app.use("/v1/pilot", pilotRoutes(store));
const server = app.listen(port, "127.0.0.1", () =>
  console.info("Local pilot API ready on port", port),
);
function stop() {
  server.close(() => {
    void store.close();
  });
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
