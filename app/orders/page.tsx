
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
  subtotal: number;
  delivery_charge: number;
  total: number;
  status: string;
  order_items: OrderItem[];
};

const trackingSteps = [
  { status: "pending", label: "Order placed", icon: "📝" },
  { status: "confirmed", label: "Confirmed", icon: "✓" },
  { status: "shipped", label: "Shipped", icon: "🚚" },
  { status: "delivered", label: "Delivered", icon: "📦" },
];

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);

  useEffect(() => {
    async function loadOrders() {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("Please sign in to view your orders.");
        setLoading(false);
        return;
      }

      const { data, error: ordersError } = await supabase
        .from("orders")
        .select(`
          *,
          order_items (*)
        `)
        .eq("buyer_id", user.id)
        .order("created_at", { ascending: false });

      if (ordersError) {
        console.error("Orders loading error:", ordersError);
        setError("Unable to load your orders. Please try again.");
      } else {
        setOrders((data || []) as Order[]);
      }

      setLoading(false);
    }

    loadOrders();
  }, []);

  function getStatusColor(status: string) {
    switch (status.toLowerCase()) {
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

  function getProgress(status: string) {
    const index = trackingSteps.findIndex(
      (step) => step.status === status.toLowerCase()
    );

    return index === -1 ? 0 : index;
  }

  function renderTracking(status: string) {
    const normalizedStatus = (status || "pending").toLowerCase();

    if (normalizedStatus === "cancelled") {
      return (
        <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="font-semibold text-red-700">
            Order cancelled
          </p>
          <p className="mt-1 text-sm text-red-600">
            This order has been cancelled.
          </p>
        </div>
      );
    }

    const progress = getProgress(normalizedStatus);

    return (
      <div className="mt-5 rounded-xl bg-gray-50 p-4 sm:p-5">
        <h4 className="mb-5 font-semibold text-gray-900">
          Delivery Progress
        </h4>

        <div className="relative">
          <div className="absolute left-[10%] right-[10%] top-4 h-1 rounded-full bg-gray-200">
            <div
              className="h-1 rounded-full bg-green-500 transition-all duration-500"
              style={{ width: `${(progress / 3) * 100}%` }}
            />
          </div>

          <div className="relative grid grid-cols-4 gap-1">
            {trackingSteps.map((step, index) => {
              const completed = index <= progress;
              const isCurrent = index === progress;

              return (
                <div
                  key={step.status}
                  className="flex flex-col items-center text-center"
                >
                  <div
                    className={`z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-bold ${
                      completed
                        ? "border-green-500 bg-green-500 text-white"
                        : "border-gray-300 bg-white text-gray-400"
                    }`}
                  >
                    {completed
                      ? index === 0
                        ? "✓"
                        : step.icon
                      : index + 1}
                  </div>

                  <p
                    className={`mt-2 text-xs font-medium sm:text-sm ${
                      completed
                        ? "text-green-700"
                        : "text-gray-400"
                    }`}
                  >
                    {step.label}
                  </p>

                  {isCurrent && (
                    <span className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-orange-600">
                      Current
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <p className="mt-5 text-center text-sm text-gray-600">
          {normalizedStatus === "delivered"
            ? "Your product has been delivered. Enjoy your purchase!"
            : normalizedStatus === "shipped"
            ? "Your product is on its way!"
            : normalizedStatus === "confirmed"
            ? "The seller has confirmed your order."
            : "Your order has been placed. Waiting for seller confirmation."}
        </p>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              My Orders
            </h1>
            <p className="mt-2 text-gray-600">
              View and track your HASTKALA purchases.
            </p>
          </div>

          <Link
            href="/"
            className="rounded-lg border border-gray-300 px-5 py-2.5 font-medium text-gray-700 hover:bg-gray-100"
          >
            Continue Shopping
          </Link>
        </div>

        {loading && (
          <div className="rounded-xl bg-white p-10 text-center shadow-sm">
            <p className="text-gray-600">Loading your orders...</p>
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl bg-white p-8 text-center shadow-sm">
            <p className="mb-5 text-red-600">{error}</p>
            <Link
              href="/auth"
              className="rounded-lg bg-orange-600 px-6 py-3 font-semibold text-white hover:bg-orange-700"
            >
              Sign In
            </Link>
          </div>
        )}

        {!loading && !error && orders.length === 0 && (
          <div className="rounded-xl bg-white p-10 text-center shadow-sm">
            <div className="mb-4 text-5xl">📦</div>
            <h2 className="text-xl font-bold text-gray-900">
              No orders yet
            </h2>
            <p className="mt-2 text-gray-600">
              Your purchases will appear here.
            </p>
            <Link
              href="/"
              className="mt-6 inline-block rounded-lg bg-orange-600 px-6 py-3 font-semibold text-white hover:bg-orange-700"
            >
              Explore Products
            </Link>
          </div>
        )}

        {!loading && !error && orders.length > 0 && (
          <div className="space-y-6">
            {orders.map((order) => {
              const isExpanded = expandedOrder === order.id;

              return (
                <section
                  key={order.id}
                  className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 p-5">
                    <div>
                      <p className="text-sm text-gray-500">
                        Order placed
                      </p>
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
                        Order total
                      </p>
                      <p className="text-xl font-bold text-gray-900">
                        ₹{Number(order.total).toLocaleString("en-IN")}
                      </p>
                      <span
                        className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusColor(
                          order.status
                        )}`}
                      >
                        {order.status}
                      </span>
                    </div>
                  </div>

                  <div className="p-5">
                    <h3 className="mb-3 font-semibold text-gray-900">
                      Items in this order
                    </h3>

                    <div className="space-y-6">
                      {order.order_items?.map((item) => {
                        const itemStatus = item.fulfillment_status || "pending";

                        return (
                          <div
                            key={item.id}
                            className="border-b border-gray-100 pb-5 last:border-0 last:pb-0"
                          >
                            <div className="flex items-center gap-4">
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
                                <p className="font-medium text-gray-900">
                                  {item.product_name}
                                </p>
                                <p className="mt-1 text-sm text-gray-500">
                                  Quantity: {item.quantity}
                                </p>
                              </div>

                              <div className="text-right">
                                <p className="font-semibold text-gray-900">
                                  ₹
                                  {(
                                    Number(item.unit_price) * item.quantity
                                  ).toLocaleString("en-IN")}
                                </p>
                                <span
                                  className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusColor(
                                    itemStatus
                                  )}`}
                                >
                                  {itemStatus}
                                </span>
                              </div>
                            </div>

                            {renderTracking(itemStatus)}
                          </div>
                        );
                      })}
                    </div>

                    <button
                      onClick={() =>
                        setExpandedOrder(
                          isExpanded ? null : order.id
                        )
                      }
                      className="mt-5 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      {isExpanded
                        ? "Hide Order Details"
                        : "View Order Details"}
                    </button>

                    {isExpanded && (
                      <div className="mt-5 space-y-5 border-t border-gray-100 pt-5">
                        <div>
                          <h3 className="mb-2 font-semibold text-gray-900">
                            Delivery Address
                          </h3>
                          <p className="text-sm leading-6 text-gray-600">
                            {order.full_name}
                            <br />
                            {order.phone}
                            <br />
                            {order.address}
                            {order.landmark && (
                              <>
                                <br />
                                {order.landmark}
                              </>
                            )}
                            <br />
                            {order.city}, {order.state} - {order.pincode}
                          </p>
                        </div>

                        <div>
                          <h3 className="mb-2 font-semibold text-gray-900">
                            Payment and Order Summary
                          </h3>
                          <div className="space-y-2 text-sm text-gray-600">
                            <div className="flex justify-between">
                              <span>Subtotal</span>
                              <span>
                                ₹{Number(order.subtotal).toLocaleString("en-IN")}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Delivery</span>
                              <span>
                                ₹{Number(order.delivery_charge).toLocaleString("en-IN")}
                              </span>
                            </div>
                            <div className="flex justify-between border-t pt-2 font-bold text-gray-900">
                              <span>Total</span>
                              <span>
                                ₹{Number(order.total).toLocaleString("en-IN")}
                              </span>
                            </div>
                          </div>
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
