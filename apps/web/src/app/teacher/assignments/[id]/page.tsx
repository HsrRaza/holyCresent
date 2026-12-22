"use client";
import { Modal } from "@/components/modal";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import { PortalShell } from "@/components/portal-shell";
import { apiFetch, ApiError } from "@/lib/api";
import { getSignedDownloadUrl } from "@/lib/upload";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface SubmissionFile {
  id: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  objectKey: string;
}

interface SubmissionRow {
  student: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
  };
  rollNumber: string | null;
  submission: {
    id: string;
    status: string;
    submittedAt: string | null;
    isLate: boolean;
    attemptNumber: number;
    studentNotes: string | null;
    files: SubmissionFile[];
    evaluation: {
      marksObtained: number | null;
      feedback: string | null;
      resubmissionRequested: boolean;
    } | null;
  } | null;
}

interface SubmissionsResponse {
  assignment: {
    id: string;
    title: string;
    maxMarks: number;
    dueDate: string;
    subject: { name: string };
    class: { name: string };
    section: { name: string };
  };
  stats: {
    totalStudents: number;
    submittedCount: number;
    pendingCount: number;
    lateCount: number;
    completionPercent: number;
  };
  rows: SubmissionRow[];
}

export default function TeacherAssignmentSubmissionsPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const [selectedRow, setSelectedRow] = useState<SubmissionRow | null>(null);
  const [activeFileUrl, setActiveFileUrl] = useState<string | null>(null);
  const [activeFileMime, setActiveFileMime] = useState<string>("");
  const [rotation, rotate] = useState(0);
  const [search, setSearch] = useState("");
  const [advance, setAdvance] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [marks, setMarks] = useState("");
  const [feedback, setFeedback] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["teacher", "assignment-submissions", params.id],
    queryFn: () => apiFetch<SubmissionsResponse>(`/teacher/assignments/${params.id}/submissions`),
  });

  const evaluateMutation = useMutation({
    mutationFn: (resubmissionRequested: boolean) =>
      apiFetch(`/teacher/submissions/${selectedRow!.submission!.id}/evaluate`, {
        method: "POST",
        body: JSON.stringify({
          marksObtained: resubmissionRequested || marks === "" ? null : Number(marks),
          feedback: feedback || null,
          resubmissionRequested,
        }),
      }),
    onSuccess: () => {
      toast.success("Evaluation saved");
      queryClient.invalidateQueries({
        queryKey: ["teacher", "assignment-submissions", params.id],
      });
      const next =
        advance &&
        data?.rows.find(
          (row) =>
            row.submission &&
            row.submission.id !== selectedRow?.submission?.id &&
            ["SUBMITTED", "LATE", "UNDER_REVIEW"].includes(row.submission.status),
        );
      setAdvance(false);
      if (next) void openSubmission(next);
      else setSelectedRow(null);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to save evaluation");
    },
  });

  const openSubmission = async (row: SubmissionRow) => {
    setSelectedRow(row);
    setMarks(
      row.submission?.evaluation?.marksObtained !== null &&
        row.submission?.evaluation?.marksObtained !== undefined
        ? String(row.submission.evaluation.marksObtained)
        : "",
    );
    setFeedback(row.submission?.evaluation?.feedback ?? "");
    rotate(0);
    setZoom(1);
    setActiveFileUrl(null);

    const firstFile = row.submission?.files[0];
    if (firstFile) {
      try {
        const url = await getSignedDownloadUrl(firstFile.objectKey);
        setActiveFileUrl(url);
        setActiveFileMime(firstFile.mimeType);
      } catch {
        toast.error("Unable to load file preview (check R2 configuration)");
      }
    }
  };

  const loadFile = async (f: SubmissionFile) => {
    try {
      const url = await getSignedDownloadUrl(f.objectKey);
      setActiveFileUrl(url);
      setActiveFileMime(f.mimeType);
      rotate(0);
      setZoom(1);
    } catch {
      toast.error("Unable to generate signed download URL");
    }
  };

  return (
    <PortalShell allowedRole="TEACHER" title={data?.assignment.title ?? "Assignment Submissions"}>
      {isLoading || !data ? (
        <p className="text-sm text-slate-500">Loading submissions...</p>
      ) : (
        <div className="space-y-6">
          <input
            aria-label="Search students"
            placeholder="Find a student or admission number"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm"
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">Total Students</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{data.stats.totalStudents}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">Submitted</p>
                <p className="mt-1 text-2xl font-bold text-emerald-700">
                  {data.stats.submittedCount}{" "}
                  <span className="text-sm font-medium text-slate-500">
                    ({data.stats.completionPercent}%)
                  </span>
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">Pending</p>
                <p className="mt-1 text-2xl font-bold text-amber-600">{data.stats.pendingCount}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">Late Submissions</p>
                <p className="mt-1 text-2xl font-bold text-red-600">{data.stats.lateCount}</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Student</th>
                      <th className="px-4 py-3">Admission No</th>
                      <th className="px-4 py-3">Submitted At</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Marks</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.rows
                      .filter((row) =>
                        (
                          row.student.firstName +
                          " " +
                          row.student.lastName +
                          " " +
                          row.student.admissionNumber
                        )
                          .toLowerCase()
                          .includes(search.toLowerCase()),
                      )
                      .map((row) => {
                        const sub = row.submission;
                        return (
                          <tr key={row.student.id}>
                            <td className="px-4 py-3 font-medium text-slate-900">
                              {row.student.firstName} {row.student.lastName}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-600">
                              {row.student.admissionNumber}
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              {formatDateTime(sub?.submittedAt)}
                            </td>
                            <td className="px-4 py-3">
                              {!sub ? (
                                <Badge variant="warning">PENDING</Badge>
                              ) : (
                                <Badge
                                  variant={
                                    sub.status === "EVALUATED"
                                      ? "success"
                                      : sub.status === "LATE" ||
                                          sub.status === "RESUBMISSION_REQUESTED"
                                        ? "danger"
                                        : "info"
                                  }
                                >
                                  {sub.status.replace(/_/g, " ")}
                                </Badge>
                              )}
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-800">
                              {sub?.evaluation?.marksObtained !== null &&
                              sub?.evaluation?.marksObtained !== undefined
                                ? `${sub.evaluation.marksObtained} / ${data.assignment.maxMarks}`
                                : "—"}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {sub ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openSubmission(row)}
                                >
                                  Review & Grade
                                </Button>
                              ) : (
                                <span className="text-xs text-slate-400">Not submitted</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {selectedRow && selectedRow.submission && (
        <Modal title="Evaluate submission" close={() => setSelectedRow(null)}>
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {selectedRow.student.firstName} {selectedRow.student.lastName} (
                  {selectedRow.student.admissionNumber})
                </h3>
                <p className="text-xs text-slate-500">
                  Submitted {formatDateTime(selectedRow.submission.submittedAt)} • Attempt #
                  {selectedRow.submission.attemptNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid flex-1 overflow-y-auto lg:grid-cols-3">
              {/* Left: File Viewer */}
              <div className="flex flex-col border-b border-slate-200 bg-slate-100 p-4 lg:col-span-2 lg:border-b-0 lg:border-r">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {selectedRow.submission.files.map((f, idx) => (
                      <button
                        type="button"
                        key={f.id}
                        onClick={() => loadFile(f)}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Page {idx + 1}: {f.fileName}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                    >
                      <ZoomOut className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
                    >
                      <ZoomIn className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => rotate((r) => r + 90)}>
                      Rotate
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => document.getElementById("answers")?.requestFullscreen?.()}
                    >
                      Full screen
                    </Button>
                    {activeFileUrl && (
                      <a
                        href={activeFileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" /> Open
                      </a>
                    )}
                  </div>
                </div>

                <div
                  id="answers"
                  className="flex min-h-[380px] flex-1 items-center justify-center overflow-auto rounded-lg bg-white p-2"
                >
                  {!activeFileUrl ? (
                    <div className="text-center text-sm text-slate-500">
                      <FileText className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                      Select a submitted file above to preview.
                    </div>
                  ) : activeFileMime === "application/pdf" ? (
                    <div className="flex flex-col items-center gap-3 p-6 text-center">
                      <FileText className="h-12 w-12 text-[#059669]" />
                      <p className="text-sm font-medium text-slate-700">PDF Document Ready</p>
                      <a
                        href={activeFileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#142B4A] px-4 py-2 text-xs font-semibold text-white"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> View / Download PDF
                      </a>
                    </div>
                  ) : (
                    <img
                      src={activeFileUrl}
                      alt="Student submission"
                      style={{
                        transform: `scale(${zoom}) rotate(${rotation}deg)`,
                        transformOrigin: "center",
                      }}
                      className="max-h-[460px] object-contain transition-transform"
                    />
                  )}
                </div>
              </div>

              {/* Right: Grading Panel */}
              <div className="space-y-4 p-5">
                {selectedRow.submission.studentNotes && (
                  <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                    <p className="font-semibold text-slate-900">Student Note:</p>
                    <p className="mt-1">{selectedRow.submission.studentNotes}</p>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="field-0"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Marks (Max: {data?.assignment.maxMarks})
                  </label>
                  <Input
                    id="field-0"
                    type="number"
                    min={0}
                    max={data?.assignment.maxMarks}
                    value={marks}
                    onChange={(e) => setMarks(e.target.value)}
                  />
                </div>

                <div>
                  <label
                    htmlFor="field-1"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Teacher Feedback
                  </label>
                  <textarea
                    id="field-1"
                    rows={5}
                    className="w-full rounded-lg border border-slate-200 p-3 text-sm focus:border-[#142B4A] focus:outline-none"
                    placeholder="Provide constructive feedback for the student..."
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                  />
                </div>

                <div className="space-y-2 pt-2">
                  <label className="text-sm">
                    <input
                      type="checkbox"
                      checked={advance}
                      onChange={(e) => setAdvance(e.target.checked)}
                    />{" "}
                    Open next ungraded submission after saving
                  </label>
                  <Button
                    className="w-full"
                    variant="primary"
                    disabled={evaluateMutation.isPending}
                    onClick={() => evaluateMutation.mutate(false)}
                  >
                    <CheckCircle2 className="h-4 w-4" /> Mark as Evaluated
                  </Button>
                  <Button
                    className="w-full"
                    variant="outline"
                    disabled={evaluateMutation.isPending}
                    onClick={() => evaluateMutation.mutate(true)}
                  >
                    <RotateCcw className="h-4 w-4" /> Request Resubmission
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </PortalShell>
  );
}
