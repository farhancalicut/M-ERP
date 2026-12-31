import { 
  collection, 
  doc, 
  getDocs, 
  getDoc,
  query, 
  where, 
  runTransaction,
  serverTimestamp,
  Timestamp
} from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { Mark, SubjectMark, Exam, ExamSubject } from "@/types/schema";
import { studentService } from "@/features/students/services/studentService";
import { Student } from "@/features/students/types";

const COLLECTION = "marks";

function normalizeMarkValue(val: number | null | undefined): number | null {
  return val === undefined || val === null || Number.isNaN(val) ? null : val;
}

function buildEmptyStudentMarks(
  classSubjects: ExamSubject[],
  userId: string
): Record<string, SubjectMark> {
  const studentMarks: Record<string, SubjectMark> = {};
  classSubjects.forEach((subject) => {
    studentMarks[subject.subjectName] = {
      marksObtained: null,
      absent: false,
      remarks: "",
      updatedBy: userId,
      updatedAt: serverTimestamp() as unknown as Timestamp
    };
  });
  return studentMarks;
}

function syncUnlockedMarkDoc(
  markDoc: Mark,
  activeStudents: Student[],
  classSubjects: ExamSubject[],
  userId: string
): Mark {
  if (markDoc.locked) return markDoc;

  const existingIds = Array.isArray(markDoc.studentIds) ? markDoc.studentIds : [];
  const mergedStudentIds = [...existingIds];
  const existingSet = new Set(existingIds);
  const mergedMarks: Record<string, Record<string, SubjectMark>> = {
    ...(markDoc.marks || {})
  };

  for (const student of activeStudents) {
    if (!existingSet.has(student.studentId)) {
      mergedStudentIds.push(student.studentId);
      existingSet.add(student.studentId);
    }
    if (!mergedMarks[student.studentId]) {
      mergedMarks[student.studentId] = buildEmptyStudentMarks(classSubjects, userId);
    } else if (classSubjects.length > 0) {
      const currentSubjects = { ...mergedMarks[student.studentId] };
      let changed = false;
      for (const subject of classSubjects) {
        if (!currentSubjects[subject.subjectName]) {
          currentSubjects[subject.subjectName] = {
            marksObtained: null,
            absent: false,
            remarks: "",
            updatedBy: userId,
            updatedAt: serverTimestamp() as unknown as Timestamp
          };
          changed = true;
        }
      }
      if (changed) {
        mergedMarks[student.studentId] = currentSubjects;
      }
    }
  }

  return {
    ...markDoc,
    studentIds: mergedStudentIds,
    totalStudents: mergedStudentIds.length,
    marks: mergedMarks
  };
}

function mergeMarkUpdates(
  existingMarks: Record<string, Record<string, SubjectMark>>,
  existingStudentIds: string[],
  updates: Record<string, Record<string, SubjectMark>>,
  actorUserId: string,
  markAsSubmitted: boolean
): {
  marks: Record<string, Record<string, SubjectMark>>;
  studentIds: string[];
  totalStudents: number;
} {
  const newMarks: Record<string, Record<string, SubjectMark>> = { ...existingMarks };
  for (const [studentId, subjectData] of Object.entries(updates)) {
    newMarks[studentId] = { ...(newMarks[studentId] || {}) };
    for (const [subjectId, markData] of Object.entries(subjectData)) {
      newMarks[studentId][subjectId] = {
        ...markData,
        absent: markData.absent || false,
        marksObtained: normalizeMarkValue(markData.marksObtained),
        ceMarksObtained: normalizeMarkValue(markData.ceMarksObtained),
        ...(markAsSubmitted ? { submittedBy: actorUserId } : {}),
        updatedBy: actorUserId,
        updatedAt: serverTimestamp() as unknown as Timestamp
      };
    }
  }

  const studentIds = Array.from(
    new Set([...(existingStudentIds || []), ...Object.keys(newMarks)])
  );

  return {
    marks: newMarks,
    studentIds,
    totalStudents: studentIds.length
  };
}

function mergeStudentRemarks(
  existingRemarks?: Record<string, string>,
  updates?: Record<string, string>
): Record<string, string> | undefined {
  if (!updates && !existingRemarks) return undefined;
  const merged: Record<string, string> = { ...(existingRemarks || {}) };
  if (updates) {
    for (const [sid, val] of Object.entries(updates)) {
      const trimmed = (val || "").trim();
      if (trimmed) {
        merged[sid] = trimmed;
      } else {
        delete merged[sid];
      }
    }
  }
  return merged;
}

export const marksService = {
  
  /**
   * Generates the document ID based on Exam ID and Class ID
   */
  getMarksDocumentId: (examId: string, classId: string) => `${examId}_${classId}`,

  /**
   * Retrieves marks for an exam & class.
   */
  getMarks: async (examId: string, classId: string): Promise<Mark | null> => {
    const docId = marksService.getMarksDocumentId(examId, classId);
    const docRef = doc(db, COLLECTION, docId as string);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return { id: snap.id, ...snap.data() } as Mark;
    }
    return null;
  },

  /**
   * Fetch all marks documents for a class (for report card building)
   */
  getClassMarks: async (madrassaId: string, academicYearId: string, classId: string): Promise<Mark[]> => {
    const q = query(
      collection(db, COLLECTION),
      where("madrassaId", "==", madrassaId),
      where("academicYearId", "==", academicYearId),
      where("classId", "==", classId)
    );
    const snap = await getDocs(q);
    const marks: Mark[] = [];
    snap.forEach(doc => {
      marks.push({ id: doc.id, ...doc.data() } as Mark);
    });
    return marks;
  },

  /**
   * Initializes the marks document for an exam and class using a transaction.
   * Pulls current active students from the class.
   */
  initializeMarksDocument: async (
    exam: Exam, 
    classId: string, 
    createdByUserId: string,
    preloadedActiveStudents?: Student[]
  ): Promise<Mark> => {
    const docId = marksService.getMarksDocumentId(exam.id as string, classId);
    const docRef = doc(db, COLLECTION, docId as string);
    const classSubjects = exam.classSubjects?.[classId] || exam.subjects || [];

    // Use preloaded active students when available to avoid duplicate Firestore reads
    const allActiveStudents = preloadedActiveStudents ?? (await studentService.searchStudents(
      exam.madrassaId, 
      { classId: classId, status: "ACTIVE" }, 
      500
    )).students;

    const restrictedIds = exam.selectedStudentIds?.[classId];
    const hasRestriction = Array.isArray(restrictedIds) && restrictedIds.length > 0;
    const students = hasRestriction
      ? allActiveStudents.filter((s) => restrictedIds.includes(s.studentId))
      : allActiveStudents;

    try {
      return await runTransaction(db, async (transaction) => {
        const existingDoc = await transaction.get(docRef);
        if (existingDoc.exists()) {
          const existing = { id: existingDoc.id, ...existingDoc.data() } as Mark;
          return syncUnlockedMarkDoc(existing, students, classSubjects, createdByUserId);
        }

        const totalStudents = students.length;
        const studentIds: string[] = [];
        const marksMap: Record<string, Record<string, SubjectMark>> = {};

        students.forEach(student => {
          studentIds.push(student.studentId);
          marksMap[student.studentId] = buildEmptyStudentMarks(classSubjects, createdByUserId);
        });

        const newMarkDoc: Omit<Mark, "id"> = {
          madrassaId: exam.madrassaId,
          academicYearId: exam.academicYearId,
          examId: exam.id as string,
          classId,
          totalStudents,
          submitted: false,
          locked: false,
          status: "DRAFT",
          studentIds,
          marks: marksMap,
          createdBy: createdByUserId,
          createdAt: serverTimestamp() as unknown as Timestamp,
          updatedBy: createdByUserId,
          updatedAt: serverTimestamp() as unknown as Timestamp
        };

        transaction.set(docRef, newMarkDoc);
        return { id: docId, ...newMarkDoc } as Mark;
      });
    } catch (error: any) {
      if (error?.code === 'already-exists' || error?.message?.includes('already-exists')) {
        // Fallback: document was created by a racing request (like React strict mode)
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const existing = { id: snap.id, ...snap.data() } as Mark;
          return syncUnlockedMarkDoc(existing, students, classSubjects, createdByUserId);
        }
      }
      throw error;
    }
  },

  /**
   * Build a read-only marks preview (used when a read-only role views an uninitialized mark sheet)
   */
  buildReadonlyMarksSnapshot: (
    exam: Exam,
    classId: string,
    activeStudents: Student[]
  ): Mark => {
    const classSubjects = exam.classSubjects?.[classId] || exam.subjects || [];
    const restrictedIds = exam.selectedStudentIds?.[classId];
    const hasRestriction = Array.isArray(restrictedIds) && restrictedIds.length > 0;
    const eligibleStudents = hasRestriction
      ? activeStudents.filter((s) => restrictedIds.includes(s.studentId))
      : activeStudents;
    const marksMap: Record<string, Record<string, SubjectMark>> = {};
    const studentIds: string[] = [];
    eligibleStudents.forEach((student) => {
      studentIds.push(student.studentId);
      marksMap[student.studentId] = buildEmptyStudentMarks(classSubjects, "SYSTEM");
    });
    return {
      id: marksService.getMarksDocumentId(exam.id as string, classId),
      madrassaId: exam.madrassaId,
      academicYearId: exam.academicYearId,
      examId: exam.id as string,
      classId,
      totalStudents: studentIds.length,
      submitted: false,
      locked: false,
      status: "DRAFT",
      studentIds,
      marks: marksMap,
      createdBy: "SYSTEM",
      createdAt: Timestamp.now(),
      updatedBy: "SYSTEM",
      updatedAt: Timestamp.now()
    };
  },

  /**
   * Merge active students into an existing unlocked mark document in memory
   */
  syncUnlockedStudentsInMemory: (
    markDoc: Mark,
    exam: Exam,
    classId: string,
    activeStudents: Student[],
    userId: string
  ): Mark => {
    const classSubjects = exam.classSubjects?.[classId] || exam.subjects || [];
    const restrictedIds = exam.selectedStudentIds?.[classId];
    const hasRestriction = Array.isArray(restrictedIds) && restrictedIds.length > 0;
    const eligibleStudents = hasRestriction
      ? activeStudents.filter((s) => restrictedIds.includes(s.studentId))
      : activeStudents;
    return syncUnlockedMarkDoc(markDoc, eligibleStudents, classSubjects, userId);
  },

  /**
   * Save draft of marks (partial updates)
   * The updates parameter maps studentId -> subjectId -> SubjectMark
   */
   saveDraft: async (
    examId: string, 
    classId: string, 
    updates: Record<string, Record<string, SubjectMark>>,
    updatedByUserId: string,
    studentRemarks?: Record<string, string>
  ): Promise<void> => {
    const docId = marksService.getMarksDocumentId(examId, classId);
    const docRef = doc(db, COLLECTION, docId as string);

    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(docRef);
      if (!snap.exists()) throw new Error("Marks document not found");
      const data = snap.data() as Mark;
      
      if (data.locked) throw new Error("Cannot edit locked marks.");
      if (data.status === "SUBMITTED" && data.submitted) throw new Error("Cannot edit submitted marks unless unlocked/drafted.");

      const merged = mergeMarkUpdates(
        data.marks,
        data.studentIds,
        updates,
        updatedByUserId,
        false
      );
      const mergedRemarks = mergeStudentRemarks(data.studentRemarks, studentRemarks);

      transaction.update(docRef, {
        marks: merged.marks,
        studentIds: merged.studentIds,
        totalStudents: merged.totalStudents,
        ...(mergedRemarks !== undefined ? { studentRemarks: mergedRemarks } : {}),
        updatedBy: updatedByUserId,
        updatedAt: serverTimestamp()
      });
    });
  },

  /**
   * Force save/update marks (used by principals overriding even if submitted)
   */
  updateMarks: async (
    examId: string, 
    classId: string, 
    updates: Record<string, Record<string, SubjectMark>>,
    updatedByUserId: string,
    studentRemarks?: Record<string, string>
  ): Promise<void> => {
    const docId = marksService.getMarksDocumentId(examId, classId);
    const docRef = doc(db, COLLECTION, docId as string);

    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(docRef);
      if (!snap.exists()) throw new Error("Marks document not found");
      const data = snap.data() as Mark;
      
      if (data.locked) throw new Error("Cannot edit locked marks. Unlock first.");

      const merged = mergeMarkUpdates(
        data.marks,
        data.studentIds,
        updates,
        updatedByUserId,
        false
      );
      const mergedRemarks = mergeStudentRemarks(data.studentRemarks, studentRemarks);

      transaction.update(docRef, {
        marks: merged.marks,
        studentIds: merged.studentIds,
        totalStudents: merged.totalStudents,
        ...(mergedRemarks !== undefined ? { studentRemarks: mergedRemarks } : {}),
        updatedBy: updatedByUserId,
        updatedAt: serverTimestamp()
      });
    });
  },

  /**
   * Submit marks
   */
  submitMarks: async (
    examId: string,
    classId: string,
    updates: Record<string, Record<string, SubjectMark>>,
    submittedByUserId: string,
    studentRemarks?: Record<string, string>
  ): Promise<void> => {
    const docId = marksService.getMarksDocumentId(examId, classId);
    const docRef = doc(db, COLLECTION, docId as string);

    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(docRef);
      if (!snap.exists()) throw new Error("Marks document not found");
      const data = snap.data() as Mark;
      if (data.locked) throw new Error("Cannot modify locked marks");

      const merged = mergeMarkUpdates(
        data.marks,
        data.studentIds,
        updates,
        submittedByUserId,
        true
      );
      const mergedRemarks = mergeStudentRemarks(data.studentRemarks, studentRemarks);
      
      transaction.update(docRef, {
        marks: merged.marks,
        studentIds: merged.studentIds,
        totalStudents: merged.totalStudents,
        ...(mergedRemarks !== undefined ? { studentRemarks: mergedRemarks } : {}),
        submitted: true,
        submittedAt: serverTimestamp(),
        status: "SUBMITTED",
        updatedBy: submittedByUserId,
        updatedAt: serverTimestamp()
      });
    });
  },

  /**
   * Submit and Lock marks in one step (used by principals)
   */
  submitAndLockMarks: async (
    examId: string,
    classId: string,
    updates: Record<string, Record<string, SubjectMark>>,
    processedByUserId: string,
    studentRemarks?: Record<string, string>
  ): Promise<void> => {
    const docId = marksService.getMarksDocumentId(examId, classId);
    const docRef = doc(db, COLLECTION, docId as string);

    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(docRef);
      if (!snap.exists()) throw new Error("Marks document not found");
      const data = snap.data() as Mark;
      if (data.locked) throw new Error("Cannot modify locked marks");

      const merged = mergeMarkUpdates(
        data.marks,
        data.studentIds,
        updates,
        processedByUserId,
        true
      );
      const mergedRemarks = mergeStudentRemarks(data.studentRemarks, studentRemarks);

      transaction.update(docRef, {
        marks: merged.marks,
        studentIds: merged.studentIds,
        totalStudents: merged.totalStudents,
        ...(mergedRemarks !== undefined ? { studentRemarks: mergedRemarks } : {}),
        submitted: true,
        submittedAt: serverTimestamp(),
        locked: true,
        lockedAt: serverTimestamp(),
        lockedBy: processedByUserId,
        status: "LOCKED",
        updatedBy: processedByUserId,
        updatedAt: serverTimestamp()
      });
    });
  },

  lockMarks: async (examId: string, classId: string, lockedByUserId: string): Promise<void> => {
    const docId = marksService.getMarksDocumentId(examId, classId);
    const docRef = doc(db, COLLECTION, docId as string);

    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(docRef);
      if (!snap.exists()) throw new Error("Marks document not found");
      
      transaction.update(docRef, {
        locked: true,
        lockedAt: serverTimestamp(),
        lockedBy: lockedByUserId,
        status: "LOCKED",
        updatedBy: lockedByUserId,
        updatedAt: serverTimestamp()
      });
    });
  },

  unlockMarks: async (examId: string, classId: string, unlockedByUserId: string): Promise<void> => {
    const docId = marksService.getMarksDocumentId(examId, classId);
    const docRef = doc(db, COLLECTION, docId as string);

    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(docRef);
      if (!snap.exists()) throw new Error("Marks document not found");
      const data = snap.data() as Mark;

      // To unlock, we revert status back to what it logically is (SUBMITTED or DRAFT)
      const newStatus = data.submitted ? "SUBMITTED" : "DRAFT";

      transaction.update(docRef, {
        locked: false,
        lockedAt: null,
        lockedBy: null,
        status: newStatus,
        updatedBy: unlockedByUserId,
        updatedAt: serverTimestamp()
      });
    });
  },

  canEditMarks: (markDoc: Mark, userRole: string): boolean => {
    if (markDoc.locked) return false;
    if (userRole === "TEACHER" && markDoc.submitted) return false;
    return true;
  }
};
