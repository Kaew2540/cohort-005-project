import { db } from "~/db";
import { catalogueSize, type Db } from "./lib/catalogue";

export type { CatalogueSize } from "./lib/catalogue";

/** The landing page's reads, bound to a database. Tests pass a test database. */
export function createLanding(database: Db) {
  return {
    /** How many published courses there are, and across how many categories. */
    catalogueSize() {
      return catalogueSize(database);
    },
  };
}

// Pure so a route importing this only for its loader doesn't pull the
// database into the client bundle (see `~/db`).
export const landing = /* @__PURE__ */ createLanding(db);
