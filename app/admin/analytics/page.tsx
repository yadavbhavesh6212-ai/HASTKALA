
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";

type Order = {
  id: string;
  total: number;
  status: string;
  created_at: string;
};

type OrderItem = {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  fulfillment_status: string;
};

type Product = {
  id: string;
  name: string;
  category: string | null;
  stock: number;
  is_active: boolean;
};

type RangeOption = "7" | "30" | "90" | "all";

const PAGE_SIZE = 1000;

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function AdminAnalyticsPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [range, setRange] = useState<RangeOption>("30");
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [error, setError] = useState("");

  const supabase = useMemo(() => createClient(), []);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");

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
      .single();

    if (roleError || roleData?.role !== "admin") {
      window.location.href = "/";
      return;
    }

    setAuthorized(true);

    async function fetchOrders() {
      const allRows: Order[] = [];

      for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await supabase
          .from("orders")
          .select("id, total, status, created_at")
          .order("created_at", { ascending: false })
          .range(from, from + PAGE_SIZE - 1);

        if (error) throw error;

        const rows = (data || []) as Order[];
        allRows.push(...rows);

        if (rows.length < PAGE_SIZE) break;
      }

      return allRows;
    }

    async function fetchOrderItems() {
      const allRows: OrderItem[] = [];

      for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await supabase
          .from("order_items")
          .select(
            "id, order_id, product_id, product_name, unit_price, quantity, fulfillment_status"
          )
          .range(from, from + PAGE_SIZE - 1);

        if (error) throw error;

        const rows = (data || []) as OrderItem[];
        allRows.push(...rows);

        if (rows.length < PAGE_SIZE) break;
      }

      return allRows;
    }

    async function fetchProducts() {
      const allRows: Product[] = [];

      for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await supabase
          .from("products")
          .select("id, name, category, stock, is_active")
          .range(from, from + PAGE_SIZE - 1);

        if (error) throw error;

        const rows = (data || []) as Product[];
        allRows.push(...rows);

        if (rows.length < PAGE_SIZE) break;
      }

      return allRows;
    }

    try {
      const [ordersData, itemsData, productsData] = await Promise.all([
        fetchOrders(),
        fetchOrderItems(),
        fetchProducts(),
      ]);

      setOrders(ordersData);
      setOrderItems(itemsData);
      setProducts(productsData);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "An unexpected error occurred.";

      setError("Unable to load analytics: " + message);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const analytics = useMemo(() => {
    const now = new Date();

    const cutoff = new Date(now);
    if (range !== "all") {
      cutoff.setDate(cutoff.getDate() - Number(range) + 1);
      cutoff.setHours(0, 0, 0, 0);
    }

    const dateFilter = (date: string) =>
      range === "all" || new Date(date) >= cutoff;

    const filteredOrders = orders.filter((order) =>
      dateFilter(order.created_at)
    );

    const validOrders = filteredOrders.filter(
      (order) => order.status?.toLowerCase() !== "cancelled"
    );

    const orderMap = new Map(orders.map((order) => [order.id, order]));

    const validItems = orderItems.filter((item) => {
      const order = orderMap.get(item.order_id);

      return (
        order &&
        order.status?.toLowerCase() !== "cancelled" &&
        dateFilter(order.created_at)
      );
    });

    const revenue = validOrders.reduce(
      (sum, order) => sum + Number(order.total || 0),
      0
    );

    const totalUnits = validItems.reduce(
      (sum, item) => sum + Number(item.quantity || 0),
      0
    );

    const pendingOrders = filteredOrders.filter(
      (order) => order.status?.toLowerCase() === "pending"
    ).length;

    const pendingItems = validItems.filter(
      (item) => item.fulfillment_status?.toLowerCase() === "pending"
    ).length;

    const productSales = new Map<
      string,
      { name: string; quantity: number; revenue: number }
    >();

    validItems.forEach((item) => {
      const key = item.product_id || item.product_name;
      const current = productSales.get(key) || {
        name: item.product_name || "Unnamed product",
        quantity: 0,
        revenue: 0,
      };

      current.quantity += Number(item.quantity || 0);
      current.revenue +=
        Number(item.unit_price || 0) * Number(item.quantity || 0);

      productSales.set(key, current);
    });

    const topProducts = Array.from(productSales.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    const statusCounts = new Map<string, number>();

    filteredOrders.forEach((order) => {
      const status = order.status || "Unknown";
      statusCounts.set(status, (statusCounts.get(status) || 0) + 1);
    });

    const statusData = Array.from(statusCounts.entries()).sort(
      (a, b) => b[1] - a[1]
    );

    const categorySales = new Map<string, number>();
    const productCategoryMap = new Map(
      products.map((product) => [product.id, product.category || "Other"])
    );

    validItems.forEach((item) => {
      const category = productCategoryMap.get(item.product_id) || "Other";

      categorySales.set(
        category,
        (categorySales.get(category) || 0) + Number(item.quantity || 0)
      );
    });

    const topCategories = Array.from(categorySales.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const chartEnd = new Date(now);
    chartEnd.setHours(0, 0, 0, 0);

    const chartStart = new Date(chartEnd);
    const chartDays = range === "7" ? 7 : range === "90" ? 30 : 30;
    chartStart.setDate(chartStart.getDate() - chartDays + 1);

    const chartData = Array.from({ length: chartDays }, (_, index) => {
      const day = new Date(chartStart);
      day.setDate(chartStart.getDate() + index);

      const dayKey = day.toDateString();

      const dayRevenue = validOrders
        .filter(
          (order) => new Date(order.created_at).toDateString() === dayKey
        )
        .reduce((sum, order) => sum + Number(order.total || 0), 0);

      return {
        label: day.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
        }),
        revenue: dayRevenue,
      };
    });

    const maxDailyRevenue = Math.max(
      ...chartData.map((item) => item.revenue),
      1
    );

    const activeProducts = products.filter(
      (product) => product.is_active
    ).length;

    const lowStockProducts = products.filter(
      (product) => product.stock > 0 && product.stock <= 5
    ).length;

    const outOfStockProducts = products.filter(
      (product) => product.stock <= 0
    ).length;

    return {
      revenue,
      totalOrders: filteredOrders.length,
      validOrders: validOrders.length,
      cancelledOrders: filteredOrders.filter(
        (order) => order.status?.toLowerCase() === "cancelled"
      ).length,
      averageOrderValue:
        validOrders.length > 0 ? revenue / validOrders.length : 0,
      totalUnits,
      pendingOrders,
      pendingItems,
      topProducts,
      statusData,
      topCategories,
      chartData,
      maxDailyRevenue,
      activeProducts,
      totalProducts: products.length,
      lowStockProducts,
      outOfStockProducts,
    };
  }, [orders, orderItems, products, range]);

  if (loading || !authorized) {
    return (
      <main className="min-h-screen bg-[#f8f5ef] flex items-center justify-center p-6">
        <p className="text-[#795b43] font-medium">
          Checking administrator access and loading analytics...
        </p>
      </main>
    );
  }

  const statCards = [
    {
      label: "Total Sales",
      value: formatCurrency(analytics.revenue),
      icon: "💰",
    },
    {
      label: "Total Orders",
      value: analytics.totalOrders,
      icon: "📦",
    },
    {
      label: "Average Order Value",
      value: formatCurrency(analytics.averageOrderValue),
      icon: "🧾",
    },
    {
      label: "Units Sold",
      value: analytics.totalUnits,
      icon: "🛍️",
    },
    {
      label: "Pending Orders",
      value: analytics.pendingOrders,
      icon: "⏳",
    },
    {
      label: "Cancelled Orders",
      value: analytics.cancelledOrders,
      icon: "❌",
    },
    {
      label: "Active Products",
      value: analytics.activeProducts,
      icon: "✅",
    },
    {
      label: "Low / Out of Stock",
      value: analytics.lowStockProducts + analytics.outOfStockProducts,
      icon: "⚠️",
    },
  ];

  return (
    <main className="min-h-screen bg-[#f8f5ef] px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/admin"
          className="text-sm font-semibold text-[#9a6038] hover:underline"
        >
          ← Back to Admin Dashboard
        </Link>

        <div className="mt-6 mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-[#a16b4e]">
              HASTKALA Administration
            </p>
            <h1 className="mt-2 text-3xl font-bold text-[#35251e]">
              Marketplace Analytics
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              Understand sales, orders, products and marketplace performance.
            </p>
          </div>

          <button
            onClick={loadAnalytics}
            className="rounded-xl border border-[#d9c5b3] bg-white px-5 py-3 text-sm font-semibold text-[#704b32] hover:bg-[#f5eee7]"
          >
            Refresh Analytics
          </button>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#eadfd5] bg-white p-5">
          <div>
            <h2 className="font-bold text-[#493426]">Reporting Period</h2>
            <p className="mt-1 text-sm text-[#887565]">
              Choose which orders and sales to include.
            </p>
          </div>

          <select
            value={range}
            onChange={(event) =>
              setRange(event.target.value as RangeOption)
            }
            className="rounded-xl border border-[#dfd1c4] bg-white px-4 py-3 text-sm font-semibold text-[#493426] outline-none focus:border-[#a96e43]"
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="all">All time</option>
          </select>
        </div>

        <section>
          <h2 className="mb-5 text-xl font-bold text-[#35251e]">
            Performance Overview
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {statCards.map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-[#eadfd5] bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-500">{stat.label}</p>
                  <span className="text-2xl">{stat.icon}</span>
                </div>
                <p className="mt-4 break-words text-2xl font-bold text-[#713b27]">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-10 rounded-2xl border border-[#eadfd5] bg-white p-5 sm:p-7">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-[#35251e]">
              Daily Sales Trend
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Daily revenue for the last{" "}
              {range === "7" ? "7" : "30"} days.
            </p>
          </div>

          <div className="flex h-64 items-end gap-1 border-b border-l border-[#eadfd5] px-2 pb-2 sm:gap-2">
            {analytics.chartData.map((day, index) => (
              <div
                key={`${day.label}-${index}`}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                title={`${day.label}: ${formatCurrency(day.revenue)}`}
              >
                <div className="flex h-full w-full items-end justify-center">
                  <div
                    className="w-full max-w-8 rounded-t-md bg-[#b4774c] transition-all hover:bg-[#8b4b32]"
                    style={{
                      height:
                        day.revenue > 0
                          ? `${Math.max(
                              4,
                              (day.revenue / analytics.maxDailyRevenue) *
                                100
                            )}%`
                          : "0%",
                    }}
                  />
                </div>
                {(index % (analytics.chartData.length > 10 ? 5 : 1) === 0 ||
                  index === analytics.chartData.length - 1) && (
                  <span className="whitespace-nowrap text-[10px] text-gray-500">
                    {day.label}
                  </span>
                )}
              </div>
            ))}
          </div>

          <p className="mt-4 text-sm text-gray-500">
            Total revenue in selected period:{" "}
            <strong className="text-[#713b27]">
              {formatCurrency(analytics.revenue)}
            </strong>
          </p>
        </section>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#eadfd5] bg-white p-5 sm:p-7">
            <h2 className="text-xl font-bold text-[#35251e]">
              Best-Selling Products
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Ranked by quantity sold.
            </p>

            {analytics.topProducts.length === 0 ? (
              <p className="mt-6 text-sm text-gray-500">
                No product sales found for this period.
              </p>
            ) : (
              <div className="mt-5 space-y-5">
                {analytics.topProducts.map((product, index) => {
                  const maxQuantity = analytics.topProducts[0].quantity;

                  return (
                    <div key={product.name + index}>
                      <div className="mb-2 flex justify-between gap-3">
                        <span className="text-sm font-semibold text-[#493426]">
                          {index + 1}. {product.name}
                        </span>
                        <span className="whitespace-nowrap text-sm text-[#887565]">
                          {product.quantity} sold
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#f1e9e0]">
                        <div
                          className="h-full rounded-full bg-[#b4774c]"
                          style={{
                            width: `${
                              (product.quantity / maxQuantity) * 100
                            }%`,
                          }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-gray-500">
                        {formatCurrency(product.revenue)} in item sales
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#eadfd5] bg-white p-5 sm:p-7">
            <h2 className="text-xl font-bold text-[#35251e]">
              Order Status Breakdown
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Order counts by current status.
            </p>

            {analytics.statusData.length === 0 ? (
              <p className="mt-6 text-sm text-gray-500">
                No orders found for this period.
              </p>
            ) : (
              <div className="mt-5 space-y-5">
                {analytics.statusData.map(([status, count]) => (
                  <div key={status}>
                    <div className="mb-2 flex justify-between">
                      <span className="text-sm font-semibold capitalize text-[#493426]">
                        {status.replaceAll("_", " ")}
                      </span>
                      <span className="text-sm text-[#887565]">
                        {count} orders
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#f1e9e0]">
                      <div
                        className="h-full rounded-full bg-[#b4774c]"
                        style={{
                          width: `${
                            (count / Math.max(analytics.totalOrders, 1)) *
                            100
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="mt-6 rounded-2xl border border-[#eadfd5] bg-white p-5 sm:p-7">
          <h2 className="text-xl font-bold text-[#35251e]">
            Best-Selling Categories
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Categories ranked by units sold.
          </p>

          {analytics.topCategories.length === 0 ? (
            <p className="mt-5 text-sm text-gray-500">
              No category sales found for this period.
            </p>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {analytics.topCategories.map(([category, quantity]) => (
                <div
                  key={category}
                  className="rounded-xl bg-[#faf7f2] p-4"
                >
                  <p className="font-semibold text-[#493426]">{category}</p>
                  <p className="mt-2 text-2xl font-bold text-[#8b4b32]">
                    {quantity}
                  </p>
                  <p className="text-xs text-gray-500">Units sold</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mt-6 rounded-2xl border border-[#eadfd5] bg-white p-5 sm:p-7">
          <h2 className="text-xl font-bold text-[#35251e]">
            Inventory Health
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-[#faf7f2] p-4">
              <p className="text-sm text-gray-500">Total Products</p>
              <p className="mt-2 text-2xl font-bold text-[#493426]">
                {analytics.totalProducts}
              </p>
            </div>
            <div className="rounded-xl bg-[#faf7f2] p-4">
              <p className="text-sm text-gray-500">Low Stock (1–5)</p>
              <p className="mt-2 text-2xl font-bold text-amber-700">
                {analytics.lowStockProducts}
              </p>
            </div>
            <div className="rounded-xl bg-[#faf7f2] p-4">
              <p className="text-sm text-gray-500">Out of Stock</p>
              <p className="mt-2 text-2xl font-bold text-red-700">
                {analytics.outOfStockProducts}
              </p>
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-[#eadfd5] bg-white p-5 sm:p-7">
          <h2 className="text-xl font-bold text-[#35251e]">
            Recent Orders
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Latest orders across the marketplace.
          </p>

          {orders.length === 0 ? (
            <p className="mt-5 text-sm text-gray-500">
              No orders have been placed yet.
            </p>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#eadfd5] text-gray-500">
                    <th className="pb-3 pr-4">Order ID</th>
                    <th className="pb-3 pr-4">Date</th>
                    <th className="pb-3 pr-4">Amount</th>
                    <th className="pb-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.slice(0, 8).map((order) => (
                    <tr
                      key={order.id}
                      className="border-b border-[#f1e9e0] last:border-0"
                    >
                      <td className="py-4 pr-4 font-medium text-[#493426]">
                        {order.id.slice(0, 8)}...
                      </td>
                      <td className="py-4 pr-4 text-gray-600">
                        {formatDate(order.created_at)}
                      </td>
                      <td className="py-4 pr-4 font-semibold text-[#713b27]">
                        {formatCurrency(Number(order.total))}
                      </td>
                      <td className="py-4">
                        <span className="rounded-full bg-[#f5eee7] px-3 py-1 text-xs font-semibold capitalize text-[#8b4b32]">
                          {order.status?.replaceAll("_", " ") || "Unknown"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="mt-12 border-t border-[#eadfd5] pt-6 text-center text-sm text-gray-500">
          HASTKALA Analytics · Marketplace performance overview
        </footer>
      </div>
    </main>
  );
}
