
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";

type OrderItem = {
  id: string;
  product_name: string;
  product_image_url: string | null;
  unit_price: number;
  quantity: number;
  fulfillment_status: string;
};

type Order = {
  id: string;
  created_at: string;
  full_name: string;
  phone: string;
  address: string;
  landmark: string | null;
  city: string;
  state: string;
  pincode: string;
  total: number;
  status: string;
  order_items: OrderItem[];
};

type StatusFilter =
  | "all"
  | "pending"
  | "confirmed"
  | "shipped"
  | "delivered"
  | "cancelled";

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const supabase = createClient();

  const loadOrders = useCallback(async () => {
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
      .maybeSingle();

    if (roleError || roleData?.role !== "admin") {
      setAuthorized(false);
      setError("Administrator permission is required.");
      setLoading(false);
      return;
    }

    setAuthorized(true);

    const { data, error: ordersError } = await supabase
      .from("orders")
      .select(`
        id,
        created_at,
        full_name,
        phone,
        address,
        landmark,
        city,
        state,
        pincode,
        total,
        status,
        order_items (
          id,
          product_name,
          product_image_url,
          unit_price,
          quantity,
          fulfillment_status
        )
      `)
      .order("created_at", { ascending: false });

    if (ordersError) {
      console.error("Admin orders error:", ordersError);
      setError(ordersError.message || "Unable to load orders.");
      setOrders([]);
    } else {
      setOrders((data || []) as Order[]);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const matchesStatus =
        statusFilter === "all" ||
        order.status?.toLowerCase() === statusFilter;

      const searchText = search.trim().toLowerCase();

      const matchesSearch =
        !searchText ||
        order.full_name?.toLowerCase().includes(searchText) ||
        order.phone?.toLowerCase().includes(searchText) ||
        order.id?.toLowerCase().includes(searchText) ||
        order.city?.toLowerCase().includes(searchText) ||
        order.order_items?.some((item) =>
          item.product_name?.toLowerCase().includes(searchText)
        );

      return matchesStatus && matchesSearch;
    });
  }, [orders, search, statusFilter]);

  const totalProducts = orders.reduce(
    (sum, order) =>
      sum +
      (order.order_items || []).reduce(
        (itemSum, item) => itemSum + Number(item.quantity || 0),
        0
      ),
    0
  );

  const totalOrderValue = orders.reduce(
    (sum, order) =>
      order.status?.toLowerCase() === "cancelled"
        ? sum
        : sum + Number(order.total || 0),
    0
  );

  const pendingOrders = orders.filter(
    (order) => order.status?.toLowerCase() === "pending"
  ).length;

  function formatCurrency(value: number) {
    return `₹${Number(value || 0).toLocaleString("en-IN")}`;
  }

  function statusStyle(status: string) {
    switch (status?.toLowerCase()) {
      case "delivered":
        return "bg-green-100 text-green-700";
      case "shipped":
        return "bg-blue-100 text-blue-700";
      case "confirmed":
        return "bg-purple-100 text-purple-700";
      case "cancelled":
        return "bg-red-100 text-red-700";
      default:
        return "bg-yellow-100 text-yellow-700";
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f8f5ef] flex items-center justify-center">
        <p className="font-semibold text-[#713b27]">
          Loading marketplace orders...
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
              Administrator · Order Management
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
              Manage Orders
            </h1>
            <p className="text-gray-500 mt-2">
              Monitor customer orders across the HASTKALA marketplace.
            </p>
          </div>

          <button
            onClick={loadOrders}
            className="bg-[#8b4b32] hover:bg-[#713b27] text-white px-5 py-3 rounded-lg font-semibold"
          >
            Refresh Orders
          </button>
        </div>

        {error && (
          <div className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700">
            {error}
          </div>
        )}

        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
          <div className="bg-white rounded-xl p-5 border border-[#eadfd5]">
            <p className="text-sm text-gray-500">Total Orders</p>
            <p className="text-3xl font-bold text-[#713b27] mt-2">
              {orders.length}
            </p>
          </div>

          <div className="bg-white rounded-xl p-5 border border-[#eadfd5]">
            <p className="text-sm text-gray-500">Products Ordered</p>
            <p className="text-3xl font-bold text-[#713b27] mt-2">
              {totalProducts}
            </p>
          </div>

          <div className="bg-white rounded-xl p-5 border border-[#eadfd5]">
            <p className="text-sm text-gray-500">Order Value</p>
            <p className="text-3xl font-bold text-[#713b27] mt-2">
              {formatCurrency(totalOrderValue)}
            </p>
          </div>

          <div className="bg-white rounded-xl p-5 border border-[#eadfd5]">
            <p className="text-sm text-gray-500">Pending Orders</p>
            <p className="text-3xl font-bold text-[#713b27] mt-2">
              {pendingOrders}
            </p>
          </div>
        </section>

        <section className="bg-white rounded-xl border border-[#eadfd5] p-5 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Search Orders
              </label>
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by customer, phone, order ID or product..."
                className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-[#c58a65]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Filter by Order Status
              </label>
              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as StatusFilter)
                }
                className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-[#c58a65]"
              >
                <option value="all">All Orders</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <p className="text-sm text-gray-500 mt-4">
            Showing {filteredOrders.length} of {orders.length} orders
          </p>
        </section>

        {orders.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-[#eadfd5]">
            <div className="text-5xl mb-4">📦</div>
            <h2 className="text-xl font-bold text-[#35251e]">
              No marketplace orders found
            </h2>
            <p className="text-gray-500 mt-2">
              Customer orders will appear here when they place an order.
            </p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-[#eadfd5]">
            <h2 className="text-xl font-bold text-[#35251e]">
              No matching orders
            </h2>
            <p className="text-gray-500 mt-2">
              Try changing your search or status filter.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredOrders.map((order) => {
              const expanded = expandedOrder === order.id;
              const items = order.order_items || [];

              return (
                <section
                  key={order.id}
                  className="bg-white rounded-2xl border border-[#eadfd5] overflow-hidden shadow-sm"
                >
                  <div className="p-5 flex flex-wrap justify-between items-center gap-4 border-b border-[#eadfd5]">
                    <div>
                      <p className="text-sm text-gray-500">Order date</p>
                      <p className="font-semibold text-[#35251e] mt-1">
                        {new Date(order.created_at).toLocaleDateString(
                          "en-IN",
                          {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          }
                        )}
                      </p>
                      <p className="text-xs text-gray-400 mt-2 break-all">
                        Order ID: {order.id}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <div className="text-right">
                        <p className="text-sm text-gray-500">Order total</p>
                        <p className="text-xl font-bold text-[#713b27] mt-1">
                          {formatCurrency(Number(order.total))}
                        </p>
                      </div>

                      <span
                        className={`rounded-full px-4 py-2 text-sm font-semibold capitalize ${statusStyle(
                          order.status
                        )}`}
                      >
                        {order.status}
                      </span>
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
                      <div>
                        <h2 className="font-bold text-lg text-[#35251e]">
                          Customer: {order.full_name}
                        </h2>
                        <p className="text-sm text-gray-500 mt-1">
                          {order.phone}
                        </p>
                      </div>

                      <p className="text-sm text-gray-500">
                        {items.length} product type(s)
                      </p>
                    </div>

                    <div className="space-y-4">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center gap-4 rounded-xl border border-gray-100 p-4"
                        >
                          {item.product_image_url ? (
                            <img
                              src={item.product_image_url}
                              alt={item.product_name}
                              className="h-16 w-16 rounded-lg border object-cover"
                            />
                          ) : (
                            <div className="h-16 w-16 rounded-lg bg-[#f5eee7] flex items-center justify-center text-2xl">
                              🏺
                            </div>
                          )}

                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-gray-900">
                              {item.product_name}
                            </p>
                            <p className="text-sm text-gray-500 mt-1">
                              Quantity: {item.quantity}
                            </p>
                            <p className="text-sm text-gray-700 mt-1">
                              Unit price: {formatCurrency(Number(item.unit_price))}
                            </p>
                          </div>

                          <div className="text-right">
                            <p className="font-semibold text-[#713b27]">
                              {formatCurrency(
                                Number(item.unit_price) * item.quantity
                              )}
                            </p>
                            <span
                              className={`inline-block mt-2 rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyle(
                                item.fulfillment_status
                              )}`}
                            >
                              {item.fulfillment_status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      onClick={() =>
                        setExpandedOrder(expanded ? null : order.id)
                      }
                      className="mt-5 w-full rounded-lg border border-[#eadfd5] px-4 py-3 font-semibold text-[#713b27] hover:bg-[#f8f5ef]"
                    >
                      {expanded
                        ? "Hide Customer Delivery Details"
                        : "View Customer Delivery Details"}
                    </button>

                    {expanded && (
                      <div className="mt-5 rounded-xl bg-[#f8f5ef] p-5">
                        <h3 className="font-bold text-[#35251e] mb-3">
                          Delivery Information
                        </h3>

                        <div className="space-y-2 text-sm text-gray-600">
                          <p className="font-semibold text-gray-900">
                            {order.full_name}
                          </p>
                          <p>Phone: {order.phone}</p>
                          <p>Address: {order.address}</p>

                          {order.landmark && (
                            <p>Landmark: {order.landmark}</p>
                          )}

                          <p>
                            City: {order.city}, {order.state}
                          </p>
                          <p>Pincode: {order.pincode}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
