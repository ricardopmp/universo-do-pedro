export { dateBR, moment } from './dates.js'
import { z } from 'zod'
const text = (n) => z.string().trim().min(1, 'Preencha os campos obrigatórios.').max(n)
const opt = (n) => z.string().trim().max(n)
const num = z.number().int().min(0).max(200)
const money = z.number().int().min(0).max(9999999999)
const version = z.number().int().nonnegative()
const common = { id: z.uuid(), version }
export const categories = ['Buffet', 'Decoração', 'Lembrancinhas', 'Fotografia', 'Convites', 'Outros']
export const status = { pending: 'Pendente', yes: 'Confirmado', no: 'Recusou' }
export const schemas = {
  guests: z
    .object({
      ...common,
      name: text(110),
      ref: opt(20),
      group: opt(65),
      review: z.boolean(),
      adults: num,
      kids: num,
      stage: z.enum(['pending', 'yes', 'no']),
      sent: z.boolean(),
      note: opt(400),
    })
    .refine(
      (g) => g.stage !== 'yes' || g.adults + g.kids > 0,
      'Informe pelo menos uma pessoa para confirmar.',
    ),
  messages: z.object({ ...common, name: text(90), message: text(650) }),
  tasks: z.object({ ...common, title: text(160), category: z.enum(categories), done: z.boolean() }),
  suppliers: z
    .object({ ...common, name: text(110), service: text(120), total: money, paid: money })
    .refine((v) => v.total >= v.paid, 'O valor pago não pode ultrapassar o contratado.'),
  settings: z
    .object({
      id: z.literal('festa'),
      version,
      title: text(45),
      intro: text(190),
      date: z.iso.date(),
      time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      deadline: z.iso.date(),
      venue: text(150),
      city: text(100),
      map: z.union([z.literal(''), z.url({ protocol: /^https$/ }).max(1500)]),
      instructions: text(120),
      signature: text(100),
      pix: opt(145),
      gift: text(200),
    })
    .refine((s) => s.deadline <= s.date, 'A confirmação deve encerrar até a data da festa.'),
}
export const initial = {
  id: 'festa',
  version: 0,
  title: 'Universo do Pedro',
  intro: 'Minha primeira volta ao Sol está quase completa! Venha comemorar essa aventura comigo.',
  date: '2027-01-16',
  time: '15:00',
  deadline: '2027-01-08',
  venue: 'Local a confirmar',
  city: 'Cidade a confirmar',
  map: '',
  instructions: 'Confirme sua presença com a minha família',
  signature: 'Com carinho, nossa família',
  pix: '',
  gift: 'Sua presença é o meu maior presente! Se quiser me presentear via Pix, a chave está aqui.',
}
export const fresh = () => ({ id: crypto.randomUUID(), version: 0 })
export const newGuest = (child = false) => ({
  ...fresh(),
  ref: '',
  group: child ? 'Crianças' : 'Adultos',
  review: false,
  name: '',
  adults: child ? 0 : 1,
  kids: child ? 1 : 0,
  sent: false,
  stage: 'pending',
  note: '',
})
export const freshTasks = () =>
  [
    'Informar ao buffet o total de adultos e crianças',
    'Confirmar o horário de montagem da decoração',
    'Conferir as lembrancinhas das crianças',
    'Combinar as fotos em família',
  ].map((title, i) => ({ ...fresh(), title, category: categories[i], done: false }))
export function totals(rows) {
  let adults = 0,
    kids = 0,
    no = 0,
    pending = 0,
    yes = 0,
    sent = 0,
    expectedA = 0,
    expectedK = 0
  for (const g of rows) {
    if (g.stage === 'yes') {
      adults += g.adults
      kids += g.kids
      yes++
    } else if (g.stage === 'no') no++
    else pending++
    if (g.sent) sent++
    expectedA += g.adults
    expectedK += g.kids
  }
  return { adults, kids, total: adults + kids, yes, no, pending, sent, expectedA, expectedK }
}
export const finance = (rows) =>
  rows.reduce(
    (t, r) => ({ total: t.total + r.total, paid: t.paid + r.paid, due: t.due + r.total - r.paid }),
    { total: 0, paid: 0, due: 0 },
  )
export const stamp = (v) =>
  new Date(v).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  })
export const cash = (v) => (v / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const norm = (v) =>
  v
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
export function csv(rows, buffet = false) {
  const head = buffet
    ? ['Número', 'Nome', 'Adultos', 'Crianças', 'Confirmados']
    : [
        'Número',
        'Nome',
        'Grupo',
        'Resposta',
        'Convite enviado',
        'Adultos previstos',
        'Crianças previstas',
        'Adultos confirmados',
        'Crianças confirmadas',
        'Total confirmado',
        'Revisar',
        'Alteração',
      ]
  const data = rows
    .filter((g) => !buffet || g.stage === 'yes')
    .map((g) => {
      const a = g.stage === 'yes' ? g.adults : 0,
        k = g.stage === 'yes' ? g.kids : 0
      return buffet
        ? [g.ref, g.name, a, k, a + k]
        : [
            g.ref,
            g.name,
            g.group,
            status[g.stage],
            g.sent ? 'Sim' : 'Não',
            g.adults,
            g.kids,
            a,
            k,
            a + k,
            g.review ? 'Sim' : 'Não',
            stamp(g.updated),
          ]
    })
  const escape = (v) =>
    '"' +
    String(v)
      .replace(/^([\s]*[=+@\-\t\r])/, "'$1")
      .replaceAll('"', '""') +
    '"'
  return '\uFEFF' + [head, ...data].map((row) => row.map(escape).join(';')).join('\r\n') + '\r\n'
}
export const conflict = 'O registro mudou em outra tela. Confira a versão atual e tente de novo.'
export const access = z.object({ password: z.string().min(10).max(128), setup: z.boolean() })
export const batch = z
  .array(schemas.guests.refine((g) => g.version === 0))
  .min(1)
  .max(100)
export const editing = z.object({
  table: z.enum(['guests', 'tasks', 'suppliers', 'settings']),
  value: z.unknown(),
})
export const removal = z.object({
  table: z.enum(['guests', 'tasks', 'suppliers', 'messages']),
  id: z.uuid(),
  version,
})
export const noteData = z.object({ name: text(90), message: text(650) })
