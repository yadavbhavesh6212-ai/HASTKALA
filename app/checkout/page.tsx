
"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";

type CartProduct = {
  id: string;
  name: string;
  price: number | string;
  priceValue?: number;
  image?: string;
  image_url?: string | null;
};

type CartItem = {
  product: CartProduct;
  quantity: number;
};

type DeliveryDetails = {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
};

function getPrice(product: CartProduct) {
  if (typeof product.priceValue === "number") {
    return product.priceValue;
  }

  const parsed = Number(String(product.price).replace(/[₹,\s]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatPrice(amount: number) {
  return `₹${amount.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

export default function CheckoutPage() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [orderId, setOrderId] = useState("");

  const [details, setDetails] = useState<DeliveryDetails>({
    fullName: "",
    phone: "",
    email: "",
    address: "",
    landmark: "",
    city: "",
    state: "",
    pincode: "",
  });

  useEffect(() => {
    try {
      const savedCart = localStorage.getItem("hastkala-cart");

      if (savedCart) {
        const parsed = JSON.parse(savedCart);

        if (Array.isArray(parsed)) {
          setCart(
            parsed.filter(
              (item) =>
                item?.product?.id &&
                item?.product?.name &&
                Number.isInteger(Number(item.quantity)) &&
                Number(item.quantity) > 0
            )
          );
        }
      }
    } catch (error) {
      console.error("Unable to load cart:", error);
    }

    setLoaded(true);
  }, []);

  const subtotal = useMemo(
    () =>
      cart.reduce(
        (total, item) =>
          total + getPrice(item.product) * item.quantity,
        0
      ),
    [cart]
  );

  const total = subtotal;

  function updateDetails(
    field: keyof DeliveryDetails,
    value: string
  ) {
    setDetails((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setNeedsSignIn(false);

    if (cart.length === 0) {
      setMessage("Your shopping bag is empty.");
      return;
    }

    if (!/^[6-9]\d{9}$/.test(details.phone)) {
      setMessage("Please enter a valid 10-digit Indian mobile number.");
      return;
    }

    if (!/^\d{6}$/.test(details.pincode)) {
      setMessage("Please enter a valid 6-digit PIN code.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...details,
          items: cart.map((item) => ({
            product_id: item.product.id,
            quantity: item.quantity,
          })),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        if (response.status === 401) {
          setNeedsSignIn(true);
        }

        throw new Error(result.error || "Unable to place your order.");
      }

      if (!result.orderId) {
        throw new Error("The order was not confirmed. Please contact support.");
      }

      localStorage.removeItem("hastkala-cart");
      setCart([]);
      setOrderId(result.orderId);
      setMessage("");
    } catch (error) {
      console.error("Checkout error:", error);

      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!loaded) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#fbf9f5]">
        Loading checkout...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fbf9f5] text-[#29251f]">
      <header className="border-b border-[#e9e1d6] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5">
          <Link
            href="/"
            className="text-2xl font-black tracking-[0.15em] text-[#a34f32]"
          >
            HASTKALA.
          </Link>

          <span className="text-sm font-medium text-[#81776b]">
            Secure Checkout
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-10">
        {orderId ? (
          <section className="mx-auto max-w-xl rounded-3xl border border-[#e9e1d6] bg-white p-8 text-center md:p-12">
            <div className="text-6xl">🎉</div>

            <h1 className="mt-6 text-3xl font-bold">
              Order placed successfully!
            </h1>

            <p className="mt-4 text-[#6c6257]">
              Thank you for supporting Indian artisans. Your order has been
              saved in HASTKALA.
            </p>

            <div className="mt-7 rounded-xl bg-[#f5efe7] p-4">
              <p className="text-xs text-[#81776b]">Your Order ID</p>
              <p className="mt-2 break-all text-sm font-bold">
                {orderId}
              </p>
            </div>

            <Link
              href="/"
              className="mt-8 inline-block rounded-full bg-[#a34f32] px-8 py-4 text-sm font-semibold text-white"
            >
              Continue Shopping
            </Link>
          </section>
        ) : (
          <>
            <div className="mb-8">
              <h1 className="text-3xl font-bold md:text-4xl">
                Checkout
              </h1>
              <p className="mt-2 text-sm text-[#81776b]">
                Enter your delivery details to place your order.
              </p>
            </div>

            {cart.length === 0 ? (
              <div className="rounded-3xl border border-[#e9e1d6] bg-white p-10 text-center">
                <div className="text-5xl">🛍️</div>
                <h2 className="mt-5 text-2xl font-bold">
                  Your shopping bag is empty
                </h2>
                <p className="mt-3 text-sm text-[#81776b]">
                  Add some handmade products before checkout.
                </p>

                <Link
                  href="/"
                  className="mt-6 inline-block rounded-full bg-[#a34f32] px-7 py-3 text-sm font-semibold text-white"
                >
                  Explore Products
                </Link>
              </div>
            ) : (
              <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
                <section className="rounded-3xl border border-[#e9e1d6] bg-white p-6 md:p-8">
                  <h2 className="text-xl font-bold">
                    1. Delivery Information
                  </h2>

                  <form onSubmit={handleSubmit} className="mt-7 space-y-5">
                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Full Name *
                      </label>
                      <input
                        required
                        maxLength={120}
                        value={details.fullName}
                        onChange={(e) =>
                          updateDetails("fullName", e.target.value)
                        }
                        placeholder="Enter your full name"
                        className="w-full rounded-xl border border-[#ded5c9] px-4 py-3 outline-none focus:border-[#a34f32]"
                      />
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-semibold">
                          Mobile Number *
                        </label>
                        <input
                          required
                          type="tel"
                          maxLength={10}
                          value={details.phone}
                          onChange={(e) =>
                            updateDetails(
                              "phone",
                              e.target.value.replace(/\D/g, "").slice(0, 10)
                            )
                          }
                          placeholder="10-digit mobile number"
                          className="w-full rounded-xl border border-[#ded5c9] px-4 py-3 outline-none focus:border-[#a34f32]"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-semibold">
                          Email Address
                        </label>
                        <input
                          type="email"
                          maxLength={254}
                          value={details.email}
                          onChange={(e) =>
                            updateDetails("email", e.target.value)
                          }
                          placeholder="Enter email address"
                          className="w-full rounded-xl border border-[#ded5c9] px-4 py-3 outline-none focus:border-[#a34f32]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Complete Address *
                      </label>
                      <textarea
                        required
                        maxLength={500}
                        rows={3}
                        value={details.address}
                        onChange={(e) =>
                          updateDetails("address", e.target.value)
                        }
                        placeholder="House number, street, area..."
                        className="w-full resize-none rounded-xl border border-[#ded5c9] px-4 py-3 outline-none focus:border-[#a34f32]"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Landmark
                      </label>
                      <input
                        maxLength={200}
                        value={details.landmark}
                        onChange={(e) =>
                          updateDetails("landmark", e.target.value)
                        }
                        placeholder="Nearby landmark (optional)"
                        className="w-full rounded-xl border border-[#ded5c9] px-4 py-3 outline-none focus:border-[#a34f32]"
                      />
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-semibold">
                          City *
                        </label>
                        <input
                          required
                          maxLength={100}
                          value={details.city}
                          onChange={(e) =>
                            updateDetails("city", e.target.value)
                          }
                          placeholder="Your city"
                          className="w-full rounded-xl border border-[#ded5c9] px-4 py-3 outline-none focus:border-[#a34f32]"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-semibold">
                          State *
                        </label>
                        <input
                          required
                          maxLength={100}
                          value={details.state}
                          onChange={(e) =>
                            updateDetails("state", e.target.value)
                          }
                          placeholder="Your state"
                          className="w-full rounded-xl border border-[#ded5c9] px-4 py-3 outline-none focus:border-[#a34f32]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        PIN Code *
                      </label>
                      <input
                        required
                        inputMode="numeric"
                        maxLength={6}
                        value={details.pincode}
                        onChange={(e) =>
                          updateDetails(
                            "pincode",
                            e.target.value.replace(/\D/g, "").slice(0, 6)
                          )
                        }
                        placeholder="6-digit PIN code"
                        className="w-full rounded-xl border border-[#ded5c9] px-4 py-3 outline-none focus:border-[#a34f32]"
                      />
                    </div>

                    {message && (
                      <div
                        aria-live="polite"
                        className="rounded-xl bg-[#f4eee5] p-4 text-sm text-[#76503b]"
                      >
                        {message}

                        {needsSignIn && (
                          <Link
                            href="/auth"
                            className="ml-2 font-bold underline"
                          >
                            Sign in
                          </Link>
                        )}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-full bg-[#a34f32] px-7 py-4 text-sm font-semibold text-white transition hover:bg-[#87412b] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {submitting ? "Placing Order..." : "Place Order"}
                    </button>
                  </form>
                </section>

                <aside className="h-fit rounded-3xl border border-[#e9e1d6] bg-white p-6 md:p-8">
                  <h2 className="text-xl font-bold">
                    2. Order Summary
                  </h2>

                  <div className="mt-6 space-y-5">
                    {cart.map((item) => {
                      const image =
                        item.product.image || item.product.image_url;

                      return (
                        <div
                          key={item.product.id}
                          className="flex gap-4 border-b border-[#eee7dd] pb-5"
                        >
                          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#f1e8dc]">
                            {image ? (
                              <img
                                src={image}
                                alt={item.product.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="text-3xl">🎁</span>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <h3 className="font-semibold">
                              {item.product.name}
                            </h3>
                            <p className="mt-1 text-sm text-[#81776b]">
                              Quantity: {item.quantity}
                            </p>
                            <p className="mt-2 font-bold text-[#a34f32]">
                              {formatPrice(
                                getPrice(item.product) * item.quantity
                              )}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-6 space-y-4 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[#81776b]">Subtotal</span>
                      <span className="font-semibold">
                        {formatPrice(subtotal)}
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-[#81776b]">Delivery</span>
                      <span className="font-semibold text-green-700">
                        Free
                      </span>
                    </div>

                    <div className="border-t border-[#e9e1d6] pt-5">
                      <div className="flex justify-between text-lg font-bold">
                        <span>Total</span>
                        <span className="text-[#a34f32]">
                          {formatPrice(total)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <Link
                    href="/"
                    className="mt-7 block text-center text-sm font-semibold text-[#a34f32] hover:underline"
                  >
                    ← Continue Shopping
                  </Link>

                  <p className="mt-6 text-center text-xs leading-6 text-[#81776b]">
                    Supporting Indian artisans, one handmade creation at a time.
                  </p>
                </aside>
              </div>
            )}
          </>
        )}
      </div>

      <footer className="border-t border-[#e9e1d6] bg-white px-5 py-7 text-center text-xs text-[#81776b]">
        © {new Date().getFullYear()} HASTKALA · Celebrating Indian Artisans.
      </footer>
    </main>
  );
}
