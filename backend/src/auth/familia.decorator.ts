import { SetMetadata } from '@nestjs/common';

export const FAMILIA_KEY = 'familia';

/** Familia de procesos: A = interacciones automáticas, B = operadas por el CRM. */
export type Familia = 'A' | 'B';

export const Familia = (familia: Familia) =>
  SetMetadata(FAMILIA_KEY, familia);
