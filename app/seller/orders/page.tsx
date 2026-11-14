
"use client";

import { useEffect, useState } from "react";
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

export default function SellerOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [updatingItem, setUpdatingItem] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState("");

  async function loadOrders() {
    setLoading(true);
    setError("");

    const supabase = createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setError("Please sign in to access seller orders.");
      setLoading(false);
      return;
    }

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
      console.error("Seller orders error:", ordersError);
      setError(ordersError.message || "Unable to load seller orders.");
    } else {
      const visibleOrders = ((data || []) as Order[]).filter(
        (order) => order.order_items && order.order_items.length > 0
      );

      setOrders(visibleOrders);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadOrders();
  }, []);

  function nextStatus(status: string) {
    switch (status.toLowerCase()) {
      case "pending":
        return "confirmed";
      case "confirmed":
        return "shipped";
      case "shipped":
        return "delivered";
      default:
        return null;
    }
  }

  function statusStyle(status: string) {
    switch (status.toLowerCase()) {
      case "delivered":
        return "bg-green-100 text-green-700";
      case "shipped":
        return "bg-blue-100 text-blue-700";
      case "confirmed":
        return "bg-purple-100 text-purple-700";
      default:
        return "bg-yellow-100 text-yellow-700";
    }
  }

  async function updateStatus(itemId: string, currentStatus: string) {
    const next = nextStatus(currentStatus);

    if (!next) return;

    const confirmed = window.confirm(
      `Are you sure you want to change this product's status to ${next}?`
    );

    if (!confirmed) return;

    setUpdatingItem(itemId);
    setSuccessMessage("");
    setError("");

    const supabase = createClient();

    const { data, error: updateError } = await supabase.rpc(
      "update_seller_order_item_status",
      {
        p_order_item_id: itemId,
        p_new_status: next,
      }
    );

    if (updateError) {
      console.error("Status update error:", updateError);
      setError(updateError.message || "Unable to update order status.");
    } else {
      setOrders((previousOrders) =>
        previousOrders.map((order) => ({
          ...order,
          order_items: order.order_items.map((item) =>
            item.id === itemId
              ? { ...item, fulfillment_status: String(data) }
              : item
          ),
        }))
      );

      setSuccessMessage(`Product status updated to ${next}.`);
    }

    setUpdatingItem(null);
  }

  const totalProducts = orders.reduce(
    (total, order) =>
      total +
      order.order_items.reduce((sum, item) => sum + item.quantity, 0),
    0
  );

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-orange-600">
              HASTKALA Seller Centre
            </p>
            <h1 className="text-3xl font-bold text-gray-900">
              Manage Orders
            </h1>
            <p className="mt-2 text-gray-600">
              Manage the delivery progress of your products.
            </p>
          </div>

          <Link
            href="/"
            className="rounded-lg border border-gray-300 px-5 py-2.5 font-medium text-gray-700 hover:bg-gray-100"
          >
            Back to Store
          </Link>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Your Orders</p>
            <p className="mt-2 text-3xl font-bold text-gray-900">
              {loading ? "..." : orders.length}
            </p>
          </div>

          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Products Sold</p>
            <p className="mt-2 text-3xl font-bold text-gray-900">
              {loading ? "..." : totalProducts}
            </p>
          </div>
        </div>

        {successMessage && (
          <div className="mb-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {successMessage}
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading && (
          <div className="rounded-xl bg-white p-10 text-center shadow-sm">
            Loading your orders...
          </div>
        )}

        {!loading && !error && orders.length === 0 && (
          <div className="rounded-xl bg-white p-10 text-center shadow-sm">
            <div className="mb-4 text-5xl">📦</div>
            <h2 className="text-xl font-bold text-gray-900">
              No customer orders yet
            </h2>
            <p className="mt-2 text-gray-600">
              Orders containing your products will appear here.
            </p>
          </div>
        )}

        {!loading && orders.length > 0 && (
          <div className="space-y-6">
            {orders.map((order) => {
              const expanded = expandedOrder === order.id;

              return (
                <section
                  key={order.id}
                  className="overflow-hidden rounded-xl border bg-white shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b p-5">
                    <div>
                      <p className="text-sm text-gray-500">Order date</p>
                      <p className="font-semibold text-gray-900">
                        {new Date(order.created_at).toLocaleDateString(
                          "en-IN",
                          {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          }
                        )}
                      </p>
                      <p className="mt-1 break-all text-xs text-gray-500">
                        Order ID: {order.id}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-sm text-gray-500">
                        Order status
                      </p>
                      <span
                        className={`mt-2 inline-block rounded-full px-3 py-1 text-sm font-semibold capitalize ${statusStyle(
                          order.status
                        )}`}
                      >
                        {order.status}
                      </span>
                    </div>
                  </div>

                  <div className="p-5">
                    <h2 className="mb-4 font-semibold text-gray-900">
                      Your Products
                    </h2>

                    <div className="space-y-6">
                      {order.order_items.map((item) => {
                        const next = nextStatus(item.fulfillment_status);

                        return (
                          <div
                            key={item.id}
                            className="rounded-xl border border-gray-100 p-4"
                          >
                            <div className="flex flex-wrap items-center gap-4">
                              {item.product_image_url ? (
                                <img
                                  src={item.product_image_url}
                                  alt={item.product_name}
                                  className="h-16 w-16 rounded-lg border object-cover"
                                />
                              ) : (
                                <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-gray-100 text-2xl">
                                  🏺
                                </div>
                              )}

                              <div className="min-w-0 flex-1">
                                <p className="font-semibold text-gray-900">
                                  {item.product_name}
                                </p>
                                <p className="mt-1 text-sm text-gray-500">
                                  Quantity: {item.quantity}
                                </p>
                                <p className="mt-1 text-sm font-medium text-gray-700">
                                  ₹
                                  {(
                                    Number(item.unit_price) * item.quantity
                                  ).toLocaleString("en-IN")}
                                </p>
                              </div>

                              <div className="text-right">
                                <span
                                  className={`inline-block rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyle(
                                    item.fulfillment_status
                                  )}`}
                                >
                                  {item.fulfillment_status}
                                </span>
                              </div>
                            </div>

                            <div className="mt-4 border-t border-gray-100 pt-4">
                              {next ? (
                                <button
                                  onClick={() =>
                                    updateStatus(
                                      item.id,
                                      item.fulfillment_status
                                    )
                                  }
                                  disabled={updatingItem === item.id}
                                  className="w-full rounded-lg bg-orange-600 px-4 py-3 font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                                >
                                  {updatingItem === item.id
                                    ? "Updating..."
                                    : `Mark as ${next}`}
                                </button>
                              ) : (
                                <p className="text-sm font-medium text-green-700">
                                  This product has completed its delivery
                                  progress.
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      onClick={() =>
                        setExpandedOrder(expanded ? null : order.id)
                      }
                      className="mt-5 w-full rounded-lg border px-4 py-3 font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      {expanded
                        ? "Hide Customer Details"
                        : "View Customer Details"}
                    </button>

                    {expanded && (
                      <div className="mt-5 rounded-lg bg-gray-50 p-5">
                        <h3 className="mb-3 font-semibold text-gray-900">
                          Delivery Information
                        </h3>

                        <div className="space-y-1 text-sm leading-6 text-gray-600">
                          <p className="font-semibold text-gray-900">
                            {order.full_name}
                          </p>
                          <p>{order.phone}</p>
                          <p>{order.address}</p>
                          {order.landmark && <p>{order.landmark}</p>}
                          <p>
                            {order.city}, {order.state} - {order.pincode}
                          </p>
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
