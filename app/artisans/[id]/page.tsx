
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type ArtisanProfile = {
  user_id: string;
  shop_name: string;
  artisan_name: string;
  bio: string | null;
  city: string | null;
  state: string | null;
  profile_image_url: string | null;
  banner_image_url: string | null;
};

type Product = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  price: number | string;
  image_url: string | null;
  stock: number;
};

export default function ArtisanStorefrontPage() {
  const params = useParams<{ id: string }>();
  const artisanId = params.id;
  const supabase = createClient();

  const [artisan, setArtisan] = useState<ArtisanProfile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadStorefront() {
      setLoading(true);
      setError("");

      const { data: profile, error: profileError } = await supabase
        .from("artisan_profiles")
        .select(
          "user_id, shop_name, artisan_name, bio, city, state, profile_image_url, banner_image_url"
        )
        .eq("user_id", artisanId)
        .maybeSingle();

      if (!active) return;

      if (profileError || !profile) {
        console.error(profileError);
        setError("This artisan shop could not be found.");
        setLoading(false);
        return;
      }

      setArtisan(profile as ArtisanProfile);

      const { data: productData, error: productError } = await supabase
        .from("products")
        .select(
          "id, name, description, category, price, image_url, stock"
        )
        .eq("seller_id", artisanId)
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (!active) return;

      if (productError) {
        console.error(productError);
        setError("Unable to load this artisan's products.");
      } else {
        setProducts((productData || []) as Product[]);
      }

      setLoading(false);
    }

    if (artisanId) loadStorefront();

    return () => {
      active = false;
    };
  }, [artisanId, supabase]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#fbf9f5]">
        <p className="text-[#6c6257]">Loading artisan shop...</p>
      </main>
    );
  }

  if (error || !artisan) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#fbf9f5] px-5">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Shop unavailable</h1>
          <p className="mt-3 text-sm text-[#6c6257]">{error}</p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-full bg-[#a34f32] px-6 py-3 text-white"
          >
            Back to HASTKALA
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fbf9f5] text-[#29251f]">
      <header className="border-b border-[#e9e1d6] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5">
          <Link
            href="/"
            className="text-xl font-black tracking-[0.16em] text-[#a34f32]"
          >
            HASTKALA.
          </Link>

          <Link
            href="/"
            className="rounded-full border border-[#d9cfc1] px-4 py-2 text-sm"
          >
            Continue shopping
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-5 pt-8">
        <div
          className="relative flex min-h-[220px] items-center justify-center overflow-hidden rounded-3xl bg-[#ead8c9] md:min-h-[320px]"
          style={
            artisan.banner_image_url
              ? {
                  backgroundImage: `url("${artisan.banner_image_url}")`,
                  backgroundPosition: "center",
                  backgroundSize: "cover",
                }
              : undefined
          }
        >
          {!artisan.banner_image_url && (
            <span className="text-8xl opacity-30">🪔</span>
          )}

          <div className="absolute inset-0 bg-black/20" />

          <div className="relative z-10 px-5 text-center text-white">
            <p className="text-xs font-bold uppercase tracking-[0.25em]">
              HASTKALA ARTISAN STORE
            </p>
            <h1 className="mt-4 text-3xl font-bold md:text-5xl">
              {artisan.shop_name}
            </h1>
            <p className="mt-3 text-sm md:text-base">
              {artisan.city && artisan.state
                ? `${artisan.city}, ${artisan.state}`
                : artisan.city || artisan.state || "India"}
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-12">
        <div className="flex flex-col items-center gap-5 text-center md:flex-row md:items-start md:text-left">
          <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-[#ead8c9] shadow-md">
            {artisan.profile_image_url ? (
              <img
                src={artisan.profile_image_url}
                alt={artisan.artisan_name}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-5xl">🧑‍🎨</span>
            )}
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#a34f32]">
              MEET THE ARTISAN
            </p>
            <h2 className="mt-2 text-2xl font-bold">
              {artisan.artisan_name}
            </h2>
            <p className="mt-3 max-w-3xl whitespace-pre-line text-sm leading-7 text-[#6c6257]">
              {artisan.bio || "Welcome to my HASTKALA artisan shop."}
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-16">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#e9e1d6] pb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#a34f32]">
              HANDMADE COLLECTION
            </p>
            <h2 className="mt-2 text-3xl font-bold">
              Products by {artisan.artisan_name}
            </h2>
          </div>

          <p className="text-sm text-[#81776b]">
            {products.length} {products.length === 1 ? "product" : "products"}
          </p>
        </div>

        {products.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#d9cfc1] p-12 text-center">
            <p className="text-5xl">🎁</p>
            <h3 className="mt-4 text-xl font-semibold">
              No products listed yet
            </h3>
            <p className="mt-2 text-sm text-[#81776b]">
              This artisan is preparing their collection.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => (
              <Link
                href={`/products/${product.id}`}
                key={product.id}
                className="group overflow-hidden rounded-2xl border border-[#e9e1d6] bg-white transition hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="flex h-64 items-center justify-center overflow-hidden bg-[#efe7dc]">
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <span className="text-7xl">🎁</span>
                  )}
                </div>

                <div className="p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#a34f32]">
                    {product.category}
                  </p>

                  <h3 className="mt-2 text-lg font-semibold">
                    {product.name}
                  </h3>

                  <p className="mt-2 line-clamp-2 text-sm text-[#81776b]">
                    {product.description || "Handcrafted with care."}
                  </p>

                  <div className="mt-5 flex items-center justify-between">
                    <span className="font-bold text-[#a34f32]">
                      ₹{Number(product.price).toLocaleString("en-IN")}
                    </span>

                    <span className="text-xs text-[#81776b]">
                      {product.stock > 0 ? "In stock" : "Out of stock"}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <footer className="border-t border-[#e9e1d6] px-5 py-7 text-center text-xs text-[#81776b]">
        © {new Date().getFullYear()} HASTKALA · Celebrating Indian artisans.
      </footer>
    </main>
  );
}
