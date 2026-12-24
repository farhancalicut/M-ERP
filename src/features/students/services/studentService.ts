import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  limit,
  startAfter,
  orderBy,
  QueryConstraint,
  updateDoc,
  serverTimestamp,
  QueryDocumentSnapshot,
  documentId,
  runTransaction,
  arrayRemove,
  arrayUnion,
  writeBatch
} from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { Student } from "../types";
import { StudentStatus } from "@/types/enums";
import {
  findDuplicateRollNumbers,
  getNextRollNumber,
  isValidRollNumber,
  sortStudentsByRoll,
} from "../utils/rollNumberUtils";

const COLLECTION = "students";

export const studentService = {
  getStudent: async (studentId: string): Promise<Student | null> => {
    const docRef = doc(db, COLLECTION, studentId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return docSnap.data() as Student;
    }
    return null;
  },

  getStudentsByParent: async (madrassaId: string, parentUserId: string): Promise<Student[]> => {
    const q = query(
      collection(db, COLLECTION),
      where("madrassaId", "==", madrassaId),
      where("parentId", "==", parentUserId)
    );
    const snap = await getDocs(q);
    
    // Enrich with class name and exclude deleted students
    const students = snap.docs
      .map(d => ({ id: d.id, ...d.data() } as unknown as Student))
      .filter(s => s.status !== "DELETED");
    const studentsWithClasses = await Promise.all(
      students.map(async (student) => {
        if (student.classId) {
          try {
            const classDoc = await getDoc(doc(db, "classes", student.classId));
            if (classDoc.exists()) {
              student.className = classDoc.data().name;
            }
          } catch (e) {
            console.error("Failed to fetch class for student", e);
          }
        }
        return student;
      })
    );
    return studentsWithClasses;
  },

  getStudentsByIds: async (madrassaId: string, studentIds: string[]): Promise<Student[]> => {
    if (!studentIds || studentIds.length === 0) return [];
    
    // Batch in chunks of 30 using documentId() 'in' query for ~10x faster execution and fewer round-trips
    const CHUNK_SIZE = 30;
    const chunks: string[][] = [];
    for (let i = 0; i < studentIds.length; i += CHUNK_SIZE) {
      chunks.push(studentIds.slice(i, i + CHUNK_SIZE));
    }

    const chunkPromises = chunks.map(async (chunk) => {
      try {
        const q = query(
          collection(db, COLLECTION),
          where(documentId(), "in", chunk)
        );
        const snap = await getDocs(q);
        return snap.docs
          .map((d) => {
            const data = d.data();
            return {
              ...data,
              id: d.id,
              studentId: d.id,
              admissionNo: data.admissionNo || data.studentId || d.id,
            } as unknown as Student;
          })
          .filter((s) => s.madrassaId === madrassaId && s.status !== "DELETED");
      } catch (err) {
        // Fallback to parallel individual getDoc if rule restrictions prevent 'in'
        const individual = await Promise.all(
          chunk.map(async (id) => {
            const docRef = doc(db, COLLECTION, id);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
              const data = docSnap.data();
              if (data.madrassaId === madrassaId && data.status !== "DELETED") {
                return {
                  ...data,
                  id: docSnap.id,
                  studentId: docSnap.id,
                  admissionNo: data.admissionNo || data.studentId || docSnap.id,
                } as unknown as Student;
              }
            }
            return null;
          })
        );
        return individual.filter((s): s is Student => s !== null);
      }
    });

    const chunkResults = await Promise.all(chunkPromises);
    const resultMap = new Map<string, Student>();
    for (const list of chunkResults) {
      for (const s of list) {
        const sid = (s as unknown as { id?: string }).id || s.studentId;
        if (sid) resultMap.set(sid, s);
      }
    }

    // Preserve the original requested studentId order
    const ordered: Student[] = [];
    for (const id of studentIds) {
      const found = resultMap.get(id);
      if (found) ordered.push(found);
    }
    return ordered;
  },

  updateStudent: async (studentId: string, data: Partial<Student>): Promise<void> => {
    const docRef = doc(db, COLLECTION, studentId);
    if (data.classId) {
      await runTransaction(db, async (transaction) => {
        const studentDoc = await transaction.get(docRef);
        if (!studentDoc.exists()) throw new Error("Student not found");
        const studentData = studentDoc.data() as Student;
        
        let oldClassDoc = null;
        let newClassDoc = null;
        
        const isClassChanging = Boolean(
          studentData.classId && studentData.classId !== data.classId
        );

        if (isClassChanging) {
          oldClassDoc = await transaction.get(doc(db, 'classes', studentData.classId as string));
          newClassDoc = await transaction.get(doc(db, 'classes', data.classId as string));
        }

        transaction.update(docRef, {
          ...data,
          ...(isClassChanging && data.rollNumber === undefined ? { rollNumber: null } : {}),
          updatedAt: serverTimestamp()
        });

        if (oldClassDoc && oldClassDoc.exists()) {
          const strength = oldClassDoc.data().currentStrength || 0;
          transaction.update(oldClassDoc.ref, { currentStrength: Math.max(0, strength - 1) });
        }
        if (newClassDoc && newClassDoc.exists()) {
          const strength = newClassDoc.data().currentStrength || 0;
          transaction.update(newClassDoc.ref, { currentStrength: strength + 1 });
        }
      });
    } else {
      await updateDoc(docRef, {
        ...data,
        updatedAt: serverTimestamp()
      });
    }
  },

  softDeleteStudent: async (studentId: string, deletedBy: string): Promise<void> => {
    return studentService.changeStudentStatus(studentId, 'DELETED' as StudentStatus, deletedBy);
  },

  changeStudentStatus: async (studentId: string, status: StudentStatus, updatedBy?: string): Promise<void> => {
    const docRef = doc(db, COLLECTION, studentId);
    
    let madrassaId = "";
    let statChange = 0;
    
    const buildStatusUpdatePayload = (): Record<string, unknown> => {
      const payload: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };
      if (status === "DELETED" && updatedBy) {
        payload.deletedBy = updatedBy;
        payload.deletedAt = serverTimestamp();
      }
      return payload;
    };

    try {
      await runTransaction(db, async (transaction) => {
        const studentDoc = await transaction.get(docRef);
        if (!studentDoc.exists()) throw new Error("Student not found");
        
        const studentData = studentDoc.data() as Student;
        madrassaId = studentData.madrassaId;
        
        // If status isn't actually changing, do nothing
        if (studentData.status === status) return;
        
        const wasActive = studentData.status === 'ACTIVE';
        const isNowActive = status === 'ACTIVE';
        
        let classDoc = null;
        if (studentData.classId) {
          classDoc = await transaction.get(doc(db, 'classes', studentData.classId));
        }
        
        let parentDoc = null;
        if (studentData.parentId) {
          parentDoc = await transaction.get(doc(db, 'parents', studentData.parentId));
        }
        
        transaction.update(docRef, buildStatusUpdatePayload());
        
        if (wasActive && !isNowActive) {
          statChange = -1;
          // Student became inactive/deleted
          if (classDoc && classDoc.exists() && classDoc.data().madrassaId === madrassaId) {
            const strength = classDoc.data().currentStrength || 0;
            transaction.update(classDoc.ref, { currentStrength: Math.max(0, strength - 1) });
          }
          if (parentDoc && parentDoc.exists() && parentDoc.data().madrassaId === madrassaId) {
            const pCount = parentDoc.data().studentCount || 0;
            transaction.update(parentDoc.ref, {
              studentCount: Math.max(0, pCount - 1),
              ...(status === "DELETED" ? { studentIds: arrayRemove(studentId) } : {}),
            });
          }
        } else if (!wasActive && isNowActive) {
          statChange = 1;
          // Student became active again
          if (classDoc && classDoc.exists() && classDoc.data().madrassaId === madrassaId) {
            const strength = classDoc.data().currentStrength || 0;
            transaction.update(classDoc.ref, { currentStrength: strength + 1 });
          }
          if (parentDoc && parentDoc.exists() && parentDoc.data().madrassaId === madrassaId) {
            const pCount = parentDoc.data().studentCount || 0;
            transaction.update(parentDoc.ref, {
              studentCount: pCount + 1,
              studentIds: arrayUnion(studentId),
            });
          }
        }
      });
    } catch (txErr) {
      const msg = txErr instanceof Error ? txErr.message.toLowerCase() : "";
      const code =
        typeof txErr === "object" && txErr !== null && "code" in txErr
          ? String((txErr as { code?: unknown }).code)
          : "";
      const isPermissionOrMissing =
        code === "permission-denied" ||
        msg.includes("missing or insufficient permissions");

      if (!isPermissionOrMissing) {
        throw txErr;
      }

      // Fallback when a legacy student's parentId/classId points to a colliding or removed doc:
      // verify & update the student doc directly, then best-effort update same-tenant counters.
      const directSnap = await getDoc(docRef);
      if (!directSnap.exists()) throw txErr;

      const studentData = directSnap.data() as Student;
      madrassaId = studentData.madrassaId;
      if (studentData.status === status) return;

      const wasActive = studentData.status === "ACTIVE";
      const isNowActive = status === "ACTIVE";
      statChange = wasActive && !isNowActive ? -1 : !wasActive && isNowActive ? 1 : 0;

      await updateDoc(docRef, buildStatusUpdatePayload());

      if (statChange !== 0 && studentData.classId) {
        try {
          const classRef = doc(db, "classes", studentData.classId);
          const classSnap = await getDoc(classRef);
          if (classSnap.exists() && classSnap.data().madrassaId === madrassaId) {
            const strength = classSnap.data().currentStrength || 0;
            await updateDoc(classRef, {
              currentStrength: Math.max(0, strength + statChange),
            });
          }
        } catch {
          // Non-fatal if class doc cannot be updated
        }
      }

      if (statChange !== 0 && studentData.parentId) {
        try {
          const parentRef = doc(db, "parents", studentData.parentId);
          const parentSnap = await getDoc(parentRef);
          if (parentSnap.exists() && parentSnap.data().madrassaId === madrassaId) {
            const pCount = parentSnap.data().studentCount || 0;
            await updateDoc(parentRef, {
              studentCount: Math.max(0, pCount + statChange),
              ...(status === "DELETED"
                ? { studentIds: arrayRemove(studentId) }
                : status === "ACTIVE"
                  ? { studentIds: arrayUnion(studentId) }
                  : {}),
            });
          }
        } catch {
          // Non-fatal if legacy parentId points to a cross-tenant or removed doc
        }
      }
    }
    
    // Update dashboard stat outside transaction
    if (madrassaId && statChange !== 0) {
      import("@/features/reports/services/dashboardService").then(({ dashboardService }) => {
         dashboardService.updateStatCounter(madrassaId, "totalStudents", statChange).catch(console.error);
      });
    }
  },

  searchStudents: async (
    madrassaId: string,
    filters: {
      admissionNo?: string;
      nameSearch?: string; // Expect lowercase or mixed-case query for substring search
      classId?: string;
      status?: StudentStatus;
      gender?: string;
    },
    pageSize: number = 200,
    lastDoc?: QueryDocumentSnapshot | null
  ): Promise<{ students: Student[]; lastDoc: QueryDocumentSnapshot | null; hasMore: boolean }> => {
    const trimmedName = filters.nameSearch?.trim().toLowerCase() || "";
    const trimmedAdm = filters.admissionNo?.trim().toLowerCase() || "";
    const isTextSearch = Boolean(trimmedName || trimmedAdm);
    const effectiveLimit = isTextSearch ? Math.max(pageSize, 1000) : pageSize;

    const constraints: QueryConstraint[] = [
      where("madrassaId", "==", madrassaId)
    ];

    if (filters.status) constraints.push(where("status", "==", filters.status));
    if (filters.classId) constraints.push(where("classId", "==", filters.classId));
    if (filters.gender) constraints.push(where("gender", "==", filters.gender));

    // Only orderBy createdAt when doing standard non-text browsing with no extra equality filters
    // to prevent Firestore composite index errors
    if (!isTextSearch && !filters.classId && !filters.gender && !filters.status) {
      constraints.push(orderBy("createdAt", "desc"));
    }

    if (!isTextSearch && lastDoc) {
      constraints.push(startAfter(lastDoc));
    }

    constraints.push(limit(effectiveLimit));

    const q = query(collection(db, COLLECTION), ...constraints);
    const querySnapshot = await getDocs(q);

    let students: Student[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      if (!filters.status && data.status === "DELETED") return;
      students.push({
        ...data,
        id: doc.id,
        studentId: doc.id,
        admissionNo: data.admissionNo || data.studentId || doc.id,
      } as unknown as Student);
    });

    if (trimmedName) {
      students = students.filter(
        (s) =>
          (s.name && s.name.toLowerCase().includes(trimmedName)) ||
          (s.nameSearch && s.nameSearch.toLowerCase().includes(trimmedName)) ||
          (s.admissionNo && s.admissionNo.toLowerCase().includes(trimmedName)) ||
          (s.studentId && s.studentId.toLowerCase().includes(trimmedName)) ||
          (isValidRollNumber(s.rollNumber) && String(s.rollNumber).includes(trimmedName))
      );
    }

    if (trimmedAdm) {
      students = students.filter(
        (s) =>
          (s.admissionNo && s.admissionNo.toLowerCase().includes(trimmedAdm)) ||
          (s.studentId && s.studentId.toLowerCase().includes(trimmedAdm))
      );
    }

    if (filters.classId) {
      students = sortStudentsByRoll(students);
    } else if (isTextSearch || filters.gender || filters.status) {
      students.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    }

    const newLastDoc = querySnapshot.docs.length > 0 ? (querySnapshot.docs[querySnapshot.docs.length - 1] || null) : null;
    const hasMore = !isTextSearch && querySnapshot.docs.length === effectiveLimit;

    return { students, lastDoc: newLastDoc, hasMore };
  },


  getParentStudents: async (madrassaId: string, parentUid: string): Promise<Student[]> => {
    // First, find the parent document by userId (auth UID)
    const parentQ = query(
      collection(db, "parents"),
      where("madrassaId", "==", madrassaId),
      where("userId", "==", parentUid),
      limit(1)
    );
    const parentSnap = await getDocs(parentQ);
    
    if (parentSnap.empty) {
      return [];
    }
    
    const parentDoc = parentSnap.docs[0];
    if (!parentDoc) return [];
    const parentId = parentDoc.id;

    // Then find students linked to this parentId
    const q = query(
      collection(db, COLLECTION), 
      where("madrassaId", "==", madrassaId), 
      where("parentId", "==", parentId)
    );
    const snap = await getDocs(q);
    const students: Student[] = [];
    snap.forEach(doc => students.push({ id: doc.id, ...doc.data() } as unknown as Student));
    
    // Enrich with class name
    const studentsWithClasses = await Promise.all(
      students.map(async (student) => {
        if (student.classId) {
          try {
            const classDoc = await getDoc(doc(db, "classes", student.classId));
            if (classDoc.exists()) {
              student.className = classDoc.data().name;
            }
          } catch (e) {
            console.error("Failed to fetch class for student", e);
          }
        }
        return student;
      })
    );
    return studentsWithClasses;
  },

  getClassActiveStudents: async (madrassaId: string, classId: string): Promise<Student[]> => {
    const q = query(
      collection(db, COLLECTION),
      where("madrassaId", "==", madrassaId),
      where("classId", "==", classId)
    );
    const snap = await getDocs(q);
    const list: Student[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (data.status === "DELETED") return;
      list.push({
        ...data,
        id: docSnap.id,
        studentId: docSnap.id,
        admissionNo: data.admissionNo || data.studentId || docSnap.id,
      } as unknown as Student);
    });
    return sortStudentsByRoll(list);
  },

  getNextRollNumberForClass: async (madrassaId: string, classId: string): Promise<number> => {
    const students = await studentService.getClassActiveStudents(madrassaId, classId);
    return getNextRollNumber(students);
  },

  findRollNumberConflict: async (
    madrassaId: string,
    classId: string,
    rollNumber: number,
    excludeStudentId?: string
  ): Promise<Student | null> => {
    if (!isValidRollNumber(rollNumber)) return null;
    const students = await studentService.getClassActiveStudents(madrassaId, classId);
    return (
      students.find(
        (s) =>
          s.studentId !== excludeStudentId &&
          isValidRollNumber(s.rollNumber) &&
          s.rollNumber === rollNumber
      ) || null
    );
  },

  saveClassRollNumbers: async (
    madrassaId: string,
    classId: string,
    updates: Array<{ studentId: string; rollNumber: number | null }>,
    updatedBy: string
  ): Promise<number> => {
    if (!madrassaId || !classId) throw new Error("Madrassa and Class are required.");
    for (const u of updates) {
      if (u.rollNumber !== null && !isValidRollNumber(u.rollNumber)) {
        throw new Error("Roll numbers must be positive whole numbers (1, 2, 3...).");
      }
    }
    const duplicates = findDuplicateRollNumbers(updates);
    if (duplicates.size > 0) {
      const dupList = Array.from(duplicates.keys())
        .sort((a, b) => a - b)
        .map((n) => `#${n}`)
        .join(", ");
      throw new Error(`Duplicate roll number(s) found: ${dupList}. Each student in the class must have a unique number.`);
    }

    const CHUNK_SIZE = 400;
    for (let i = 0; i < updates.length; i += CHUNK_SIZE) {
      const chunk = updates.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((u) => {
        batch.update(doc(db, COLLECTION, u.studentId), {
          rollNumber: u.rollNumber ?? null,
          updatedAt: serverTimestamp(),
          updatedBy,
        });
      });
      await batch.commit();
    }
    return updates.length;
  },
};
