-- KARDEX: registra TODO cambio de stock en inventory_movements.
-- Ya se registraban las salidas por procedimientos/ventas (trigger de transaction_items).
-- Esto agrega: saldo inicial al crear un producto con cantidad, y ajustes manuales
-- (pantalla Inventario o SQL). Se puede correr más de una vez.

create or replace function public.log_product_stock_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.stock_quantity <> 0 then
      insert into public.inventory_movements (product_id, quantity_change, reason, notes, created_by)
      values (new.id, new.stock_quantity, 'ajuste', 'Saldo inicial', auth.uid());
    end if;
  elsif new.stock_quantity is distinct from old.stock_quantity and pg_trigger_depth() = 1 then
    -- profundidad 1 = cambio directo sobre products (no viene del trigger de transacciones)
    insert into public.inventory_movements (product_id, quantity_change, reason, notes, created_by)
    values (new.id, new.stock_quantity - old.stock_quantity, 'ajuste', 'Ajuste manual de inventario', auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists products_log_stock on public.products;
create trigger products_log_stock
  after insert or update of stock_quantity on public.products
  for each row execute function public.log_product_stock_change();

-- Saldo inicial de los productos que ya existen: cantidad actual menos lo ya registrado,
-- para que el saldo del kardex coincida con el stock de hoy.
insert into public.inventory_movements (product_id, quantity_change, reason, notes, created_at)
select p.id,
       p.stock_quantity - coalesce(m.total, 0),
       'ajuste',
       'Saldo inicial',
       coalesce(m.first_at, now()) - interval '1 second'
from public.products p
left join (
  select product_id, sum(quantity_change) as total, min(created_at) as first_at
  from public.inventory_movements
  group by product_id
) m on m.product_id = p.id
where p.stock_quantity - coalesce(m.total, 0) <> 0
  and not exists (
    select 1 from public.inventory_movements x
    where x.product_id = p.id and x.notes = 'Saldo inicial'
  );
