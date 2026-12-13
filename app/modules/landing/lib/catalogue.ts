import { countDistinct, count, eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "~/db/schema";
import { CourseStatus, courses } from "~/db/schema";

export type Db = BetterSQLite3Database<typeof schema>;

export type CatalogueSize = { totalCourses: number; totalCategories: number };

/** Published courses, and the categories that hold at least one of them. */
export function catalogueSize(database: Db): CatalogueSize {
  // An aggregate with no GROUP BY always returns exactly one row.
  return database
    .select({
      totalCourses: count(),
      totalCategories: countDistinct(courses.categoryId),
    })
    .from(courses)
    .where(eq(courses.status, CourseStatus.Published))
    .get() as CatalogueSize;
}
