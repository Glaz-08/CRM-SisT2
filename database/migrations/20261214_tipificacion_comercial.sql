-- Tarea sprint final 3.2: tipificación comercial (categorías, tipos y reglas).
BEGIN;

INSERT INTO crm.categoria_interaccion (codigo, nombre, familia) VALUES
  ('comercial',  'Comercial',          'B'),
  ('servicio',   'Servicio al cliente','B'),
  ('fidelizacion','Fidelización',      'B')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO crm.tipo_interaccion (id_categoria, codigo, nombre)
SELECT c.id_categoria, v.codigo, v.nombre
FROM (VALUES
  ('comercial',   'consulta_comercial',      'Consulta comercial'),
  ('comercial',   'solicitud_cotizacion',    'Solicitud de cotización'),
  ('comercial',   'seguimiento_comercial',   'Seguimiento comercial'),
  ('comercial',   'negociacion',             'Negociación'),
  ('servicio',    'actualizacion_datos',     'Actualización de datos'),
  ('servicio',    'consulta_postventa',      'Consulta de postventa'),
  ('servicio',    'reclamo_cliente',         'Reclamo del cliente'),
  ('fidelizacion','contacto_fidelizacion',   'Contacto de fidelización'),
  ('fidelizacion','recuperacion_cliente',    'Recuperación de cliente inactivo'),
  ('fidelizacion','encuesta_satisfaccion',   'Encuesta de satisfacción')
) AS v(categoria, codigo, nombre)
JOIN crm.categoria_interaccion c ON c.codigo = v.categoria
ON CONFLICT (codigo) DO NOTHING;

-- Acción nueva para que la cotización genere un seguimiento con plazo y dueño.
INSERT INTO crm.accion (codigo, nombre, plazo_dias, prioridad) VALUES
  ('enviar_cotizacion', 'Enviar cotización', 2, 'alta')
ON CONFLICT (codigo) DO NOTHING;

-- Reglas que convierten la tipificación en trabajo asignado.
INSERT INTO crm.regla_seguimiento
  (id_tipo, id_resultado, id_accion, id_estado, plazo_dias, prioridad,
   perfil_empleado, orden)
SELECT t.id_tipo, r.id_resultado, a.id_accion, e.id_estado,
       v.plazo, v.prioridad, v.perfil, 0
FROM (VALUES
  ('consulta_comercial',    'interesado'::text, 'llamar'::text, 2, 'media'::text, 'interno'::text),
  ('solicitud_cotizacion',  NULL,               'enviar_cotizacion', 2, 'alta', 'interno'),
  ('seguimiento_comercial', 'no_contactado',    'llamar', 1, 'alta', 'interno'),
  ('negociacion',           'interesado',       'llamar', 1, 'alta', 'interno'),
  ('contacto_fidelizacion', 'interesado',       'enviar_whatsapp', 1, 'baja', 'externo'),
  ('recuperacion_cliente',  'no_contactado',    'llamar', 2, 'media', 'externo')
) AS v(tipo, resultado, accion, plazo, prioridad, perfil)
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
