import {
  actionsFor,
  summarise,
  type HeroAction,
  type MaybePerson,
} from "./lib/hero";

export type { HeroAction };

/** The calls to action in the landing page hero: sign up, or, for a signed-in Person, the dashboard. */
export function heroActions(person: MaybePerson): HeroAction[] {
  return actionsFor(person);
}

/** A one-line size of the catalogue, or null when there is nothing to show. */
export function catalogueSummary(counts: {
  totalCourses: number;
  totalCategories: number;
}): string | null {
  return summarise(counts.totalCourses, counts.totalCategories);
}
