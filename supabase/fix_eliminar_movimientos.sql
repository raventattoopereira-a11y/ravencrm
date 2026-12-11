-- Permite eliminar un movimiento del cuadre que tenga productos asignados.
-- Antes fallaba con: violates foreign key constraint "inventory_movements_reference_transaction_id_fkey".
-- Al eliminar: el stock se devuelve, el historial del kardex se conserva y queda
-- una fila de "Reversión" que explica la devolución. Se puede correr más de una vez.

-- 1) El kardex conserva sus filas aunque se borre la transacción (la referencia queda en null).
alter table public.inventory_movements
  drop constraint if exists inventory_movements_reference_transaction_id_fkey;

alter table public.inventory_movements
  add constraint inventory_movements_reference_transaction_id_fkey
  foreign key (reference_transaction_id) references public.transactions (id) on delete set null;

-- 2) La reversión no debe apuntar a una transacción que ya se está borrando.
create or replace function public.reverse_transaction_item()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.products
  set stock_quantity = stock_quantity + old.quantity
  where id = old.product_id;

  insert into public.inventory_movements (product_id, quantity_change, reason, reference_transaction_id, notes)
  values (
    old.product_id,
    old.quantity,
    'ajuste',
    (select t.id from public.transactions t where t.id = old.transaction_id),
    'Reversión: se eliminó el movimiento del cuadre'
  );

  return old;
end;
$$;
