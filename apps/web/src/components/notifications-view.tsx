"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import type { RoleName } from "@hces/shared";
import { PortalShell } from "@/components/portal-shell";
import { apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationsView({ allowedRole }: { allowedRole: RoleName }) {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: () =>
      apiFetch<{ items: NotificationItem[]; unreadCount: number }>("/notifications"),
  });

  const markRead = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/notifications/${id}/read`, { method: "PATCH" }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const markAllRead = useMutation({
    mutationFn: () =>
      apiFetch("/notifications/read-all", { method: "POST" }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  return (
    <PortalShell allowedRole={allowedRole} title="Notifications">
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-[#142B4A]" />
            <span className="text-sm font-semibold text-slate-700">
              {data?.unreadCount ?? 0} unread
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => markAllRead.mutate()}
            disabled={!data?.unreadCount}
          >
            <CheckCheck className="h-4 w-4" /> Mark all as read
          </Button>
        </div>

        <Card>
          <CardContent className="divide-y divide-slate-100 p-0">
            {isLoading ? (
              <p className="p-6 text-center text-sm text-slate-500">
                Loading notifications...
              </p>
            ) : !data?.items.length ? (
              <p className="p-8 text-center text-sm text-slate-500">
                No notifications yet.
              </p>
            ) : (
              data.items.map((n) => (
                <button type="button" style={{textAlign:"left",width:"100%"}}
                  key={n.id}
                  onClick={() => !n.isRead && markRead.mutate(n.id)}
                  className={`flex cursor-pointer items-start justify-between gap-4 p-4 transition-colors hover:bg-slate-50 ${
                    !n.isRead ? "bg-sky-50/40" : ""
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {n.title}
                      </p>
                      {!n.isRead && <Badge variant="info">New</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {formatDateTime(n.createdAt)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </PortalShell>
  );
}
