
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/utils/supabase/client";

const categories = [
  { name: "Pottery & Ceramics", icon: "🏺", detail: "Clay, craft & character" },
  { name: "Textiles", icon: "🧵", detail: "Woven with tradition" },
  { name: "Home Decor", icon: "🪔", detail: "Make space meaningful" },
  { name: "Jewellery", icon: "💎", detail: "Handcrafted details" },
  { name: "Paintings", icon: "🎨", detail: "Stories in every stroke" },
  { name: "Woodcraft", icon: "🪵", detail: "Shaped by skilled hands" },
];

type Product = {
  id: string;
  name: string;
  category: string;
  sellerId: string | null;
  artisanName: string;
  artisanLocation: string;
  maker: string;
  price: string;
  priceValue: number;
  tag: string;
  emoji: string;
  bg: string;
  image: string;
  description: string;
  stock: number;
  ratingAverage: number;
  reviewCount: number;
};

type CartItem = {
  product: Product;
  quantity: number;
};

type SortOption = "newest" | "price-low" | "price-high" | "rating";

export default function Home() {
  const supabase = useMemo(() => createClient(), []);

  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [sortOption, setSortOption] = useState<SortOption>("newest");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartLoaded, setCartLoaded] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  const [userId, setUserId] = useState<string | null>(null);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [wishlistLoading, setWishlistLoading] = useState(true);
  const [wishlistBusy, setWishlistBusy] = useState<string | null>(null);
  const [wishlistMessage, setWishlistMessage] = useState("");

  // Load the signed-in user and their wishlist.
  useEffect(() => {
    let cancelled = false;

    async function loadWishlist() {
      setWishlistLoading(true);

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (cancelled) return;

      if (userError || !user) {
        setUserId(null);
        setWishlistIds([]);
        setWishlistLoading(false);
        return;
      }

      setUserId(user.id);

      const { data, error } = await supabase
        .from("wishlist_items")
        .select("product_id")
        .eq("user_id", user.id);

      if (cancelled) return;

      if (error) {
        console.error("Could not load wishlist:", error);
        setWishlistMessage("Could not load your wishlist. Please refresh.");
      } else {
        setWishlistIds((data ?? []).map((item) => item.product_id));
      }

      setWishlistLoading(false);
    }

    loadWishlist();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadWishlist();
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [supabase]);

  // Add or remove a product from the wishlist.
  const toggleWishlist = async (productId: string) => {
    if (!userId) {
      window.location.href = "/auth";
      return;
    }

    if (wishlistBusy) return;

    setWishlistBusy(productId);
    setWishlistMessage("");

    const alreadySaved = wishlistIds.includes(productId);

    if (alreadySaved) {
      const { error } = await supabase
        .from("wishlist_items")
        .delete()
        .eq("user_id", userId)
        .eq("product_id", productId);

      if (error) {
        console.error("Could not remove wishlist item:", error);
        setWishlistMessage("Could not remove this product. Please try again.");
      } else {
        setWishlistIds((current) =>
          current.filter((id) => id !== productId)
        );
        setWishlistMessage("Product removed from your wishlist.");
      }
    } else {
      const { error } = await supabase.from("wishlist_items").insert({
        user_id: userId,
        product_id: productId,
      });

      if (error) {
        console.error("Could not save wishlist item:", error);
        setWishlistMessage("Could not save this product. Please try again.");
      } else {
        setWishlistIds((current) => [...current, productId]);
        setWishlistMessage("Product added to your wishlist.");
      }
    }

    setWishlistBusy(null);
  };

  // Load active products and their review ratings.
  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      setProductsLoading(true);
      setProductsError(null);

      const { data, error } = await supabase
        .from("products")
        .select(
          "id, name, description, category, price, image_url, artisan_name, artisan_location, seller_id, stock"
        )
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (cancelled) return;

      if (error) {
        // Log individual fields because some browser consoles display the
        // Supabase error object as an empty object.
        console.error("Could not load HASTKALA products:", {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
          status: error.status,
        });

        setProductsError(
          "Products could not be loaded. Please refresh the page."
        );
        setProducts([]);
        setProductsLoading(false);
        return;
      }

      const { data: reviewData, error: reviewError } = await supabase
        .from("product_reviews")
        .select("product_id, rating");

      if (cancelled) return;

      if (reviewError) {
        console.error("Could not load product ratings:", reviewError);
      }

      const reviewStats = new Map<
        string,
        { total: number; count: number }
      >();

      (reviewData ?? []).forEach((review) => {
        const existing = reviewStats.get(review.product_id) ?? {
          total: 0,
          count: 0,
        };

        reviewStats.set(review.product_id, {
          total: existing.total + Number(review.rating),
          count: existing.count + 1,
        });
      });

      const categoryStyles: Record<string, { emoji: string; bg: string }> = {
        "Pottery & Ceramics": { emoji: "🏺", bg: "bg-[#dce8e5]" },
        Textiles: { emoji: "🧵", bg: "bg-[#efe0cf]" },
        "Home Decor": { emoji: "🪔", bg: "bg-[#ead8c9]" },
        Jewellery: { emoji: "💎", bg: "bg-[#e8e2ef]" },
        Paintings: { emoji: "🎨", bg: "bg-[#f0e2d5]" },
        Woodcraft: { emoji: "🪵", bg: "bg-[#eadcc9]" },
      };

      const mappedProducts: Product[] = (data ?? []).map((item) => {
        const style = categoryStyles[item.category] ?? {
          emoji: "🎁",
          bg: "bg-[#f0e2d5]",
        };

        const priceValue = Number(item.price);
        const artisan = [item.artisan_name, item.artisan_location]
          .filter(Boolean)
          .join(" · ");

        const stats = reviewStats.get(item.id);
        const reviewCount = stats?.count ?? 0;
        const ratingAverage =
          reviewCount > 0 ? stats!.total / reviewCount : 0;

        return {
          id: item.id,
          name: item.name,
          category: item.category,
          sellerId: item.seller_id ?? null,
          artisanName: item.artisan_name || "HASTKALA artisan",
          artisanLocation: item.artisan_location || "",
          maker: artisan || "HASTKALA artisan",
          price: `₹${priceValue.toLocaleString("en-IN")}`,
          priceValue,
          tag: "Made by hand",
          emoji: style.emoji,
          bg: style.bg,
          image: item.image_url || "",
          description:
            item.description ||
            "A handmade product from the HASTKALA artisan community.",
          stock: Math.max(0, Number(item.stock ?? 0)),
          ratingAverage,
          reviewCount,
        };
      });

      setProducts(mappedProducts);
      setProductsLoading(false);
    }

    loadProducts();

    return () => {
      cancelled = true;
    };
  }, [supabase]);

  // Restore saved cart items after products have loaded.
  useEffect(() => {
    if (productsLoading) return;

    try {
      const savedCart = localStorage.getItem("hastkala-cart");

      if (savedCart) {
        const parsedCart: unknown = JSON.parse(savedCart);

        if (Array.isArray(parsedCart)) {
          const restoredCart: CartItem[] = parsedCart
            .filter(
              (item): item is { product: Product; quantity: number } =>
                Boolean(
                  item &&
                    typeof item === "object" &&
                    "product" in item &&
                    "quantity" in item &&
                    Number.isInteger(item.quantity) &&
                    item.quantity > 0 &&
                    item.product &&
                    typeof item.product.id === "string"
                )
            )
            .map((item) => {
              const currentProduct = products.find(
                (product) => product.id === item.product.id
              );

              if (!currentProduct) return null;

              return {
                product: currentProduct,
                quantity: Math.min(item.quantity, currentProduct.stock),
              };
            })
            .filter(
              (item): item is CartItem =>
                item !== null && item.quantity > 0
            );

          setCart(restoredCart);
        }
      }
    } catch (error) {
      console.error("Could not load the HASTKALA cart:", error);
    } finally {
      setCartLoaded(true);
    }
  }, [products, productsLoading]);

  // Save cart changes after the initial load is complete.
  useEffect(() => {
    if (!cartLoaded) return;

    try {
      localStorage.setItem("hastkala-cart", JSON.stringify(cart));
    } catch (error) {
      console.error("Could not save the HASTKALA cart:", error);
    }
  }, [cart, cartLoaded]);

  // Filter and sort products.
  const filtered = useMemo(() => {
    const matchingProducts = products.filter((p) => {
      const matchesCategory =
        selectedCategory === null || p.category === selectedCategory;

      const matchesSearch = `${p.name} ${p.maker} ${p.category}`
        .toLowerCase()
        .includes(query.toLowerCase());

      return matchesCategory && matchesSearch;
    });

    const sortedProducts = [...matchingProducts];

    switch (sortOption) {
      case "price-low":
        sortedProducts.sort((a, b) => a.priceValue - b.priceValue);
        break;

      case "price-high":
        sortedProducts.sort((a, b) => b.priceValue - a.priceValue);
        break;

      case "rating":
        sortedProducts.sort(
          (a, b) =>
            b.ratingAverage - a.ratingAverage ||
            b.reviewCount - a.reviewCount
        );
        break;

      case "newest":
      default:
        break;
    }

    return sortedProducts;
  }, [products, query, selectedCategory, sortOption]);

  // Update cart quantity while respecting available stock.
  const updateQuantity = (id: string, change: number) => {
    setCart((current) =>
      current
        .map((item) => {
          if (item.product.id !== id) return item;

          const nextQuantity = Math.min(
            item.product.stock,
            item.quantity + change
          );

          return {
            ...item,
            quantity: nextQuantity,
          };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (id: string) => {
    setCart((current) =>
      current.filter((item) => item.product.id !== id)
    );
  };

  const cartCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const cartHasStockIssue = cart.some(
    (item) =>
      item.product.stock < 1 ||
      item.quantity > item.product.stock
  );

  const cartTotal = cart.reduce(
    (total, item) => {
      if (item.product.stock < 1) return total;

      return total + item.product.priceValue * item.quantity;
    },
    0
  );

  const proceedToCheckout = () => {
    if (cart.length === 0 || cartHasStockIssue) return;

    window.location.href = "/checkout";
  };

  return (
    <main className="min-h-screen">
      <div className="bg-[#29251f] px-4 py-2 text-center text-xs tracking-wide text-[#f7f2e9]">
        Celebrating India’s makers · Discover something made with heart
      </div>

      {/* Navigation */}
      <header className="sticky top-0 z-20 border-b border-[#e9e1d6] bg-[#fbf9f5]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <a
            href="#"
            className="text-2xl font-black tracking-[0.16em] text-[#a34f32]"
          >
            HASTKALA<span className="text-[#29251f]">.</span>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#5d554b] md:flex">
            <a className="hover:text-[#a34f32]" href="#categories">
              Shop by craft
            </a>
            <a className="hover:text-[#a34f32]" href="#featured">
              Featured finds
            </a>
            <a className="hover:text-[#a34f32]" href="#artisans">
              Our artisans
            </a>
          </nav>

          <div className="flex items-center gap-3 text-sm">
            <a
              href="/wishlist"
              className="rounded-full border border-[#d9cfc1] px-4 py-2 hover:bg-white"
            >
              ♥ Wishlist
            </a>

            <a
              href="/auth"
              className="rounded-full border border-[#d9cfc1] px-4 py-2 hover:bg-white"
            >
              Sign in
            </a>

            <button
              onClick={() => setCartOpen(true)}
              aria-label="Open shopping bag"
              className="rounded-full bg-[#a34f32] px-4 py-2 text-white hover:bg-[#87412b]"
            >
              Bag ({cartCount})
            </button>
          </div>
        </div>
      </header>

      {/* Hero section */}
      <section className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-[1.05fr_0.95fr] md:items-center md:py-20">
        <div>
          <p className="mb-5 text-xs font-bold uppercase tracking-[0.24em] text-[#a34f32]">
            Crafted in India · Loved everywhere
          </p>

          <h1 className="max-w-2xl text-5xl font-semibold leading-[1.08] tracking-tight text-[#29251f] md:text-7xl">
            Every craft has a{" "}
            <span className="font-serif italic text-[#a34f32]">
              story.
            </span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-8 text-[#6c6257]">
            Meet the makers behind India’s beautiful handmade traditions.
            Find thoughtful pieces, support artisan livelihoods, and bring
            home something truly one of a kind.
          </p>

          <div className="mt-8 flex max-w-xl flex-col gap-3 sm:flex-row">
            <a
              href="#featured"
              className="rounded-full bg-[#a34f32] px-7 py-3.5 text-center text-sm font-semibold text-white transition hover:bg-[#87412b]"
            >
              Explore the collection →
            </a>

            <a
              href="#artisans"
              className="rounded-full border border-[#cfc4b6] px-7 py-3.5 text-center text-sm font-semibold hover:bg-white"
            >
              Meet our artisans
            </a>
          </div>

          <div className="mt-10 flex flex-wrap gap-8 border-t border-[#e8dfd3] pt-6 text-sm text-[#6c6257]">
            <div>
              <strong className="block text-xl text-[#29251f]">100%</strong>
              Handmade focus
            </div>
            <div>
              <strong className="block text-xl text-[#29251f]">
                Across India
              </strong>
              Local craft stories
            </div>
            <div>
              <strong className="block text-xl text-[#29251f]">
                Made with care
              </strong>
              Meaningful finds
            </div>
          </div>
        </div>

        <div className="relative">
          <div className="absolute -inset-3 rotate-2 rounded-[2rem] bg-[#eadfce]"></div>

          <div className="relative flex min-h-[390px] items-center justify-center overflow-hidden rounded-[2rem] bg-[#d9e1d5] p-8">
            <div className="absolute left-8 top-8 rounded-full bg-white/80 px-4 py-2 text-xs font-semibold tracking-wide text-[#526b50]">
              THE ARTISAN EDIT
            </div>

            <div className="grid grid-cols-2 items-center gap-4">
              <div className="translate-y-8 rounded-[45%_45%_18px_18px] bg-[#f4e7d2] p-8 text-7xl shadow-lg">
                🏺
              </div>
              <div className="-translate-y-5 rounded-[45%_45%_18px_18px] bg-[#b86f4e] p-8 text-7xl shadow-lg">
                🪔
              </div>
              <div className="translate-x-5 rounded-[45%_45%_18px_18px] bg-[#e8c6a6] p-7 text-6xl shadow-lg">
                🧺
              </div>
              <div className="-translate-x-3 translate-y-4 rounded-[45%_45%_18px_18px] bg-[#f2e6d7] p-7 text-6xl shadow-lg">
                🧵
              </div>
            </div>

            <div className="absolute bottom-7 right-7 rounded-xl bg-white/90 px-4 py-3 text-right shadow-sm">
              <span className="block text-xs text-[#75695d]">A world of</span>
              <strong className="text-sm">Indian craftsmanship</strong>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section
        id="categories"
        className="border-y border-[#eee6dc] bg-[#f5f0e8] px-5 py-14"
      >
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#a34f32]">
                Explore handmade
              </p>
              <h2 className="mt-2 text-3xl font-semibold">
                Find your kind of craft
              </h2>
            </div>
            <span className="text-sm text-[#766c60]">
              Made across India, made to be loved.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            {categories.map((c) => (
              <a
                key={c.name}
                href="#featured"
                onClick={() => setSelectedCategory(c.name)}
                className={`rounded-2xl border p-5 transition hover:-translate-y-1 hover:shadow-md ${
                  selectedCategory === c.name
                    ? "border-[#a34f32] bg-[#f2e4d8] ring-2 ring-[#a34f32]/20"
                    : "border-[#e8dfd3] bg-[#fbf9f5]"
                }`}
              >
                <span className="text-3xl">{c.icon}</span>
                <h3 className="mt-4 text-sm font-bold">{c.name}</h3>
                <p className="mt-1 text-xs text-[#81776b]">{c.detail}</p>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Featured products */}
      <section
        id="featured"
        className="mx-auto max-w-7xl px-5 py-16"
      >
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#a34f32]">
              Handpicked for you
            </p>
            <h2 className="mt-2 text-3xl font-semibold">
              {selectedCategory ?? "Featured finds"}
            </h2>
            <p className="mt-2 text-sm text-[#766c60]">
              {selectedCategory
                ? `Showing handmade products in ${selectedCategory}.`
                : "Explore handmade products shared by artisans across India."}
            </p>

            {selectedCategory && (
              <button
                type="button"
                onClick={() => setSelectedCategory(null)}
                className="mt-3 text-sm font-semibold text-[#a34f32] underline underline-offset-4 hover:text-[#87412b]"
              >
                Clear category · Show all products
              </button>
            )}
          </div>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
            <label className="w-full sm:w-72">
              <span className="sr-only">Search products</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search handmade finds..."
                className="w-full rounded-full border border-[#d9cfc1] bg-white px-5 py-3 text-sm outline-none focus:border-[#a34f32]"
              />
            </label>

            <label className="w-full sm:w-52">
              <span className="sr-only">Sort products</span>
              <select
                value={sortOption}
                onChange={(e) =>
                  setSortOption(e.target.value as SortOption)
                }
                className="w-full rounded-full border border-[#d9cfc1] bg-white px-5 py-3 text-sm text-[#51483e] outline-none focus:border-[#a34f32]"
              >
                <option value="newest">Newest First</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
              </select>
            </label>
          </div>
        </div>

        {wishlistMessage && (
          <p role="status" className="mt-4 text-sm text-[#526b50]">
            {wishlistMessage}
          </p>
        )}

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((p) => {
            const isSaved = wishlistIds.includes(p.id);
            const roundedRating = Math.round(p.ratingAverage);

            return (
              <div key={p.id} className="group">
                <div
                  className={`${p.bg} relative aspect-[4/4.5] overflow-hidden rounded-2xl`}
                >
                  <a
                    href={`/products/${p.id}`}
                    aria-label={`View details for ${p.name}`}
                    className="block h-full w-full"
                  >
                    {p.image ? (
                      <img
                        src={p.image}
                        alt={p.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-7xl">
                        {p.emoji}
                      </div>
                    )}
                  </a>

                  <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider">
                    {p.tag}
                  </span>

                  <button
                    type="button"
                    onClick={() => toggleWishlist(p.id)}
                    disabled={wishlistLoading || wishlistBusy === p.id}
                    aria-label={
                      isSaved
                        ? `Remove ${p.name} from wishlist`
                        : `Add ${p.name} to wishlist`
                    }
                    aria-pressed={isSaved}
                    className={`absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white text-2xl shadow-md transition hover:scale-110 disabled:opacity-50 ${
                      isSaved ? "text-red-600" : "text-[#766c60]"
                    }`}
                  >
                    {wishlistBusy === p.id ? "…" : isSaved ? "♥" : "♡"}
                  </button>
                </div>

                <div className="flex items-start justify-between gap-2 pt-4">
                  <div>
                    <a
                      href={`/products/${p.id}`}
                      className="font-semibold group-hover:text-[#a34f32]"
                    >
                      {p.name}
                    </a>

                    <div
                      className="mt-1 flex flex-wrap items-center gap-1.5 text-xs"
                      aria-label={
                        p.reviewCount > 0
                          ? `Rated ${p.ratingAverage.toFixed(1)} out of 5 from ${p.reviewCount} reviews`
                          : "No reviews yet"
                      }
                    >
                      {p.reviewCount > 0 ? (
                        <>
                          <span className="tracking-wide text-[#c18a32]">
                            {"★".repeat(roundedRating)}
                            <span className="text-[#d8d0c5]">
                              {"☆".repeat(5 - roundedRating)}
                            </span>
                          </span>
                          <span className="font-semibold text-[#51483e]">
                            {p.ratingAverage.toFixed(1)}
                          </span>
                          <span className="text-[#81776b]">
                            ({p.reviewCount}{" "}
                            {p.reviewCount === 1 ? "review" : "reviews"})
                          </span>
                        </>
                      ) : (
                        <span className="text-[#81776b]">
                          No reviews yet
                        </span>
                      )}
                    </div>

                    {p.sellerId ? (
                      <a
                        href={`/artisans/${p.sellerId}`}
                        className="mt-2 inline-block text-xs font-medium text-[#766c60] underline decoration-[#c9b9a8] underline-offset-4 transition hover:text-[#a34f32]"
                        aria-label={`Visit ${p.artisanName}'s artisan shop`}
                      >
                        {p.artisanName} · Visit artisan shop
                      </a>
                    ) : (
                      <p className="mt-1 text-xs text-[#81776b]">{p.maker}</p>
                    )}

                    {p.sellerId && p.artisanLocation && (
                      <p className="mt-1 text-[11px] text-[#81776b]">
                        {p.artisanLocation}
                      </p>
                    )}

                    <a
                      href={`/products/${p.id}`}
                      className="mt-2 block text-xs font-semibold text-[#a34f32]"
                    >
                      View details →
                    </a>
                  </div>
                  <strong className="whitespace-nowrap text-sm">
                    {p.price}
                  </strong>
                </div>
              </div>
            );
          })}

          {productsLoading && (
            <div className="col-span-full rounded-xl bg-[#f5f0e8] p-8 text-center text-sm text-[#766c60]">
              Loading handmade products...
            </div>
          )}

          {!productsLoading && productsError && (
            <div className="col-span-full rounded-xl bg-[#f5f0e8] p-8 text-center text-sm text-red-700">
              {productsError}
            </div>
          )}

          {!productsLoading && !productsError && filtered.length === 0 && (
            <div className="col-span-full rounded-xl bg-[#f5f0e8] p-8 text-center">
              <p className="text-sm text-[#766c60]">
                {selectedCategory
                  ? `There are no products in ${selectedCategory} yet.`
                  : "No products match that search. Try another word."}
              </p>

              {selectedCategory && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  className="mt-3 text-sm font-semibold text-[#a34f32] underline underline-offset-4"
                >
                  Show all products
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Artisan section */}
      <section
        id="artisans"
        className="bg-[#526b50] px-5 py-16 text-white"
      >
        <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#e8d7bd]">
              More than a marketplace
            </p>
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold md:text-4xl">
              Behind every handmade piece is a maker worth knowing.
            </h2>
            <p className="mt-4 max-w-2xl leading-7 text-white/80">
              HASTKALA aims to help artisans share their work with
              customers across India while keeping the stories, skills
              and traditions behind each craft visible.
            </p>
          </div>

          <a
            href="mailto:hello@hastkala.example"
            className="inline-flex rounded-full bg-[#f7f2e9] px-7 py-3.5 text-sm font-semibold text-[#29251f] hover:bg-white"
          >
            Interested in selling? →
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-5 py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs text-[#81776b]">
          <span className="font-black tracking-[0.16em] text-[#a34f32]">
            HASTKALA
          </span>
          <span>Celebrating the hands that make India.</span>
          <span>
            © {new Date().getFullYear()} HASTKALA · Starter preview
          </span>
        </div>
      </footer>

      {/* Shopping cart drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/50"
          onClick={() => setCartOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-title"
            className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-[#fbf9f5] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e9e1d6] p-6">
              <h2 id="cart-title" className="text-2xl font-bold">
                Your Shopping Bag ({cartCount})
              </h2>
              <button
                onClick={() => setCartOpen(false)}
                className="text-2xl"
                aria-label="Close shopping bag"
              >
                ×
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {cart.length === 0 ? (
                <div className="py-16 text-center">
                  <div className="text-6xl">🛍️</div>
                  <h3 className="mt-5 text-xl font-semibold">
                    Your bag is empty
                  </h3>
                  <p className="mt-2 text-sm text-[#81776b]">
                    Discover beautiful handmade products.
                  </p>
                  <button
                    onClick={() => setCartOpen(false)}
                    className="mt-6 rounded-full bg-[#a34f32] px-6 py-3 text-white"
                  >
                    Continue shopping
                  </button>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.product.id}
                    className="flex gap-4 border-b border-[#e9e1d6] pb-5"
                  >
                    {item.product.image ? (
                      <img
                        src={item.product.image}
                        alt={item.product.name}
                        className="h-24 w-24 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-24 w-24 items-center justify-center rounded-xl bg-[#f0e2d5] text-3xl">
                        {item.product.emoji}
                      </div>
                    )}

                    <div className="flex-1">
                      <h3 className="font-semibold">{item.product.name}</h3>
                      <p className="mt-1 text-sm text-[#a34f32]">
                        {item.product.price}
                      </p>

                      {item.product.stock === 0 ? (
                        <p className="mt-2 text-xs font-semibold text-red-600">
                          Out of stock. Remove this item to continue.
                        </p>
                      ) : (
                        <>
                          <p className="mt-2 text-xs text-[#526b50]">
                            {item.product.stock <= 5
                              ? `Only ${item.product.stock} left in stock`
                              : `${item.product.stock} available`}
                          </p>

                          <div className="mt-3 flex items-center gap-3">
                            <button
                              onClick={() =>
                                updateQuantity(item.product.id, -1)
                              }
                              className="h-8 w-8 rounded-full border"
                              aria-label="Decrease quantity"
                            >
                              −
                            </button>

                            <span className="font-semibold">
                              {item.quantity}
                            </span>

                            <button
                              onClick={() =>
                                updateQuantity(item.product.id, 1)
                              }
                              disabled={item.quantity >= item.product.stock}
                              className="h-8 w-8 rounded-full border disabled:opacity-40"
                              aria-label="Increase quantity"
                            >
                              +
                            </button>
                          </div>
                        </>
                      )}

                      <button
                        onClick={() => removeFromCart(item.product.id)}
                        className="mt-3 text-xs text-red-600"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-[#e9e1d6] p-6">
                <div className="flex justify-between text-lg font-bold">
                  <span>Total</span>
                  <span>₹{cartTotal.toLocaleString("en-IN")}</span>
                </div>

                <p className="mt-2 text-xs text-[#81776b]">
                  Shipping and taxes will be calculated later.
                </p>

                {cartHasStockIssue && (
                  <p className="mt-3 text-xs font-medium text-red-600">
                    Please remove unavailable products before checkout.
                  </p>
                )}

                <button
                  type="button"
                  onClick={proceedToCheckout}
                  disabled={cart.length === 0 || cartHasStockIssue}
                  className="mt-5 w-full rounded-full bg-[#a34f32] py-3 font-semibold text-white hover:bg-[#87412b] disabled:cursor-not-allowed disabled:bg-gray-400"
                >
                  Proceed to Checkout →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
