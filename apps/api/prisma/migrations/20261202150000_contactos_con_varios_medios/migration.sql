-- Cada sector de /contacto pasa a tener una lista de medios (WhatsApp,
-- teléfono, correo), como los contactos de las filiales, en vez de un correo
-- obligatorio y un teléfono suelto.
ALTER TABLE "contactos" ADD COLUMN "medios" JSONB NOT NULL DEFAULT '[]';

-- A pedido de la Mutual, la página arranca solo con Administración Hotel; el
-- resto lo carga quien tenga la función Contactos.
DELETE FROM "contactos" WHERE "nombre" <> 'Administración Hotel';

-- Lo que había se conserva: el interno pasa a la aclaración del teléfono.
UPDATE "contactos" SET "medios" =
  jsonb_build_array(jsonb_build_object('tipo', 'email', 'valor', "email", 'etiqueta', NULL))
  || CASE WHEN "telefono" IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(jsonb_build_object(
       'tipo', 'telefono', 'valor', "telefono",
       'etiqueta', CASE WHEN "interno" IS NULL THEN NULL ELSE 'int. ' || "interno" END)) END;

ALTER TABLE "contactos" DROP COLUMN "email", DROP COLUMN "telefono", DROP COLUMN "interno";
