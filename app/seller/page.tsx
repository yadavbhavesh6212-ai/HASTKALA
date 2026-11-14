
"use client";

import {
  ChangeEvent,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";

type Product = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  price: number;
  image_url: string | null;
  artisan_name: string | null;
  artisan_location: string | null;
  stock: number;
  is_active: boolean;
  created_at: string;
  seller_id: string | null;
};

type SellerOrderItem = {
  id: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  fulfillment_status: string;
};

type SellerOrder = {
  id: string;
  created_at: string;
  status: string;
  order_items: SellerOrderItem[];
};

type ProductForm = {
  name: string;
  description: string;
  category: string;
  price: string;
  artisan_name: string;
  artisan_location: string;
  stock: string;
  is_active: boolean;
};

const emptyForm: ProductForm = {
  name: "",
  description: "",
  category: "",
  price: "",
  artisan_name: "",
  artisan_location: "",
  stock: "1",
  is_active: true,
};

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const BUCKET_NAME = "product-images";
const LOW_STOCK_THRESHOLD = 5;

export default function SellerPage() {
  const supabase = useMemo(() => createClient(), []);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [sellerOrders, setSellerOrders] = useState<SellerOrder[]>([]);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [existingImageUrl, setExistingImageUrl] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingStockId, setSavingStockId] = useState<string | null>(null);
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [pageError, setPageError] = useState("");
  const [message, setMessage] = useState("");

  const loadDashboardData = useCallback(async (sellerId: string) => {
    const [productsResult, ordersResult] = await Promise.all([
      supabase
        .from("products")
        .select("*")
        .eq("seller_id", sellerId)
        .order("created_at", { ascending: false }),

      supabase
        .from("orders")
        .select(`
          id,
          created_at,
          status,
          order_items (
            id,
            product_name,
            unit_price,
            quantity,
            fulfillment_status
          )
        `)
        .order("created_at", { ascending: false }),
    ]);

    if (productsResult.error) throw productsResult.error;
    if (ordersResult.error) throw ordersResult.error;

    const loadedProducts = (productsResult.data ?? []) as Product[];

    setProducts(loadedProducts);

    setStockDrafts(
      Object.fromEntries(
        loadedProducts.map((product) => [
          product.id,
          String(product.stock),
        ])
      )
    );

    const visibleOrders = ((ordersResult.data ?? []) as SellerOrder[]).filter(
      (order) => order.order_items && order.order_items.length > 0
    );

    setSellerOrders(visibleOrders);
  }, [supabase]);

  useEffect(() => {
    let active = true;

    const initialise = async () => {
      setLoading(true);
      setPageError("");

      const { data, error } = await supabase.auth.getUser();

      if (!active) return;

      if (error || !data.user) {
        setUserId(null);
        setEmail("");
        setProducts([]);
        setSellerOrders([]);
        setLoading(false);
        return;
      }

      setUserId(data.user.id);
      setEmail(data.user.email ?? "");

      try {
        await loadDashboardData(data.user.id);
      } catch (loadError) {
        if (active) {
          setPageError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load your dashboard."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void initialise();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return;

        const nextUser = session?.user;

        setUserId(nextUser?.id ?? null);
        setEmail(nextUser?.email ?? "");

        if (nextUser) {
          void loadDashboardData(nextUser.id).catch((error) => {
            if (active) {
              setPageError(
                error instanceof Error
                  ? error.message
                  : "Could not load your dashboard."
              );
            }
          });
        } else {
          setProducts([]);
          setSellerOrders([]);
          setStockDrafts({});
        }
      }
    );

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [supabase, loadDashboardData]);

  useEffect(() => {
    return () => {
      if (imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const totalStock = products.reduce(
    (total, product) => total + Number(product.stock || 0),
    0
  );

  const activeCount = products.filter(
    (product) => product.is_active
  ).length;

  const lowStockProducts = products.filter(
    (product) =>
      Number(product.stock) > 0 &&
      Number(product.stock) <= LOW_STOCK_THRESHOLD
  );

  const outOfStockProducts = products.filter(
    (product) => Number(product.stock) === 0
  );

  const needsRestocking = products.filter(
    (product) => Number(product.stock) <= LOW_STOCK_THRESHOLD
  );

  const totalOrders = sellerOrders.length;

  const pendingItems = sellerOrders.reduce(
    (total, order) =>
      total +
      order.order_items.filter(
        (item) => item.fulfillment_status?.toLowerCase() === "pending"
      ).length,
    0
  );

  const totalRevenue = sellerOrders.reduce(
    (total, order) =>
      total +
      order.order_items.reduce((sum, item) => {
        if (item.fulfillment_status?.toLowerCase() === "cancelled") {
          return sum;
        }

        return sum + Number(item.unit_price) * Number(item.quantity);
      }, 0),
    0
  );

  const recentOrders = sellerOrders.slice(0, 5);

  const getOrderAmount = (order: SellerOrder) =>
    order.order_items.reduce(
      (total, item) =>
        total + Number(item.unit_price) * Number(item.quantity),
      0
    );

  const resetForm = () => {
    setForm(emptyForm);
    setSelectedImage(null);
    setImagePreview("");
    setExistingImageUrl("");
    setEditingId(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;

    setPageError("");
    setMessage("");

    if (!file) {
      setSelectedImage(null);
      setImagePreview("");
      return;
    }

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setPageError("Please choose a JPG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setPageError("The image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    setSelectedImage(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const uploadProductImage = async (file: File, sellerId: string) => {
    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";

    const safeExtension = ["jpg", "jpeg", "png", "webp"].includes(extension)
      ? extension
      : "jpg";

    const filePath = `${sellerId}/${crypto.randomUUID()}.${safeExtension}`;

    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, file, {
        cacheControl: "3600",
        contentType: file.type,
        upsert: false,
      });

    if (error) throw error;

    const { data: publicUrlData } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(data.path);

    return publicUrlData.publicUrl;
  };

  const saveStock = async (product: Product) => {
    if (!userId) {
      setPageError("Please sign in before managing inventory.");
      return;
    }

    const newStock = Number(stockDrafts[product.id]);

    if (
      stockDrafts[product.id] === undefined ||
      !Number.isInteger(newStock) ||
      newStock < 0
    ) {
      setPageError("Stock must be a whole number of zero or more.");
      return;
    }

    if (newStock === Number(product.stock)) {
      setMessage("Stock quantity is already up to date.");
      setPageError("");
      return;
    }

    setPageError("");
    setMessage("");
    setSavingStockId(product.id);

    try {
      const { error } = await supabase
        .from("products")
        .update({ stock: newStock })
        .eq("id", product.id)
        .eq("seller_id", userId);

      if (error) throw error;

      setProducts((current) =>
        current.map((item) =>
          item.id === product.id
            ? { ...item, stock: newStock }
            : item
        )
      );

      setStockDrafts((current) => ({
        ...current,
        [product.id]: String(newStock),
      }));

      setMessage(`Stock updated for "${product.name}".`);
    } catch (error) {
      setPageError(
        error instanceof Error
          ? error.message
          : "Could not update product stock."
      );
    } finally {
      setSavingStockId(null);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setPageError("");
    setMessage("");

    if (!userId) {
      setPageError("Please sign in before managing products.");
      return;
    }

    const price = Number(form.price);
    const stock = Number(form.stock);

    if (!form.name.trim() || !form.category.trim()) {
      setPageError("Please enter a product name and category.");
      return;
    }

    if (!Number.isFinite(price) || price <= 0) {
      setPageError("Enter a valid price greater than zero.");
      return;
    }

    if (!Number.isInteger(stock) || stock < 0) {
      setPageError("Stock must be a whole number of zero or more.");
      return;
    }

    setSaving(true);

    try {
      let imageUrl = existingImageUrl || null;

      if (selectedImage) {
        imageUrl = await uploadProductImage(selectedImage, userId);
      }

      const productValues = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        category: form.category.trim(),
        price,
        image_url: imageUrl,
        artisan_name: form.artisan_name.trim() || null,
        artisan_location: form.artisan_location.trim() || null,
        stock,
        is_active: form.is_active,
      };

      if (editingId) {
        const { error } = await supabase
          .from("products")
          .update(productValues)
          .eq("id", editingId)
          .eq("seller_id", userId);

        if (error) throw error;

        setMessage("Product updated successfully.");
      } else {
        const { error } = await supabase
          .from("products")
          .insert({ ...productValues, seller_id: userId });

        if (error) throw error;

        setMessage("Product added successfully.");
      }

      await loadDashboardData(userId);
      resetForm();
    } catch (error) {
      setPageError(
        error instanceof Error
          ? error.message
          : "Something went wrong while saving the product."
      );
    } finally {
      setSaving(false);
    }
  };

  const startEditing = (product: Product) => {
    setEditingId(product.id);

    setForm({
      name: product.name,
      description: product.description ?? "",
      category: product.category,
      price: String(product.price),
      artisan_name: product.artisan_name ?? "",
      artisan_location: product.artisan_location ?? "",
      stock: String(product.stock),
      is_active: product.is_active,
    });

    setSelectedImage(null);
    setExistingImageUrl(product.image_url ?? "");
    setImagePreview(product.image_url ?? "");
    setPageError("");
    setMessage("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteProduct = async (product: Product) => {
    if (!userId) return;

    const confirmed = window.confirm(
      `Delete "${product.name}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setPageError("");
    setMessage("");

    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id)
      .eq("seller_id", userId);

    if (error) {
      setPageError(error.message);
      return;
    }

    setProducts((current) =>
      current.filter((item) => item.id !== product.id)
    );

    setStockDrafts((current) => {
      const updated = { ...current };
      delete updated[product.id];
      return updated;
    });

    if (editingId === product.id) resetForm();

    setMessage("Product deleted.");
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setPageError(error.message);
    } else {
      setUserId(null);
      setProducts([]);
      setSellerOrders([]);
      setStockDrafts({});
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-stone-50 px-4 py-16 text-center text-stone-600">
        Loading your seller dashboard...
      </main>
    );
  }

  if (!userId) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-stone-50 px-4">
        <section className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-700">
            HASTKALA
          </p>

          <h1 className="mt-3 text-2xl font-bold text-stone-900">
            Seller dashboard
          </h1>

          <p className="mt-3 text-stone-600">
            Sign in to add and manage your handmade products.
          </p>

          <Link
            href="/auth"
            className="mt-6 inline-flex rounded-xl bg-stone-900 px-6 py-3 font-semibold text-white hover:bg-stone-700"
          >
            Sign in
          </Link>

          <div className="mt-4">
            <Link
              href="/"
              className="text-sm font-medium text-amber-800 hover:underline"
            >
              Back to marketplace
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-stone-50">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-8">
          <div>
            <Link
              href="/"
              className="text-sm font-bold uppercase tracking-[0.2em] text-amber-700"
            >
              HASTKALA
            </Link>

            <h1 className="mt-1 text-2xl font-bold text-stone-900">
              Seller dashboard
            </h1>

            <p className="mt-1 text-sm text-stone-500">{email}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/seller/orders"
              className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800"
            >
              Manage orders
            </Link>

            <Link
              href="/"
              className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
            >
              View marketplace
            </Link>

            <button
              onClick={signOut}
              className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-5">
          <h2 className="text-xl font-bold text-stone-900">
            Business overview
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            An overview of your products, orders and sales.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-stone-200 bg-white p-5">
            <p className="text-sm text-stone-500">Your products</p>
            <p className="mt-2 text-3xl font-bold text-stone-900">
              {products.length}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5">
            <p className="text-sm text-stone-500">Active listings</p>
            <p className="mt-2 text-3xl font-bold text-stone-900">
              {activeCount}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5">
            <p className="text-sm text-stone-500">Total stock</p>
            <p className="mt-2 text-3xl font-bold text-stone-900">
              {totalStock}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5">
            <p className="text-sm text-stone-500">Total orders received</p>
            <p className="mt-2 text-3xl font-bold text-stone-900">
              {totalOrders}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5">
            <p className="text-sm text-stone-500">
              Pending products to fulfil
            </p>
            <p className="mt-2 text-3xl font-bold text-amber-700">
              {pendingItems}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5">
            <p className="text-sm text-stone-500">Total sales revenue</p>
            <p className="mt-2 text-3xl font-bold text-green-700">
              ₹{totalRevenue.toLocaleString("en-IN")}
            </p>
            <p className="mt-1 text-xs text-stone-400">
              Excludes cancelled products
            </p>
          </div>
        </div>

        {pageError && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {pageError}
          </div>
        )}

        {message && (
          <div
            role="status"
            className="mt-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
          >
            {message}
          </div>
        )}

        <section className="mt-8 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-stone-900">
              Inventory management
            </h2>
            <p className="mt-1 text-sm text-stone-500">
              Monitor stock levels and update quantities without editing the
              entire product listing.
            </p>
          </div>

          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
              <p className="text-sm text-stone-500">Products in stock</p>
              <p className="mt-2 text-2xl font-bold text-stone-900">
                {products.filter((product) => Number(product.stock) > LOW_STOCK_THRESHOLD).length}
              </p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm text-amber-800">Low stock</p>
              <p className="mt-2 text-2xl font-bold text-amber-800">
                {lowStockProducts.length}
              </p>
              <p className="mt-1 text-xs text-amber-700">
                1–{LOW_STOCK_THRESHOLD} items remaining
              </p>
            </div>

            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm text-red-800">Out of stock</p>
              <p className="mt-2 text-2xl font-bold text-red-800">
                {outOfStockProducts.length}
              </p>
              <p className="mt-1 text-xs text-red-700">
                Products with zero available quantity
              </p>
            </div>
          </div>

          <div className="mb-5">
            <h3 className="font-bold text-stone-900">
              Products needing restocking
            </h3>
            <p className="mt-1 text-sm text-stone-500">
              These products have five or fewer units available.
            </p>
          </div>

          {needsRestocking.length === 0 ? (
            <div className="rounded-xl border border-green-200 bg-green-50 p-5 text-sm text-green-800">
              All your products have healthy stock levels. No restocking is
              currently needed.
            </div>
          ) : (
            <div className="space-y-3">
              {needsRestocking.map((product) => (
                <div
                  key={product.id}
                  className="flex flex-col gap-3 rounded-xl border border-stone-200 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-stone-900">
                      {product.name}
                    </p>
                    <p className="mt-1 text-sm text-stone-500">
                      {product.category}
                    </p>
                    {Number(product.stock) === 0 ? (
                      <span className="mt-2 inline-flex rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-800">
                        Out of stock
                      </span>
                    ) : (
                      <span className="mt-2 inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                        Low stock · {product.stock} left
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => startEditing(product)}
                    className="rounded-lg border border-amber-700 px-4 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-50"
                  >
                    Edit product
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-8">
            <h3 className="mb-4 font-bold text-stone-900">
              Quick stock updates
            </h3>

            {products.length === 0 ? (
              <p className="rounded-xl bg-stone-50 p-5 text-sm text-stone-500">
                Add a product to start managing inventory.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-stone-200">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="bg-stone-50 text-stone-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Product</th>
                      <th className="px-4 py-3 font-semibold">Current stock</th>
                      <th className="px-4 py-3 font-semibold">New quantity</th>
                      <th className="px-4 py-3 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((product) => (
                      <tr
                        key={product.id}
                        className="border-t border-stone-100"
                      >
                        <td className="px-4 py-3">
                          <p className="font-medium text-stone-900">
                            {product.name}
                          </p>
                          <p className="mt-1 text-xs text-stone-500">
                            {product.category}
                          </p>
                        </td>

                        <td className="px-4 py-3">
                          {Number(product.stock) === 0 ? (
                            <span className="font-semibold text-red-700">
                              Out of stock
                            </span>
                          ) : Number(product.stock) <= LOW_STOCK_THRESHOLD ? (
                            <span className="font-semibold text-amber-700">
                              {product.stock} · Low
                            </span>
                          ) : (
                            <span className="font-semibold text-green-700">
                              {product.stock} · Available
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={stockDrafts[product.id] ?? String(product.stock)}
                            onChange={(event) =>
                              setStockDrafts((current) => ({
                                ...current,
                                [product.id]: event.target.value,
                              }))
                            }
                            aria-label={`New stock quantity for ${product.name}`}
                            className="w-24 rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-amber-600"
                          />
                        </td>

                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => void saveStock(product)}
                            disabled={savingStockId === product.id}
                            className="rounded-lg bg-amber-700 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {savingStockId === product.id
                              ? "Saving..."
                              : "Save stock"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-stone-900">
                {editingId ? "Edit product" : "Add a product"}
              </h2>

              <p className="mt-1 text-sm text-stone-500">
                Share the details of your handmade product with customers.
              </p>
            </div>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
              >
                Cancel editing
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="grid gap-5 md:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-stone-700">
                Product name *
              </span>
              <input
                required
                value={form.name}
                onChange={(e) =>
                  setForm({ ...form, name: e.target.value })
                }
                className="w-full rounded-xl border border-stone-300 px-4 py-3 outline-none focus:border-amber-600"
                placeholder="e.g. Hand-painted blue pottery vase"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-stone-700">
                Category *
              </span>
              <input
                required
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value })
                }
                className="w-full rounded-xl border border-stone-300 px-4 py-3 outline-none focus:border-amber-600"
                placeholder="e.g. Pottery & Ceramics"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-stone-700">
                Price (₹) *
              </span>
              <input
                required
                min="0.01"
                step="0.01"
                type="number"
                value={form.price}
                onChange={(e) =>
                  setForm({ ...form, price: e.target.value })
                }
                className="w-full rounded-xl border border-stone-300 px-4 py-3 outline-none focus:border-amber-600"
                placeholder="1299"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-stone-700">
                Available stock *
              </span>
              <input
                required
                min="0"
                step="1"
                type="number"
                value={form.stock}
                onChange={(e) =>
                  setForm({ ...form, stock: e.target.value })
                }
                className="w-full rounded-xl border border-stone-300 px-4 py-3 outline-none focus:border-amber-600"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-stone-700">
                Artisan / shop name
              </span>
              <input
                value={form.artisan_name}
                onChange={(e) =>
                  setForm({ ...form, artisan_name: e.target.value })
                }
                className="w-full rounded-xl border border-stone-300 px-4 py-3 outline-none focus:border-amber-600"
                placeholder="Your name or workshop"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-stone-700">
                Location
              </span>
              <input
                value={form.artisan_location}
                onChange={(e) =>
                  setForm({ ...form, artisan_location: e.target.value })
                }
                className="w-full rounded-xl border border-stone-300 px-4 py-3 outline-none focus:border-amber-600"
                placeholder="City, State"
              />
            </label>

            <label className="block md:col-span-2">
              <span className="mb-2 block text-sm font-semibold text-stone-700">
                Description
              </span>
              <textarea
                rows={4}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="w-full rounded-xl border border-stone-300 px-4 py-3 outline-none focus:border-amber-600"
                placeholder="Describe the materials, craft, size, and story behind your product."
              />
            </label>

            <div className="md:col-span-2">
              <span className="mb-2 block text-sm font-semibold text-stone-700">
                Product photo
              </span>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageChange}
                className="block w-full rounded-xl border border-stone-300 p-3 text-sm text-stone-700 file:mr-4 file:rounded-lg file:border-0 file:bg-amber-100 file:px-4 file:py-2 file:font-semibold file:text-amber-900 hover:file:bg-amber-200"
              />

              <p className="mt-2 text-xs text-stone-500">
                JPG, PNG or WebP. Maximum file size: 5 MB.
              </p>

              {imagePreview && (
                <div className="mt-4">
                  <p className="mb-2 text-sm font-medium text-stone-600">
                    {selectedImage
                      ? "New photo preview"
                      : "Current product photo"}
                  </p>

                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imagePreview}
                    alt="Product preview"
                    className="h-48 w-48 rounded-xl border border-stone-200 object-cover"
                  />
                </div>
              )}
            </div>

            <label className="flex items-center gap-3 text-sm font-medium text-stone-700 md:col-span-2">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) =>
                  setForm({ ...form, is_active: e.target.checked })
                }
                className="h-4 w-4 accent-amber-700"
              />
              Make this product visible in the marketplace
            </label>

            <div className="md:col-span-2">
              <button
                disabled={saving}
                type="submit"
                className="rounded-xl bg-amber-700 px-6 py-3 font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Save changes"
                  : "Add product"}
              </button>
            </div>
          </form>
        </section>

        <section className="mt-10">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-stone-900">
                Recent customer orders
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                The latest orders containing your products.
              </p>
            </div>

            <Link
              href="/seller/orders"
              className="text-sm font-semibold text-amber-800 hover:underline"
            >
              Manage all orders →
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center">
              <p className="text-3xl">📦</p>
              <h3 className="mt-3 font-semibold text-stone-800">
                No customer orders yet
              </h3>
              <p className="mt-2 text-sm text-stone-500">
                Orders containing your products will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
              {recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-100 p-5 last:border-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="break-all text-sm font-semibold text-stone-900">
                      Order #{order.id.slice(0, 8)}
                    </p>

                    <p className="mt-1 text-xs text-stone-500">
                      {new Date(order.created_at).toLocaleDateString(
                        "en-IN",
                        {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        }
                      )}
                    </p>

                    <p className="mt-2 text-sm text-stone-600">
                      {order.order_items.length} product item
                      {order.order_items.length === 1 ? "" : "s"}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-bold text-stone-900">
                      ₹{getOrderAmount(order).toLocaleString("en-IN")}
                    </p>

                    <p className="mt-1 text-xs capitalize text-stone-500">
                      {order.order_items
                        .map((item) => item.fulfillment_status)
                        .join(", ")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mt-10">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-stone-900">
                Your product listings
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                Products added by your seller account.
              </p>
            </div>

            <span className="text-sm text-stone-500">
              {products.length} product{products.length === 1 ? "" : "s"}
            </span>
          </div>

          {products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-12 text-center">
              <h3 className="font-semibold text-stone-800">
                No products listed yet
              </h3>
              <p className="mt-2 text-sm text-stone-500">
                Use the form above to add your first handmade product.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((product) => (
                <article
                  key={product.id}
                  className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm"
                >
                  {product.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="h-52 w-full bg-stone-100 object-cover"
                    />
                  ) : (
                    <div className="flex h-52 items-center justify-center bg-stone-100 text-sm text-stone-400">
                      No product photo
                    </div>
                  )}

                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-bold text-stone-900">
                          {product.name}
                        </h3>
                        <p className="mt-1 text-sm text-stone-500">
                          {product.category}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                          product.is_active
                            ? "bg-green-100 text-green-800"
                            : "bg-stone-100 text-stone-600"
                        }`}
                      >
                        {product.is_active ? "Active" : "Hidden"}
                      </span>
                    </div>

                    <p className="mt-3 text-xl font-bold text-amber-800">
                      ₹{Number(product.price).toLocaleString("en-IN")}
                    </p>

                    <p className="mt-1 text-sm text-stone-500">
                      Stock: {product.stock}
                    </p>

                    {product.stock === 0 && (
                      <p className="mt-2 text-sm font-semibold text-red-700">
                        Out of stock
                      </p>
                    )}

                    {product.stock > 0 &&
                      product.stock <= LOW_STOCK_THRESHOLD && (
                        <p className="mt-2 text-sm font-semibold text-amber-700">
                          Low stock — restock soon
                        </p>
                      )}

                    {product.artisan_location && (
                      <p className="mt-1 text-sm text-stone-500">
                        {product.artisan_location}
                      </p>
                    )}

                    {product.description && (
                      <p className="mt-3 line-clamp-3 text-sm text-stone-600">
                        {product.description}
                      </p>
                    )}

                    <div className="mt-5 flex gap-3">
                      <button
                        onClick={() => startEditing(product)}
                        className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => void deleteProduct(product)}
                        className="flex-1 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
