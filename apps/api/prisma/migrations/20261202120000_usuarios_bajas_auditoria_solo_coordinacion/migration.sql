-- Usuarios, pedidos de baja y auditoría quedan para el superadministrador y
-- los coordinadores. El rol administrador los pierde, y con ellos la
-- posibilidad de invitar: sin la sección Usuarios no tiene desde dónde.
DELETE FROM "rol_permisos"
WHERE "rol_id" IN (SELECT "id" FROM "roles" WHERE "slug" = 'admin')
  AND "permiso_id" IN (
    SELECT "id" FROM "permisos"
    WHERE "slug" IN ('usuarios.invitar', 'usuarios.administrar', 'bajas.gestionar', 'auditoria.ver')
  );

-- Una excepción personal que se los devolviera a un administrador también se va.
DELETE FROM "usuario_permisos"
WHERE "concedido"
  AND "usuario_id" IN (
    SELECT u."id" FROM "usuarios" u JOIN "roles" r ON r."id" = u."rol_id" WHERE r."slug" = 'admin'
  )
  AND "permiso_id" IN (
    SELECT "id" FROM "permisos"
    WHERE "slug" IN ('usuarios.invitar', 'usuarios.administrar', 'bajas.gestionar', 'auditoria.ver')
  );

DELETE FROM "rol_asignable"
WHERE "rol_id" IN (SELECT "id" FROM "roles" WHERE "slug" = 'admin');

UPDATE "roles"
SET "descripcion" = 'Maneja el contenido del panel y aprueba lo que cargan los usuarios. Sus propios cambios se publican directo. No ve usuarios, pedidos de baja ni auditoría.',
    "updated_at" = now()
WHERE "slug" = 'admin';
