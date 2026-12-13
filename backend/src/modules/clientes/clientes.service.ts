import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { hashPassword } from '../../auth/cliente-credencial.util';
import type { ClienteMaestro } from '../../common/ports/maestro.port';
import { CreateClienteDto } from './dto/create-cliente.dto';

export interface ClienteCreado extends ClienteMaestro {
  idTipoCliente: number;
  fechaRegistro: string;
}

/**
 * Alta de clientes desde el CRM. Escribe solo en `master.cliente` y
 * `crm.cliente_credencial`, en una transacción; E-Commerce valida con la
 * misma credencial sin cambios.
 */
@Injectable()
export class ClientesService {
  constructor(private readonly dataSource: DataSource) {}

  async create(dto: CreateClienteDto): Promise<ClienteCreado> {
    const rut = dto.rut.trim();
    const email = dto.email.trim().toLowerCase();
    const passwordHash = await hashPassword(dto.password);

    return this.dataSource.transaction(async (manager) => {
      const tipos = await manager.query<{ id_tipo_cliente: number }[]>(
        `SELECT id_tipo_cliente FROM crm.tipo_cliente
          WHERE id_tipo_cliente = $1 AND activo`,
        [dto.idTipoCliente],
      );
      if (tipos.length === 0) {
        throw new BadRequestException('Tipo de cliente inválido');
      }

      const rutRepetido = await manager.query<{ id_cliente: number }[]>(
        `SELECT id_cliente FROM master.cliente
          WHERE lower(rut) = lower($1) LIMIT 1`,
        [rut],
      );
      if (rutRepetido.length > 0) {
        throw new ConflictException('El RUT ya está registrado');
      }

      const emailRepetido = await manager.query<{ email: string }[]>(
        `SELECT email FROM crm.cliente_credencial
          WHERE lower(email) = lower($1) LIMIT 1`,
        [email],
      );
      if (emailRepetido.length > 0) {
        throw new ConflictException('El correo ya está registrado');
      }

      const filas = await manager.query<
        {
          id_cliente: number;
          rut: string;
          nombre: string;
          correo: string | null;
          fecha_registro: string;
        }[]
      >(
        `INSERT INTO master.cliente (rut, nombre, correo, id_tipo_cliente)
         VALUES ($1, $2, $3, $4)
         RETURNING id_cliente, rut, nombre, correo, fecha_registro`,
        [rut, dto.nombre.trim(), email, dto.idTipoCliente],
      );

      await manager.query(
        `INSERT INTO crm.cliente_credencial (email, password_hash)
         VALUES ($1, $2)`,
        [email, passwordHash],
      );

      const fila = filas[0];
      return {
        idCliente: Number(fila.id_cliente),
        rut: String(fila.rut),
        nombre: String(fila.nombre),
        email: fila.correo ? String(fila.correo) : null,
        idTipoCliente: dto.idTipoCliente,
        fechaRegistro: String(fila.fecha_registro),
      };
    });
  }
}
