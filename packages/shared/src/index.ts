import { z } from "zod";

export const RoleNameEnum = z.enum(["PRINCIPAL", "TEACHER", "STUDENT"]);
export type RoleName = z.infer<typeof RoleNameEnum>;

export const AssignmentTypeEnum = z.enum([
  "WRITTEN_HOMEWORK",
  "IMAGE_TASK",
  "PDF_ASSIGNMENT",
  "PRACTICE_EXERCISE",
  "PROJECT",
]);
export type AssignmentType = z.infer<typeof AssignmentTypeEnum>;

export const AssignmentStatusEnum = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export type AssignmentStatus = z.infer<typeof AssignmentStatusEnum>;

export const SubmissionStatusEnum = z.enum([
  "PENDING",
  "SUBMITTED",
  "LATE",
  "UNDER_REVIEW",
  "EVALUATED",
  "RESUBMISSION_REQUESTED",
]);
export type SubmissionStatus = z.infer<typeof SubmissionStatusEnum>;

export const EnrollmentStatusEnum = z.enum([
  "ACTIVE",
  "PROMOTED",
  "TRANSFERRED",
  "COMPLETED",
]);
export type EnrollmentStatus = z.infer<typeof EnrollmentStatusEnum>;

export const ALLOWED_UPLOAD_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(2, "Email or admission number is required")
    .max(120),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const createStudentSchema = z.object({
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  admissionNumber: z.string().trim().min(2, "Admission number is required").max(40),
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  dateOfBirth: z.string().optional().nullable(),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional().nullable(),
  guardianName: z.string().trim().max(120).optional().nullable(),
  guardianPhone: z.string().trim().max(20).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  academicYearId: z.string().uuid().optional().nullable(),
  classId: z.string().uuid().optional().nullable(),
  sectionId: z.string().uuid().optional().nullable(),
  rollNumber: z.string().trim().max(20).optional().nullable(),
});
export type CreateStudentInput = z.infer<typeof createStudentSchema>;

export const updateStudentSchema = z.object({
  email: z.string().trim().email().optional(),
  password: z.string().min(8).max(128).optional(),
  admissionNumber: z.string().trim().min(2).max(40).optional(),
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  dateOfBirth: z.string().optional().nullable(),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional().nullable(),
  guardianName: z.string().trim().max(120).optional().nullable(),
  guardianPhone: z.string().trim().max(20).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  isActive: z.boolean().optional(),
});
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;

export const createTeacherSchema = z.object({
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  employeeCode: z.string().trim().min(2, "Employee code is required").max(40),
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  phone: z.string().trim().max(20).optional().nullable(),
  qualification: z.string().trim().max(120).optional().nullable(),
  specialization: z.string().trim().max(120).optional().nullable(),
});
export type CreateTeacherInput = z.infer<typeof createTeacherSchema>;

export const updateTeacherSchema = z.object({
  email: z.string().trim().email().optional(),
  password: z.string().min(8).max(128).optional(),
  employeeCode: z.string().trim().min(2).max(40).optional(),
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().max(20).optional().nullable(),
  qualification: z.string().trim().max(120).optional().nullable(),
  specialization: z.string().trim().max(120).optional().nullable(),
  isActive: z.boolean().optional(),
});
export type UpdateTeacherInput = z.infer<typeof updateTeacherSchema>;

export interface AuthUser {
  id: string;
  email: string;
  role: RoleName;
  isActive: boolean;
  displayName: string;
  studentProfile?: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
  } | null;
  teacherProfile?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
  } | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ==================== PHASE 2: ACADEMIC MANAGEMENT ====================

export const createAcademicYearSchema = z.object({
  name: z.string().trim().min(4).max(30),
  startDate: z.string().min(4),
  endDate: z.string().min(4),
  isCurrent: z.boolean().optional().default(false),
});
export type CreateAcademicYearInput = z.infer<typeof createAcademicYearSchema>;

export const createClassSchema = z.object({
  name: z.string().trim().min(1).max(40),
  gradeNumber: z.coerce.number().int().min(0).max(12),
  academicYearId: z.string().uuid(),
});
export type CreateClassInput = z.infer<typeof createClassSchema>;

export const createSectionSchema = z.object({
  name: z.string().trim().min(1).max(20),
  classId: z.string().uuid(),
  classTeacherId: z.string().uuid().optional().nullable(),
});
export type CreateSectionInput = z.infer<typeof createSectionSchema>;

export const createSubjectSchema = z.object({
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().min(2).max(20),
  description: z.string().trim().max(300).optional().nullable(),
});
export type CreateSubjectInput = z.infer<typeof createSubjectSchema>;

export const enrollStudentSchema = z.object({
  studentId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  classId: z.string().uuid(),
  sectionId: z.string().uuid(),
  rollNumber: z.string().trim().max(20).optional().nullable(),
});
export type EnrollStudentInput = z.infer<typeof enrollStudentSchema>;

export const createTeacherAssignmentSchema = z.object({
  teacherId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  classId: z.string().uuid(),
  sectionId: z.string().uuid(),
  subjectId: z.string().uuid(),
});
export type CreateTeacherAssignmentInput = z.infer<
  typeof createTeacherAssignmentSchema
>;

// ==================== PHASE 3 & 4: ASSIGNMENTS & SUBMISSIONS ====================

export const requestUploadUrlSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.enum(ALLOWED_UPLOAD_MIME_TYPES),
  fileSize: z.coerce.number().int().positive(),
  purpose: z.enum(["ASSIGNMENT_REF", "SUBMISSION_FILE"]),
});
export type RequestUploadUrlInput = z.infer<typeof requestUploadUrlSchema>;

export const createAssignmentSchema = z.object({
  academicYearId: z.string().uuid(),
  classId: z.string().uuid(),
  sectionId: z.string().uuid(),
  subjectId: z.string().uuid(),
  title: z.string().trim().min(3).max(150),
  instructions: z.string().trim().min(5).max(10000),
  type: AssignmentTypeEnum.default("WRITTEN_HOMEWORK"),
  status: AssignmentStatusEnum.default("DRAFT"),
  maxMarks: z.coerce.number().int().min(1).max(1000).default(100),
  dueDate: z.string().datetime({offset:true}),
  files: z
    .array(
      z.object({
        fileName: z.string().min(1),
        mimeType: z.enum(ALLOWED_UPLOAD_MIME_TYPES),
        fileSize: z.number().int().positive(),
        objectKey: z.string().min(1),
      })
    )
    .max(12)
    .optional()
    .default([]),
});
export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;

export const updateAssignmentSchema = z.object({
  title: z.string().trim().min(3).max(150).optional(),
  instructions: z.string().trim().min(5).max(10000).optional(),
  type: AssignmentTypeEnum.optional(),
  status: AssignmentStatusEnum.optional(),
  maxMarks: z.coerce.number().int().min(1).max(1000).optional(),
  dueDate: z.string().datetime({offset:true}).optional(),
});
export type UpdateAssignmentInput = z.infer<typeof updateAssignmentSchema>;

export const submitAssignmentSchema = z.object({
  studentNotes: z.string().trim().max(2000).optional().nullable(),
  files: z
    .array(
      z.object({
        fileName: z.string().min(1),
        mimeType: z.enum(ALLOWED_UPLOAD_MIME_TYPES),
        fileSize: z.number().int().positive(),
        objectKey: z.string().min(1),
        pageOrder: z.number().int().min(0).default(0),
      })
    )
    .max(12)
    .min(1, "Please upload at least one file before submitting"),
});
export type SubmitAssignmentInput = z.infer<typeof submitAssignmentSchema>;

export const evaluateSubmissionSchema = z.object({
  marksObtained: z.coerce.number().int().min(0).max(1000).optional().nullable(),
  feedback: z.string().trim().max(2000).optional().nullable(),
  resubmissionRequested: z.boolean().default(false),
});
export type EvaluateSubmissionInput = z.infer<typeof evaluateSubmissionSchema>;

