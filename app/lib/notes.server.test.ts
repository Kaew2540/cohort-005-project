import { describe, it, expect, beforeEach } from "vitest";
import { createTestDb, seedBaseData } from "~/test/setup";
import * as schema from "~/db/schema";
import { UserRole } from "~/db/schema";
import { getNote, listNotes, saveNote } from "./notes.server";
import { MAX_NOTE_LENGTH } from "./notes";

type TestDb = ReturnType<typeof createTestDb>;

const NOW = new Date(2026, 9, 6, 12, 0, 0);

function minutesLater(minutes: number) {
  return new Date(NOW.getTime() + minutes * 60_000);
}

let db: TestDb;
let base: ReturnType<typeof seedBaseData>;
let lessonIds: number[];

beforeEach(() => {
  db = createTestDb();
  base = seedBaseData(db);

  const module = db
    .insert(schema.modules)
    .values({ courseId: base.course.id, title: "Basics", position: 1 })
    .returning()
    .get();

  lessonIds = [1, 2, 3].map(
    (position) =>
      db
        .insert(schema.lessons)
        .values({ moduleId: module.id, title: `Lesson ${position}`, position })
        .returning()
        .get().id
  );
});

function addStudent(name: string) {
  return db
    .insert(schema.users)
    .values({
      name,
      email: `${name.toLowerCase()}@example.com`,
      role: UserRole.Student,
    })
    .returning()
    .get();
}

describe("saving a Note", () => {
  it("creates the Note on a Lesson that has none, with the body trimmed", () => {
    const result = saveNote(
      db,
      base.user.id,
      lessonIds[0],
      "  Rewatch the second half.  ",
      NOW
    );

    expect(result.ok).toBe(true);
    expect(getNote(db, base.user.id, lessonIds[0])).toEqual({
      body: "Rewatch the second half.",
      updatedAt: NOW.toISOString(),
    });
  });

  it("replaces the body and moves the last edited time on when saved again", () => {
    saveNote(db, base.user.id, lessonIds[0], "First thoughts", NOW);

    saveNote(db, base.user.id, lessonIds[0], "Second thoughts", minutesLater(5));

    expect(getNote(db, base.user.id, lessonIds[0])).toEqual({
      body: "Second thoughts",
      updatedAt: minutesLater(5).toISOString(),
    });
  });

  it("keeps when the Note was first written when saved again", () => {
    saveNote(db, base.user.id, lessonIds[0], "First thoughts", NOW);

    const result = saveNote(
      db,
      base.user.id,
      lessonIds[0],
      "Second thoughts",
      minutesLater(5)
    );

    expect(result).toMatchObject({
      ok: true,
      note: { createdAt: NOW.toISOString() },
    });
  });

  it("never leaves a Student with two Notes on one Lesson", () => {
    saveNote(db, base.user.id, lessonIds[0], "One", NOW);
    saveNote(db, base.user.id, lessonIds[0], "Two", minutesLater(1));

    expect(listNotes(db, base.user.id)).toHaveLength(1);
  });

  it("is refused by the database when a second row slips past the check", () => {
    saveNote(db, base.user.id, lessonIds[0], "One", NOW);

    expect(() =>
      db
        .insert(schema.notes)
        .values({ userId: base.user.id, lessonId: lessonIds[0], body: "Two" })
        .run()
    ).toThrow();
  });

  it("accepts a Note of exactly 2,000 characters", () => {
    const body = "a".repeat(MAX_NOTE_LENGTH);

    expect(saveNote(db, base.user.id, lessonIds[0], body, NOW).ok).toBe(true);
    expect(getNote(db, base.user.id, lessonIds[0])?.body).toBe(body);
  });

  it("refuses a Note over 2,000 characters without storing it", () => {
    const result = saveNote(
      db,
      base.user.id,
      lessonIds[0],
      "a".repeat(MAX_NOTE_LENGTH + 1),
      NOW
    );

    expect(result).toEqual({
      ok: false,
      error: "A note must be 2000 characters or fewer.",
    });
    expect(getNote(db, base.user.id, lessonIds[0])).toBeUndefined();
  });

  it("refuses an over-long re-save and keeps the Note as it was", () => {
    saveNote(db, base.user.id, lessonIds[0], "Keep me", NOW);

    saveNote(
      db,
      base.user.id,
      lessonIds[0],
      "a".repeat(MAX_NOTE_LENGTH + 1),
      minutesLater(5)
    );

    expect(getNote(db, base.user.id, lessonIds[0])).toEqual({
      body: "Keep me",
      updatedAt: NOW.toISOString(),
    });
  });

  it("stores Markdown characters exactly as typed", () => {
    saveNote(db, base.user.id, lessonIds[0], "# not a heading\n*not bold*", NOW);

    expect(getNote(db, base.user.id, lessonIds[0])?.body).toBe(
      "# not a heading\n*not bold*"
    );
  });
});

describe("listing a Student's Notes", () => {
  it("lists only that Student's Notes, last edited first, with Lesson and Course", () => {
    const other = addStudent("Olivia");
    saveNote(db, base.user.id, lessonIds[0], "Oldest", minutesLater(1));
    saveNote(db, base.user.id, lessonIds[1], "Middle", minutesLater(2));
    saveNote(db, base.user.id, lessonIds[2], "Newest", minutesLater(3));
    saveNote(db, other.id, lessonIds[0], "Not mine", minutesLater(4));

    expect(listNotes(db, base.user.id)).toEqual([
      expect.objectContaining({
        body: "Newest",
        lessonId: lessonIds[2],
        lessonTitle: "Lesson 3",
        courseTitle: "Test Course",
        courseSlug: "test-course",
      }),
      expect.objectContaining({ body: "Middle" }),
      expect.objectContaining({ body: "Oldest" }),
    ]);
  });

  it("moves a Note to the top when it is edited again", () => {
    saveNote(db, base.user.id, lessonIds[0], "First", minutesLater(1));
    saveNote(db, base.user.id, lessonIds[1], "Second", minutesLater(2));
    saveNote(db, base.user.id, lessonIds[0], "First, edited", minutesLater(3));

    expect(listNotes(db, base.user.id).map((note) => note.body)).toEqual([
      "First, edited",
      "Second",
    ]);
  });
});
