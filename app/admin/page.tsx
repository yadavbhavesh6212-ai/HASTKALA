
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

type AdminStats = {
  total_users: number;
  total_customers: number;
  total_artisans: number;
  total_products: number;
  active_products: number;
  total_orders: number;
  order_value: number;
  pending_fulfillment: number;
};

const managementItems = [
  {
    title: "Manage Products",
    description: "Review, activate, deactivate and remove product listings.",
    icon: "📦",
    href: "/admin/products",
  },
  {
    title: "Manage Artisans",
    description: "View artisan shops and their profile information.",
    icon: "🏪",
    href: "/admin/artisans",
  },
  {
    title: "Manage Orders",
    description: "Monitor customer orders and fulfillment.",
    icon: "🛍️",
    href: "/admin/orders",
  },
  {
    title: "Manage Users",
    description:
      "View registered accounts and manage customer and artisan roles.",
    icon: "👥",
    href: "/admin/users",
  },
  {
    title: "Manage Reviews",
    description:
      "Monitor customer feedback, filter ratings and moderate product reviews.",
    icon: "⭐",
    href: "/admin/reviews",
  },
  {
    title: "Marketplace Analytics",
    description:
      "Track sales trends, best-selling products, orders and inventory performance.",
    icon: "📊",
    href: "/admin/analytics",
  },
  {
    title: "Admin Notifications",
    description:
      "Monitor new orders, artisan registrations, product listings and stock alerts.",
    icon: "🔔",
    href: "/admin/notifications",
  },
];

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

export default async function AdminDashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth");
  }

  const { data: roleData, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError || roleData?.role !== "admin") {
    redirect("/");
  }

  const { data: statsData, error: statsError } = await supabase.rpc(
    "get_hastkala_admin_stats"
  );

  const stats = statsData as AdminStats | null;

  // Get the number of unread notifications for this administrator.
  const {
    count: unreadNotificationsCount,
    error: notificationError,
  } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("is_read", false);

  const unreadCount = notificationError
    ? 0
    : unreadNotificationsCount ?? 0;

  const statCards = [
    { label: "Total Users", value: stats?.total_users ?? 0, icon: "👥" },
    { label: "Customers", value: stats?.total_customers ?? 0, icon: "🛍️" },
    { label: "Artisans", value: stats?.total_artisans ?? 0, icon: "🏪" },
    { label: "Total Products", value: stats?.total_products ?? 0, icon: "📦" },
    { label: "Active Products", value: stats?.active_products ?? 0, icon: "✅" },
    { label: "Total Orders", value: stats?.total_orders ?? 0, icon: "📋" },
    {
      label: "Order Value",
      value: formatCurrency(stats?.order_value ?? 0),
      icon: "₹",
    },
    {
      label: "Pending Fulfillment",
      value: stats?.pending_fulfillment ?? 0,
      icon: "⏳",
    },
  ];

  return (
    <main className="min-h-screen bg-[#f8f5ef]">
      <header className="bg-white border-b border-[#eadfd5]">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-wrap justify-between items-center gap-4">
          <div>
            <Link
              href="/"
              className="text-2xl font-bold tracking-[0.2em] text-[#8b4b32]"
            >
              HASTKALA
            </Link>
            <p className="text-sm text-gray-500 mt-1">
              Marketplace Administration
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="hidden sm:block text-sm text-gray-500">
              {user.email}
            </span>

            {/* Notification Bell */}
            <Link
              href="/admin/notifications"
              aria-label={`Notifications. ${unreadCount} unread`}
              title="Open notifications"
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-[#eadfd5] bg-[#faf7f2] text-xl hover:bg-[#f1e7dc] transition"
            >
              🔔

              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>

            <span className="bg-[#f5eee7] text-[#8b4b32] px-4 py-2 rounded-full text-sm font-semibold">
              Administrator
            </span>

            <Link
              href="/"
              className="bg-[#8b4b32] hover:bg-[#713b27] text-white px-5 py-2 rounded-lg font-semibold transition"
            >
              Visit Store
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-10">
        <div className="mb-10">
          <p className="text-sm font-semibold uppercase tracking-widest text-[#a16b4e]">
            HASTKALA Control Center
          </p>

          <h1 className="text-3xl md:text-4xl font-bold text-[#35251e] mt-2">
            Admin Dashboard
          </h1>

          <p className="text-gray-600 mt-3">
            Manage your marketplace, artisans, products, orders, users,
            reviews and analytics from one place.
          </p>
        </div>

        {statsError && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700">
            Unable to load dashboard statistics: {statsError.message}
          </div>
        )}

        {notificationError && (
          <div className="mb-6 p-4 rounded-xl bg-yellow-50 border border-yellow-200 text-yellow-800">
            Unable to load the unread notification count. Open the
            Notifications page to check your alerts.
          </div>
        )}

        <section>
          <div className="flex justify-between items-center mb-5">
            <h2 className="text-xl font-bold text-[#35251e]">
              Marketplace Overview
            </h2>
            <span className="text-sm text-gray-500">Live statistics</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {statCards.map((stat) => (
              <div
                key={stat.label}
                className="bg-white rounded-2xl border border-[#eadfd5] p-6 shadow-sm"
              >
                <div className="flex justify-between items-center">
                  <p className="text-sm text-gray-500">{stat.label}</p>
                  <span className="text-2xl">{stat.icon}</span>
                </div>

                <p className="text-2xl md:text-3xl font-bold text-[#713b27] mt-4 break-words">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-12">
          <h2 className="text-xl font-bold text-[#35251e] mb-5">
            Marketplace Management
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {managementItems.map((item) => (
              <div
                key={item.title}
                className="bg-white rounded-2xl border border-[#eadfd5] p-6 shadow-sm"
              >
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-xl bg-[#f5eee7] flex items-center justify-center text-3xl shrink-0">
                    {item.icon}
                  </div>

                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-[#35251e]">
                      {item.title}
                    </h3>

                    <p className="text-sm text-gray-500 mt-2">
                      {item.description}
                    </p>

                    <Link
                      href={item.href}
                      className="inline-flex mt-5 bg-[#8b4b32] hover:bg-[#713b27] text-white px-5 py-2.5 rounded-lg text-sm font-semibold transition"
                    >
                      Open Management →
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <footer className="mt-14 pt-6 border-t border-[#eadfd5] text-center text-sm text-gray-500">
          HASTKALA Administrator Panel · Handmade with care in India
        </footer>
      </div>
    </main>
  );
}
