-- Carga inicial de productos y cantidades desde el cuaderno de inventario (5 de agosto de 2026).
-- Se puede correr más de una vez: no duplica productos que ya existan con el mismo nombre y categoría.
-- Precios en 0: se ajustan después en la pantalla Productos.

insert into public.products (name, category, stock_quantity)
select v.name, v.category, v.qty
from (values
  -- Clickers
  ('Básico', 'Clickers', 45),
  ('6 Ring', 'Clickers', 18),
  ('Septum', 'Clickers', 21),
  ('Lujo', 'Clickers', 20),
  ('Hoarder', 'Clickers', 2),
  -- Herraduras
  ('Básicas', 'Herraduras', 16),
  ('Bioplast', 'Herraduras', 4),
  -- Barbell recto
  ('Básicos', 'Barbell recto', 18),
  ('Industriales', 'Barbell recto', 10),
  ('Cristal blanco', 'Barbell recto', 8),
  ('Alas', 'Barbell recto', 2),
  ('3 cristales blancos', 'Barbell recto', 1),
  -- Surface / Banana / Cadena y lazo
  ('Surface', 'Surface', 43),
  ('Banana', 'Banana', 38),
  ('Cadena y lazo', 'Cadena y lazo', 3),
  ('2 lazos', 'Cadena y lazo', 2),
  -- Dermales
  ('Base', 'Dermales', 31),
  ('Azul celeste', 'Dermales', 8),
  ('Azul', 'Dermales', 8),
  ('Rojo', 'Dermales', 7),
  ('Figura', 'Dermales', 5),
  ('Blanco', 'Dermales', 8),
  ('Verde', 'Dermales', 1),
  ('Azul grande', 'Dermales', 7),
  ('Bolas solas', 'Dermales', 10),
  ('Básico puntas', 'Dermales', 8),
  ('Cruz blanca', 'Dermales', 1),
  ('Araña blanca', 'Dermales', 1),
  ('Serpiente', 'Dermales', 1),
  ('Murciélagos negros', 'Dermales', 2),
  ('Murciélagos plateados', 'Dermales', 2),
  ('Hella', 'Dermales', 1),
  ('5 cristales rectangulares', 'Dermales', 1),
  ('3 cristales rectangulares', 'Dermales', 2),
  ('Varias rosas', 'Dermales', 1),
  ('Telaraña', 'Dermales', 1),
  ('Tijeras', 'Dermales', 2),
  ('Cuchillas', 'Dermales', 2),
  ('Mariposa cristal negro', 'Dermales', 1),
  ('Garrapata cristal negro', 'Dermales', 1),
  ('Esqueleto', 'Dermales', 1),
  ('Libélula', 'Dermales', 4),
  ('Mariposa', 'Dermales', 3),
  ('Flor blanca', 'Dermales', 4),
  ('Flor verde', 'Dermales', 4),
  ('Corazón plateado', 'Dermales', 1),
  ('Mariquita cristal negro', 'Dermales', 1),
  ('Flor y daga', 'Dermales', 1),
  ('Bioplast', 'Dermales', 18),
  -- Ombligos
  ('Básico', 'Ombligos', 22),
  ('Figura', 'Ombligos', 11),
  ('Verde', 'Ombligos', 5),
  ('Clicker', 'Ombligos', 1),
  -- Labrets (joyas exteriores)
  ('Corazón blanco grande', 'Labrets', 3),
  ('Corazón tornasol oscuro grande', 'Labrets', 9),
  ('Corazón tornasol oscuro mediano', 'Labrets', 7),
  ('Cuadrado tornasol claro grande', 'Labrets', 7),
  ('Cuadrado tornasol oscuro mediano', 'Labrets', 8),
  ('Cuadrado rosado mediano', 'Labrets', 10),
  ('Blanco grande', 'Labrets', 22),
  ('Blanco mediano', 'Labrets', 4),
  ('Blanco pequeño', 'Labrets', 5),
  ('Verde grande', 'Labrets', 16),
  ('Verde mediano', 'Labrets', 7),
  ('Verde pequeño', 'Labrets', 24),
  ('Naranja mediano', 'Labrets', 24),
  ('Negro mediano', 'Labrets', 9),
  ('Tornasol claro grande', 'Labrets', 42),
  ('Tornasol oscuro mediano', 'Labrets', 10),
  ('Poste estrella', 'Labrets', 9),
  ('Poste corazón', 'Labrets', 8),
  ('Poste', 'Labrets', 168),
  ('Básicos', 'Labrets', 77)
) as v(name, category, qty)
where not exists (
  select 1 from public.products p where p.name = v.name and p.category = v.category
);
