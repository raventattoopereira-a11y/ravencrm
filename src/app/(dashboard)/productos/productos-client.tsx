"use client";

import { useMemo, useState } from "react";
import { Button, Card, CardTitle, Input, Label } from "@/components/ui/primitives";
import { formatCOP } from "@/lib/utils";
import type { Product } from "@/lib/types/database";
import { Plus, Pencil, Trash2, Search } from "lucide-react";

const emptyForm = {
  id: "",
  name: "",
  sku: "",
  category: "General",
  unit: "unidad",
  cost_price: 0,
  sale_price: 0,
};

type FormState = typeof emptyForm;

export function ProductosClient({ initialProducts }: { initialProducts: Product[] }) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))).sort(),
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => p.is_active)
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  }, [products, search]);

  function openNew() {
    setForm(emptyForm);
    setError(null);
    setShowForm(true);
  }

  function openEdit(p: Product) {
    setForm({
      id: p.id,
      name: p.name,
      sku: p.sku ?? "",
      category: p.category,
      unit: p.unit,
      cost_price: p.cost_price,
      sale_price: p.sale_price,
    });
    setError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const payload = {
      name: form.name,
      sku: form.sku || null,
      category: form.category,
      unit: form.unit,
      cost_price: Number(form.cost_price),
      sale_price: Number(form.sale_price),
    };
    try {
      const res = await fetch(form.id ? `/api/products/${form.id}` : "/api/products", {
        method: form.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No se pudo guardar el producto");
      setProducts((prev) =>
        form.id ? prev.map((p) => (p.id === form.id ? json.data : p)) : [...prev, json.data]
      );
      setShowForm(false);
      setForm(emptyForm);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeactivate(id: string) {
    if (!confirm("¿Eliminar este producto? Dejará de aparecer en inventario y en ventas.")) return;
    const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
    if (res.ok) setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, is_active: false } : p)));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Productos</h1>
          <p className="text-sm text-muted">
            Catálogo de productos. Las cantidades se asignan en Inventario.
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus size={16} /> Nuevo producto
        </Button>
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

      {showForm && (
        <Card>
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Label>Nombre</Label>
              <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <Label>SKU (opcional)</Label>
              <Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
            </div>
            <div>
              <Label>Categoría</Label>
              <Input
                list="product-categories"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
              <datalist id="product-categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <Label>Unidad</Label>
              <Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            </div>
            <div />
            <div>
              <Label>Precio de costo</Label>
              <Input
                type="number"
                min={0}
                value={form.cost_price}
                onChange={(e) => setForm({ ...form, cost_price: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>Precio de venta</Label>
              <Input
                type="number"
                min={0}
                value={form.sale_price}
                onChange={(e) => setForm({ ...form, sale_price: Number(e.target.value) })}
              />
            </div>
            <div className="flex items-end gap-2 sm:col-span-3">
              <Button type="submit" disabled={submitting}>
                {submitting ? "Guardando…" : form.id ? "Guardar cambios" : "Crear producto"}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>
                Cancelar
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card>
        <CardTitle>Productos ({filtered.length})</CardTitle>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted">
                <th className="py-2 pr-3">Nombre</th>
                <th className="py-2 pr-3">Categoría</th>
                <th className="py-2 pr-3">Unidad</th>
                <th className="py-2 pr-3">Costo</th>
                <th className="py-2 pr-3">Precio venta</th>
                <th className="py-2 pr-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id} className="border-b border-border/60">
                  <td className="py-2 pr-3 font-medium">{p.name}</td>
                  <td className="py-2 pr-3 text-muted">{p.category}</td>
                  <td className="py-2 pr-3 text-muted">{p.unit}</td>
                  <td className="py-2 pr-3">{formatCOP(p.cost_price)}</td>
                  <td className="py-2 pr-3">{formatCOP(p.sale_price)}</td>
                  <td className="py-2 pr-3">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => openEdit(p)} className="text-muted hover:text-foreground">
                        <Pencil size={15} />
                      </button>
                      <button onClick={() => handleDeactivate(p.id)} className="text-muted hover:text-accent">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-sm text-muted">
                    No hay productos. Crea el primero con “Nuevo producto”.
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
