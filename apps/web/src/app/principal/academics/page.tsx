"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar, Plus, School, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { PortalShell } from "@/components/portal-shell";
import { apiFetch, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface AcademicYear {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

interface SectionItem {
  id: string;
  name: string;
  classTeacher: { id: string; firstName: string; lastName: string } | null;
  _count: { enrollments: number };
}

interface ClassItem {
  id: string;
  name: string;
  gradeNumber: number;
  academicYearId: string;
  sections: SectionItem[];
}

interface StudentOption {
  id: string;
  admissionNumber: string;
  firstName: string;
  lastName: string;
}

interface TeacherOption {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
}

export default function PrincipalAcademicsPage() {
  const queryClient = useQueryClient();

  const [yearName, setYearName] = useState("");
  const [yearStart, setYearStart] = useState("2026-06-01");
  const [yearEnd, setYearEnd] = useState("2027-04-30");

  const [className, setClassName] = useState("");
  const [gradeNumber, setGradeNumber] = useState("1");
  const [selectedYearId, setSelectedYearId] = useState("");

  const [sectionName, setSectionName] = useState("");
  const [sectionClassId, setSectionClassId] = useState("");
  const [sectionTeacherId, setSectionTeacherId] = useState("");

  const [enrollStudentId, setEnrollStudentId] = useState("");
  const [enrollClassId, setEnrollClassId] = useState("");
  const [enrollSectionId, setEnrollSectionId] = useState("");
  const [rollNumber, setRollNumber] = useState("");

  const { data: yearsData } = useQuery({
    queryKey: ["principal", "academic-years"],
    queryFn: () => apiFetch<{ items: AcademicYear[] }>("/principal/academic-years"),
  });

  const activeYearId =
    selectedYearId ||
    yearsData?.items.find((y) => y.isCurrent)?.id ||
    yearsData?.items[0]?.id ||
    "";

  const { data: classesData } = useQuery({
    queryKey: ["principal", "classes", activeYearId],
    queryFn: () =>
      apiFetch<{ items: ClassItem[] }>(
        `/principal/classes${activeYearId ? `?academicYearId=${activeYearId}` : ""}`
      ),
    enabled: Boolean(activeYearId),
  });

  const { data: studentsData } = useQuery({
    queryKey: ["principal", "students", "all-options"],
    queryFn: () =>
      apiFetch<{ items: StudentOption[] }>("/principal/students?pageSize=100"),
  });

  const { data: teachersData } = useQuery({
    queryKey: ["principal", "teachers", "all-options"],
    queryFn: () =>
      apiFetch<{ items: TeacherOption[] }>("/principal/teachers?pageSize=100"),
  });

  const createYear = useMutation({
    mutationFn: () =>
      apiFetch("/principal/academic-years", {
        method: "POST",
        body: JSON.stringify({
          name: yearName,
          startDate: yearStart,
          endDate: yearEnd,
          isCurrent: true,
        }),
      }),
    onSuccess: () => {
      toast.success("Academic year created");
      setYearName("");
      queryClient.invalidateQueries({ queryKey: ["principal", "academic-years"] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed"),
  });

  const createClass = useMutation({
    mutationFn: () =>
      apiFetch("/principal/classes", {
        method: "POST",
        body: JSON.stringify({
          name: className,
          gradeNumber: Number(gradeNumber),
          academicYearId: activeYearId,
        }),
      }),
    onSuccess: () => {
      toast.success("Class created");
      setClassName("");
      queryClient.invalidateQueries({ queryKey: ["principal", "classes"] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed"),
  });

  const createSection = useMutation({
    mutationFn: () =>
      apiFetch("/principal/sections", {
        method: "POST",
        body: JSON.stringify({
          name: sectionName,
          classId: sectionClassId,
          classTeacherId: sectionTeacherId || null,
        }),
      }),
    onSuccess: () => {
      toast.success("Section created");
      setSectionName("");
      queryClient.invalidateQueries({ queryKey: ["principal", "classes"] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed"),
  });

  const enrollStudent = useMutation({
    mutationFn: () =>
      apiFetch("/principal/enrollments", {
        method: "POST",
        body: JSON.stringify({
          studentId: enrollStudentId,
          academicYearId: activeYearId,
          classId: enrollClassId,
          sectionId: enrollSectionId,
          rollNumber: rollNumber || null,
        }),
      }),
    onSuccess: () => {
      toast.success("Student enrolled in class & section");
      setRollNumber("");
      queryClient.invalidateQueries({ queryKey: ["principal", "classes"] });
      queryClient.invalidateQueries({ queryKey: ["principal", "students"] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed"),
  });

  const enrollSections =
    classesData?.items.find((c) => c.id === enrollClassId)?.sections ?? [];

  return (
    <PortalShell allowedRole="PRINCIPAL" title="Classes, Sections & Academic Years">
      <div className="space-y-6">
        {/* Academic Year Selector & Creation */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#1e4356]" />
              Academic Years
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {yearsData?.items.map((yr) => (
                <button
                  key={yr.id}
                  onClick={() => setSelectedYearId(yr.id)}
                  className={`rounded-lg border px-3 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                    activeYearId === yr.id
                      ? "border-[#1e4356] bg-[#1e4356] text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {yr.name}{" "}
                  {yr.isCurrent && (
                    <span className="ml-1 text-[11px] opacity-80">(Current)</span>
                  )}
                </button>
              ))}
            </div>

            <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
              <Input
                placeholder="e.g. 2027-2028"
                value={yearName}
                onChange={(e) => setYearName(e.target.value)}
              />
              <Input
                type="date"
                value={yearStart}
                onChange={(e) => setYearStart(e.target.value)}
              />
              <Input
                type="date"
                value={yearEnd}
                onChange={(e) => setYearEnd(e.target.value)}
              />
              <Button
                onClick={() => createYear.mutate()}
                disabled={!yearName || createYear.isPending}
              >
                <Plus className="h-4 w-4" /> Add Academic Year
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Create Class & Section */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <School className="h-4 w-4 text-[#1e4356]" />
                Create Class
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
              <Input
                placeholder="e.g. Class 10"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
              />
              <Input
                type="number"
                min={0}
                max={12}
                placeholder="Grade (0-12)"
                value={gradeNumber}
                onChange={(e) => setGradeNumber(e.target.value)}
              />
              <Button
                onClick={() => createClass.mutate()}
                disabled={!className || !activeYearId || createClass.isPending}
              >
                <Plus className="h-4 w-4" /> Create Class
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Create Section & Assign Class Teacher</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <select
                value={sectionClassId}
                onChange={(e) => setSectionClassId(e.target.value)}
                className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="">Select Class...</option>
                {classesData?.items.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <Input
                placeholder="Section (e.g. A)"
                value={sectionName}
                onChange={(e) => setSectionName(e.target.value)}
              />
              <select
                value={sectionTeacherId}
                onChange={(e) => setSectionTeacherId(e.target.value)}
                className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="">Class Teacher (Optional)</option>
                {teachersData?.items.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.firstName} {t.lastName} ({t.employeeCode})
                  </option>
                ))}
              </select>
              <Button
                onClick={() => createSection.mutate()}
                disabled={!sectionClassId || !sectionName || createSection.isPending}
              >
                <Plus className="h-4 w-4" /> Add Section
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Enroll Student */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#1e4356]" />
              Enroll Student into Class & Section
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-5">
            <select
              value={enrollStudentId}
              onChange={(e) => setEnrollStudentId(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">Select Student...</option>
              {studentsData?.items.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.admissionNumber} — {s.firstName} {s.lastName}
                </option>
              ))}
            </select>
            <select
              value={enrollClassId}
              onChange={(e) => {
                setEnrollClassId(e.target.value);
                setEnrollSectionId("");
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
              value={enrollSectionId}
              onChange={(e) => setEnrollSectionId(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
              disabled={!enrollClassId}
            >
              <option value="">Select Section...</option>
              {enrollSections.map((s) => (
                <option key={s.id} value={s.id}>
                  Section {s.name}
                </option>
              ))}
            </select>
            <Input
              placeholder="Roll No (optional)"
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
            />
            <Button
              variant="primary"
              onClick={() => enrollStudent.mutate()}
              disabled={
                !enrollStudentId ||
                !enrollClassId ||
                !enrollSectionId ||
                enrollStudent.isPending
              }
            >
              Enroll Student
            </Button>
          </CardContent>
        </Card>

        {/* Classes & Sections Overview */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {classesData?.items.map((cls) => (
            <Card key={cls.id}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>{cls.name}</span>
                  <Badge variant="info">Grade {cls.gradeNumber}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {!cls.sections.length ? (
                  <p className="text-xs text-slate-500">No sections added yet.</p>
                ) : (
                  cls.sections.map((sec) => (
                    <div
                      key={sec.id}
                      className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">
                          Section {sec.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {sec.classTeacher
                            ? `Class Teacher: ${sec.classTeacher.firstName} ${sec.classTeacher.lastName}`
                            : "No class teacher"}
                        </p>
                      </div>
                      <Badge>{sec._count.enrollments} students</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </PortalShell>
  );
}
