/**
 * Shared utilities for class-scoped student roll numbers and roster sorting.
 */

export interface RollSortableStudent {
  studentId?: string | undefined;
  name?: string | undefined;
  admissionNo?: string | undefined;
  rollNumber?: number | null | undefined;
  status?: string | undefined;
  gender?: string | undefined;
}

export function isValidRollNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

/**
 * Sorts students in class register order:
 * 1. Students with a valid roll number ascending (1, 2, 3, ..., 10)
 * 2. Students without a roll number alphabetically by name, then admission number
 */
export function sortStudentsByRoll<T extends RollSortableStudent>(students: T[]): T[] {
  return [...students].sort((a, b) => {
    const aHas = isValidRollNumber(a.rollNumber);
    const bHas = isValidRollNumber(b.rollNumber);

    if (aHas && bHas) {
      if (a.rollNumber !== b.rollNumber) {
        return (a.rollNumber as number) - (b.rollNumber as number);
      }
    } else if (aHas) {
      return -1;
    } else if (bHas) {
      return 1;
    }

    const nameCmp = (a.name || "").localeCompare(b.name || "", undefined, {
      sensitivity: "base",
    });
    if (nameCmp !== 0) return nameCmp;

    return (a.admissionNo || a.studentId || "").localeCompare(
      b.admissionNo || b.studentId || ""
    );
  });
}

/**
 * Computes the next sequential roll number (`max + 1`) among active students in a class.
 * Returns `1` when no active student in the class has a roll number yet.
 */
export function getNextRollNumber(studentsInClass: RollSortableStudent[]): number {
  let maxRoll = 0;
  for (const s of studentsInClass) {
    if (s.status === "DELETED") continue;
    if (isValidRollNumber(s.rollNumber) && s.rollNumber > maxRoll) {
      maxRoll = s.rollNumber;
    }
  }
  return maxRoll + 1;
}

/**
 * Finds duplicate positive roll numbers within a class list.
 * Returns a map of `rollNumber -> studentIds[]` for any roll number assigned to 2+ students.
 */
export function findDuplicateRollNumbers(
  entries: Array<{ studentId: string; rollNumber?: number | null | undefined }>
): Map<number, string[]> {
  const byRoll = new Map<number, string[]>();
  for (const entry of entries) {
    if (!isValidRollNumber(entry.rollNumber)) continue;
    const list = byRoll.get(entry.rollNumber) || [];
    list.push(entry.studentId);
    byRoll.set(entry.rollNumber, list);
  }

  const duplicates = new Map<number, string[]>();
  byRoll.forEach((ids, roll) => {
    if (ids.length > 1) {
      duplicates.set(roll, ids);
    }
  });
  return duplicates;
}

export function formatRollNumber(rollNumber?: number | null): string | null {
  if (!isValidRollNumber(rollNumber)) return null;
  return `Roll #${rollNumber}`;
}
