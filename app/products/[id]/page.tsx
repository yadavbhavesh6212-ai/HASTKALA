
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type Product = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  price: number | string;
  image_url: string | null;
  artisan_name: string | null;
  artisan_location: string | null;
  seller_id: string | null;
  stock: number;
};

type Review = {
  id: string;
  user_id: string;
  rating: number;
  review_text: string;
  created_at: string;
};

const LOW_STOCK_LIMIT = 5;

const categoryStyles: Record<string, { emoji: string; background: string }> = {
  "Pottery & Ceramics": { emoji: "🏺", background: "#dce8e5" },
  Textiles: { emoji: "🧵", background: "#efe0cf" },
  "Home Decor": { emoji: "🪔", background: "#ead8c9" },
  Jewellery: { emoji: "💎", background: "#e8e2ef" },
  Paintings: { emoji: "🎨", background: "#f0e2d5" },
  Woodcraft: { emoji: "🪵", background: "#eadcc9" },
};

function formatPrice(price: number | string) {
  return `₹${Number(price).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function ProductDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const productId = params.id;
  const supabase = useMemo(() => createClient(), []);

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [quantity, setQuantity] = useState(1);

  const [isWishlisted, setIsWishlisted] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(true);
  const [wishlistSaving, setWishlistSaving] = useState(false);
  const [wishlistMessage, setWishlistMessage] = useState("");

  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewMessage, setReviewMessage] = useState("");
  const [editingReview, setEditingReview] = useState(false);

  const myReview = reviews.find(
    (review) => review.user_id === currentUserId
  );

  const averageRating =
    reviews.length > 0
      ? reviews.reduce((sum, review) => sum + review.rating, 0) /
        reviews.length
      : 0;

  const stockStatus =
    product && product.stock <= 0
      ? "out"
      : product && product.stock <= LOW_STOCK_LIMIT
        ? "low"
        : "available";

  useEffect(() => {
    let active = true;

    async function loadProduct() {
      setLoading(true);
      setError("");

      const { data, error: queryError } = await supabase
        .from("products")
        .select(
          "id, name, description, category, price, image_url, artisan_name, artisan_location, seller_id, stock"
        )
        .eq("id", productId)
        .eq("is_active", true)
        .maybeSingle();

      if (!active) return;

      if (queryError) {
        console.error(queryError);
        setError("Unable to load this product. Please refresh the page.");
        setProduct(null);
      } else if (!data) {
        setError("This product could not be found or is no longer available.");
        setProduct(null);
      } else {
        setProduct(data as Product);
        setQuantity(1);
      }

      setLoading(false);
    }

    if (productId) loadProduct();

    return () => {
      active = false;
    };
  }, [productId, supabase]);

  async function loadWishlistStatus() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    setCurrentUserId(user?.id ?? null);

    if (!user) {
      setIsWishlisted(false);
      setWishlistLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("wishlist_items")
      .select("id")
      .eq("user_id", user.id)
      .eq("product_id", productId)
      .maybeSingle();

    if (error) {
      console.error(error);
      setIsWishlisted(false);
    } else {
      setIsWishlisted(!!data);
    }

    setWishlistLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function loadWishlist() {
      if (!active) return;
      await loadWishlistStatus();
    }

    if (productId) loadWishlist();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      if (active) loadWishlist();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [productId, supabase]);

  async function loadReviews() {
    setReviewsLoading(true);

    const { data, error } = await supabase
      .from("product_reviews")
      .select("id, user_id, rating, review_text, created_at")
      .eq("product_id", productId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error);
      setReviewMessage("Unable to load reviews right now.");
    } else {
      setReviews((data || []) as Review[]);
    }

    setReviewsLoading(false);
  }

  useEffect(() => {
    if (productId) loadReviews();
  }, [productId]);

  async function toggleWishlist() {
    if (!product || wishlistSaving || wishlistLoading) return;

    setWishlistSaving(true);
    setWishlistMessage("");

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setWishlistSaving(false);
      router.push("/auth");
      return;
    }

    if (isWishlisted) {
      const { error } = await supabase
        .from("wishlist_items")
        .delete()
        .eq("user_id", user.id)
        .eq("product_id", product.id);

      if (error) {
        console.error(error);
        setWishlistMessage("Unable to remove this item. Please try again.");
      } else {
        setIsWishlisted(false);
        setWishlistMessage("Removed from your wishlist.");
      }
    } else {
      const { error } = await supabase
        .from("wishlist_items")
        .insert({
          user_id: user.id,
          product_id: product.id,
        });

      if (error) {
        console.error(error);
        setWishlistMessage("Unable to save this item. Please try again.");
      } else {
        setIsWishlisted(true);
        setWishlistMessage("Added to your wishlist!");
      }
    }

    setWishlistSaving(false);
  }

  function addToBag() {
    if (!product || product.stock < 1) {
      setMessage("This product is currently out of stock.");
      return;
    }

    if (quantity > product.stock) {
      setMessage(`Only ${product.stock} item(s) are available.`);
      setQuantity(product.stock);
      return;
    }

    try {
      const saved = localStorage.getItem("hastkala-cart");
      const cart = saved ? JSON.parse(saved) : [];

      if (!Array.isArray(cart)) {
        setMessage("Unable to update your shopping bag.");
        return;
      }

      const existingIndex = cart.findIndex(
        (item: { product?: { id?: string } }) =>
          item?.product?.id === product.id
      );

      if (existingIndex >= 0) {
        const currentQuantity = Number(cart[existingIndex].quantity || 1);
        const newTotal = currentQuantity + quantity;

        if (newTotal > product.stock) {
          const remaining = Math.max(0, product.stock - currentQuantity);

          setMessage(
            remaining > 0
              ? `Only ${remaining} more item(s) can be added.`
              : "You already have the maximum available stock in your bag."
          );
          return;
        }

        cart[existingIndex].quantity = newTotal;
      } else {
        cart.push({
          product: {
            ...product,
            price: formatPrice(product.price),
          },
          quantity,
        });
      }

      localStorage.setItem("hastkala-cart", JSON.stringify(cart));
      setMessage(`${quantity} item(s) added to your shopping bag!`);
    } catch (err) {
      console.error(err);
      setMessage("Unable to update your shopping bag. Please try again.");
    }
  }

  function startEditingReview() {
    if (!myReview) return;

    setReviewRating(myReview.rating);
    setReviewText(myReview.review_text);
    setEditingReview(true);
    setReviewMessage("");
  }

  function cancelEditingReview() {
    setEditingReview(false);
    setReviewRating(5);
    setReviewText("");
    setReviewMessage("");
  }

  async function submitReview() {
    if (!currentUserId) {
      router.push("/auth");
      return;
    }

    if (reviewText.trim().length < 5) {
      setReviewMessage("Please write at least 5 characters.");
      return;
    }

    if (reviewText.length > 1000) {
      setReviewMessage("Your review must be 1000 characters or fewer.");
      return;
    }

    setReviewSaving(true);
    setReviewMessage("");

    const reviewData = {
      rating: reviewRating,
      review_text: reviewText.trim(),
      updated_at: new Date().toISOString(),
    };

    const result = editingReview && myReview
      ? await supabase
          .from("product_reviews")
          .update(reviewData)
          .eq("id", myReview.id)
          .eq("user_id", currentUserId)
      : await supabase
          .from("product_reviews")
          .insert({
            ...reviewData,
            product_id: productId,
            user_id: currentUserId,
          });

    if (result.error) {
      console.error(result.error);
      setReviewMessage(
        "Unable to save your review. Only customers who purchased this product can review it."
      );
    } else {
      setReviewMessage("Your review has been saved!");
      setReviewText("");
      setReviewRating(5);
      setEditingReview(false);
      await loadReviews();
    }

    setReviewSaving(false);
  }

  async function deleteReview() {
    if (!myReview || !currentUserId) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete your review?"
    );

    if (!confirmed) return;

    setReviewSaving(true);
    setReviewMessage("");

    const { error } = await supabase
      .from("product_reviews")
      .delete()
      .eq("id", myReview.id)
      .eq("user_id", currentUserId);

    if (error) {
      console.error(error);
      setReviewMessage("Unable to delete your review. Please try again.");
    } else {
      setReviewMessage("Your review has been deleted.");
      setReviewText("");
      setReviewRating(5);
      setEditingReview(false);
      await loadReviews();
    }

    setReviewSaving(false);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#fbf9f5]">
        <p className="text-[#6c6257]">Loading product details...</p>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#fbf9f5] px-5">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-[#29251f]">
            Product unavailable
          </h1>
          <p className="mt-3 text-sm text-[#6c6257]">{error}</p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-full bg-[#a34f32] px-6 py-3 text-white"
          >
            Back to shopping
          </Link>
        </div>
      </main>
    );
  }

  const style = categoryStyles[product.category] || {
    emoji: "🎁",
    background: "#e9dfd0",
  };

  const artisan =
    [product.artisan_name, product.artisan_location]
      .filter(Boolean)
      .join(" · ") || "HASTKALA artisan";

  return (
    <main className="min-h-screen bg-[#fbf9f5] text-[#29251f]">
      <header className="border-b border-[#e9e1d6]">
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
            ← Continue shopping
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-10 md:py-14">
        <p className="mb-8 text-sm text-[#81776b]">
          <Link href="/" className="hover:text-[#a34f32]">
            Home
          </Link>{" "}
          / {product.category} / {product.name}
        </p>

        <section className="grid gap-10 md:grid-cols-2 md:gap-16">
          <div
            className="flex min-h-[350px] items-center justify-center overflow-hidden rounded-3xl md:min-h-[550px]"
            style={{ backgroundColor: style.background }}
          >
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                className="h-full max-h-[650px] w-full object-contain"
              />
            ) : (
              <span className="text-9xl">{style.emoji}</span>
            )}
          </div>

          <div className="flex flex-col justify-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#a34f32]">
              HANDCRAFTED · {product.category}
            </p>

            <div className="mt-4 flex items-start justify-between gap-4">
              <h1 className="text-3xl font-semibold leading-tight md:text-5xl">
                {product.name}
              </h1>

              <button
                type="button"
                onClick={toggleWishlist}
                disabled={wishlistLoading || wishlistSaving}
                aria-label={
                  isWishlisted ? "Remove from wishlist" : "Add to wishlist"
                }
                aria-pressed={isWishlisted}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#d9cfc1] bg-white text-2xl transition hover:bg-[#f5e9e3] disabled:opacity-50"
              >
                {wishlistSaving ? "…" : isWishlisted ? "❤️" : "♡"}
              </button>
            </div>

            <p className="mt-4 text-sm text-[#81776b]">
              Made by{" "}
              {product.seller_id ? (
                <Link
                  href={`/artisans/${product.seller_id}`}
                  className="font-semibold text-[#a34f32] underline decoration-[#d9b6a6] underline-offset-4 transition hover:text-[#87412b]"
                >
                  {artisan} · Visit artisan shop →
                </Link>
              ) : (
                artisan
              )}
            </p>

            <p className="mt-5 text-lg font-semibold text-[#a34f32]">
              {reviews.length > 0
                ? `⭐ ${averageRating.toFixed(1)} / 5 (${reviews.length} ${
                    reviews.length === 1 ? "review" : "reviews"
                  })`
                : "No ratings yet"}
            </p>

            <p className="mt-7 text-3xl font-bold text-[#a34f32]">
              {formatPrice(product.price)}
            </p>

            {wishlistMessage && (
              <p className="mt-3 text-sm text-[#a34f32]">
                {wishlistMessage}
              </p>
            )}

            <div className="mt-7 border-y border-[#e9e1d6] py-6">
              <h2 className="text-sm font-bold">
                About this handmade piece
              </h2>

              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-[#6c6257]">
                {product.description ||
                  "A handmade creation from an Indian artisan."}
              </p>
            </div>

            <div className="mt-6">
              {stockStatus === "out" ? (
                <p className="inline-flex rounded-full bg-red-100 px-4 py-2 text-sm font-semibold text-red-700">
                  Out of Stock
                </p>
              ) : stockStatus === "low" ? (
                <div>
                  <p className="inline-flex rounded-full bg-orange-100 px-4 py-2 text-sm font-semibold text-orange-800">
                    Low Stock · Only {product.stock} left!
                  </p>
                  <p className="mt-2 text-xs text-[#81776b]">
                    This handmade piece is running low.
                  </p>
                </div>
              ) : (
                <p className="text-sm text-green-700">
                  In Stock · {product.stock} available
                </p>
              )}
            </div>

            {product.stock > 0 && (
              <div className="mt-5">
                <label className="mb-3 block text-sm font-semibold">
                  Quantity
                </label>

                <div className="flex w-fit items-center overflow-hidden rounded-full border border-[#d9cfc1]">
                  <button
                    type="button"
                    onClick={() => {
                      setQuantity((current) => Math.max(1, current - 1));
                      setMessage("");
                    }}
                    disabled={quantity <= 1}
                    className="px-5 py-3 text-lg transition hover:bg-[#efe7dc] disabled:opacity-40"
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>

                  <span className="min-w-12 text-center text-sm font-semibold">
                    {quantity}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      setQuantity((current) =>
                        Math.min(product.stock, current + 1)
                      );
                      setMessage("");
                    }}
                    disabled={quantity >= product.stock}
                    className="px-5 py-3 text-lg transition hover:bg-[#efe7dc] disabled:opacity-40"
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={addToBag}
              disabled={product.stock < 1}
              className="mt-7 w-full rounded-full bg-[#a34f32] px-7 py-4 text-sm font-semibold text-white transition hover:bg-[#87412b] disabled:bg-gray-400"
            >
              {product.stock > 0 ? "Add to Shopping Bag" : "Out of Stock"}
            </button>

            {message && (
              <p aria-live="polite" className="mt-4 text-sm text-green-700">
                {message}
              </p>
            )}

            <p className="mt-6 text-xs leading-6 text-[#81776b]">
              Every purchase helps bring the work of Indian artisans to more
              customers.
            </p>
          </div>
        </section>

        <section className="mt-20 border-t border-[#e9e1d6] pt-12">
          <div className="mb-8">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#a34f32]">
              CUSTOMER FEEDBACK
            </p>
            <h2 className="mt-2 text-3xl font-semibold">
              Reviews & Ratings
            </h2>
            <p className="mt-3 text-sm text-[#81776b]">
              Discover what customers think about this handmade creation.
            </p>
          </div>

          <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
            <div className="rounded-3xl border border-[#e9e1d6] bg-white p-6">
              <h3 className="text-lg font-semibold">
                {myReview && !editingReview
                  ? "Your review"
                  : editingReview
                    ? "Edit your review"
                    : "Write a review"}
              </h3>

              {!currentUserId ? (
                <div className="mt-5">
                  <p className="text-sm leading-6 text-[#6c6257]">
                    Sign in to write a review. Only customers who purchased
                    this product can submit one.
                  </p>
                  <Link
                    href="/auth"
                    className="mt-5 inline-block rounded-full bg-[#a34f32] px-6 py-3 text-sm font-semibold text-white"
                  >
                    Sign in
                  </Link>
                </div>
              ) : myReview && !editingReview ? (
                <div className="mt-5">
                  <p className="text-2xl text-[#c17a30]">
                    {"★".repeat(myReview.rating)}
                    <span className="text-[#ddd4c9]">
                      {"★".repeat(5 - myReview.rating)}
                    </span>
                  </p>
                  <p className="mt-3 text-sm leading-7 text-[#6c6257]">
                    {myReview.review_text}
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={startEditingReview}
                      className="rounded-full bg-[#a34f32] px-5 py-2.5 text-sm font-semibold text-white"
                    >
                      Edit review
                    </button>
                    <button
                      type="button"
                      onClick={deleteReview}
                      disabled={reviewSaving}
                      className="rounded-full border border-[#d9cfc1] px-5 py-2.5 text-sm"
                    >
                      Delete review
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-5">
                  <label className="block text-sm font-semibold">
                    Your rating
                  </label>

                  <div className="mt-3 flex gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        aria-label={`Rate ${star} out of 5 stars`}
                        className={`text-3xl ${
                          star <= reviewRating
                            ? "text-[#c17a30]"
                            : "text-[#ddd4c9]"
                        }`}
                      >
                        ★
                      </button>
                    ))}
                  </div>

                  <label
                    htmlFor="reviewText"
                    className="mt-6 block text-sm font-semibold"
                  >
                    Your review
                  </label>

                  <textarea
                    id="reviewText"
                    value={reviewText}
                    onChange={(event) => setReviewText(event.target.value)}
                    maxLength={1000}
                    rows={5}
                    placeholder="Share your experience with this product..."
                    className="mt-3 w-full rounded-2xl border border-[#d9cfc1] bg-[#fbf9f5] p-4 text-sm outline-none focus:border-[#a34f32]"
                  />

                  <p className="mt-2 text-right text-xs text-[#81776b]">
                    {reviewText.length}/1000
                  </p>

                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={submitReview}
                      disabled={reviewSaving}
                      className="rounded-full bg-[#a34f32] px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {reviewSaving
                        ? "Saving..."
                        : editingReview
                          ? "Update review"
                          : "Submit review"}
                    </button>

                    {editingReview && (
                      <button
                        type="button"
                        onClick={cancelEditingReview}
                        className="rounded-full border border-[#d9cfc1] px-6 py-3 text-sm"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              )}

              {reviewMessage && (
                <p aria-live="polite" className="mt-4 text-sm text-[#a34f32]">
                  {reviewMessage}
                </p>
              )}
            </div>

            <div>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-semibold">
                  Customer reviews ({reviews.length})
                </h3>
                {reviews.length > 0 && (
                  <p className="text-sm font-semibold text-[#a34f32]">
                    ⭐ {averageRating.toFixed(1)} out of 5
                  </p>
                )}
              </div>

              {reviewsLoading ? (
                <p className="py-8 text-sm text-[#81776b]">
                  Loading reviews...
                </p>
              ) : reviews.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-[#d9cfc1] p-8 text-center">
                  <p className="text-3xl">⭐</p>
                  <p className="mt-3 font-semibold">
                    No reviews yet
                  </p>
                  <p className="mt-2 text-sm text-[#81776b]">
                    Be the first customer to share feedback.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {reviews.map((review) => (
                    <article
                      key={review.id}
                      className="rounded-3xl border border-[#e9e1d6] bg-white p-6"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="font-semibold">
                          {review.user_id === currentUserId
                            ? "You"
                            : "Verified customer"}
                        </p>
                        <p className="text-xs text-[#81776b]">
                          {formatDate(review.created_at)}
                        </p>
                      </div>

                      <p className="mt-3 text-xl text-[#c17a30]">
                        {"★".repeat(review.rating)}
                        <span className="text-[#ddd4c9]">
                          {"★".repeat(5 - review.rating)}
                        </span>
                      </p>

                      <p className="mt-3 whitespace-pre-line text-sm leading-7 text-[#6c6257]">
                        {review.review_text}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      <footer className="border-t border-[#e9e1d6] px-5 py-7 text-center text-xs text-[#81776b]">
        © {new Date().getFullYear()} HASTKALA · Celebrating Indian artisans.
      </footer>
    </main>
  );
}
