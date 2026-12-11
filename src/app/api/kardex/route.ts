import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const productId = new URL(request.url).searchParams.get("product_id");
  if (!productId) return NextResponse.json({ error: "Falta product_id" }, { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("inventory_movements")
    .select(
      "*, creator:profiles(full_name), transaction:transactions(transaction_date, performed_by, client:clients(name), service:services(name))"
    )
    .eq("product_id", productId)
    .order("created_at", { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data });
}
