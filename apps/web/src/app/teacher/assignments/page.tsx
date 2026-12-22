"use client";
import { Modal } from "@/components/modal";
import { AttachmentPicker } from "@/components/attachment-picker";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, X, Archive, Send, Eye } from "lucide-react";
import { toast } from "sonner";
import { PortalShell } from "@/components/portal-shell";
import { apiFetch, ApiError } from "@/lib/api";
import { type UploadedFileMeta } from "@/lib/upload";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface TeacherSubjectItem {
  id: string;
  academicYearId: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  class: { name: string };
  section: { name: string };
  subject: { name: string; code: string };
}

interface AssignmentItem {
  id: string;
  title: string;
  type: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  maxMarks: number;
  dueDate: string;
  subject: { name: string; code: string };
  class: { name: string };
  section: { name: string };
  _count: { submissions: number };
}

export default function TeacherAssignmentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showCreate, setShowCreate] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("create") === "1") {
      setShowCreate(true);
      window.history.replaceState(null, "", "/teacher/assignments");
    }
  }, []);

  const [allocationId, setAllocationId] = useState("");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [type, setType] = useState("WRITTEN_HOMEWORK");
  const [maxMarks, setMaxMarks] = useState("100");
  const [dueDate, setDueDate] = useState("");
  const [files, setFiles] = useState<UploadedFileMeta[]>([]);
  const [uploading, setUploading] = useState(false);

  const { data: subjectsData } = useQuery({
    queryKey: ["teacher", "subjects"],
    queryFn: () => apiFetch<{ items: TeacherSubjectItem[] }>("/teacher/subjects"),
  });

  const { data: assignmentsData, isLoading } = useQuery({
    queryKey: ["teacher", "assignments", statusFilter],
    queryFn: () =>
      apiFetch<{ items: AssignmentItem[] }>(`/teacher/assignments?status=${statusFilter}`),
  });

  const createMutation = useMutation({
    mutationFn: async (publishStatus: "DRAFT" | "PUBLISHED") => {
      const alloc = subjectsData?.items.find((s) => s.id === allocationId);
      if (!alloc) throw new Error("Please select a subject & class");
      return apiFetch("/teacher/assignments", {
        method: "POST",
        body: JSON.stringify({
          academicYearId: alloc.academicYearId,
          classId: alloc.classId,
          sectionId: alloc.sectionId,
          subjectId: alloc.subjectId,
          title,
          instructions,
          type,
          status: publishStatus,
          maxMarks: Number(maxMarks),
          dueDate: new Date(dueDate + "+05:30").toISOString(),
          files: files.map(({ fileName, fileSize, objectKey, mimeType }) => ({
            fileName,
            fileSize,
            objectKey,
            mimeType,
          })),
        }),
      });
    },
    onSuccess: () => {
      toast.success("Assignment saved");
      setStatusFilter("ALL");
      setSearch("");
      setDueDate("");
      queryClient.invalidateQueries({ queryKey: ["teacher", "assignments"] });
      setShowCreate(false);
      setTitle("");
      setInstructions("");
      setFiles([]);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to save assignment");
    },
  });

  const updateStatusMutation = useMutation({
    onError: (err) => toast.error(err.message),
    mutationFn: ({ id, status }: { id: string; status: "PUBLISHED" | "ARCHIVED" }) =>
      apiFetch(`/teacher/assignments/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      toast.success("Assignment updated");
      queryClient.invalidateQueries({ queryKey: ["teacher", "assignments"] });
    },
  });

  return (
    <PortalShell allowedRole="TEACHER" title="Assignments">
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {["ALL", "PUBLISHED", "DRAFT", "ARCHIVED"].map((s) => (
              <button
                type="button"
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  statusFilter === s
                    ? "bg-[#142B4A] text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <Button variant="primary" onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" /> Create Assignment
          </Button>
        </div>

        <Input
          aria-label="Search assignments"
          placeholder="Search by title or subject"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Subject & Class</th>
                    <th className="px-4 py-3">Due Date</th>
                    <th className="px-4 py-3">Max Marks</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        Loading assignments...
                      </td>
                    </tr>
                  ) : !assignmentsData?.items.length ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        No assignments found.
                      </td>
                    </tr>
                  ) : (
                    assignmentsData.items
                      .filter((a) =>
                        (a.title + " " + a.subject.name)
                          .toLowerCase()
                          .includes(search.toLowerCase()),
                      )
                      .map((a) => (
                        <tr key={a.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-semibold text-slate-900">{a.title}</td>
                          <td className="px-4 py-3 text-slate-600">
                            {a.subject.name} • {a.class.name} - {a.section.name}
                          </td>
                          <td className="px-4 py-3 text-slate-600">{formatDateTime(a.dueDate)}</td>
                          <td className="px-4 py-3 text-slate-600">{a.maxMarks}</td>
                          <td className="px-4 py-3">
                            <Badge
                              variant={
                                a.status === "PUBLISHED"
                                  ? "success"
                                  : a.status === "DRAFT"
                                    ? "warning"
                                    : "default"
                              }
                            >
                              {a.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-2">
                              <Link href={`/teacher/assignments/${a.id}`}>
                                <Button variant="outline" size="sm">
                                  <Eye className="h-3.5 w-3.5" /> Submissions (
                                  {a._count.submissions})
                                </Button>
                              </Link>
                              {a.status === "DRAFT" && (
                                <Button
                                  size="sm"
                                  onClick={() =>
                                    updateStatusMutation.mutate({
                                      id: a.id,
                                      status: "PUBLISHED",
                                    })
                                  }
                                >
                                  <Send className="h-3.5 w-3.5" /> Publish
                                </Button>
                              )}
                              {a.status !== "ARCHIVED" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    updateStatusMutation.mutate({
                                      id: a.id,
                                      status: "ARCHIVED",
                                    })
                                  }
                                >
                                  <Archive className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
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
        <Modal title="Create assignment" close={() => setShowCreate(false)}>
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Create Assignment</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="field-0"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Subject & Class *
                </label>
                <select
                  id="field-0"
                  value={allocationId}
                  onChange={(e) => setAllocationId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="">Select Subject & Class...</option>
                  {subjectsData?.items.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.subject.name} — {s.class.name} Section {s.section.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="field-1"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Assignment Title *
                </label>
                <Input
                  id="field-1"
                  placeholder="e.g. Chapter 4 Quadratic Equations Practice"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div>
                <label
                  htmlFor="field-2"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Detailed Instructions *
                </label>
                <textarea
                  id="field-2"
                  rows={4}
                  className="w-full rounded-lg border border-slate-200 p-3 text-sm focus:border-[#142B4A] focus:outline-none"
                  placeholder="Write clear step-by-step instructions for students..."
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="field-3"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Type
                  </label>
                  <select
                    id="field-3"
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="WRITTEN_HOMEWORK">Written Homework</option>
                    <option value="IMAGE_TASK">Image-based Task</option>
                    <option value="PDF_ASSIGNMENT">PDF Assignment</option>
                    <option value="PRACTICE_EXERCISE">Practice Exercise</option>
                    <option value="PROJECT">Project</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="field-4"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Maximum Marks *
                  </label>
                  <Input
                    id="field-4"
                    type="number"
                    min={1}
                    max={1000}
                    value={maxMarks}
                    onChange={(e) => setMaxMarks(e.target.value)}
                  />
                </div>
                <div>
                  <label
                    htmlFor="field-5"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Deadline (IST) *
                  </label>
                  <Input
                    id="field-5"
                    type="datetime-local"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4">
                <AttachmentPicker
                  teacher
                  count={files.length}
                  busy={uploading}
                  setBusy={setUploading}
                  add={(f) => setFiles((prev) => [...prev, f])}
                />
                {files.length > 0 && (
                  <ul className="mt-3 space-y-1 text-xs text-slate-700">
                    {files.map((f, idx) => (
                      <li
                        key={f.objectKey}
                        className="flex items-center justify-between rounded bg-white px-2.5 py-1.5"
                      >
                        {f.localPreview && (
                          <img
                            src={f.localPreview}
                            alt={f.fileName}
                            className="h-16 w-16 object-contain"
                          />
                        )}
                        <span className="truncate">{f.fileName}</span>
                        <button
                          type="button"
                          onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button
                  variant="outline"
                  disabled={
                    uploading ||
                    createMutation.isPending ||
                    !allocationId ||
                    !title ||
                    !instructions ||
                    !dueDate
                  }
                  onClick={() => createMutation.mutate("DRAFT")}
                >
                  Save as Draft
                </Button>
                <Button
                  variant="primary"
                  disabled={
                    uploading ||
                    createMutation.isPending ||
                    !allocationId ||
                    !title ||
                    !instructions ||
                    !dueDate
                  }
                  onClick={() => createMutation.mutate("PUBLISHED")}
                >
                  Publish Assignment
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </PortalShell>
  );
}
