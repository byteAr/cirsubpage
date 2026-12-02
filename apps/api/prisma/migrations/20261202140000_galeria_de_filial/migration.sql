-- Galería de fotos de la ficha de cada filial.
ALTER TABLE "filiales" ADD COLUMN "fotos" JSONB NOT NULL DEFAULT '[]';

-- La función «Datos de su filial» ahora incluye subir archivos, para cargar las
-- fotos. Quien ya la tiene lo recibe con el mismo alcance: solo su filial.
-- Sin esto el panel dejaría de reconocerle la función, que exige los dos permisos.
INSERT INTO "usuario_permisos" ("usuario_id", "permiso_id", "alcance", "concedido")
SELECT up."usuario_id", m."id", up."alcance", true
FROM "usuario_permisos" up
JOIN "permisos" p ON p."id" = up."permiso_id" AND p."slug" = 'filiales.editar'
CROSS JOIN (SELECT "id" FROM "permisos" WHERE "slug" = 'medios.subir') m
WHERE up."concedido"
ON CONFLICT DO NOTHING;
