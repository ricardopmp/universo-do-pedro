import { z } from 'zod'
import { schemas } from './model.js'

export const MAX_BODY = 1450000
export const transferName = 'universo-pedro/painel-v1'
export const sections = ['guests', 'tasks', 'suppliers', 'messages', 'settings']
export const asRows = (data, table) => (table === 'settings' ? [data.settings] : data[table])

const shape = Object.fromEntries(
  sections.map((table) => {
    const row = schemas[table]
      .safeExtend({
        version: z.number().int().positive(),
        updated: z.number().int().nonnegative().max(8640000000000000),
      })
      .strict()
    return [
      table,
      table === 'settings'
        ? row
        : z
            .array(row)
            .max(5000)
            .refine(
              (rows) => new Set(rows.map((r) => r.id)).size === rows.length,
              'Há registros duplicados no arquivo. Gere uma nova cópia.',
            ),
    ]
  }),
)

export const records = z.strictObject(shape)
export const selectedRecords = records
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, 'Selecione uma seção.')
export function take(data, keys = sections) {
  return Object.fromEntries(keys.map((k) => [k, data[k]]))
}
export function fromStorage(table, row) {
  const fields = table === 'guests' ? ['review', 'sent'] : table === 'tasks' ? ['done'] : []
  const result = { ...row }
  for (const k of fields) {
    if (row[k] !== 0 && row[k] !== 1) throw new Error('Indicador inválido no banco.')
    result[k] = !!row[k]
  }
  return result
}
export function checkSize(data) {
  if (new TextEncoder().encode(JSON.stringify(data)).length > MAX_BODY - 4096)
    throw new Error('Os dados ultrapassam o tamanho permitido. Guarde a cópia e procure a família.')
}
