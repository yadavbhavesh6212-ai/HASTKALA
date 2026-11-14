
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";

type UserRole = "customer" | "artisan" | "admin";

type AdminUser = {
  user_id: string;
  email: string | null;
  role: UserRole;
  created_at: string;
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [updatingUser, setUpdatingUser] = useState<string | null>(null);

  const supabase = createClient();

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    setMessage("");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      window.location.href = "/auth";
      return;
    }

    const { data: roleData, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (roleError || roleData?.role !== "admin") {
      setAuthorized(false);
      setError("Administrator permission is required.");
      setLoading(false);
      return;
    }

    setAuthorized(true);

    const { data, error: usersError } = await supabase.rpc(
      "get_hastkala_admin_users"
    );

    if (usersError) {
      console.error("Admin users error:", usersError);
      setError(usersError.message || "Unable to load registered users.");
      setUsers([]);
      setLoading(false);
      return;
    }

    setUsers((data || []) as AdminUser[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return users.filter((user) => {
      const matchesSearch =
        !searchText ||
        user.email?.toLowerCase().includes(searchText) ||
        user.user_id.toLowerCase().includes(searchText);

      const matchesRole =
        roleFilter === "all" || user.role === roleFilter;

      return matchesSearch && matchesRole;
    });
  }, [users, search, roleFilter]);

  const customerCount = users.filter(
    (user) => user.role === "customer"
  ).length;

  const artisanCount = users.filter(
    (user) => user.role === "artisan"
  ).length;

  const adminCount = users.filter(
    (user) => user.role === "admin"
  ).length;

  async function updateUserRole(
    userId: string,
    newRole: "customer" | "artisan"
  ) {
    const targetUser = users.find((user) => user.user_id === userId);

    if (!targetUser || targetUser.role === "admin") {
      return;
    }

    const confirmed = window.confirm(
      `Change ${targetUser.email || "this user's"} role to ${newRole}?`
    );

    if (!confirmed) return;

    setUpdatingUser(userId);
    setError("");
    setMessage("");

    const { data, error: updateError } = await supabase.rpc(
      "update_hastkala_user_role",
      {
        p_user_id: userId,
        p_new_role: newRole,
      }
    );

    if (updateError) {
      console.error("Role update error:", updateError);
      setError(updateError.message || "Unable to update user role.");
      setUpdatingUser(null);
      return;
    }

    setUsers((previousUsers) =>
      previousUsers.map((user) =>
        user.user_id === userId
          ? { ...user, role: newRole }
          : user
      )
    );

    setMessage(
      typeof data === "string"
        ? data
        : "User role updated successfully."
    );

    setUpdatingUser(null);
  }

  function roleStyle(role: string) {
    switch (role) {
      case "admin":
        return "bg-purple-100 text-purple-700";
      case "artisan":
        return "bg-orange-100 text-orange-700";
      default:
        return "bg-blue-100 text-blue-700";
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f8f5ef] flex items-center justify-center">
        <p className="font-semibold text-[#713b27]">
          Loading registered users...
        </p>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="min-h-screen bg-[#f8f5ef] p-8">
        <div className="max-w-3xl mx-auto bg-white rounded-2xl p-8">
          <h1 className="text-2xl font-bold text-red-700">
            Access denied
          </h1>
          <p className="mt-3 text-gray-600">
            {error || "Administrator permission is required."}
          </p>
          <Link
            href="/admin"
            className="text-[#8b4b32] underline mt-5 inline-block"
          >
            Back to Admin Dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f8f5ef]">
      <header className="bg-white border-b border-[#eadfd5] px-6 py-5">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-4">
          <div>
            <Link
              href="/admin"
              className="text-2xl font-bold tracking-widest text-[#8b4b32]"
            >
              HASTKALA
            </Link>
            <p className="text-sm text-gray-500 mt-1">
              Administrator · User Management
            </p>
          </div>

          <Link
            href="/admin"
            className="bg-[#f5eee7] text-[#8b4b32] px-5 py-2 rounded-lg font-semibold"
          >
            Back to Dashboard
          </Link>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-10">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-[#35251e]">
              Manage Users
            </h1>
            <p className="text-gray-500 mt-2">
              View registered accounts and manage customer and artisan roles.
            </p>
          </div>

          <button
            onClick={loadUsers}
            className="bg-[#8b4b32] hover:bg-[#713b27] text-white px-5 py-3 rounded-lg font-semibold"
          >
            Refresh Users
          </button>
        </div>

        {error && (
          <div className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 break-words">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-5 p-4 rounded-xl bg-green-50 border border-green-200 text-green-700">
            {message}
          </div>
        )}

        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
          <div className="bg-white rounded-xl p-5 border border-[#eadfd5]">
            <p className="text-sm text-gray-500">Total Users</p>
            <p className="text-3xl font-bold text-[#713b27] mt-2">
              {users.length}
            </p>
          </div>

          <div className="bg-white rounded-xl p-5 border border-[#eadfd5]">
            <p className="text-sm text-gray-500">Customers</p>
            <p className="text-3xl font-bold text-blue-700 mt-2">
              {customerCount}
            </p>
          </div>

          <div className="bg-white rounded-xl p-5 border border-[#eadfd5]">
            <p className="text-sm text-gray-500">Artisans</p>
            <p className="text-3xl font-bold text-orange-700 mt-2">
              {artisanCount}
            </p>
          </div>

          <div className="bg-white rounded-xl p-5 border border-[#eadfd5]">
            <p className="text-sm text-gray-500">Administrators</p>
            <p className="text-3xl font-bold text-purple-700 mt-2">
              {adminCount}
            </p>
          </div>
        </section>

        <section className="bg-white rounded-xl border border-[#eadfd5] p-5 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Search Users
              </label>
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by email or user ID..."
                className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-[#c58a65]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Filter by Role
              </label>
              <select
                value={roleFilter}
                onChange={(event) => setRoleFilter(event.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-[#c58a65]"
              >
                <option value="all">All Roles</option>
                <option value="customer">Customers</option>
                <option value="artisan">Artisans</option>
                <option value="admin">Administrators</option>
              </select>
            </div>
          </div>

          <p className="text-sm text-gray-500 mt-4">
            Showing {filteredUsers.length} of {users.length} users
          </p>
        </section>

        <section className="bg-white rounded-2xl border border-[#eadfd5] overflow-hidden">
          <div className="p-5 border-b border-[#eadfd5]">
            <h2 className="text-lg font-bold text-[#35251e]">
              Registered Accounts
            </h2>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="p-10 text-center">
              <div className="text-5xl mb-4">👥</div>
              <h3 className="text-xl font-bold text-[#35251e]">
                No users found
              </h3>
              <p className="text-gray-500 mt-2">
                Try changing your search or role filter.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-[#f8f5ef] text-gray-600 text-sm">
                  <tr>
                    <th className="px-5 py-4">Account</th>
                    <th className="px-5 py-4">User ID</th>
                    <th className="px-5 py-4">Role</th>
                    <th className="px-5 py-4">Registered</th>
                    <th className="px-5 py-4">Manage Role</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredUsers.map((user) => (
                    <tr
                      key={user.user_id}
                      className="border-t border-[#eadfd5] align-top"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-[#35251e]">
                          {user.email || "Email unavailable"}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-xs text-gray-500 break-all max-w-[190px]">
                          {user.user_id}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-block rounded-full px-3 py-1 text-xs font-semibold capitalize ${roleStyle(
                            user.role
                          )}`}
                        >
                          {user.role}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-600 whitespace-nowrap">
                        {new Date(user.created_at).toLocaleDateString(
                          "en-IN",
                          {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          }
                        )}
                      </td>

                      <td className="px-5 py-4">
                        {user.role === "admin" ? (
                          <span className="text-xs font-semibold text-purple-700">
                            Protected account
                          </span>
                        ) : (
                          <div className="flex flex-col gap-2 min-w-[150px]">
                            <select
                              value={user.role}
                              disabled={updatingUser === user.user_id}
                              onChange={(event) =>
                                updateUserRole(
                                  user.user_id,
                                  event.target.value as
                                    | "customer"
                                    | "artisan"
                                )
                              }
                              className="border border-gray-300 rounded-lg px-3 py-2 text-sm disabled:opacity-50"
                            >
                              <option value="customer">Customer</option>
                              <option value="artisan">Artisan</option>
                            </select>

                            {updatingUser === user.user_id && (
                              <span className="text-xs text-gray-500">
                                Updating...
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="mt-6 rounded-xl bg-[#f5eee7] border border-[#eadfd5] p-5">
          <h3 className="font-bold text-[#713b27]">
            Role management protection
          </h3>
          <p className="text-sm text-gray-600 mt-2">
            Administrator accounts are protected. This page only allows
            changing customer and artisan roles. Role changes are verified
            by the database function.
          </p>
        </div>
      </div>
    </main>
  );
}
