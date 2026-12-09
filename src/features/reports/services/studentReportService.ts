import { studentService } from "@/features/students/services/studentService";
import { Student } from "@/features/students/types";
import { StudentStatus } from "@/types/enums";

export const studentReportService = {
  /**
   * Generates a bounded student directory report from the `students` collection.
   */
  async generateStudentReport(
    madrassaId: string,
    filters: {
      classId?: string;
      gender?: string;
      status?: string;
    }
  ): Promise<Student[]> {
    const searchFilters: { classId?: string; status?: StudentStatus } = {};
    if (filters.classId) searchFilters.classId = filters.classId;
    if (filters.status) searchFilters.status = filters.status as StudentStatus;

    const { students } = await studentService.searchStudents(madrassaId, searchFilters, 500);
    const filtered = filters.gender
      ? students.filter((s) => s.gender === filters.gender)
      : students;

    return filtered.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  },
};
