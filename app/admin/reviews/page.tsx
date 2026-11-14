
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";

type Review = {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  review_text: string | null;
  created_at: string;
  updated_at: string;
};

type Product = {
  id: string;
  name: string;
};

export default function AdminReviewsPage() {
  const supabase = createClient();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [ratingFilter, setRatingFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [authorized, setAuthorized] = useState(false);

  const loadReviews = useCallback(async () => {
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
      .single();

    if (roleError || roleData?.role !== "admin") {
      window.location.href = "/";
      return;
    }

    setAuthorized(true);

    const [reviewsResult, productsResult] = await Promise.all([
      supabase
        .from("product_reviews")
        .select(
          "id, product_id, user_id, rating, review_text, created_at, updated_at"
        )
        .order("created_at", { ascending: false }),

      supabase.from("products").select("id, name"),
    ]);

    if (reviewsResult.error) {
      setError("Could not load reviews: " + reviewsResult.error.message);
      setReviews([]);
    } else {
      setReviews((reviewsResult.data || []) as Review[]);
    }

    if (productsResult.error) {
      setError(
        "Reviews loaded, but product names could not be loaded: " +
          productsResult.error.message
      );
      setProducts([]);
    } else {
      setProducts((productsResult.data || []) as Product[]);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const productName = (productId: string) => {
    return (
      products.find((product) => product.id === productId)?.name ||
      "Product unavailable"
    );
  };

  const filteredReviews = useMemo(() => {
    return reviews.filter((review) => {
      const name = productName(review.product_id).toLowerCase();
      const text = (review.review_text || "").toLowerCase();
      const userId = review.user_id.toLowerCase();
      const query = search.toLowerCase();

      const matchesSearch =
        name.includes(query) ||
        text.includes(query) ||
        userId.includes(query);

      const matchesRating =
        ratingFilter === "all" ||
        review.rating === Number(ratingFilter);

      return matchesSearch && matchesRating;
    });
  }, [reviews, products, search, ratingFilter]);

  const deleteReview = async (review: Review) => {
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete this review?"
    );

    if (!confirmed) return;

    setDeletingId(review.id);
    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("product_reviews")
      .delete()
      .eq("id", review.id);

    if (deleteError) {
      setError("Could not delete review: " + deleteError.message);
    } else {
      setReviews((current) =>
        current.filter((item) => item.id !== review.id)
      );
      setMessage("Review deleted successfully.");
    }

    setDeletingId(null);
  };

  const averageRating =
    reviews.length > 0
      ? (
          reviews.reduce((sum, review) => sum + review.rating, 0) /
          reviews.length
        ).toFixed(1)
      : "0.0";

  const ratingCount = (rating: number) =>
    reviews.filter((review) => review.rating === rating).length;

  if (loading || !authorized) {
    return (
      <main className="min-h-screen bg-[#faf7f2] flex items-center justify-center p-6">
        <p className="text-[#795b43] font-medium">
          Checking administrator access and loading reviews...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf7f2] px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/admin"
          className="text-sm font-semibold text-[#9a6038] hover:underline"
        >
          ← Back to Admin Dashboard
        </Link>

        <div className="mt-6 mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-[#b4774c]">
              HASTKALA Administration
            </p>
            <h1 className="mt-2 text-3xl font-bold text-[#3d2b20]">
              Reviews Management
            </h1>
            <p className="mt-2 text-sm text-[#806c5d]">
              Monitor customer feedback and manage product reviews.
            </p>
          </div>

          <button
            onClick={loadReviews}
            className="rounded-xl border border-[#d9c5b3] bg-white px-5 py-3 text-sm font-semibold text-[#704b32] hover:bg-[#f5eee7]"
          >
            Refresh Reviews
          </button>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {message}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#eadfd3] bg-white p-5">
            <p className="text-sm text-[#887565]">Total Reviews</p>
            <p className="mt-2 text-3xl font-bold text-[#493426]">
              {reviews.length}
            </p>
          </div>

          <div className="rounded-2xl border border-[#eadfd3] bg-white p-5">
            <p className="text-sm text-[#887565]">Average Rating</p>
            <p className="mt-2 text-3xl font-bold text-[#493426]">
              {averageRating} / 5
            </p>
          </div>

          <div className="rounded-2xl border border-[#eadfd3] bg-white p-5">
            <p className="text-sm text-[#887565]">5-Star Reviews</p>
            <p className="mt-2 text-3xl font-bold text-[#493426]">
              {ratingCount(5)}
            </p>
          </div>

          <div className="rounded-2xl border border-[#eadfd3] bg-white p-5">
            <p className="text-sm text-[#887565]">1-Star Reviews</p>
            <p className="mt-2 text-3xl font-bold text-[#493426]">
              {ratingCount(1)}
            </p>
          </div>
        </div>

        <section className="mt-8 rounded-2xl border border-[#eadfd3] bg-white p-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold text-[#493426]">
                Search Reviews
              </label>
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search product, review or customer ID..."
                className="w-full rounded-xl border border-[#dfd1c4] px-4 py-3 text-sm outline-none focus:border-[#a96e43]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-[#493426]">
                Filter by Rating
              </label>
              <select
                value={ratingFilter}
                onChange={(event) => setRatingFilter(event.target.value)}
                className="w-full rounded-xl border border-[#dfd1c4] bg-white px-4 py-3 text-sm outline-none focus:border-[#a96e43]"
              >
                <option value="all">All Ratings</option>
                <option value="5">5 Stars</option>
                <option value="4">4 Stars</option>
                <option value="3">3 Stars</option>
                <option value="2">2 Stars</option>
                <option value="1">1 Star</option>
              </select>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-[#eee5dc] pt-4">
            <p className="text-sm text-[#806c5d]">
              Showing {filteredReviews.length} of {reviews.length} reviews
            </p>
            <button
              onClick={() => {
                setSearch("");
                setRatingFilter("all");
              }}
              className="text-sm font-semibold text-[#9a6038] hover:underline"
            >
              Clear Filters
            </button>
          </div>
        </section>

        <section className="mt-6 space-y-4">
          {filteredReviews.length === 0 ? (
            <div className="rounded-2xl border border-[#eadfd3] bg-white p-10 text-center">
              <p className="text-lg font-semibold text-[#493426]">
                No reviews found
              </p>
              <p className="mt-2 text-sm text-[#887565]">
                Reviews matching your search will appear here.
              </p>
            </div>
          ) : (
            filteredReviews.map((review) => (
              <article
                key={review.id}
                className="rounded-2xl border border-[#eadfd3] bg-white p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold text-[#493426]">
                      {productName(review.product_id)}
                    </h2>

                    <p className="mt-1 break-all text-xs text-[#9a8573]">
                      Product ID: {review.product_id}
                    </p>

                    <div className="mt-3 flex items-center gap-2">
                      <span className="text-lg tracking-wider text-amber-500">
                        {"★".repeat(
                          Math.max(0, Math.min(5, review.rating))
                        )}
                        <span className="text-gray-300">
                          {"★".repeat(
                            5 - Math.max(0, Math.min(5, review.rating))
                          )}
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-[#493426]">
                        {review.rating}/5
                      </span>
                    </div>

                    <div className="mt-4 rounded-xl bg-[#faf7f2] p-4">
                      <p className="whitespace-pre-wrap break-words text-sm leading-6 text-[#655346]">
                        {review.review_text || "No written review provided."}
                      </p>
                    </div>

                    <div className="mt-4 space-y-1 text-xs text-[#887565]">
                      <p className="break-all">
                        Customer Account ID: {review.user_id}
                      </p>
                      <p>
                        Submitted:{" "}
                        {new Date(review.created_at).toLocaleString("en-IN")}
                      </p>
                      <p className="break-all">Review ID: {review.id}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => deleteReview(review)}
                    disabled={deletingId === review.id}
                    className="shrink-0 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deletingId === review.id
                      ? "Deleting..."
                      : "Delete Review"}
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      </div>
    </main>
  );
}
