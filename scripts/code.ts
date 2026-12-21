import { access } from "../apps/api/src/access.js";

const name = process.argv[2]?.toLowerCase();
if (name !== "staff" && name !== "mohan" && name !== "priya") {
  console.error("Run npm.cmd run code -- mohan, priya or staff");
  process.exitCode = 1;
} else {
  console.log("ParqNest •", name, "• one use • 5 minutes", access().issue(name));
}
