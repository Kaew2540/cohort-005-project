import {
  actionsFor,
  summarise,
  type HeroAction,
  type Viewer,
} from "./lib/hero";

export type { HeroAction };

/** The calls to action in the landing page hero, for whoever is looking. */
export function heroActions(viewer: Viewer): HeroAction[] {
  return actionsFor(viewer);
}

/** A one-line size of the catalogue, or null when there is nothing to show. */
export function catalogueSummary(counts: {
  totalCourses: number;
  totalCategories: number;
}): string | null {
  return summarise(counts.totalCourses, counts.totalCategories);
}
