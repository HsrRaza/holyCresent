"use client";
import { Modal } from "@/components/modal";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Search, UserCheck, UserX, X } from "lucide-react";
import { toast } from "sonner";
import { createTeacherSchema, type CreateTeacherInput, type PaginatedResponse } from "@hces/shared";
import { PortalShell } from "@/components/portal-shell";
import { apiFetch, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface TeacherItem {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  qualification: string | null;
  specialization: string | null;
  user: {
    id: string;
    email: string;
    isActive: boolean;
  };
  teacherAssignments: {
    id: string;
    class: { name: string };
    section: { name: string };
    subject: { name: string };
  }[];
  _count: {
    teacherAssignments: number;
    assignments: number;
  };
}

export default function PrincipalTeachersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["principal", "teachers", { search, statusFilter, page }],
    queryFn: () =>
      apiFetch<PaginatedResponse<TeacherItem>>(
        `/principal/teachers?search=${encodeURIComponent(search)}&status=${statusFilter}&page=${page}&pageSize=15`,
      ),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateTeacherInput>({
    resolver: zodResolver(createTeacherSchema),
  });

  const createMutation = useMutation({
    mutationFn: (values: CreateTeacherInput) =>
      apiFetch("/principal/teachers", {
        method: "POST",
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      toast.success("Teacher account created");
      queryClient.invalidateQueries({ queryKey: ["principal", "teachers"] });
      reset();
      setShowCreate(false);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to add teacher");
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiFetch(`/principal/teachers/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: () => {
      toast.success("Teacher status updated");
      queryClient.invalidateQueries({ queryKey: ["principal", "teachers"] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to update status");
    },
  });

  return (
    <PortalShell allowedRole="PRINCIPAL" title="Teacher Management">
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search by name, employee code, or email..."
                className="pl-9"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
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
            Add Teacher
          </Button>
        </div>

        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Emp Code</th>
                    <th className="px-4 py-3">Teacher Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Specialization</th>
                    <th className="px-4 py-3">Allocations</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        Loading teachers...
                      </td>
                    </tr>
                  ) : !data?.items.length ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No teachers found. Click &ldquo;Add Teacher&rdquo; to create one.
                      </td>
                    </tr>
                  ) : (
                    data.items.map((teacher) => (
                      <tr key={teacher.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                          {teacher.employeeCode}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {teacher.firstName} {teacher.lastName}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{teacher.user.email}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {teacher.specialization ?? teacher.qualification ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          <details>
                            <summary>
                              {teacher._count.teacherAssignments} allocations ·{" "}
                              {teacher._count.assignments} assignments
                            </summary>
                            {teacher.teacherAssignments?.map((a) => (
                              <p key={a.id}>
                                {a.class.name} {a.section.name} · {a.subject.name}
                              </p>
                            ))}
                            <a href="/principal/subjects" className="text-emerald-700 underline">
                              Manage allocations
                            </a>
                          </details>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={teacher.user.isActive ? "success" : "danger"}>
                            {teacher.user.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              confirm("Change access for " + teacher.firstName + "?") &&
                              toggleActiveMutation.mutate({
                                id: teacher.id,
                                isActive: !teacher.user.isActive,
                              })
                            }
                          >
                            {teacher.user.isActive ? (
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
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {showCreate && (
        <Modal title="Create teacher" close={() => setShowCreate(false)}>
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Add New Teacher</h3>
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
                    Employee Code *
                  </label>
                  <Input id="field-2" placeholder="TCH-001" {...register("employeeCode")} />
                  {errors.employeeCode && (
                    <p className="mt-1 text-xs text-red-600">{errors.employeeCode.message}</p>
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
                    Qualification
                  </label>
                  <Input id="field-5" placeholder="M.Sc., B.Ed." {...register("qualification")} />
                </div>
                <div>
                  <label
                    htmlFor="field-6"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Specialization
                  </label>
                  <Input id="field-6" placeholder="Mathematics" {...register("specialization")} />
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={isSubmitting}>
                  {isSubmitting ? "Creating..." : "Create Teacher"}
                </Button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </PortalShell>
  );
}
