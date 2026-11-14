
import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in before placing an order." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const {
      fullName,
      phone,
      email,
      address,
      landmark,
      city,
      state,
      pincode,
      items,
    } = body;

    if (
      !fullName ||
      !phone ||
      !address ||
      !city ||
      !state ||
      !pincode ||
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 50
    ) {
      return NextResponse.json(
        { error: "Please provide valid delivery details and cart items." },
        { status: 400 }
      );
    }

    const validItems = items.every(
      (item: { product_id?: string; quantity?: number }) =>
        typeof item.product_id === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          item.product_id
        ) &&
        Number.isInteger(item.quantity) &&
        Number(item.quantity) > 0 &&
        Number(item.quantity) <= 99
    );

    if (!validItems) {
      return NextResponse.json(
        { error: "Invalid product or quantity in your shopping bag." },
        { status: 400 }
      );
    }

    const { data: orderId, error } = await supabase.rpc(
      "place_hastkala_order",
      {
        p_full_name: String(fullName).trim(),
        p_phone: String(phone).trim(),
        p_email: email ? String(email).trim() : null,
        p_address: String(address).trim(),
        p_landmark: landmark ? String(landmark).trim() : null,
        p_city: String(city).trim(),
        p_state: String(state).trim(),
        p_pincode: String(pincode).trim(),
        p_items: items.map(
          (item: { product_id: string; quantity: number }) => ({
            product_id: item.product_id,
            quantity: item.quantity,
          })
        ),
      }
    );

    if (error) {
      console.error("Order creation error:", error);

      return NextResponse.json(
        { error: error.message || "Unable to place your order." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        orderId,
        message: "Your order has been placed successfully!",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Checkout API error:", error);

    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
