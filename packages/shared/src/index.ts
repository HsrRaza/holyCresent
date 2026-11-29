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
