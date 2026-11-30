"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PortalShell } from "@/components/portal-shell";
import { apiFetch, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Subject {
  id: string;
  name: string;
  code: string;
  description: string | null;
}

interface AcademicYear {
  id: string;
  name: string;
  isCurrent: boolean;
}

interface ClassItem {
  id: string;
  name: string;
  sections: Array<{ id: string; name: string }>;
}

interface TeacherOption {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
}

interface TeacherAllocation {
  id: string;
  teacher: { firstName: string; lastName: string; employeeCode: string };
  class: { name: string };
  section: { name: string };
  subject: { name: string; code: string };
  academicYear: { name: string };
}

export default function PrincipalSubjectsPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");

  const [teacherId, setTeacherId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [subjectId, setSubjectId] = useState("");

  const { data: yearsData } = useQuery({
    queryKey: ["principal", "academic-years"],
    queryFn: () => apiFetch<{ items: AcademicYear[] }>("/principal/academic-years"),
  });

  const currentYearId =
    yearsData?.items.find((y) => y.isCurrent)?.id || yearsData?.items[0]?.id || "";

  const { data: subjectsData } = useQuery({
    queryKey: ["principal", "subjects"],
    queryFn: () => apiFetch<{ items: Subject[] }>("/principal/subjects"),
  });

  const { data: classesData } = useQuery({
    queryKey: ["principal", "classes", currentYearId],
    queryFn: () =>
      apiFetch<{ items: ClassItem[] }>(
        `/principal/classes?academicYearId=${currentYearId}`
      ),
    enabled: Boolean(currentYearId),
  });

  const { data: teachersData } = useQuery({
    queryKey: ["principal", "teachers", "all-options"],
    queryFn: () =>
      apiFetch<{ items: TeacherOption[] }>("/principal/teachers?pageSize=100"),
  });

  const { data: allocationsData } = useQuery({
    queryKey: ["principal", "teacher-assignments", currentYearId],
    queryFn: () =>
      apiFetch<{ items: TeacherAllocation[] }>(
        `/principal/teacher-assignments?academicYearId=${currentYearId}`
      ),
    enabled: Boolean(currentYearId),
  });

  const createSubject = useMutation({
    mutationFn: () =>
      apiFetch("/principal/subjects", {
        method: "POST",
        body: JSON.stringify({ name, code, description: description || null }),
      }),
    onSuccess: () => {
      toast.success("Subject created");
      setName("");
      setCode("");
      setDescription("");
      queryClient.invalidateQueries({ queryKey: ["principal", "subjects"] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed"),
  });

  const assignTeacher = useMutation({
    mutationFn: () =>
      apiFetch("/principal/teacher-assignments", {
        method: "POST",
        body: JSON.stringify({
          teacherId,
          academicYearId: currentYearId,
          classId,
          sectionId,
          subjectId,
        }),
      }),
    onSuccess: () => {
      toast.success("Teacher assigned to subject & class");
      queryClient.invalidateQueries({
        queryKey: ["principal", "teacher-assignments"],
      });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed"),
  });

  const removeAllocation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/principal/teacher-assignments/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Allocation removed");
      queryClient.invalidateQueries({
        queryKey: ["principal", "teacher-assignments"],
      });
    },
  });

  const sections = classesData?.items.find((c) => c.id === classId)?.sections ?? [];

  return (
    <PortalShell allowedRole="PRINCIPAL" title="Subjects & Teacher Allocations">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#1e4356]" />
              Create Subject
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-4">
            <Input
              placeholder="Subject Name (e.g. Mathematics)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              placeholder="Code (e.g. MATH10)"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <Input
              placeholder="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Button
              onClick={() => createSubject.mutate()}
              disabled={!name || !code || createSubject.isPending}
            >
              <Plus className="h-4 w-4" /> Add Subject
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Assign Teacher to Subject & Class</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-5">
            <select
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">Select Teacher...</option>
              {teachersData?.items.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.firstName} {t.lastName}
                </option>
              ))}
            </select>

            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">Select Subject...</option>
              {subjectsData?.items.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>

            <select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setSectionId("");
              }}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">Select Class...</option>
              {classesData?.items.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
              disabled={!classId}
            >
              <option value="">Select Section...</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  Section {s.name}
                </option>
              ))}
            </select>

            <Button
              variant="primary"
              onClick={() => assignTeacher.mutate()}
              disabled={
                !teacherId ||
                !subjectId ||
                !classId ||
                !sectionId ||
                assignTeacher.isPending
              }
            >
              Assign Teacher
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Current Teacher Allocations</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Teacher</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Class & Section</th>
                    <th className="px-4 py-3">Academic Year</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {!allocationsData?.items.length ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        No teacher allocations yet.
                      </td>
                    </tr>
                  ) : (
                    allocationsData.items.map((a) => (
                      <tr key={a.id}>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {a.teacher.firstName} {a.teacher.lastName}{" "}
                          <span className="text-xs text-slate-400">
                            ({a.teacher.employeeCode})
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="info">
                            {a.subject.name} ({a.subject.code})
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {a.class.name} - Section {a.section.name}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {a.academicYear.name}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeAllocation.mutate(a.id)}
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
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
    </PortalShell>
  );
}
