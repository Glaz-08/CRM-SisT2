import { Controller, Get } from '@nestjs/common';
import { CatalogosService, type CatalogosResponse } from './catalogos.service';

/** Entrega todos los catálogos para poblar los formularios del CRM. */
@Controller('catalogos')
export class CatalogosController {
  constructor(private readonly catalogos: CatalogosService) {}

  @Get()
  findAll(): Promise<CatalogosResponse> {
    return this.catalogos.findAll();
  }
}
