"use client";
import { Modal } from "@/components/modal";
import { AttachmentPicker } from "@/components/attachment-picker";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, FileText, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PortalShell } from "@/components/portal-shell";
import { apiFetch, ApiError } from "@/lib/api";
import { getSignedDownloadUrl, type UploadedFileMeta } from "@/lib/upload";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface FileMeta {
  id: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  objectKey: string;
}

interface AssignmentDetailResponse {
  assignment: {
    id: string;
    title: string;
    instructions: string;
    type: string;
    maxMarks: number;
    dueDate: string;
    subject: { name: string; code: string };
    teacher: { firstName: string; lastName: string };
    class: { name: string };
    section: { name: string };
    files: FileMeta[];
  };
  submission: {
    id: string;
    status: string;
    submittedAt: string | null;
    isLate: boolean;
    attemptNumber: number;
    studentNotes: string | null;
    files: FileMeta[];
    evaluation: {
      marksObtained: number | null;
      feedback: string | null;
      resubmissionRequested: boolean;
      evaluatedAt: string;
    } | null;
  } | null;
}

export default function StudentAssignmentDetailPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const [stagedFiles, setStagedFiles] = useState<
    Array<UploadedFileMeta & { localPreview?: string }>
  >([]);
  const [studentNotes, setStudentNotes] = useState("");
  const [uploading, setUploading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["student", "assignment", params.id],
    queryFn: () => apiFetch<AssignmentDetailResponse>(`/student/assignments/${params.id}`),
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/student/assignments/${params.id}/submit`, {
        method: "POST",
        body: JSON.stringify({
          studentNotes: studentNotes || null,
          files: stagedFiles.map((f, idx) => ({
            fileName: f.fileName,
            mimeType: f.mimeType,
            fileSize: f.fileSize,
            objectKey: f.objectKey,
            pageOrder: idx,
          })),
        }),
      }),
    onSuccess: () => {
      toast.success("Assignment submitted successfully!");
      setStagedFiles([]);
      setStudentNotes("");
      queryClient.invalidateQueries({
        queryKey: ["student", "assignment", params.id],
      });
      queryClient.invalidateQueries({ queryKey: ["student", "assignments"] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Submission failed");
    },
  });

  const [preview, show] = useState<(FileMeta & { url: string }) | null>(null);
  const handleOpenFile = async (file: FileMeta) => {
    try {
      const url = await getSignedDownloadUrl(file.objectKey);
      show({ ...file, url });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Unable to open file (check R2 configuration)",
      );
    }
  };

  if (isLoading || !data) {
    return (
      <PortalShell allowedRole="STUDENT" title="Assignment Details">
        <p className="text-sm text-slate-500">Loading assignment...</p>
      </PortalShell>
    );
  }

  const { assignment, submission } = data;
  const canSubmit =
    !submission ||
    submission.status === "PENDING" ||
    submission.status === "RESUBMISSION_REQUESTED";

  return (
    <PortalShell allowedRole="STUDENT" title={assignment.title}>
      <div className="mx-auto max-w-3xl space-y-5">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="info">
                {assignment.subject.name} • {assignment.class.name} - {assignment.section.name}
              </Badge>
              <span className="text-xs font-semibold text-slate-600">
                Max Marks: {assignment.maxMarks}
              </span>
            </div>
            <CardTitle className="pt-1 text-xl">{assignment.title}</CardTitle>
            <p className="text-xs text-slate-500">
              Teacher: {assignment.teacher.firstName} {assignment.teacher.lastName} • Deadline:{" "}
              {formatDateTime(assignment.dueDate)}
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
              {assignment.instructions}
            </div>

            {assignment.files.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase text-slate-500">
                  Reference Materials
                </p>
                <div className="flex flex-wrap gap-2">
                  {assignment.files.map((f) => (
                    <button
                      type="button"
                      key={f.id}
                      onClick={() => handleOpenFile(f)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#142B4A] hover:bg-slate-50 cursor-pointer"
                    >
                      <FileText className="h-4 w-4 text-[#059669]" />
                      <span>{f.fileName}</span>
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Submission Status / Evaluation Card */}
        {submission && (
          <Card className="border-l-4 border-l-emerald-600">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  Your Submission (Attempt #{submission.attemptNumber})
                </CardTitle>
                <Badge
                  variant={
                    submission.status === "EVALUATED"
                      ? "success"
                      : submission.status === "RESUBMISSION_REQUESTED" ||
                          submission.status === "LATE"
                        ? "danger"
                        : "info"
                  }
                >
                  {submission.status.replace(/_/g, " ")}
                </Badge>
              </div>
              <p className="text-xs text-slate-500">
                Submission received · {formatDateTime(submission.submittedAt)}
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              {submission.evaluation && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase text-slate-500">
                      Teacher Evaluation
                    </span>
                    {submission.evaluation.marksObtained !== null && (
                      <span className="text-base font-bold text-emerald-700">
                        {submission.evaluation.marksObtained} / {assignment.maxMarks}
                      </span>
                    )}
                  </div>
                  {submission.evaluation.feedback && (
                    <p className="mt-2 text-sm text-slate-800">{submission.evaluation.feedback}</p>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {submission.files.map((f) => (
                  <button
                    type="button"
                    key={f.id}
                    onClick={() => handleOpenFile(f)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {f.fileName}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Upload & Submit Form */}
        {canSubmit && (
          <Card>
            <CardHeader>
              <CardTitle>
                {submission?.status === "RESUBMISSION_REQUESTED"
                  ? "Resubmit Your Work"
                  : "Upload & Submit Homework"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                <AttachmentPicker
                  count={stagedFiles.length}
                  busy={uploading}
                  setBusy={setUploading}
                  add={(f) => setStagedFiles((prev) => [...prev, f])}
                />
              </div>

              {stagedFiles.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {stagedFiles.map((f, idx) => (
                    <div
                      key={f.objectKey}
                      className="relative overflow-hidden rounded-lg border border-slate-200 bg-white p-2"
                    >
                      {f.localPreview ? (
                        <img
                          src={f.localPreview}
                          alt={f.fileName}
                          className="h-28 w-full rounded object-cover"
                        />
                      ) : (
                        <div className="flex h-28 items-center justify-center rounded bg-slate-100">
                          <FileText className="h-8 w-8 text-[#059669]" />
                        </div>
                      )}
                      <p className="mt-1 truncate text-xs font-medium text-slate-700">
                        {f.fileName}
                      </p>
                      <button
                        type="button"
                        onClick={() => setStagedFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute right-2 top-2 rounded-full bg-white/90 p-1 text-red-600 shadow hover:bg-white"
                        aria-label="Remove file"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label
                  htmlFor="field-0"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Notes for Teacher (Optional)
                </label>
                <textarea
                  id="field-0"
                  rows={2}
                  className="w-full rounded-lg border border-slate-200 p-3 text-sm"
                  placeholder="Any message for your teacher..."
                  value={studentNotes}
                  onChange={(e) => setStudentNotes(e.target.value)}
                />
              </div>

              <Button
                variant="primary"
                size="lg"
                className="w-full"
                disabled={!stagedFiles.length || uploading || submitMutation.isPending}
                onClick={() => {
                  if (confirm("Submit these files? Changes will need your teacher’s approval."))
                    submitMutation.mutate();
                }}
              >
                {submitMutation.isPending ? "Submitting..." : "Submit Assignment"}
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
      {preview && (
        <Modal title={preview.fileName} close={() => show(null)}>
          <section className="w-full max-w-4xl rounded-xl bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <a
                className="truncate text-sm underline"
                href={preview.url}
                target="_blank"
                rel="noreferrer"
              >
                Open {preview.fileName}
              </a>
              <Button variant="outline" onClick={() => show(null)}>
                Close
              </Button>
            </div>
            {preview.mimeType === "application/pdf" ? (
              <iframe title={preview.fileName} src={preview.url} className="h-[70vh] w-full" />
            ) : (
              <img
                alt={preview.fileName}
                src={preview.url}
                className="mx-auto max-h-[76vh] object-contain"
              />
            )}
          </section>
        </Modal>
      )}
    </PortalShell>
  );
}
