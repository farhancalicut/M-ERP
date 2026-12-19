import { 
  collection, 
  doc, 
  getDocs, 
  getDoc,
  query, 
  where, 
  orderBy, 
  limit, 
  startAfter, 
  runTransaction,
  serverTimestamp,
  QueryDocumentSnapshot,
  Timestamp,
  QueryConstraint
} from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { Exam, ExamSubject, Class, Subject } from "@/types/schema";
import { ExamStatus } from "@/types/enums";
import { classService } from "@/features/academic/services/classService";
import { subjectService } from "@/features/academic/services/subjectService";

const COLLECTION = "exams";

export const examService = {
  
  /**
   * Get paginated exams for a madrassa & academic year
   */
  getExams: async (
    madrassaId: string,
    academicYearId: string,
    statusFilter?: ExamStatus | "ALL",
    searchTerm?: string,
    pageSize: number = 200,
    lastDoc?: QueryDocumentSnapshot
  ): Promise<{ exams: Exam[], lastDoc: QueryDocumentSnapshot | null }> => {
    const constraints: QueryConstraint[] = [
      where("madrassaId", "==", madrassaId),
      where("academicYearId", "==", academicYearId)
    ];

    if (statusFilter && statusFilter !== "ALL") {
      constraints.push(where("status", "==", statusFilter));
    }
    
    // Sort by name if searching, else by startDate desc
    if (searchTerm) {
      constraints.push(
        where("name", ">=", searchTerm),
        where("name", "<=", searchTerm + "\uf8ff")
      );
    } else {
      constraints.push(orderBy("startDate", "desc"));
    }

    if (lastDoc) {
      constraints.push(startAfter(lastDoc));
    }

    constraints.push(limit(pageSize));

    const q = query(collection(db, COLLECTION), ...constraints);
    const snapshot = await getDocs(q);
    
    const exams: Exam[] = [];
    snapshot.forEach(doc => {
      exams.push({ id: doc.id, ...doc.data() } as Exam);
    });

    const newLastDoc = snapshot.docs.length > 0 ? (snapshot.docs[snapshot.docs.length - 1] || null) : null;
    return { exams, lastDoc: newLastDoc };
  },

  getExam: async (id: string): Promise<Exam | null> => {
    const docRef = doc(db, COLLECTION, id as string);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return { id: snap.id, ...snap.data() } as Exam;
    }
    return null;
  },

  /**
   * Helper to get full class details for an exam
   */
  getExamClasses: async (madrassaId: string, exam: Exam): Promise<Class[]> => {
    if (!exam.classIds || exam.classIds.length === 0) return [];
    // Just fetch all classes for the academic year and filter locally to save heavy querying
    // Alternatively, use chunked `in` queries if classService supports it.
    const { classes } = await classService.getClasses(madrassaId, "ALL", undefined, 200);
    return classes.filter(c => exam.classIds.includes(c.id as string));
  },



  /**
   * Create a new Exam
   */
  createExam: async (data: Omit<Exam, "id" | "createdAt" | "updatedAt" | "createdBy" | "updatedBy">, createdBy: string): Promise<Exam> => {
    const docRef = doc(collection(db, COLLECTION));
    const newExam: Exam = {
      ...data,
      id: docRef.id,
      createdAt: Timestamp.now(),
      createdBy,
      updatedAt: Timestamp.now(),
      updatedBy: createdBy
    };
    
    // Quick uniqueness check for name
    const qName = query(
      collection(db, COLLECTION),
      where("madrassaId", "==", data.madrassaId),
      where("academicYearId", "==", data.academicYearId),
      where("name", "==", data.name),
      limit(1)
    );
    const existingName = await getDocs(qName);
    if (!existingName.empty) {
      throw new Error(`An exam with name ${data.name} already exists.`);
    }

    // Uniqueness check for Final Exam
    if (data.examType === "Final") {
      const qFinal = query(
        collection(db, COLLECTION),
        where("madrassaId", "==", data.madrassaId),
        where("academicYearId", "==", data.academicYearId),
        where("examType", "==", "Final"),
        limit(1)
      );
      const existingFinal = await getDocs(qFinal);
      if (!existingFinal.empty) {
        throw new Error("A Final Exam already exists for this academic year. Only one Final Exam is allowed.");
      }
    }

    await runTransaction(db, async (transaction) => {
      transaction.set(docRef, newExam);
    });
    
    return newExam;
  },

  /**
   * Update an existing Exam
   */
  updateExam: async (id: string, data: Partial<Exam>, updatedBy: string): Promise<void> => {
    const docRef = doc(db, COLLECTION, id as string);
    
    // Check if name is being updated for duplicates
    if (data.name && data.madrassaId && data.academicYearId) {
       const qName = query(
        collection(db, COLLECTION),
        where("madrassaId", "==", data.madrassaId),
        where("academicYearId", "==", data.academicYearId),
        where("name", "==", data.name),
        limit(1)
      );
      const existingName = await getDocs(qName);
      if (!existingName.empty && existingName.docs[0]?.id !== id) {
        throw new Error(`An exam with name ${data.name} already exists.`);
      }
    }

    // Check if examType is being updated to Final
    if (data.examType === "Final" && data.madrassaId && data.academicYearId) {
      const qFinal = query(
        collection(db, COLLECTION),
        where("madrassaId", "==", data.madrassaId),
        where("academicYearId", "==", data.academicYearId),
        where("examType", "==", "Final"),
        limit(2) // Need to check if there is another one besides the current one
      );
      const existingFinal = await getDocs(qFinal);
      const otherFinals = existingFinal.docs.filter(doc => doc.id !== id);
      if (otherFinals.length > 0) {
        throw new Error("A Final Exam already exists for this academic year. Only one Final Exam is allowed.");
      }
    }

    await runTransaction(db, async (transaction) => {
      transaction.update(docRef, {
        ...data,
        updatedAt: serverTimestamp(),
        updatedBy
      });
    });
  },

  activateExam: async (id: string, updatedBy: string): Promise<void> => {
    await examService.updateExam(id, { status: 'ACTIVE' }, updatedBy);
  },

  completeExam: async (id: string, updatedBy: string): Promise<void> => {
    await examService.updateExam(id, { status: 'COMPLETED' }, updatedBy);
  },

  archiveExam: async (id: string, updatedBy: string): Promise<void> => {
    await examService.updateExam(id, { status: 'ARCHIVED' }, updatedBy);
  },

  /**
   * Resolve subjects for a class in an exam.
   * Uses the exam's stored classSubjects/subjects snapshot first (0 extra reads),
   * and falls back to active Master Subjects linked to that class if none were snapshotted yet.
   */
  resolveClassSubjects: async (exam: Exam, classId: string): Promise<ExamSubject[]> => {
    const existing = exam.classSubjects?.[classId];
    if (existing && existing.length > 0) {
      return existing;
    }
    if (exam.subjects && exam.subjects.length > 0) {
      return exam.subjects;
    }
    if (!exam.madrassaId) return [];

    const { subjects: masterSubjects } = await subjectService.getSubjects(
      exam.madrassaId,
      "ACTIVE",
      undefined,
      200
    );
    return masterSubjects
      .filter((sub) => Array.isArray(sub.classIds) && sub.classIds.includes(classId))
      .map((sub) => ({
        subjectName: sub.name,
        totalMarks: sub.defaultTotalMarks || 100,
        passMarks: sub.defaultPassMarks || 40
      }));
  }
};
