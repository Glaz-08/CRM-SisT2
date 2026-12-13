// Recalcula crm.cliente_segmento usando los adaptadores reales.
// Uso local: npm run segmentacion:recalcular
// Uso en Docker: docker exec crm-api node scripts/recalcular-segmentos.cjs
require('reflect-metadata');

const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../dist/app.module');
const {
  SegmentacionService,
} = require('../dist/modules/segmentacion/segmentacion.service');

(async () => {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const servicio = app.get(SegmentacionService);
    const resultado = await servicio.recalcular();
    console.log(
      `Segmentos recalculados: ${resultado.clientes} clientes (${resultado.fecha}).`,
    );
  } finally {
    await app.close();
  }
})().catch((error) => {
  console.error('No se pudieron recalcular los segmentos:', error.message);
  process.exit(1);
});
