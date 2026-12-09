import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

/** Contrato que E-Commerce ya envía; se traduce a `pedido.creado` en el CRM. */
class ClientePedidoDto {
  @IsInt()
  @Min(1)
  id_cliente!: number;

  @IsString()
  @IsNotEmpty()
  nombre!: string;

  @IsString()
  @IsNotEmpty()
  email!: string;

  @IsString()
  @IsNotEmpty()
  rut!: string;
}

class EnvioPedidoDto {
  @IsString()
  @IsNotEmpty()
  direccion_entrega!: string;

  @IsString()
  @IsNotEmpty()
  comuna_entrega!: string;

  @IsString()
  @IsNotEmpty()
  ciudad_entrega!: string;

  @IsString()
  @IsNotEmpty()
  telefono_contacto!: string;
}

class ItemPedidoDto {
  @IsInt()
  @Min(1)
  id_producto!: number;

  @IsInt()
  @Min(1)
  cantidad!: number;

  @IsNumber()
  @Min(0)
  precio_unitario!: number;
}

class ProductoPedidoDto {
  @IsInt()
  @Min(1)
  id_producto!: number;

  @IsString()
  @IsNotEmpty()
  nombre!: string;

  @IsString()
  @IsNotEmpty()
  codigo!: string;

  @IsOptional()
  @IsString()
  imagen?: string;
}

export class EcommercePedidoDto {
  @IsIn([1])
  version!: number;

  @IsInt()
  @Min(1)
  id_pedido!: number;

  @ValidateNested()
  @Type(() => ClientePedidoDto)
  cliente!: ClientePedidoDto;

  /** RUT de contacto del despacho; E-Commerce lo envía siempre. */
  @IsOptional()
  @IsString()
  rut_contacto?: string;

  @ValidateNested()
  @Type(() => EnvioPedidoDto)
  envio!: EnvioPedidoDto;

  @IsString()
  @IsNotEmpty()
  metodo_pago!: string;

  @IsNumber()
  @Min(0)
  monto_total!: number;

  @IsString()
  @IsNotEmpty()
  estado!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ItemPedidoDto)
  items!: ItemPedidoDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductoPedidoDto)
  productos!: ProductoPedidoDto[];
}
