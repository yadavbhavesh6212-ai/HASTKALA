
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";

type Product = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  price: number;
  image_url: string | null;
  artisan_name: string | null;
  artisan_location: string | null;
  stock: number;
  is_active: boolean;
  created_at: string;
};

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [authorized, setAuthorized] = useState(false);

  const supabase = createClient();

  const loadProducts = useCallback(async () => {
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
      setError("You do not have administrator permission.");
      setLoading(false);
      return;
    }

    setAuthorized(true);

    const { data, error: productsError } = await supabase
      .from("products")
      .select(
        "id, name, description, category, price, image_url, artisan_name, artisan_location, stock, is_active, created_at"
      )
      .order("created_at", { ascending: false });

    if (productsError) {
      setError(productsError.message);
      setLoading(false);
      return;
    }

    setProducts((data || []) as Product[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  async function toggleProduct(product: Product) {
    const action = product.is_active ? "deactivate" : "activate";

    if (
      !window.confirm(
        `Are you sure you want to ${action} "${product.name}"?`
      )
    ) {
      return;
    }

    setWorkingId(product.id);
    setMessage("");
    setError("");

    const { error: updateError } = await supabase
      .from("products")
      .update({ is_active: !product.is_active })
      .eq("id", product.id);

    if (updateError) {
      setError(updateError.message);
    } else {
      setMessage(
        `${product.name} has been ${action}d successfully.`
      );
      await loadProducts();
    }

    setWorkingId(null);
  }

  async function deleteProduct(product: Product) {
    if (
      !window.confirm(
        `Permanently delete "${product.name}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    setWorkingId(product.id);
    setMessage("");
    setError("");

    const { error: deleteError } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id);

    if (deleteError) {
      setError(
        "Could not delete this product. It may be linked to existing orders. You can deactivate it instead. " +
          deleteError.message
      );
    } else {
      setMessage(`${product.name} was deleted successfully.`);
      await loadProducts();
    }

    setWorkingId(null);
  }

  const formatCurrency = (price: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(Number(price || 0));

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f8f5ef] flex items-center justify-center">
        <p className="text-[#713b27] font-semibold">
          Loading marketplace products...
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
            {error || "Administrator access is required."}
          </p>
          <Link href="/" className="text-[#8b4b32] underline mt-5 inline-block">
            Return to store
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
              Administrator · Product Management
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
              Manage Products
            </h1>
            <p className="text-gray-500 mt-2">
              Review and manage all products listed on HASTKALA.
            </p>
          </div>

          <button
            onClick={loadProducts}
            className="bg-[#8b4b32] hover:bg-[#713b27] text-white px-5 py-3 rounded-lg font-semibold"
          >
            Refresh Products
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="bg-white rounded-xl p-5 border border-[#eadfd5]">
            <p className="text-sm text-gray-500">Total Products</p>
            <p className="text-3xl font-bold text-[#713b27] mt-2">
              {products.length}
            </p>
          </div>

          <div className="bg-white rounded-xl p-5 border border-[#eadfd5]">
            <p className="text-sm text-gray-500">Active Listings</p>
            <p className="text-3xl font-bold text-green-700 mt-2">
              {products.filter((p) => p.is_active).length}
            </p>
          </div>

          <div className="bg-white rounded-xl p-5 border border-[#eadfd5]">
            <p className="text-sm text-gray-500">Inactive Listings</p>
            <p className="text-3xl font-bold text-gray-600 mt-2">
              {products.filter((p) => !p.is_active).length}
            </p>
          </div>
        </div>

        {message && (
          <div className="mb-5 p-4 rounded-xl bg-green-50 border border-green-200 text-green-800">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700">
            {error}
          </div>
        )}

        {products.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-[#eadfd5]">
            <p className="text-gray-600">No products found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {products.map((product) => (
              <div
                key={product.id}
                className="bg-white rounded-2xl overflow-hidden border border-[#eadfd5] shadow-sm"
              >
                <div className="h-52 bg-[#f5eee7] flex items-center justify-center">
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-5xl">🏺</span>
                  )}
                </div>

                <div className="p-5">
                  <div className="flex justify-between items-start gap-3">
                    <h2 className="text-lg font-bold text-[#35251e]">
                      {product.name}
                    </h2>

                    <span
                      className={`text-xs px-3 py-1 rounded-full font-semibold whitespace-nowrap ${
                        product.is_active
                          ? "bg-green-100 text-green-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {product.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <p className="text-sm text-gray-500 mt-2">
                    {product.category || "Uncategorized"}
                  </p>

                  <p className="text-2xl font-bold text-[#8b4b32] mt-4">
                    {formatCurrency(product.price)}
                  </p>

                  <div className="mt-4 space-y-2 text-sm text-gray-600">
                    <p>
                      <strong>Artisan:</strong>{" "}
                      {product.artisan_name || "Not specified"}
                    </p>
                    <p>
                      <strong>Location:</strong>{" "}
                      {product.artisan_location || "Not specified"}
                    </p>
                    <p>
                      <strong>Stock:</strong> {product.stock}
                    </p>
                    <p className="text-xs text-gray-400 break-all">
                      Product ID: {product.id}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mt-6">
                    <button
                      onClick={() => toggleProduct(product)}
                      disabled={workingId === product.id}
                      className={`rounded-lg py-3 px-2 text-sm font-semibold text-white disabled:opacity-50 ${
                        product.is_active
                          ? "bg-orange-600 hover:bg-orange-700"
                          : "bg-green-700 hover:bg-green-800"
                      }`}
                    >
                      {workingId === product.id
                        ? "Please wait..."
                        : product.is_active
                          ? "Deactivate"
                          : "Activate"}
                    </button>

                    <button
                      onClick={() => deleteProduct(product)}
                      disabled={workingId === product.id}
                      className="rounded-lg py-3 px-2 text-sm font-semibold bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
