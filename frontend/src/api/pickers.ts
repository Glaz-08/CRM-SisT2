import { endpoints } from './endpoints'

export type OpcionSeleccion = { id: number; label: string; detail?: string }

/** Opciones de cliente para los selectores con búsqueda. */
export async function opcionesClientes(): Promise<OpcionSeleccion[]> {
  const clientes = await endpoints.clientes.list()
  return clientes.map((cliente) => ({
    id: cliente.idCliente,
    label: cliente.nombre || `Cliente ${cliente.idCliente}`,
    detail: cliente.rut
      ? `${cliente.rut} · #${cliente.idCliente}`
      : `#${cliente.idCliente}`,
  }))
}

/** Opciones de ejecutivos vigentes del CRM (API de RRHH). */
export async function opcionesEmpleados(): Promise<OpcionSeleccion[]> {
  const empleados = await endpoints.empleados.list()
  return empleados.map((empleado) => ({
    id: empleado.idEmpleado,
    label: empleado.nombre || `Empleado ${empleado.idEmpleado}`,
    detail: empleado.cargo
      ? `${empleado.cargo} · #${empleado.idEmpleado}`
      : `#${empleado.idEmpleado}`,
  }))
}

/** Opciones de interacciones para los selectores con búsqueda. */
export async function opcionesInteracciones(): Promise<OpcionSeleccion[]> {
  const interacciones = await endpoints.interacciones.list()
  return interacciones.map((interaccion) => ({
    id: interaccion.idInteraccion,
    label: `#${interaccion.idInteraccion} · ${interaccion.detalle.slice(0, 60)}`,
    detail: `${interaccion.fecha} · cliente ${interaccion.idCliente}`,
  }))
}
