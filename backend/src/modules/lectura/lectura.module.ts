import { Module } from '@nestjs/common';
import { EcommerceReadAdapter } from './ecommerce-read.adapter';
import { FinanzasReadAdapter } from './finanzas-read.adapter';
import { PostventaReadAdapter } from './postventa-read.adapter';

/** Adaptadores de solo lectura hacia E-Commerce, Postventa y Finanzas. */
@Module({
  providers: [
    EcommerceReadAdapter,
    PostventaReadAdapter,
    FinanzasReadAdapter,
  ],
  exports: [EcommerceReadAdapter, PostventaReadAdapter, FinanzasReadAdapter],
})
export class LecturaModule {}
