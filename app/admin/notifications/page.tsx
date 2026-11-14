
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";

type NotificationType =
  | "new_order"
  | "new_artisan"
  | "new_product"
  | "low_stock"
  | "out_of_stock";

type Notification = {
  id: string;
  user_id: string;
  notification_type: NotificationType;
  title: string;
  message: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  created_at: string;
  read_at: string | null;
};

type FilterType = "all" | "unread" | "read";

const notificationStyles: Record<
  NotificationType,
  { icon: string; color: string; label: string }
> = {
  new_order: {
    icon: "🛍️",
    color: "bg-blue-100 text-blue-700",
    label: "New Order",
  },
  new_artisan: {
    icon: "🎨",
    color: "bg-purple-100 text-purple-700",
    label: "New Artisan",
  },
  new_product: {
    icon: "📦",
    color: "bg-green-100 text-green-700",
    label: "New Product",
  },
  low_stock: {
    icon: "⚠️",
    color: "bg-orange-100 text-orange-700",
    label: "Low Stock",
  },
  out_of_stock: {
    icon: "🚨",
    color: "bg-red-100 text-red-700",
    label: "Out of Stock",
  },
};

export default function AdminNotificationsPage() {
  const supabase = createClient();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<FilterType>("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);

  const loadNotifications = useCallback(async (showLoader = true) => {
    if (showLoader) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    setError("");
    setAccessDenied(false);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setAccessDenied(true);
        setNotifications([]);
        return;
      }

      const { data: roleData, error: roleError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (roleError) {
        throw new Error(roleError.message);
      }

      if (roleData?.role !== "admin") {
        setAccessDenied(true);
        setNotifications([]);
        return;
      }

      const { data, error: notificationError } = await supabase
        .from("notifications")
        .select(
          "id, user_id, notification_type, title, message, entity_type, entity_id, is_read, created_at, read_at"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100);

      if (notificationError) {
        throw new Error(notificationError.message);
      }

      setNotifications((data || []) as Notification[]);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to load notifications.";

      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadNotifications();

    // Refresh notifications periodically while this page is open.
    const interval = window.setInterval(() => {
      loadNotifications(false);
    }, 30000);

    return () => window.clearInterval(interval);
  }, [loadNotifications]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.is_read).length,
    [notifications]
  );

  const readCount = useMemo(
    () => notifications.filter((item) => item.is_read).length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    if (filter === "unread") {
      return notifications.filter((item) => !item.is_read);
    }

    if (filter === "read") {
      return notifications.filter((item) => item.is_read);
    }

    return notifications;
  }, [notifications, filter]);

  async function markAsRead(notificationId: string) {
    setUpdatingId(notificationId);
    setError("");

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Please sign in again.");
      }

      const { error: updateError } = await supabase
        .from("notifications")
        .update({
          is_read: true,
          read_at: new Date().toISOString(),
        })
        .eq("id", notificationId)
        .eq("user_id", user.id);

      if (updateError) {
        throw new Error(updateError.message);
      }

      setNotifications((current) =>
        current.map((item) =>
          item.id === notificationId
            ? {
                ...item,
                is_read: true,
                read_at: new Date().toISOString(),
              }
            : item
        )
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update notification."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function markAllAsRead() {
    if (unreadCount === 0) return;

    setMarkingAll(true);
    setError("");

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Please sign in again.");
      }

      const now = new Date().toISOString();

      const { error: updateError } = await supabase
        .from("notifications")
        .update({
          is_read: true,
          read_at: now,
        })
        .eq("user_id", user.id)
        .eq("is_read", false);

      if (updateError) {
        throw new Error(updateError.message);
      }

      setNotifications((current) =>
        current.map((item) => ({
          ...item,
          is_read: true,
          read_at: item.read_at || now,
        }))
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not mark all notifications as read."
      );
    } finally {
      setMarkingAll(false);
    }
  }

  function formatDate(dateString: string) {
    const date = new Date(dateString);

    return date.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return (
    <main className="min-h-screen bg-[#faf7f2] px-4 py-8 md:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/admin"
              className="mb-3 inline-flex items-center text-sm font-medium text-[#9a603c] hover:text-[#704329]"
            >
              ← Back to Admin Dashboard
            </Link>

            <h1 className="text-3xl font-bold text-[#3d281c]">
              Notifications
            </h1>

            <p className="mt-2 text-sm text-gray-600">
              Monitor important activity across HASTKALA.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => loadNotifications(false)}
              disabled={refreshing}
              className="rounded-lg border border-[#d8c6b5] bg-white px-4 py-2 text-sm font-semibold text-[#65442f] hover:bg-[#f5eee7] disabled:opacity-50"
            >
              {refreshing ? "Refreshing..." : "↻ Refresh"}
            </button>

            <button
              onClick={markAllAsRead}
              disabled={markingAll || unreadCount === 0}
              className="rounded-lg bg-[#8b5435] px-4 py-2 text-sm font-semibold text-white hover:bg-[#704329] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {markingAll ? "Updating..." : "Mark all as read"}
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Access denied */}
        {accessDenied && (
          <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
            <div className="mb-3 text-4xl">🔒</div>
            <h2 className="text-xl font-bold text-gray-800">
              Administrator access required
            </h2>
            <p className="mt-2 text-gray-600">
              Please sign in with your HASTKALA administrator account.
            </p>
            <Link
              href="/auth"
              className="mt-5 inline-block rounded-lg bg-[#8b5435] px-5 py-2 text-white hover:bg-[#704329]"
            >
              Sign in
            </Link>
          </div>
        )}

        {!accessDenied && (
          <>
            {/* Statistics */}
            <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-[#eadfd3] bg-white p-5 shadow-sm">
                <p className="text-sm text-gray-500">Total notifications</p>
                <p className="mt-2 text-3xl font-bold text-[#3d281c]">
                  {notifications.length}
                </p>
              </div>

              <div className="rounded-xl border border-[#eadfd3] bg-white p-5 shadow-sm">
                <p className="text-sm text-gray-500">Unread notifications</p>
                <p className="mt-2 text-3xl font-bold text-orange-600">
                  {unreadCount}
                </p>
              </div>

              <div className="rounded-xl border border-[#eadfd3] bg-white p-5 shadow-sm">
                <p className="text-sm text-gray-500">Read notifications</p>
                <p className="mt-2 text-3xl font-bold text-green-700">
                  {readCount}
                </p>
              </div>
            </div>

            {/* Filters */}
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {(
                [
                  ["all", "All"],
                  ["unread", "Unread"],
                  ["read", "Read"],
                ] as [FilterType, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => setFilter(value)}
                  className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
                    filter === value
                      ? "bg-[#8b5435] text-white"
                      : "border border-[#ddcbbb] bg-white text-[#65442f] hover:bg-[#f4ebe2]"
                  }`}
                >
                  {label}
                  {value === "unread" && unreadCount > 0
                    ? ` (${unreadCount})`
                    : ""}
                </button>
              ))}
            </div>

            {/* Notifications list */}
            <div className="overflow-hidden rounded-2xl border border-[#eadfd3] bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-[#eee5dc] px-5 py-4">
                <h2 className="font-bold text-[#3d281c]">
                  Recent activity
                </h2>
                <span className="text-xs text-gray-500">
                  Showing up to 100 notifications
                </span>
              </div>

              {loading ? (
                <div className="p-12 text-center text-gray-500">
                  Loading notifications...
                </div>
              ) : filteredNotifications.length === 0 ? (
                <div className="p-12 text-center">
                  <div className="mb-3 text-5xl">🔔</div>
                  <h3 className="text-lg font-semibold text-gray-800">
                    No notifications found
                  </h3>
                  <p className="mt-2 text-sm text-gray-500">
                    {filter === "unread"
                      ? "You are all caught up!"
                      : "New marketplace activity will appear here."}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#f0e8e0]">
                  {filteredNotifications.map((notification) => {
                    const style =
                      notificationStyles[notification.notification_type];

                    return (
                      <div
                        key={notification.id}
                        className={`flex flex-col gap-4 p-5 transition hover:bg-[#fdfbf8] sm:flex-row sm:items-start ${
                          !notification.is_read ? "bg-[#fffaf4]" : ""
                        }`}
                      >
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl ${style.color}`}
                        >
                          {style.icon}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="mb-2 flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-[#3d281c]">
                              {notification.title}
                            </h3>

                            {!notification.is_read && (
                              <span className="h-2 w-2 rounded-full bg-orange-500" />
                            )}

                            <span
                              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${style.color}`}
                            >
                              {style.label}
                            </span>
                          </div>

                          <p className="text-sm leading-6 text-gray-600">
                            {notification.message}
                          </p>

                          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-gray-400">
                            <span>
                              {formatDate(notification.created_at)}
                            </span>

                            {notification.entity_id && (
                              <span className="break-all">
                                ID: {notification.entity_id}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0">
                          {notification.is_read ? (
                            <span className="text-xs font-semibold text-green-700">
                              ✓ Read
                            </span>
                          ) : (
                            <button
                              onClick={() => markAsRead(notification.id)}
                              disabled={updatingId === notification.id}
                              className="rounded-lg border border-[#d8c6b5] px-3 py-2 text-xs font-semibold text-[#75472d] hover:bg-[#f5eee7] disabled:opacity-50"
                            >
                              {updatingId === notification.id
                                ? "Updating..."
                                : "Mark as read"}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <p className="mt-5 text-center text-xs text-gray-400">
              HASTKALA Admin Notification Centre
            </p>
          </>
        )}
      </div>
    </main>
  );
}
