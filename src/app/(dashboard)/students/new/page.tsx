"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StudentAdmissionData } from "@/features/students/schemas/studentSchema";
import { admissionService } from "@/features/students/services/admissionService";
import { useAuthStore } from "@/stores/authStore";
import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { getFriendlyErrorMessage } from "@/utils/errorUtils";

// Lazy load modals and heavy wizards
const AdmissionSuccessModal = dynamic(
  () => import("@/features/students/components/AdmissionSuccessModal").then(m => ({ default: m.AdmissionSuccessModal })),
  { ssr: false }
);

const StudentAdmissionWizard = dynamic(
  () => import("@/features/students/components/StudentAdmissionWizard").then(m => ({ default: m.StudentAdmissionWizard })),
  { loading: () => <div className="py-16 text-center text-sm text-muted-foreground animate-pulse">Loading admission form...</div> }
);

export default function NewStudentPage() {
  const router = useRouter();
  const { userData, madrassa } = useAuthStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<{ title: string; description: string; actionHint?: string } | string | undefined>();
  
  const [modalOpen, setModalOpen] = useState(false);
  const [admittedStudentName, setAdmittedStudentName] = useState("");
  const [admittedParentMobile, setAdmittedParentMobile] = useState<string | undefined>(undefined);
  const [credentials, setCredentials] = useState<{ email?: string; password: string; } | null>(null);

  const handleSubmit = async (data: StudentAdmissionData) => {
    if (!userData?.madrassaId) return;
    setIsSubmitting(true);
    setError(undefined);

    try {
      const result = await admissionService.admitStudent({
        madrassaId: userData.madrassaId,
        classId: data.classId,
        ...(data.rollNumber !== undefined ? { rollNumber: data.rollNumber } : {}),
        name: data.name,
        gender: data.gender,
        dob: data.dob,
        admissionDate: data.admissionDate,
        address: data.address,
        guardianRelation: data.guardianRelation,
        fatherName: data.fatherName,
        motherName: data.motherName,
        parentMobile: data.parentMobile,
        parentEmail: data.parentEmail,
        ...(data.photoUrl !== undefined ? { photoUrl: data.photoUrl } : {}),
        ...(data.bloodGroup !== undefined ? { bloodGroup: data.bloodGroup } : {}),
        ...(data.medicalNotes !== undefined ? { medicalNotes: data.medicalNotes } : {}),
        ...(data.identityMark !== undefined ? { identityMark: data.identityMark } : {}),
        ...(data.majorAchievements !== undefined ? { majorAchievements: data.majorAchievements } : {}),
        ...(data.admissionFeeAmount !== undefined ? { admissionFeeAmount: data.admissionFeeAmount } : {}),
        ...(data.admissionFeeCategoryId !== undefined ? { admissionFeeCategoryId: data.admissionFeeCategoryId } : {}),
        ...(data.admissionFeePaymentMethod !== undefined ? { admissionFeePaymentMethod: data.admissionFeePaymentMethod } : {}),
      });

      setAdmittedStudentName(result.student.name);
      setAdmittedParentMobile(result.parent?.mobile || data.parentMobile);
      setCredentials(result.credentials || null);
      localStorage.removeItem("student_admission_draft");
      setModalOpen(true);
    } catch (err: unknown) {
      console.error(err);
      setError(getFriendlyErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleModalClose = () => {
    setModalOpen(false);
    router.push("/students");
  };

  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "PRINCIPAL"]}>
      <div className="space-y-6 pb-10 max-w-5xl mx-auto">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild className="rounded-xl">
            <Link href="/students">
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
            </Link>
          </Button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">New Admission</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">Admit a new student to the institution.</p>
          </div>
        </div>

        <StudentAdmissionWizard 
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
          error={error}
        />

        <AdmissionSuccessModal
          isOpen={modalOpen}
          onClose={handleModalClose}
          studentName={admittedStudentName}
          parentMobile={admittedParentMobile}
          madrassaName={madrassa?.name}
          credentials={credentials}
        />
      </div>
    </RoleGuard>
  );
}
