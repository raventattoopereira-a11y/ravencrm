"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { Button, Card, CardTitle, Input, Badge } from "@/components/ui/primitives";
import type { Product } from "@/lib/types/database";
import { Search, AlertTriangle, Check } from "lucide-react";

type Draft = { stock: string; min: string };

export function InventarioClient({ initialProducts }: { initialProducts: Product[] }) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => p.is_active)
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
      .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  }, [products, search]);

  function draftOf(p: Product): Draft {
    return drafts[p.id] ?? { stock: String(p.stock_quantity), min: String(p.min_stock) };
  }

  function setDraft(p: Product, patch: Partial<Draft>) {
    setDrafts((prev) => ({ ...prev, [p.id]: { ...draftOf(p), ...patch } }));
  }

  function isDirty(p: Product) {
    const d = drafts[p.id];
    return !!d && (Number(d.stock) !== Number(p.stock_quantity) || Number(d.min) !== Number(p.min_stock));
  }

  async function save(p: Product) {
    const d = draftOf(p);
    const stock = Number(d.stock);
    const min = Number(d.min);
    if (!Number.isFinite(stock) || stock < 0 || !Number.isFinite(min) || min < 0) {
      setError("Las cantidades deben ser números mayores o iguales a 0");
      return;
    }
    setSaving(p.id);
    setError(null);
    try {
      const res = await fetch(`/api/products/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock_quantity: stock, min_stock: min }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No se pudo guardar");
      setProducts((prev) => prev.map((x) => (x.id === p.id ? json.data : x)));
      setDrafts((prev) => {
        const { [p.id]: _removed, ...rest } = prev;
        void _removed;
        return rest;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Inventario</h1>
          <p className="text-sm text-muted">Asigna cantidades y mínimos a tus productos.</p>
        </div>
        <Link href="/productos">
          <Button variant="secondary">Administrar productos</Button>
        </Link>
      </div>

      <div className="relative max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre o categoría…"
          className="pl-9"
        />
      </div>

      {error && (
        <p className="rounded-lg border border-red-900 bg-red-950 px-3 py-2 text-sm text-red-300">{error}</p>
      )}

      <Card>
        <CardTitle>Existencias ({filtered.length})</CardTitle>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted">
                <th className="py-2 pr-3">Producto</th>
                <th className="py-2 pr-3">Categoría</th>
                <th className="py-2 pr-3">Cantidad</th>
                <th className="py-2 pr-3">Mínimo</th>
                <th className="py-2 pr-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p, i) => {
                const d = draftOf(p);
                const low = Number(p.stock_quantity) <= Number(p.min_stock);
                return (
                  <Fragment key={p.id}>
                  {(i === 0 || filtered[i - 1].category !== p.category) && (
                    <tr className="bg-surface-2/60">
                      <td colSpan={5} className="px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                        {p.category}
                      </td>
                    </tr>
                  )}
                  <tr className="border-b border-border/60">
                    <td className="py-2 pr-3 font-medium">
                      <span className="flex items-center gap-1.5">
                        {p.name}
                        {low && (
                          <Badge tone="warning">
                            <AlertTriangle size={10} className="mr-1" />
                            bajo
                          </Badge>
                        )}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-muted">{p.category}</td>
                    <td className="py-2 pr-3">
                      <Input
                        type="number"
                        min={0}
                        value={d.stock}
                        onChange={(e) => setDraft(p, { stock: e.target.value })}
                        className="w-24"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <Input
                        type="number"
                        min={0}
                        value={d.min}
                        onChange={(e) => setDraft(p, { min: e.target.value })}
                        className="w-24"
                      />
                    </td>
                    <td className="py-2 pr-3 text-right">
                      {isDirty(p) && (
                        <Button onClick={() => save(p)} disabled={saving === p.id}>
                          <Check size={14} /> {saving === p.id ? "…" : "Guardar"}
                        </Button>
                      )}
                    </td>
                  </tr>
                  </Fragment>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-sm text-muted">
                    No hay productos. Créalos primero en{" "}
                    <Link href="/productos" className="underline">
                      Productos
                    </Link>
                    .
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
