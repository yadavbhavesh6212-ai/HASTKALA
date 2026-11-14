
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type ArtisanProfile = {
  shop_name: string;
  artisan_name: string;
  bio: string;
  city: string;
  state: string;
  profile_image_url: string;
  banner_image_url: string;
};

const emptyProfile: ArtisanProfile = {
  shop_name: "",
  artisan_name: "",
  bio: "",
  city: "",
  state: "",
  profile_image_url: "",
  banner_image_url: "",
};

export default function SellerProfilePage() {
  const router = useRouter();
  const supabase = createClient();

  const [profile, setProfile] = useState<ArtisanProfile>(emptyProfile);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (!active) return;

      if (authError || !user) {
        router.push("/auth");
        return;
      }

      setUserId(user.id);

      const { data, error: profileError } = await supabase
        .from("artisan_profiles")
        .select(
          "shop_name, artisan_name, bio, city, state, profile_image_url, banner_image_url"
        )
        .eq("user_id", user.id)
        .maybeSingle();

      if (!active) return;

      if (profileError) {
        console.error(profileError);
        setError("Unable to load your artisan profile.");
      } else if (data) {
        setProfile({
          shop_name: data.shop_name || "",
          artisan_name: data.artisan_name || "",
          bio: data.bio || "",
          city: data.city || "",
          state: data.state || "",
          profile_image_url: data.profile_image_url || "",
          banner_image_url: data.banner_image_url || "",
        });
      }

      setLoading(false);
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, [router, supabase]);

  function updateField(
    field: keyof ArtisanProfile,
    value: string
  ) {
    setProfile((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!userId) {
      setError("Please sign in again.");
      return;
    }

    if (!profile.shop_name.trim() || !profile.artisan_name.trim()) {
      setError("Shop name and artisan name are required.");
      return;
    }

    setSaving(true);
    setMessage("");
    setError("");

    const { error: saveError } = await supabase
      .from("artisan_profiles")
      .upsert(
        {
          user_id: userId,
          shop_name: profile.shop_name.trim(),
          artisan_name: profile.artisan_name.trim(),
          bio: profile.bio.trim(),
          city: profile.city.trim(),
          state: profile.state.trim(),
          profile_image_url: profile.profile_image_url.trim() || null,
          banner_image_url: profile.banner_image_url.trim() || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (saveError) {
      console.error(saveError);
      setError("Unable to save your profile. Please try again.");
    } else {
      setMessage("Your artisan profile has been saved successfully!");
    }

    setSaving(false);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#fbf9f5]">
        <p className="text-[#6c6257]">Loading your profile...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fbf9f5] text-[#29251f]">
      <header className="border-b border-[#e9e1d6] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
          <Link
            href="/"
            className="text-xl font-black tracking-[0.16em] text-[#a34f32]"
          >
            HASTKALA.
          </Link>

          <Link
            href="/seller/orders"
            className="rounded-full border border-[#d9cfc1] px-4 py-2 text-sm"
          >
            Seller orders
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-5 py-10 md:py-14">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#a34f32]">
          SELLER DASHBOARD
        </p>

        <h1 className="mt-3 text-3xl font-bold md:text-4xl">
          Your Artisan Profile
        </h1>

        <p className="mt-3 text-sm leading-7 text-[#6c6257]">
          Tell customers about your craft, your shop, and the story behind
          your handmade creations.
        </p>

        <form
          onSubmit={saveProfile}
          className="mt-9 space-y-6 rounded-3xl border border-[#e9e1d6] bg-white p-6 shadow-sm md:p-9"
        >
          <div>
            <label className="mb-2 block text-sm font-semibold">
              Shop name *
            </label>
            <input
              required
              maxLength={100}
              value={profile.shop_name}
              onChange={(event) =>
                updateField("shop_name", event.target.value)
              }
              placeholder="Example: Rajasthan Handicraft Studio"
              className="w-full rounded-xl border border-[#d9cfc1] px-4 py-3 text-sm outline-none focus:border-[#a34f32]"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              Artisan name *
            </label>
            <input
              required
              maxLength={100}
              value={profile.artisan_name}
              onChange={(event) =>
                updateField("artisan_name", event.target.value)
              }
              placeholder="Your name"
              className="w-full rounded-xl border border-[#d9cfc1] px-4 py-3 text-sm outline-none focus:border-[#a34f32]"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              About your craft
            </label>
            <textarea
              rows={5}
              maxLength={2000}
              value={profile.bio}
              onChange={(event) => updateField("bio", event.target.value)}
              placeholder="Tell customers about your journey, techniques, and traditions..."
              className="w-full rounded-xl border border-[#d9cfc1] px-4 py-3 text-sm outline-none focus:border-[#a34f32]"
            />
            <p className="mt-1 text-right text-xs text-[#81776b]">
              {profile.bio.length}/2000
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold">
                City
              </label>
              <input
                maxLength={100}
                value={profile.city}
                onChange={(event) => updateField("city", event.target.value)}
                placeholder="Example: Jaipur"
                className="w-full rounded-xl border border-[#d9cfc1] px-4 py-3 text-sm outline-none focus:border-[#a34f32]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">
                State
              </label>
              <input
                maxLength={100}
                value={profile.state}
                onChange={(event) => updateField("state", event.target.value)}
                placeholder="Example: Rajasthan"
                className="w-full rounded-xl border border-[#d9cfc1] px-4 py-3 text-sm outline-none focus:border-[#a34f32]"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              Profile image URL
            </label>
            <input
              type="url"
              value={profile.profile_image_url}
              onChange={(event) =>
                updateField("profile_image_url", event.target.value)
              }
              placeholder="https://example.com/profile.jpg"
              className="w-full rounded-xl border border-[#d9cfc1] px-4 py-3 text-sm outline-none focus:border-[#a34f32]"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              Shop banner image URL
            </label>
            <input
              type="url"
              value={profile.banner_image_url}
              onChange={(event) =>
                updateField("banner_image_url", event.target.value)
              }
              placeholder="https://example.com/banner.jpg"
              className="w-full rounded-xl border border-[#d9cfc1] px-4 py-3 text-sm outline-none focus:border-[#a34f32]"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
              {error}
            </p>
          )}

          {message && (
            <p className="rounded-xl bg-green-50 p-4 text-sm text-green-700">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-[#a34f32] px-6 py-4 text-sm font-semibold text-white transition hover:bg-[#87412b] disabled:opacity-50"
          >
            {saving ? "Saving profile..." : "Save Artisan Profile"}
          </button>
        </form>
      </div>
    </main>
  );
}
