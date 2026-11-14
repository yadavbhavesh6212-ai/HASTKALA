
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";

type Artisan = {
  id: string;
  user_id: string;
  shop_name: string | null;
  artisan_name: string | null;
  bio: string | null;
  city: string | null;
  state: string | null;
  profile_image_url: string | null;
  banner_image_url: string | null;
  created_at: string;
};

export default function AdminArtisansPage() {
  const [artisans, setArtisans] = useState<Artisan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [authorized, setAuthorized] = useState(false);

  const supabase = createClient();

  const loadArtisans = useCallback(async () => {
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
      setError("Administrator permission is required.");
      setLoading(false);
      return;
    }

    setAuthorized(true);

    const { data, error: artisanError } = await supabase
      .from("artisan_profiles")
      .select(
        "id, user_id, shop_name, artisan_name, bio, city, state, profile_image_url, banner_image_url, created_at"
      )
      .order("created_at", { ascending: false });

    if (artisanError) {
      setError(artisanError.message);
      setLoading(false);
      return;
    }

    setArtisans((data || []) as Artisan[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadArtisans();
  }, [loadArtisans]);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f8f5ef] flex items-center justify-center">
        <p className="font-semibold text-[#713b27]">
          Loading artisan profiles...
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
          <p className="mt-3 text-gray-600">{error}</p>
          <Link href="/admin" className="text-[#8b4b32] underline mt-5 inline-block">
            Back to Admin Dashboard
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
              Administrator · Artisan Management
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
              Manage Artisans
            </h1>
            <p className="text-gray-500 mt-2">
              View artisan shops and their profile information.
            </p>
          </div>

          <button
            onClick={loadArtisans}
            className="bg-[#8b4b32] hover:bg-[#713b27] text-white px-5 py-3 rounded-lg font-semibold"
          >
            Refresh Artisans
          </button>
        </div>

        <div className="bg-white rounded-xl p-5 border border-[#eadfd5] mb-8">
          <p className="text-sm text-gray-500">Total Artisan Profiles</p>
          <p className="text-3xl font-bold text-[#713b27] mt-2">
            {artisans.length}
          </p>
        </div>

        {error && (
          <div className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700">
            {error}
          </div>
        )}

        {artisans.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-[#eadfd5]">
            <div className="text-5xl mb-4">🏪</div>
            <h2 className="text-xl font-bold text-[#35251e]">
              No artisan profiles found
            </h2>
            <p className="text-gray-500 mt-2">
              Artisan profiles will appear here when artisans create their shops.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {artisans.map((artisan) => (
              <article
                key={artisan.id}
                className="bg-white rounded-2xl overflow-hidden border border-[#eadfd5] shadow-sm"
              >
                <div className="h-36 bg-[#eadfd5]">
                  {artisan.banner_image_url ? (
                    <img
                      src={artisan.banner_image_url}
                      alt={`${artisan.shop_name || "Artisan"} banner`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="h-full flex items-center justify-center text-4xl">
                      🎨
                    </div>
                  )}
                </div>

                <div className="px-5 pb-5">
                  <div className="-mt-12 mb-3">
                    {artisan.profile_image_url ? (
                      <img
                        src={artisan.profile_image_url}
                        alt={artisan.artisan_name || "Artisan"}
                        className="w-24 h-24 rounded-full object-cover border-4 border-white bg-white"
                      />
                    ) : (
                      <div className="w-24 h-24 rounded-full border-4 border-white bg-[#f5eee7] flex items-center justify-center text-4xl">
                        👨‍🎨
                      </div>
                    )}
                  </div>

                  <h2 className="text-xl font-bold text-[#35251e]">
                    {artisan.shop_name || "Unnamed Shop"}
                  </h2>

                  <p className="text-sm text-[#8b4b32] font-medium mt-1">
                    {artisan.artisan_name || "Artisan name not provided"}
                  </p>

                  <p className="text-sm text-gray-500 mt-3">
                    📍 {[artisan.city, artisan.state].filter(Boolean).join(", ") || "Location not provided"}
                  </p>

                  <p className="text-sm text-gray-600 mt-4 line-clamp-4">
                    {artisan.bio || "No biography provided yet."}
                  </p>

                  <div className="mt-5 pt-4 border-t border-[#eadfd5]">
                    <p className="text-xs text-gray-400 break-all">
                      Profile ID: {artisan.id}
                    </p>
                    <p className="text-xs text-gray-400 break-all mt-2">
                      Account ID: {artisan.user_id}
                    </p>
                    <p className="text-xs text-gray-400 mt-2">
                      Joined:{" "}
                      {new Date(artisan.created_at).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
