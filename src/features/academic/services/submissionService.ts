import { collection, doc, getDoc, getDocs, setDoc, updateDoc, query, where, limit, Timestamp, DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { HomeworkSubmission } from "@/types/schema";
import { HomeworkSubmissionValues, SubmissionReviewValues } from "../schemas/academicSchemas";

const COLLECTION_NAME = "homeworkSubmissions";

export const submissionService = {
  submitHomework: async (madrassaId: string, academicYearId: string, homeworkId: string, studentId: string, parentId: string, data: HomeworkSubmissionValues): Promise<string> => {
    const id = `${homeworkId}_${studentId}`;
    const docRef = doc(db, COLLECTION_NAME, id);
    
    const submission: HomeworkSubmission = {
      id,
      madrassaId,
      academicYearId,
      homeworkId,
      studentId,
      submissionText: data.submissionText || "",
      attachments: (data.attachments || []).map(a => ({ ...a, uploadedAt: Timestamp.now() })),
      submittedAt: Timestamp.now(),
      status: 'SUBMITTED',
      createdAt: Timestamp.now(),
      createdBy: parentId,
      updatedAt: Timestamp.now(),
      updatedBy: parentId,
    };

    // Using setDoc directly. If it exists, it overwrites (acts as an update).
    // The rules state that a parent can update until homework is CLOSED, which we will validate at UI level and optionally in rules.
    await setDoc(docRef, submission);
    return id;
  },

  reviewSubmission: async (
    id: string,
    data: SubmissionReviewValues,
    teacherId: string,
    outcome: "REVIEWED" | "RESUBMIT" = "REVIEWED"
  ): Promise<void> => {
    const docRef = doc(db, COLLECTION_NAME, id);
    const isApproved = outcome === "REVIEWED";
    await updateDoc(docRef, {
      reviewed: isApproved,
      reviewedAt: Timestamp.now(),
      reviewedBy: teacherId,
      remarks: data.remarks?.trim() || (isApproved ? "" : "Please review teacher feedback and resubmit."),
      status: outcome,
      updatedAt: Timestamp.now(),
    });
  },

  getSubmission: async (homeworkId: string, studentId: string): Promise<HomeworkSubmission | null> => {
    const id = `${homeworkId}_${studentId}`;
    const docRef = doc(db, COLLECTION_NAME, id);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) return null;
    return docSnap.data() as HomeworkSubmission;
  },

  getSubmissionsByHomework: async (
    madrassaId: string, 
    homeworkId: string,
    _lastDoc?: QueryDocumentSnapshot<DocumentData>,
    pageSize = 500
  ) => {
    const q = query(
      collection(db, COLLECTION_NAME),
      where("madrassaId", "==", madrassaId),
      where("homeworkId", "==", homeworkId),
      limit(pageSize)
    );

    const querySnapshot = await getDocs(q);
    const submissions = querySnapshot.docs
      .map(doc => doc.data() as HomeworkSubmission)
      .sort((a, b) => (b.submittedAt?.toMillis?.() || 0) - (a.submittedAt?.toMillis?.() || 0));

    return { submissions, lastDoc: null };
  },

  getStudentSubmissions: async (
    madrassaId: string, 
    studentId: string,
    _lastDoc?: QueryDocumentSnapshot<DocumentData>,
    pageSize = 200
  ) => {
    const q = query(
      collection(db, COLLECTION_NAME),
      where("madrassaId", "==", madrassaId),
      where("studentId", "==", studentId),
      limit(pageSize)
    );

    const querySnapshot = await getDocs(q);
    const submissions = querySnapshot.docs
      .map(doc => doc.data() as HomeworkSubmission)
      .sort((a, b) => (b.submittedAt?.toMillis?.() || 0) - (a.submittedAt?.toMillis?.() || 0));

    return { submissions, lastDoc: null };
  }
};
