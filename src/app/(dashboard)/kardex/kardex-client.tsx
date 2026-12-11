"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardTitle, Input, Badge } from "@/components/ui/primitives";
import type { MovementReason, Product } from "@/lib/types/database";
import { Search } from "lucide-react";

type Movement = {
  id: string;
  quantity_change: number;
  reason: MovementReason;
  notes: string | null;
  created_at: string;
  creator: { full_name: string | null } | null;
  transaction: {
    transaction_date: string;
    performed_by: string | null;
    client: { name: string } | null;
    service: { name: string } | null;
  } | null;
};

const REASON_LABEL: Record<MovementReason, string> = {
  venta: "Venta",
  perforacion: "Perforación",
  joyeria: "Joyería",
  compra: "Compra",
  ajuste: "Ajuste",
  egreso_inicial: "Saldo inicial",
};

function detail(m: Movement) {
  const parts: string[] = [];
  if (m.transaction?.service?.name) parts.push(m.transaction.service.name);
  if (m.transaction?.client?.name) parts.push(`Cliente: ${m.transaction.client.name}`);
  if (m.transaction?.performed_by) parts.push(`Artista: ${m.transaction.performed_by}`);
  if (m.notes) parts.push(m.notes);
  return parts.join(" · ") || "—";
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" });
}

export function KardexClient({ products }: { products: Product[] }) {
  const [search, setSearch] = useState("");
  const [productId, setProductId] = useState("");
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
    );
  }, [products, search]);

  const selected = products.find((p) => p.id === productId) ?? null;

  useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/kardex?product_id=${productId}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "No se pudo cargar el kardex");
        if (!cancelled) setMovements(json.data);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Error inesperado");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [productId]);

  const rows = useMemo(
    () =>
      movements.reduce<{ m: Movement; saldo: number }[]>((acc, m) => {
        const prev = acc.length ? acc[acc.length - 1].saldo : 0;
        acc.push({ m, saldo: prev + Number(m.quantity_change) });
        return acc;
      }, []),
    [movements]
  );

  const totalIn = movements.filter((m) => m.quantity_change > 0).reduce((a, m) => a + Number(m.quantity_change), 0);
  const totalOut = movements.filter((m) => m.quantity_change < 0).reduce((a, m) => a + -Number(m.quantity_change), 0);
  const saldoFinal = rows.length ? rows[rows.length - 1].saldo : 0;
  const mismatch = selected && !loading && Number(selected.stock_quantity) !== saldoFinal;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Kardex</h1>
        <p className="text-sm text-muted">Entradas, salidas y saldo de cada producto.</p>
      </div>

      <Card>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto o categoría…"
              className="pl-9"
            />
          </div>
          <select
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value);
              setMovements([]);
            }}
            className="h-10 w-full rounded-lg border border-border bg-surface-2 px-3 text-sm"
          >
            <option value="">Selecciona un producto…</option>
            {matches.map((p) => (
              <option key={p.id} value={p.id}>
                {p.category} · {p.name} ({p.stock_quantity})
              </option>
            ))}
          </select>
        </div>
      </Card>

      {error && (
        <p className="rounded-lg border border-red-900 bg-red-950 px-3 py-2 text-sm text-red-300">{error}</p>
      )}

      {selected && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>
              {selected.name} <span className="text-sm font-normal text-muted">· {selected.category}</span>
            </CardTitle>
            <div className="flex flex-wrap gap-2 text-xs">
              <Badge tone="success">Entradas: {totalIn}</Badge>
              <Badge tone="danger">Salidas: {totalOut}</Badge>
              <Badge>Saldo: {saldoFinal}</Badge>
            </div>
          </div>

          {mismatch && (
            <p className="mt-3 rounded-lg border border-yellow-900 bg-yellow-950 px-3 py-2 text-xs text-yellow-300">
              El saldo del kardex ({saldoFinal}) no coincide con el stock actual ({selected.stock_quantity}).
              Corre <code>supabase/kardex.sql</code> en Supabase para registrar el saldo inicial.
            </p>
          )}

          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted">
                  <th className="py-2 pr-3">Fecha</th>
                  <th className="py-2 pr-3">Movimiento</th>
                  <th className="py-2 pr-3">Detalle</th>
                  <th className="py-2 pr-3 text-right">Entrada</th>
                  <th className="py-2 pr-3 text-right">Salida</th>
                  <th className="py-2 pr-3 text-right">Saldo</th>
                  <th className="py-2 pr-3">Registró</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ m, saldo }) => {
                  const q = Number(m.quantity_change);
                  return (
                    <tr key={m.id} className="border-b border-border/60">
                      <td className="whitespace-nowrap py-2 pr-3 text-muted">{fmtDate(m.created_at)}</td>
                      <td className="py-2 pr-3">{REASON_LABEL[m.reason]}</td>
                      <td className="py-2 pr-3 text-muted">{detail(m)}</td>
                      <td className="py-2 pr-3 text-right text-green-400">{q > 0 ? q : ""}</td>
                      <td className="py-2 pr-3 text-right text-red-400">{q < 0 ? -q : ""}</td>
                      <td className="py-2 pr-3 text-right font-medium">{saldo}</td>
                      <td className="py-2 pr-3 text-muted">{m.creator?.full_name ?? "—"}</td>
                    </tr>
                  );
                })}
                {!loading && rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-sm text-muted">
                      Este producto aún no tiene movimientos.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-sm text-muted">
                      Cargando…
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
