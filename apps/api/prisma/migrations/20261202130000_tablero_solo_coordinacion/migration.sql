-- El tablero también queda para el superadministrador y los coordinadores.
DELETE FROM "rol_permisos"
WHERE "rol_id" IN (SELECT "id" FROM "roles" WHERE "slug" IN ('admin', 'usuario'))
  AND "permiso_id" IN (SELECT "id" FROM "permisos" WHERE "slug" = 'tablero.ver');

-- Los usuarios que redactan novedades lo tenían como excepción personal.
DELETE FROM "usuario_permisos"
WHERE "permiso_id" IN (SELECT "id" FROM "permisos" WHERE "slug" = 'tablero.ver')
  AND "usuario_id" IN (
    SELECT u."id" FROM "usuarios" u JOIN "roles" r ON r."id" = u."rol_id"
    WHERE r."slug" IN ('admin', 'usuario')
  );

UPDATE "roles"
SET "descripcion" = 'Maneja el contenido del panel y aprueba lo que cargan los usuarios. Sus propios cambios se publican directo. No ve el tablero, usuarios, pedidos de baja ni auditoría.',
    "updated_at" = now()
WHERE "slug" = 'admin';
