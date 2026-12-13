import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'tipo_cliente' })
export class TipoCliente {
  @PrimaryGeneratedColumn('identity', { name: 'id_tipo_cliente' })
  idTipoCliente: number;

  @Column()
  codigo: string;

  @Column()
  nombre: string;

  @Column({ default: true })
  activo: boolean;
}

@Entity({ name: 'categoria_interaccion' })
export class CategoriaInteraccion {
  @PrimaryGeneratedColumn('identity', { name: 'id_categoria' })
  idCategoria: number;

  @Column()
  codigo: string;

  @Column()
  nombre: string;

  @Column({ type: 'char', length: 1 })
  familia: 'A' | 'B';

  @Column({ default: true })
  activo: boolean;
}

@Entity({ name: 'tipo_interaccion' })
export class TipoInteraccion {
  @PrimaryGeneratedColumn('identity', { name: 'id_tipo' })
  idTipo: number;

  @Column({ name: 'id_categoria', type: 'integer' })
  idCategoria: number;

  @Column()
  codigo: string;

  @Column()
  nombre: string;

  @Column({ default: true })
  activo: boolean;
}

@Entity({ name: 'canal' })
export class Canal {
  @PrimaryGeneratedColumn('identity', { name: 'id_canal' })
  idCanal: number;

  @Column()
  codigo: string;

  @Column()
  nombre: string;

  @Column({ default: true })
  activo: boolean;
}

@Entity({ name: 'resultado' })
export class Resultado {
  @PrimaryGeneratedColumn('identity', { name: 'id_resultado' })
  idResultado: number;

  @Column()
  codigo: string;

  @Column()
  nombre: string;

  @Column({ default: true })
  activo: boolean;
}

@Entity({ name: 'accion' })
export class Accion {
  @PrimaryGeneratedColumn('identity', { name: 'id_accion' })
  idAccion: number;

  @Column()
  codigo: string;

  @Column()
  nombre: string;

  @Column({ name: 'plazo_dias', type: 'integer' })
  plazoDias: number;

  @Column()
  prioridad: 'baja' | 'media' | 'alta';

  @Column({ default: true })
  activo: boolean;
}

@Entity({ name: 'estado_seguimiento' })
export class EstadoSeguimiento {
  @PrimaryGeneratedColumn('identity', { name: 'id_estado' })
  idEstado: number;

  @Column()
  codigo: string;

  @Column()
  nombre: string;

  @Column({ name: 'es_terminal', default: false })
  esTerminal: boolean;

  @Column({ default: true })
  activo: boolean;
}

@Entity({ name: 'estado_interaccion' })
export class EstadoInteraccion {
  @PrimaryGeneratedColumn('identity', { name: 'id_estado' })
  idEstado: number;

  @Column()
  codigo: string;

  @Column()
  nombre: string;

  @Column({ name: 'es_terminal', default: false })
  esTerminal: boolean;

  @Column({ default: true })
  activo: boolean;
}

@Entity({ name: 'estado_cliente' })
export class EstadoCliente {
  @PrimaryGeneratedColumn('identity', { name: 'id_estado' })
  idEstado: number;

  @Column()
  codigo: string;

  @Column()
  nombre: string;

  @Column({ default: true })
  activo: boolean;
}

@Entity({ name: 'regla_seguimiento' })
export class ReglaSeguimiento {
  @PrimaryGeneratedColumn('identity', { name: 'id_regla' })
  idRegla: number;

  @Column({ name: 'id_tipo', type: 'integer' })
  idTipo: number;

  @Column({ name: 'id_resultado', type: 'integer', nullable: true })
  idResultado: number | null;

  @Column({ name: 'id_accion', type: 'integer' })
  idAccion: number;

  @Column({ name: 'id_estado', type: 'integer' })
  idEstado: number;

  @Column({ name: 'plazo_dias', type: 'integer' })
  plazoDias: number;

  @Column()
  prioridad: 'baja' | 'media' | 'alta';

  @Column({ name: 'perfil_empleado', type: 'text', nullable: true })
  perfilEmpleado: 'interno' | 'externo' | null;

  @Column({ type: 'integer' })
  orden: number;

  @Column({ default: true })
  activo: boolean;
}
