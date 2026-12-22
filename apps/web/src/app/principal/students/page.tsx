"use client";
import { Modal } from "@/components/modal";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Search, UserCheck, UserX, X } from "lucide-react";
import { toast } from "sonner";
import { createStudentSchema, type CreateStudentInput, type PaginatedResponse } from "@hces/shared";
import { PortalShell } from "@/components/portal-shell";
import { apiFetch, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface StudentItem {
  id: string;
  admissionNumber: string;
  firstName: string;
  lastName: string;
  guardianName: string | null;
  guardianPhone: string | null;
  user: {
    id: string;
    email: string;
    isActive: boolean;
  };
  enrollments: Array<{
    class: { name: string };
    section: { name: string };
    academicYear: { name: string };
  }>;
}

export default function PrincipalStudentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [section, setSection] = useState("");
  const [edit, setEdit] = useState<StudentItem | null>(null);
  const groups = useQuery({
    queryKey: ["student-groups"],
    queryFn: () =>
      apiFetch<{
        items: {
          name: string;
          academicYear: { name: string };
          sections: { id: string; name: string }[];
        }[];
      }>("/principal/classes"),
  });
  const save = useMutation({
    mutationFn: (form: FormData) =>
      apiFetch("/principal/students/" + edit!.id, {
        method: "PATCH",
        body: JSON.stringify(Object.fromEntries(form)),
      }),
    onSuccess: () => {
      setEdit(null);
      queryClient.invalidateQueries({ queryKey: ["principal", "students"] });
      toast.success("Profile updated");
    },
    onError: (e) => toast.error(e.message),
  });
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["principal", "students", { search, statusFilter, page, section }],
    queryFn: () =>
      apiFetch<PaginatedResponse<StudentItem>>(
        `/principal/students?search=${encodeURIComponent(search)}&status=${statusFilter}&page=${page}&pageSize=15&sectionId=${section}`,
      ),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateStudentInput>({
    resolver: zodResolver(createStudentSchema),
  });

  const createMutation = useMutation({
    mutationFn: (values: CreateStudentInput) =>
      apiFetch("/principal/students", {
        method: "POST",
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      toast.success("Student account created");
      queryClient.invalidateQueries({ queryKey: ["principal", "students"] });
      reset();
      setShowCreate(false);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to add student");
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiFetch(`/principal/students/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: () => {
      toast.success("Student status updated");
      queryClient.invalidateQueries({ queryKey: ["principal", "students"] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to update status");
    },
  });

  return (
    <PortalShell allowedRole="PRINCIPAL" title="Student Management">
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search by name, admission no, or email..."
                className="pl-9"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <select
              className="rounded-lg border border-slate-200 bg-white p-2 text-sm"
              aria-label="Class and section"
              value={section}
              onChange={(e) => {
                setSection(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All classes</option>
              {groups.data?.items.flatMap((c) =>
                c.sections.map((g) => (
                  <option value={g.id} key={g.id}>
                    {c.name} {g.name} · {c.academicYear.name}
                  </option>
                )),
              )}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>

          <Button variant="primary" onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" />
            Add Student
          </Button>
        </div>

        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Admission No</th>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Class / Section</th>
                    <th className="px-4 py-3">Guardian</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        Loading students...
                      </td>
                    </tr>
                  ) : !data?.items.length ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No students found. Click &ldquo;Add Student&rdquo; to enroll one.
                      </td>
                    </tr>
                  ) : (
                    data.items.map((student) => {
                      const activeEnroll = student.enrollments[0];
                      return (
                        <tr key={student.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                            {student.admissionNumber}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            <button
                              type="button"
                              className="text-emerald-800 underline"
                              onClick={() => setEdit(student)}
                            >
                              {student.firstName} {student.lastName}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-slate-600">{student.user.email}</td>
                          <td className="px-4 py-3 text-slate-600">
                            {activeEnroll
                              ? `${activeEnroll.class.name} - ${activeEnroll.section.name}`
                              : "Unassigned"}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {student.guardianName ?? "—"}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant={student.user.isActive ? "success" : "danger"}>
                              {student.user.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                confirm("Change access for " + student.firstName + "?") &&
                                toggleActiveMutation.mutate({
                                  id: student.id,
                                  isActive: !student.user.isActive,
                                })
                              }
                            >
                              {student.user.isActive ? (
                                <>
                                  <UserX className="h-3.5 w-3.5" /> Deactivate
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3.5 w-3.5" /> Activate
                                </>
                              )}
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>
              Page {data.page} of {data.totalPages} ({data.total} students)
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {showCreate && (
        <Modal title="Create student" close={() => setShowCreate(false)}>
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Add New Student</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit((vals) => createMutation.mutate(vals))}
              className="space-y-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="field-0"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    First Name *
                  </label>
                  <Input id="field-0" {...register("firstName")} />
                  {errors.firstName && (
                    <p className="mt-1 text-xs text-red-600">{errors.firstName.message}</p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="field-1"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Last Name *
                  </label>
                  <Input id="field-1" {...register("lastName")} />
                  {errors.lastName && (
                    <p className="mt-1 text-xs text-red-600">{errors.lastName.message}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="field-2"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Admission Number *
                  </label>
                  <Input
                    id="field-2"
                    placeholder="HCES-2026-001"
                    {...register("admissionNumber")}
                  />
                  {errors.admissionNumber && (
                    <p className="mt-1 text-xs text-red-600">{errors.admissionNumber.message}</p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="field-3"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Email *
                  </label>
                  <Input id="field-3" type="email" {...register("email")} />
                  {errors.email && (
                    <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="field-4"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Initial Password (min 8 chars) *
                </label>
                <Input id="field-4" type="password" {...register("password")} />
                {errors.password && (
                  <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="field-5"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Guardian Name
                  </label>
                  <Input id="field-5" {...register("guardianName")} />
                </div>
                <div>
                  <label
                    htmlFor="field-6"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Guardian Phone
                  </label>
                  <Input id="field-6" {...register("guardianPhone")} />
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={isSubmitting}>
                  {isSubmitting ? "Creating..." : "Create Student"}
                </Button>
              </div>
            </form>
          </div>
        </Modal>
      )}
      {edit && (
        <dialog
          aria-label="Edit student"
          className="m-auto w-96 max-w-full rounded-xl p-6 backdrop:bg-black/40"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onClose={() => setEdit(null)}
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate(new FormData(e.currentTarget));
            }}
          >
            <h2 className="font-bold">Student profile · {edit.admissionNumber}</h2>
            <p>{edit.user.email}</p>
            {(["firstName", "lastName", "guardianName", "guardianPhone"] as const).map((key, i) => (
              <label htmlFor={key} className="block text-sm" key={key}>
                {["First name", "Last name", "Guardian", "Guardian phone"][i]}
                <Input id={key} name={key} required={i < 2} defaultValue={edit[key] ?? ""} />
              </label>
            ))}
            <Button disabled={save.isPending}>Save changes</Button>{" "}
            <Button type="button" variant="outline" onClick={() => setEdit(null)}>
              Cancel
            </Button>
          </form>
        </dialog>
      )}
    </PortalShell>
  );
}
