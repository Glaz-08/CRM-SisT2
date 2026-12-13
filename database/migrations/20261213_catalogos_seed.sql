-- Tarea 1B.2: carga inicial de catálogos.
-- Valores derivados de plan.md (familias A/B, encuesta de recepción y
-- «Derivado a Postventa»); no existía un documento de interacciones en el repo.
-- Reejecutable: ON CONFLICT (codigo) DO NOTHING.
BEGIN;

INSERT INTO crm.categoria_interaccion (codigo, nombre, familia) VALUES
  ('automatica', 'Interacción automática (Familia A)', 'A'),
  ('operada', 'Interacción operada por el CRM (Familia B)', 'B')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO crm.tipo_interaccion (id_categoria, codigo, nombre)
SELECT c.id_categoria, v.codigo, v.nombre
FROM (VALUES
  ('automatica'::text, 'pedido_creado'::text, 'Pedido creado'::text),
  ('automatica', 'entrega', 'Pedido entregado'),
  ('automatica', 'entrega_fallida', 'Entrega fallida'),
  ('automatica', 'carrito_abandonado', 'Carrito abandonado'),
  ('automatica', 'pago_pendiente', 'Pago pendiente'),
  ('automatica', 'pedido_cancelado', 'Pedido cancelado'),
  ('automatica', 'reclamo_creado', 'Reclamo creado'),
  ('automatica', 'reclamo_cerrado', 'Reclamo cerrado'),
  ('automatica', 'encuesta_recepcion', 'Encuesta de recepción'),
  ('operada', 'llamada', 'Llamada'),
  ('operada', 'whatsapp', 'WhatsApp'),
  ('operada', 'email', 'Correo electrónico'),
  ('operada', 'visita', 'Visita'),
  ('operada', 'otro', 'Otro contacto')
) AS v(categoria, codigo, nombre)
JOIN crm.categoria_interaccion c ON c.codigo = v.categoria
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO crm.canal (codigo, nombre) VALUES
  ('sistema', 'Sistema'),
  ('portal', 'Portal del cliente'),
  ('whatsapp', 'WhatsApp'),
  ('whatsapp_2', 'WhatsApp 2'),
  ('email', 'Correo electrónico'),
  ('llamada', 'Llamada'),
  ('presencial', 'Presencial')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO crm.resultado (codigo, nombre) VALUES
  ('contactado', 'Contactado'),
  ('no_contactado', 'No contactado'),
  ('interesado', 'Interesado'),
  ('no_interesado', 'No interesado'),
  ('sin_respuesta', 'Sin respuesta'),
  ('me_llego_bien', 'Me llegó bien'),
  ('no_me_llego_bien', 'No me llegó bien'),
  ('derivado_postventa', 'Derivado a Postventa'),
  ('reclamo_registrado', 'Reclamo registrado'),
  ('resuelto', 'Resuelto')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO crm.accion (codigo, nombre, plazo_dias, prioridad) VALUES
  ('enviar_encuesta', 'Enviar encuesta de recepción', 1, 'media'),
  ('llamar', 'Llamar al cliente', 2, 'media'),
  ('enviar_whatsapp', 'Enviar WhatsApp', 1, 'baja'),
  ('enviar_email', 'Enviar correo electrónico', 2, 'media'),
  ('verificar_despacho', 'Verificar despacho con Logística', 1, 'alta'),
  ('derivar_postventa', 'Derivar a Postventa', 1, 'alta'),
  ('registrar_reclamo', 'Registrar reclamo', 1, 'alta'),
  ('cerrar_caso', 'Cerrar caso', 7, 'baja')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO crm.estado_seguimiento (codigo, nombre, es_terminal) VALUES
  ('pendiente', 'Pendiente', FALSE),
  ('en_proceso', 'En proceso', FALSE),
  ('completado', 'Completado', TRUE),
  ('cancelado', 'Cancelado', TRUE),
  ('vencido', 'Vencido', FALSE),
  ('escalado', 'Escalado', FALSE)
ON CONFLICT (codigo) DO NOTHING;

-- Reglas: al registrar el tipo/resultado se crea el seguimiento con acción,
-- plazo, prioridad y ejecutivo del perfil indicado (NULL = cualquier perfil).
INSERT INTO crm.regla_seguimiento
  (id_tipo, id_resultado, id_accion, id_estado, plazo_dias, prioridad, perfil_empleado, orden)
SELECT t.id_tipo, r.id_resultado, a.id_accion, e.id_estado,
       v.plazo_dias, v.prioridad, v.perfil_empleado, v.orden
FROM (VALUES
  ('entrega'::text, NULL::text, 'enviar_encuesta'::text, 1::int, 'media'::text, 'externo'::text, 0::int),
  ('encuesta_recepcion', 'sin_respuesta', 'llamar', 2, 'media', 'interno', 0),
  ('encuesta_recepcion', 'no_me_llego_bien', 'derivar_postventa', 1, 'alta', 'interno', 0),
  ('encuesta_recepcion', 'me_llego_bien', 'cerrar_caso', 1, 'baja', 'externo', 0),
  ('entrega_fallida', NULL, 'verificar_despacho', 1, 'alta', 'externo', 0),
  ('carrito_abandonado', NULL, 'enviar_whatsapp', 1, 'baja', 'externo', 0),
  ('pago_pendiente', NULL, 'enviar_email', 2, 'media', 'externo', 0),
  ('pedido_cancelado', NULL, 'llamar', 3, 'media', 'interno', 0),
  ('reclamo_cerrado', NULL, 'llamar', 7, 'baja', 'interno', 0),
  ('llamada', 'no_contactado', 'enviar_email', 2, 'media', 'interno', 0)
) AS v(tipo, resultado, accion, plazo_dias, prioridad, perfil_empleado, orden)
JOIN crm.tipo_interaccion t ON t.codigo = v.tipo
JOIN crm.accion a ON a.codigo = v.accion
JOIN crm.estado_seguimiento e ON e.codigo = 'pendiente'
LEFT JOIN crm.resultado r ON r.codigo = v.resultado
WHERE NOT EXISTS (
  SELECT 1 FROM crm.regla_seguimiento rs
  WHERE rs.id_tipo = t.id_tipo
    AND rs.id_resultado IS NOT DISTINCT FROM r.id_resultado
    AND rs.id_accion = a.id_accion
);

COMMIT;
