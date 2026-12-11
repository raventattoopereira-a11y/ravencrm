import { createClient } from "@/lib/supabase/server";
import { KardexClient } from "./kardex-client";
import type { Product } from "@/lib/types/database";

export default async function KardexPage() {
  const supabase = await createClient();
  const { data } = (await supabase
    .from("products")
    .select("*")
    .eq("is_active", true)
    .order("category")
    .order("name")) as unknown as { data: Product[] | null };

  return <KardexClient products={data ?? []} />;
}
