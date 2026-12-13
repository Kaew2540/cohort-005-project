import { describe, it, expect, beforeEach } from "vitest";
import { createTestDb, seedBaseData, type TestDb } from "~/test/setup";
import * as schema from "~/db/schema";
import { CourseStatus } from "~/db/schema";
import { markdown } from "~/lib/text";
import { createLanding } from "../index.server";

let db: TestDb;
let instructorId: number;
let categoryId: number;

beforeEach(() => {
  db = createTestDb();
  const base = seedBaseData(db);
  instructorId = base.instructor.id;
  categoryId = base.category.id;
});

// ─── Fixtures ───
// No module writes courses or categories through a service yet, so rows go in
// directly. Kept in one place so a schema change touches only this block.

let slugCounter = 0;

function addCategory() {
  slugCounter++;
  return db
    .insert(schema.categories)
    .values({ name: `Category ${slugCounter}`, slug: `cat-${slugCounter}` })
    .returning()
    .get().id;
}

function addCourse(status: CourseStatus, inCategory = categoryId) {
  slugCounter++;
  db.insert(schema.courses)
    .values({
      title: `Course ${slugCounter}`,
      slug: `course-${slugCounter}`,
      description: "A course",
      salesCopy: markdown("Sales copy"),
      instructorId,
      categoryId: inCategory,
      status,
    })
    .run();
}

describe("catalogueSize", () => {
  it("counts the published course in the base data", () => {
    expect(createLanding(db).catalogueSize()).toEqual({
      totalCourses: 1,
      totalCategories: 1,
    });
  });

  it("leaves out draft and archived courses", () => {
    addCourse(CourseStatus.Draft);
    addCourse(CourseStatus.Archived);
    expect(createLanding(db).catalogueSize().totalCourses).toBe(1);
  });

  it("counts only categories that hold a published course", () => {
    const second = addCategory();
    addCourse(CourseStatus.Published, second);
    addCategory();
    const third = addCategory();
    addCourse(CourseStatus.Draft, third);
    expect(createLanding(db).catalogueSize()).toEqual({
      totalCourses: 2,
      totalCategories: 2,
    });
  });

  it("counts past the fifty courses the landing page lists", () => {
    for (let i = 0; i < 60; i++) addCourse(CourseStatus.Published);
    expect(createLanding(db).catalogueSize().totalCourses).toBe(61);
  });

  it("is empty when nothing is published", () => {
    const empty = createTestDb();
    expect(createLanding(empty).catalogueSize()).toEqual({
      totalCourses: 0,
      totalCategories: 0,
    });
  });
});
