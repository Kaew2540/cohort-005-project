export type HeroAction = {
  label: string;
  to: string;
  emphasis: "primary" | "secondary";
};

export type Viewer = { id: number } | null;

const browse: HeroAction = {
  label: "Browse courses",
  to: "/courses",
  emphasis: "primary",
};

export function actionsFor(viewer: Viewer): HeroAction[] {
  const next: HeroAction = viewer
    ? { label: "Go to your dashboard", to: "/dashboard", emphasis: "secondary" }
    : { label: "Create a free account", to: "/signup", emphasis: "secondary" };
  return [browse, next];
}

function count(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

export function summarise(totalCourses: number, totalCategories: number) {
  if (totalCourses <= 0) return null;
  const courses = count(totalCourses, "course", "courses");
  if (totalCategories <= 0) return courses;
  return `${courses} across ${count(totalCategories, "category", "categories")}`;
}
