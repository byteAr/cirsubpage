-- Fecha en que una novedad deja de verse y se archiva sola. Vacía, queda
-- publicada hasta que alguien la archive a mano, como hasta ahora.
ALTER TABLE "novedades" ADD COLUMN "visible_hasta" TIMESTAMP(3);
