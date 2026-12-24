import { sql } from 'drizzle-orm'
import { sqliteTable, integer, text, check } from 'drizzle-orm/sqlite-core'

const str = (key: string) => text(key).notNull()
const num = (key: string) => integer(key).notNull()
const record = () => ({
  id: str('id').primaryKey(),
  updated: num('updated'),
  version: num('version'),
})

export const parents = sqliteTable(
  'parents',
  {
    id: num('id').primaryKey(),
    salt: str('salt'),
    verifier: str('verifier'),
    created: num('created'),
  },
  () => [check('one_parent', sql`id=1`)],
)

export const sessions = sqliteTable('sessions', {
  digest: str('digest').primaryKey(),
  expires: num('expires'),
})
export const limits = sqliteTable('limits', {
  bucket: str('bucket').primaryKey(),
  attempts: num('attempts'),
  expires: num('expires'),
})

export const guests = sqliteTable(
  'guests',
  {
    ...record(),
    ref: str('ref'),
    name: str('name'),
    group: str('group'),
    review: num('review'),
    adults: num('adults'),
    kids: num('kids'),
    stage: str('stage'),
    sent: num('sent'),
    note: str('note'),
  },
  () => [
    check('guest_review', sql`review IN (0,1)`),
    check('guest_adults', sql`adults BETWEEN 0 AND 200`),
    check('guest_kids', sql`kids BETWEEN 0 AND 200`),
    check('guest_status', sql`stage IN ('pending','yes','no')`),
    check('guest_sent', sql`sent IN (0,1)`),
    check('guest_confirmation', sql`stage!='yes' OR adults+kids>0`),
  ],
)

export const tasks = sqliteTable(
  'tasks',
  {
    ...record(),
    title: str('title'),
    category: str('category'),
    done: num('done'),
  },
  () => [check('task_done', sql`done IN (0,1)`)],
)

export const messages = sqliteTable('messages', {
  ...record(),
  name: str('name'),
  message: str('message'),
})

// Centavos evitam divergências no cálculo dos saldos.
export const suppliers = sqliteTable(
  'suppliers',
  {
    ...record(),
    name: str('name'),
    service: str('service'),
    total: num('total'),
    paid: num('paid'),
  },
  () => [check('supplier_balance', sql`total>=0 AND paid>=0 AND paid<=total`)],
)

export const settings = sqliteTable(
  'settings',
  {
    ...record(),
    title: str('title'),
    intro: str('intro'),
    date: str('date'),
    time: str('time'),
    deadline: str('deadline'),
    venue: str('venue'),
    city: str('city'),
    map: str('map'),
    instructions: str('instructions'),
    signature: str('signature'),
    pix: str('pix'),
    gift: str('gift'),
  },
  () => [check('one_event', sql`id='festa'`)],
)

export const importHistory = sqliteTable('import_history', {
  id: str('id').primaryKey(),
  recorded: num('recorded'),
  payload: str('payload'),
})
