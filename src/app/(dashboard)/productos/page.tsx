import { createClient } from "@/lib/supabase/server";
import { ProductosClient } from "./productos-client";
import type { Product } from "@/lib/types/database";

export default async function ProductosPage() {
  const supabase = await createClient();
  const { data } = (await supabase.from("products").select("*").order("name")) as unknown as {
    data: Product[] | null;
  };

  return <ProductosClient initialProducts={data ?? []} />;
}
