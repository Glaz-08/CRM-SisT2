import { useMemo } from 'react'
import { opcionesClientes, opcionesEmpleados } from '../api/pickers'
import { useApiResource } from './useApiResource'

/**
 * Catálogos mínimos para mostrar nombres en listas en lugar de IDs.
 * Si el maestro no está disponible, cada función devuelve `#id`.
 */
export function useNombres() {
  const clientes = useApiResource(opcionesClientes, [])
  const empleados = useApiResource(opcionesEmpleados, [])

  const cliente = useMemo(() => {
    const mapa = new Map((clientes.data ?? []).map((opcion) => [opcion.id, opcion.label]))
    return (id: number | null | undefined): string =>
      id == null ? '—' : (mapa.get(id) ?? `#${id}`)
  }, [clientes.data])

  const empleado = useMemo(() => {
    const mapa = new Map((empleados.data ?? []).map((opcion) => [opcion.id, opcion.label]))
    return (id: number | null | undefined): string =>
      id == null ? '—' : (mapa.get(id) ?? `#${id}`)
  }, [empleados.data])

  return { cliente, empleado }
}
