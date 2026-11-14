
"use client";

import { useEffect, useMemo, useState } from "react";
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
};

export default function WishlistPage() {
  const supabase = useMemo(() => createClient(), []);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [removingId, setRemovingId] = useState<string | null>(null);

  // Load the signed-in user's wishlist.
  useEffect(() => {
    let cancelled = false;

    async function loadWishlist() {
      setLoading(true);
      setError("");

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (cancelled) return;

      if (userError || !user) {
        setUserId(null);
        setProducts([]);
        setLoading(false);
        return;
      }

      setUserId(user.id);

      const { data: wishlistItems, error: wishlistError } = await supabase
        .from("wishlist_items")
        .select("product_id")
        .eq("user_id", user.id);

      if (cancelled) return;

      if (wishlistError) {
        console.error("Could not load wishlist:", wishlistError);
        setError("Your wishlist could not be loaded. Please refresh the page.");
        setLoading(false);
        return;
      }

      const productIds = (wishlistItems ?? []).map(
        (item) => item.product_id
      );

      if (productIds.length === 0) {
        setProducts([]);
        setLoading(false);
        return;
      }

      const { data: savedProducts, error: productsError } = await supabase
        .from("products")
        .select(
          "id, name, description, category, price, image_url, artisan_name, artisan_location"
        )
        .in("id", productIds);

      if (cancelled) return;

      if (productsError) {
        console.error("Could not load wishlist products:", productsError);
        setError("Saved products could not be loaded. Please try again.");
        setLoading(false);
        return;
      }

      setProducts((savedProducts ?? []) as Product[]);
      setLoading(false);
    }

    loadWishlist();

    return () => {
      cancelled = true;
    };
  }, [supabase]);

  // Remove a product from the wishlist.
  const removeFromWishlist = async (productId: string) => {
    if (!userId || removingId) return;

    setRemovingId(productId);
    setError("");

    const { error: deleteError } = await supabase
      .from("wishlist_items")
      .delete()
      .eq("user_id", userId)
      .eq("product_id", productId);

    if (deleteError) {
      console.error("Could not remove wishlist item:", deleteError);
      setError("Could not remove this product. Please try again.");
    } else {
      setProducts((current) =>
        current.filter((product) => product.id !== productId)
      );
    }

    setRemovingId(null);
  };

  return (
    <main className="min-h-screen bg-[#fbf9f5]">
      {/* Header */}
      <header className="border-b border-[#e9e1d6] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5">
          <Link
            href="/"
            className="text-2xl font-black tracking-[0.16em] text-[#a34f32]"
          >
            HASTKALA<span className="text-[#29251f]">.</span>
          </Link>

          <Link
            href="/"
            className="rounded-full border border-[#d9cfc1] px-5 py-2 text-sm font-semibold text-[#5d554b] hover:bg-[#f5f0e8]"
          >
            Continue shopping
          </Link>
        </div>
      </header>

      {/* Wishlist content */}
      <section className="mx-auto max-w-7xl px-5 py-12">
        <div className="mb-10">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#a34f32]">
            Your favourites
          </p>

          <h1 className="mt-2 text-4xl font-semibold text-[#29251f]">
            My Wishlist <span className="text-[#a34f32]">♥</span>
          </h1>

          <p className="mt-3 text-sm text-[#766c60]">
            Keep the handmade pieces you love in one place.
          </p>
        </div>

        {loading && (
          <div className="rounded-2xl bg-[#f5f0e8] p-10 text-center text-sm text-[#766c60]">
            Loading your wishlist...
          </div>
        )}

        {!loading && !userId && (
          <div className="rounded-2xl border border-[#e8dfd3] bg-white px-6 py-16 text-center">
            <div className="text-6xl">♥</div>

            <h2 className="mt-5 text-2xl font-semibold text-[#29251f]">
              Sign in to see your wishlist
            </h2>

            <p className="mt-3 text-sm text-[#766c60]">
              Your saved handmade products will appear here after you sign in.
            </p>

            <Link
              href="/auth"
              className="mt-7 inline-flex rounded-full bg-[#a34f32] px-7 py-3 text-sm font-semibold text-white hover:bg-[#87412b]"
            >
              Sign in
            </Link>
          </div>
        )}

        {!loading && userId && error && (
          <div className="rounded-xl bg-red-50 p-5 text-sm text-red-700">
            {error}
          </div>
        )}

        {!loading && userId && !error && products.length === 0 && (
          <div className="rounded-2xl border border-[#e8dfd3] bg-white px-6 py-16 text-center">
            <div className="text-6xl">♡</div>

            <h2 className="mt-5 text-2xl font-semibold text-[#29251f]">
              Your wishlist is empty
            </h2>

            <p className="mt-3 text-sm text-[#766c60]">
              Explore HASTKALA and tap the heart on products you love.
            </p>

            <Link
              href="/"
              className="mt-7 inline-flex rounded-full bg-[#a34f32] px-7 py-3 text-sm font-semibold text-white hover:bg-[#87412b]"
            >
              Explore products
            </Link>
          </div>
        )}

        {!loading && products.length > 0 && (
          <>
            <p className="mb-6 text-sm text-[#766c60]">
              {products.length} saved{" "}
              {products.length === 1 ? "product" : "products"}
            </p>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {products.map((product) => (
                <article
                  key={product.id}
                  className="overflow-hidden rounded-2xl border border-[#e8dfd3] bg-white"
                >
                  <Link
                    href={`/products/${product.id}`}
                    className="block aspect-[4/4.5] overflow-hidden bg-[#f0e2d5]"
                  >
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-7xl">
                        🎁
                      </div>
                    )}
                  </Link>

                  <div className="p-4">
                    <p className="text-xs text-[#a34f32]">
                      {product.category}
                    </p>

                    <Link
                      href={`/products/${product.id}`}
                      className="mt-2 block font-semibold text-[#29251f] hover:text-[#a34f32]"
                    >
                      {product.name}
                    </Link>

                    <p className="mt-1 text-xs text-[#81776b]">
                      {[product.artisan_name, product.artisan_location]
                        .filter(Boolean)
                        .join(" · ") || "HASTKALA artisan"}
                    </p>

                    <div className="mt-4 flex items-center justify-between gap-3">
                      <strong className="text-lg text-[#29251f]">
                        ₹{Number(product.price).toLocaleString("en-IN")}
                      </strong>

                      <button
                        type="button"
                        onClick={() => removeFromWishlist(product.id)}
                        disabled={removingId === product.id}
                        className="rounded-full border border-[#e8dfd3] px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        {removingId === product.id
                          ? "Removing..."
                          : "♥ Remove"}
                      </button>
                    </div>

                    <Link
                      href={`/products/${product.id}`}
                      className="mt-4 block w-full rounded-full bg-[#a34f32] py-3 text-center text-sm font-semibold text-white hover:bg-[#87412b]"
                    >
                      View product
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
