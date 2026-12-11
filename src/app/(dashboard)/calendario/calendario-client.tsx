"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, ExternalLink, MapPin, Plus, Unlink } from "lucide-react";
import type { CalendarEventLite } from "@/lib/google/calendar";
import { cn } from "@/lib/utils";

const ERROR_MESSAGES: Record<string, string> = {
  no_refresh_token:
    "Google no devolvió un token de actualización. Ve a myaccount.google.com/permissions, revoca el acceso de la app e inténtalo de nuevo.",
  exchange_failed: "No se pudo completar la conexión con Google. Intenta de nuevo.",
  missing_code: "La autorización de Google no se completó.",
};

const WEEKDAYS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const GRID_DAYS = 42; // 6 semanas, siempre

/* ---------- utilidades de fecha (todo en hora local) ---------- */

const pad = (n: number) => String(n).padStart(2, "0");
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// "2026-12-12" (evento de todo el día) se interpreta como día local, no como UTC.
function parseGoogleDate(value: string): { date: Date; allDay: boolean } {
  if (value.length === 10) {
    const [y, m, d] = value.split("-").map(Number);
    return { date: new Date(y, m - 1, d), allDay: true };
  }
  return { date: new Date(value), allDay: false };
}

interface ParsedEvent extends CalendarEventLite {
  startDate: Date;
  endDate: Date;
  allDay: boolean;
  firstDay: Date;
  lastDay: Date;
}

function parseEvent(ev: CalendarEventLite): ParsedEvent | null {
  if (!ev.start) return null;
  const s = parseGoogleDate(ev.start);
  const e = ev.end ? parseGoogleDate(ev.end) : s;
  const firstDay = startOfDay(s.date);
  let lastDay: Date;
  if (s.allDay) {
    lastDay = addDays(startOfDay(e.date), -1); // el fin de un evento de todo el día es exclusivo
  } else {
    const endsAtMidnight = e.date.getHours() === 0 && e.date.getMinutes() === 0 && e.date > s.date;
    lastDay = startOfDay(endsAtMidnight ? new Date(e.date.getTime() - 1) : e.date);
  }
  if (lastDay < firstDay) lastDay = firstDay;
  return { ...ev, startDate: s.date, endDate: e.date, allDay: s.allDay, firstDay, lastDay };
}

// "11a", "7p", "2:30p" como el calendario de Google
function shortTime(d: Date) {
  const h = d.getHours();
  const m = d.getMinutes();
  const h12 = h % 12 || 12;
  return `${h12}${m ? ":" + pad(m) : ""}${h < 12 ? "a" : "p"}`;
}

function longTime(d: Date) {
  return d.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function gridStart(year: number, month: number) {
  const first = new Date(year, month, 1);
  return addDays(first, -first.getDay()); // la semana empieza el domingo
}

function toLocalInput(d: Date) {
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* ---------- componente ---------- */

export function CalendarioClient({ isAdmin, connected }: { isAdmin: boolean; connected: boolean }) {
  const searchParams = useSearchParams();
  const errorCode = searchParams.get("error");
  const justConnected = searchParams.get("connected");

  const today = useMemo(() => startOfDay(new Date()), []);
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selected, setSelected] = useState<Date>(today);
  const [events, setEvents] = useState<CalendarEventLite[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const cache = useRef(new Map<string, CalendarEventLite[]>());

  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState("");
  const [location, setLocation] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  const days = useMemo(() => {
    const first = gridStart(cursor.year, cursor.month);
    return Array.from({ length: GRID_DAYS }, (_, i) => addDays(first, i));
  }, [cursor]);

  // Pide al servidor los eventos del mes visible (incluye los días de relleno).
  useEffect(() => {
    if (!connected) return;
    const key = `${cursor.year}-${cursor.month}`;
    const cached = cache.current.get(key);
    if (cached && reloadTick === 0) {
      setEvents(cached);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      setFetchError(null);
      try {
        const from = days[0].toISOString();
        const to = addDays(days[days.length - 1], 1).toISOString();
        const res = await fetch(`/api/google/events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "No se pudieron cargar las citas");
        if (cancelled) return;
        cache.current.set(key, json.data ?? []);
        setEvents(json.data ?? []);
      } catch (err) {
        if (!cancelled) setFetchError(err instanceof Error ? err.message : "Error inesperado");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [connected, cursor, days, reloadTick]);

  const byDay = useMemo(() => {
    const map = new Map<string, ParsedEvent[]>();
    for (const raw of events) {
      const ev = parseEvent(raw);
      if (!ev) continue;
      for (let d = ev.firstDay, i = 0; d <= ev.lastDay && i < GRID_DAYS; d = addDays(d, 1), i++) {
        const k = dayKey(d);
        const list = map.get(k) ?? [];
        list.push(ev);
        map.set(k, list);
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.startDate.getTime() - b.startDate.getTime());
    }
    return map;
  }, [events]);

  const selectedEvents = byDay.get(dayKey(selected)) ?? [];

  function goMonth(delta: number) {
    setCursor((c) => {
      const d = new Date(c.year, c.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
    setReloadTick(0);
  }

  function goToday() {
    setCursor({ year: today.getFullYear(), month: today.getMonth() });
    setSelected(today);
    setReloadTick(0);
  }

  function selectDay(d: Date) {
    setSelected(d);
    // Si tocas un día de relleno del mes anterior o siguiente, el calendario se mueve a ese mes
    if (d.getMonth() !== cursor.month) {
      setCursor({ year: d.getFullYear(), month: d.getMonth() });
      setReloadTick(0);
    }
  }

  function openFormFor(d: Date) {
    const s = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 11, 0);
    const e = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0);
    setStart(toLocalInput(s));
    setEnd(toLocalInput(e));
    setShowForm(true);
  }

  async function handleDisconnect() {
    if (!confirm("¿Desconectar Google Calendar del CRM?")) return;
    await fetch("/api/google/disconnect", { method: "POST" });
    window.location.reload();
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/google/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary,
          location: location || undefined,
          startISO: new Date(start).toISOString(),
          endISO: new Date(end).toISOString(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No se pudo crear la cita");
      cache.current.clear();
      setReloadTick((t) => t + 1);
      // Salta al día de la cita nueva para que la veas de inmediato
      const created = new Date(start);
      setSelected(startOfDay(created));
      setCursor({ year: created.getFullYear(), month: created.getMonth() });
      setShowForm(false);
      setSummary("");
      setLocation("");
      setStart("");
      setEnd("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setSubmitting(false);
    }
  }

  if (!connected) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold">Calendario</h1>
          <p className="text-sm text-muted">Conecta Google Calendar para ver y crear citas desde cualquier parte.</p>
        </div>
        <Card className="text-center">
          <CalendarDays className="mx-auto mb-3 text-muted" size={32} />
          <p className="mb-4 text-sm text-muted">
            {errorCode
              ? ERROR_MESSAGES[errorCode] ?? "Ocurrió un error al conectar Google Calendar."
              : "Aún no hay ningún calendario de Google conectado a este CRM."}
          </p>
          {isAdmin ? (
            <a href="/api/google/oauth">
              <Button>Conectar Google Calendar</Button>
            </a>
          ) : (
            <p className="text-xs text-muted">Pide a un administrador que conecte el calendario.</p>
          )}
        </Card>
      </div>
    );
  }

  const monthTitle = capitalize(
    new Date(cursor.year, cursor.month, 1).toLocaleDateString("es-CO", { month: "long", year: "numeric" })
  );
  const selectedTitle = capitalize(
    selected.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" })
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Calendario</h1>
          <p className="text-sm text-muted">Citas del calendario conectado.</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => (showForm ? setShowForm(false) : openFormFor(selected))}>
            <Plus size={16} /> Nueva cita
          </Button>
          {isAdmin && (
            <Button variant="secondary" onClick={handleDisconnect}>
              <Unlink size={16} /> Desconectar
            </Button>
          )}
        </div>
      </div>

      {justConnected && (
        <p className="rounded-lg border border-green-900 bg-green-950 px-3 py-2 text-sm text-green-300">
          Google Calendar conectado correctamente.
        </p>
      )}
      {(error || fetchError) && (
        <p className="rounded-lg border border-red-900 bg-red-950 px-3 py-2 text-sm text-red-300">
          {error ?? fetchError}
        </p>
      )}

      {showForm && (
        <Card className="reveal">
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label>Título</Label>
              <Input required value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Cita — Perforación oreja" />
            </div>
            <div>
              <Label>Inicio</Label>
              <Input required type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div>
              <Label>Fin</Label>
              <Input required type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label>Ubicación (opcional)</Label>
              <Input value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={submitting}>
                {submitting ? "Creando…" : "Crear cita"}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>
                Cancelar
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="p-3 sm:p-5">
        {/* Barra del mes */}
        <div className="mb-4 flex items-center gap-2">
          <h2 className="mr-auto text-lg font-semibold tracking-tight">{monthTitle}</h2>
          {loading && <span className="text-xs text-muted">Cargando…</span>}
          <Button variant="secondary" size="sm" onClick={goToday}>
            Hoy
          </Button>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={() => goMonth(-1)} aria-label="Mes anterior">
              <ChevronLeft size={18} />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => goMonth(1)} aria-label="Mes siguiente">
              <ChevronRight size={18} />
            </Button>
          </div>
        </div>

        {/* Cuadrícula */}
        <div className="overflow-hidden rounded-xl border border-border">
          <div className="grid grid-cols-7 border-b border-border bg-surface-2/60">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-2 text-center text-[11px] font-medium uppercase tracking-wide text-muted">
                {w}
              </div>
            ))}
          </div>

          <div key={`${cursor.year}-${cursor.month}`} className="reveal grid grid-cols-7">
            {days.map((d, i) => {
              const k = dayKey(d);
              const list = byDay.get(k) ?? [];
              const inMonth = d.getMonth() === cursor.month;
              const isToday = k === dayKey(today);
              const isSelected = k === dayKey(selected);
              return (
                <div
                  key={k}
                  role="button"
                  tabIndex={0}
                  onClick={() => selectDay(d)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      selectDay(d);
                    }
                  }}
                  className={cn(
                    "min-h-[3.75rem] cursor-pointer border-border p-1 outline-none transition-colors duration-150 sm:min-h-[6.75rem] sm:p-1.5",
                    i % 7 !== 6 && "border-r",
                    i < GRID_DAYS - 7 && "border-b",
                    !inMonth && "bg-background/40",
                    isSelected ? "bg-accent/10" : "hover:bg-surface-2/50",
                    "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60"
                  )}
                >
                  <div className="flex justify-center sm:justify-start">
                    <span
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium",
                        isToday ? "bg-accent text-accent-foreground" : inMonth ? "text-foreground" : "text-muted/50"
                      )}
                    >
                      {d.getDate()}
                    </span>
                  </div>

                  {/* Escritorio: etiquetas con la hora y el título */}
                  <div className="mt-1 hidden space-y-0.5 sm:block">
                    {list.slice(0, 3).map((ev) => (
                      <div
                        key={ev.id + k}
                        title={ev.summary}
                        className={cn(
                          "truncate rounded border-l-2 border-accent px-1.5 py-0.5 text-[11px] leading-tight",
                          ev.allDay ? "bg-accent text-accent-foreground" : "bg-accent/15 text-foreground",
                          !inMonth && "opacity-60"
                        )}
                      >
                        {!ev.allDay && <span className="mr-1 text-muted">{shortTime(ev.startDate)}</span>}
                        {ev.summary}
                      </div>
                    ))}
                    {list.length > 3 && <p className="px-1 text-[11px] font-medium text-muted">+{list.length - 3} más</p>}
                  </div>

                  {/* Celular: puntos, el detalle sale abajo */}
                  <div className="mt-1 flex justify-center gap-0.5 sm:hidden">
                    {list.slice(0, 3).map((ev) => (
                      <span key={ev.id + k} className="h-1.5 w-1.5 rounded-full bg-accent" />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Detalle del día elegido */}
      <Card>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold tracking-tight">{selectedTitle}</h3>
            <p className="text-xs text-muted">
              {selectedEvents.length === 0
                ? "Sin citas"
                : `${selectedEvents.length} ${selectedEvents.length === 1 ? "cita" : "citas"}`}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => openFormFor(selected)}>
            <Plus size={14} /> Cita este día
          </Button>
        </div>

        {selectedEvents.length > 0 && (
          <ul className="mt-3 divide-y divide-border">
            {selectedEvents.map((ev) => (
              <li key={ev.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{ev.summary}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} />
                      {ev.allDay ? "Todo el día" : `${longTime(ev.startDate)} – ${longTime(ev.endDate)}`}
                    </span>
                    {ev.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} />
                        {ev.location}
                      </span>
                    )}
                  </p>
                </div>
                {ev.htmlLink && (
                  <a
                    href={ev.htmlLink}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Abrir en Google Calendar"
                    className="shrink-0 text-muted hover:text-accent"
                  >
                    <ExternalLink size={15} />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
