"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { Card } from "./ui/card";
import { formatDate } from "@/lib/utils";

type Row = {
  id: string;
  title: string;
  group: string;
  subject: string;
  due: string;
  total: number;
  done: number;
  dates: string[];
};
function totals(rows: Row[]) {
  const done = rows.reduce((n, r) => n + r.done, 0),
    total = rows.reduce((n, r) => n + r.total, 0);
  return { done, total, percent: total ? Math.round((100 * done) / total) : 0 };
}
export function Completion({ report = false }) {
  const [from, start] = useState(""),
    [to, end] = useState("");
  const { data, error, refetch } = useQuery({
    queryKey: ["completion", from, to],
    queryFn: () => apiFetch<{ rows: Row[] }>(`/principal/completion?from=${from}&to=${to}`),
  });
  const rows = data?.rows ?? [];
  const { done, total, percent } = totals(rows);
  const dates = rows
    .flatMap((r) => r.dates)
    .filter(Boolean)
    .map(formatDate);
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(Date.now() - (6 - i) * 86400000);
    return {
      label: day.toLocaleDateString("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" }),
      count: dates.filter((d) => d === formatDate(day)).length,
    };
  });
  function breakdown(field: "group" | "subject") {
    return (
      <div className="space-y-4">
        {Array.from(new Set(rows.map((r) => r[field])))
          .sort()
          .map((label) => {
            const t = totals(rows.filter((r) => r[field] === label));
            return (
              <div key={label}>
                <div className="mb-1 flex justify-between text-sm">
                  <strong>{label}</strong>
                  <span>
                    {t.done}/{t.total} · {t.percent}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#059669]"
                    style={{ width: t.percent + "%" }}
                  />
                </div>
              </div>
            );
          })}
      </div>
    );
  }
  function download() {
    const csv = [
      ["Assignment", "Class", "Subject", "Due (IST)", "Completed", "Pending"],
      ...rows.map((r) => [
        r.title,
        r.group,
        r.subject,
        formatDate(r.due),
        r.done,
        r.total - r.done,
      ]),
    ]
      .map((row) =>
        row
          .map(
            (cell) =>
              '"' +
              String(cell)
                .replace(/^[=+@-]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "completion.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <section className="space-y-4">
      {report && (
        <div className="flex flex-wrap items-end gap-3 text-sm">
          <label>
            Due from <input type="date" value={from} onChange={(e) => start(e.target.value)} />
          </label>
          <label>
            Through <input type="date" value={to} onChange={(e) => end(e.target.value)} />
          </label>
          <button
            type="button"
            disabled={!rows.length}
            className="rounded-lg bg-emerald-700 p-2 text-white"
            onClick={download}
          >
            Export completion CSV
          </button>
        </div>
      )}
      {error ? (
        <button type="button" onClick={() => refetch()}>
          {error.message} · Retry
        </button>
      ) : !data ? (
        <div className="skeleton" />
      ) : !rows.length ? (
        <Card className="p-6">
          No published work here. Check the dates or ask a teacher to publish an assignment.
        </Card>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="space-y-4 p-5">
              <h2 className="font-semibold">Class completion</h2>
              <p className="text-sm text-slate-600">
                <b className="mr-2 text-2xl text-[#142B4A]">{percent}%</b>
                {done} complete · {total - done} pending
              </p>
              {breakdown("group")}
            </Card>
            <Card className="space-y-4 p-5">
              <h2 className="font-semibold">
                {report ? "Subject completion" : "Submissions · last 7 days"}
              </h2>
              {report ? (
                breakdown("subject")
              ) : (
                <div className="flex h-40 items-end justify-around">
                  {week.map((d) => (
                    <div
                      key={d.label}
                      className="flex flex-col items-center gap-1 text-xs text-slate-600"
                    >
                      {d.count}
                      <div
                        className="w-5 rounded-t bg-[#059669] sm:w-7"
                        style={{
                          height: Math.max(
                            2,
                            (110 * d.count) / Math.max(1, ...week.map((w) => w.count)),
                          ),
                        }}
                      />
                      {d.label}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
          <Card className="p-5">
            <h2 className="mb-2 font-semibold">
              {report ? "Published assignments" : "Recently published"}
            </h2>
            {rows.slice(0, report ? undefined : 4).map((r) => (
              <div
                key={r.id}
                className="flex justify-between gap-3 border-t border-slate-100 py-3 text-sm"
              >
                <div>
                  {r.title}
                  <p className="text-xs text-slate-500">
                    {r.group} · {r.subject} · Due {formatDate(r.due)}
                  </p>
                </div>
                <span className="shrink-0 text-slate-600">{r.total - r.done} pending</span>
              </div>
            ))}
          </Card>
        </>
      )}
    </section>
  );
}
