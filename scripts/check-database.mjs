import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { postgis } from "@electric-sql/pglite-postgis";

const db = new PGlite({ extensions: { postgis, btree_gist } });
try {
  for (const f of ["schema", "checks"]) {
    const sql = await readFile(
      new URL("../docs/02-application-design/database/" + f + ".sql", import.meta.url),
      "utf8",
    );
    await db.exec(sql);
    console.info("Disposable database passed", f);
  }
} finally {
  await db.close();
}
