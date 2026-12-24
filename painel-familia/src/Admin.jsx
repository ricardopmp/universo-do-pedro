import { useEffect, useState, useRef, useCallback } from 'react'
import {
  Baby,
  CalendarDays,
  Check,
  Circle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  FileSpreadsheet,
  LockKeyhole,
  LogOut,
  Mail,
  MailCheck,
  MessageCircleHeart,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings2,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserPlus,
  UserRound,
  UserRoundX,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { request, download, hrefHome, offline } from './data.js'
import { Brand, Night, Field, Modal, ErrorBox } from './ui.jsx'
import {
  newGuest,
  totals,
  finance,
  cash,
  dateBR,
  stamp,
  norm,
  csv,
  schemas,
  status,
  fresh,
  categories,
} from '../shared/model.js'
import './admin.css'
import Transfer from './Transfer.jsx'
import Invite from './Invite.jsx'
const tabs = [
  ['guests', 'Convidados', Users],
  ['tasks', 'Tarefas', ClipboardCheck],
  ['suppliers', 'Finanças', Wallet],
  ['messages', 'Recados', MessageCircleHeart],
  ['settings', 'Ajustes', Settings2],
]
const options = Object.entries(status).map(([k, v]) => (
  <option key={k} value={k}>
    {v}
  </option>
))
export default function Admin() {
  const [session, set] = useState(null),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  const [password, pw] = useState(''),
    [repeat, again] = useState(''),
    [visible, reveal] = useState(false)
  async function load() {
    fail('')
    try {
      set(await request('session'))
    } catch (e) {
      fail(e.message)
    }
  }
  useEffect(() => {
    document.title = 'Área da família • Universo do Pedro'
    load()
  }, [])
  const signedOut = () => set({ logged: false, setup: false, allowed: true })
  async function login(e) {
    e.preventDefault()
    if (busy) return
    if (session.setup && password !== repeat) {
      fail('As senhas não coincidem.')
      return
    }
    wait(true)
    fail('')
    try {
      await request('access', { password, setup: session.setup })
      pw('')
      again('')
      reveal(false)
      const s = await request('session')
      if (!s.logged) throw new Error('Abra o site em uma nova aba e permita cookies para entrar.')
      set(s)
    } catch (e) {
      fail(e.message)
    } finally {
      wait(false)
    }
  }
  if (session?.logged && !offline && /^\/previa\/?$/.test(location.pathname)) return <Invite />
  if (session?.logged) return <Dashboard signedOut={signedOut} />
  return (
    <main className="login center">
      <Night />
      <div className="access">
        <Brand />
        <div className="login-card">
          <div className="disc">
            <LockKeyhole />
          </div>
          <h1>Área da família</h1>
          {session?.allowed ? (
            <form className="stack" onSubmit={login}>
              <p className="hint">
                {session.setup
                  ? 'Defina uma senha de pelo menos 10 caracteres para proteger a lista e os dados da festa. Guarde-a com a família.'
                  : 'Entre para organizar a festa e conferir as confirmações de presença.'}
              </p>
              {offline && <p className="hint">Ambiente de teste. A lista da família fica no site privado.</p>}
              <Field
                label={session.setup ? 'Criar senha' : 'Senha da família'}
                type={visible ? 'text' : 'password'}
                required
                minLength={10}
                maxLength={128}
                autoComplete={session.setup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => pw(e.target.value)}
              />
              {session.setup && (
                <Field
                  label="Repetir senha"
                  type={visible ? 'text' : 'password'}
                  required
                  minLength={10}
                  maxLength={128}
                  autoComplete="new-password"
                  value={repeat}
                  onChange={(e) => again(e.target.value)}
                />
              )}
              <label className="check">
                <input type="checkbox" checked={visible} onChange={(e) => reveal(e.target.checked)} />
                Mostrar senha
              </label>
              <ErrorBox msg={error} />
              <button className="primary" disabled={busy}>
                {busy ? 'Aguarde…' : session.setup ? 'Criar senha e entrar' : 'Entrar no painel'}
              </button>
            </form>
          ) : session ? (
            <p>O acesso ainda não foi configurado pela família.</p>
          ) : error ? (
            <button onClick={load} className="secondary">
              Tentar de novo
            </button>
          ) : (
            <p>Verificando acesso…</p>
          )}
        </div>
        <a href={hrefHome}>Voltar ao convite</a>
      </div>
    </main>
  )
}
function People({ label, value, change, disabled }) {
  return (
    <div className="quantity">
      <small>{label.split(' de ')[0]}</small>
      <div className="counter">
        <button
          type="button"
          disabled={disabled || value === 0}
          onClick={() => change(value - 1)}
          aria-label={'Diminuir ' + label}
        >
          <Minus />
        </button>
        <output aria-label={label}>{value}</output>
        <button
          type="button"
          disabled={disabled || value >= 200}
          onClick={() => change(value + 1)}
          aria-label={'Aumentar ' + label}
        >
          <Plus />
        </button>
      </div>
    </div>
  )
}
function Actions({ row, edit, remove, disabled }) {
  const label = row.name || row.title
  return (
    <div className="row-actions">
      {edit && (
        <button className="icon" disabled={disabled} aria-label={'Editar ' + label} onClick={() => edit(row)}>
          <Pencil />
        </button>
      )}
      <button
        className="icon"
        disabled={disabled}
        aria-label={'Excluir ' + label}
        onClick={() => remove(row)}
      >
        <Trash2 />
      </button>
    </div>
  )
}
export function Guests({ data, busy, edit, remove, write, browse }) {
  const [search, q] = useState(''),
    [response, filter] = useState(''),
    [kind, group] = useState(''),
    [sent, invite] = useState(''),
    [order, sort] = useState('list'),
    [expanded, expand] = useState(false),
    [exporting, show] = useState(false)
  const rows = data.guests,
    k = totals(rows)
  const shown = rows.filter(
    (g) =>
      norm([g.ref, g.name, g.group, g.note].join(' ')).includes(norm(search)) &&
      (!response || response === g.stage) &&
      (!sent || Boolean(g.sent) === (sent === 'yes')) &&
      (!kind || g[kind]),
  )
  if (order === 'az') shown.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  if (order === 'last') shown.sort((a, b) => b.updated - a.updated)
  function clear() {
    q('')
    filter('')
    group('')
    invite('')
    sort('list')
  }
  function add(child) {
    clear()
    sort('last')
    edit(newGuest(child))
  }
  function update(g, patch) {
    const next = { ...g, ...patch }
    if (next.stage === 'yes' && !next.adults && !next.kids) {
      if (patch.stage === 'yes') {
        edit(next)
        return
      }
      next.stage = 'pending'
    }
    write('save', { table: 'guests', value: next }, '')
  }
  function exportFile(buffet) {
    download(
      buffet ? 'Buffet_Pedro.csv' : 'Convidados_Pedro.csv',
      'text/csv;charset=utf-8',
      csv(rows, buffet),
    )
    show(false)
  }
  return (
    <>
      <div className="stats" aria-live="polite" aria-atomic>
        <div className="stat main-stat">
          <span>
            <Users />
            Confirmados
          </span>
          <b>{k.total}</b>
          <small>de {k.expectedA + k.expectedK} pessoas</small>
        </div>
        <div className="stat">
          <span>
            <UserRound />
            Adultos
          </span>
          <b>{k.adults}</b>
          <small>de {k.expectedA} adultos</small>
        </div>
        <div className="stat">
          <span>
            <Baby />
            Crianças
          </span>
          <b>{k.kids}</b>
          <small>de {k.expectedK} crianças</small>
        </div>
        <div className="stat mini">
          <span>
            <UserRoundX />
            Recusas
          </span>
          <b>{k.no}</b>
          <small>Respostas negativas</small>
        </div>
        <button className="stat mini" onClick={() => browse('messages')}>
          <span>
            <MessageCircleHeart />
            Recados
          </span>
          <b>{data.messages.length}</b>
          <small>Ver mensagens</small>
        </button>
      </div>
      <div className="summary">
        <span>
          <Mail size={17} />
          {k.sent} de {rows.length} convites enviados
        </span>
        <span>{k.pending} aguardando resposta</span>
      </div>
      <section className="board">
        <div className="section-head">
          <h2>Lista de convidados</h2>
          <div className="toolbar">
            <button className="primary" onClick={() => add(false)}>
              <UserPlus />
              Adicionar adulto
            </button>
            <button className="primary" onClick={() => add(true)}>
              <Baby />
              Adicionar criança
            </button>
            <button className="secondary" onClick={() => show(true)} disabled={!rows.length || busy}>
              <Download />
              Exportar
            </button>
          </div>
        </div>
        <div className={'filters ' + (expanded ? 'expanded' : '')}>
          <label className="finder">
            <Search />
            <input
              type="search"
              value={search}
              onChange={(e) => q(e.target.value)}
              placeholder="Nome, grupo ou nº"
              aria-label="Buscar nome, grupo ou número"
            />
          </label>
          <button
            className={'icon toggle ' + (response || kind || sent || order !== 'list' ? 'gold' : '')}
            onClick={() => expand(!expanded)}
            aria-label="Filtros"
            aria-expanded={expanded}
          >
            <SlidersHorizontal />
          </button>
          <select aria-label="Categoria" value={kind} onChange={(e) => group(e.target.value)}>
            <option value="">Todos</option>
            <option value="adults">Adultos</option>
            <option value="kids">Crianças</option>
            <option value="review">Revisar grafia</option>
          </select>
          <select aria-label="Resposta" value={response} onChange={(e) => filter(e.target.value)}>
            <option value="">Respostas</option>
            {options}
          </select>
          <select aria-label="Convite enviado" value={sent} onChange={(e) => invite(e.target.value)}>
            <option value="">Convites</option>
            <option value="yes">Enviados</option>
            <option value="no">Não enviados</option>
          </select>
          <select aria-label="Ordenar por" value={order} onChange={(e) => sort(e.target.value)}>
            <option value="list">Ordem da lista</option>
            <option value="az">Nome A–Z</option>
            <option value="last">Última edição</option>
          </select>
        </div>
        <div className="list-note">
          <span>
            {shown.length} de {rows.length} registros · Toque no círculo para confirmar.{' '}
            {shown.length !== rows.length && 'Totais da lista completa.'}
          </span>
          {(search || kind || response || sent || order !== 'list') && (
            <button className="gold" onClick={clear}>
              Limpar filtros
            </button>
          )}
        </div>
        {!shown.length ? (
          <div className="empty">
            <Users />
            <h3>{rows.length ? 'Nenhum resultado' : 'Adicione os primeiros convidados'}</h3>
            <p>
              {rows.length
                ? 'Confira a busca e os filtros.'
                : 'Use os botões acima para cadastrar um adulto ou uma criança.'}
            </p>
          </div>
        ) : (
          <div className="guest-list">
            <div className="g-row g-head">
              <span>Convidado</span>
              <span>Adultos</span>
              <span>Crianças</span>
              <span>Resposta</span>
              <span>Enviado</span>
              <span>Ações</span>
            </div>
            {shown.map((g) => (
              <article key={g.id} className={'g-row ' + g.stage} aria-label={g.ref + ' ' + g.name}>
                <div className="g-name">
                  <button
                    className="confirm"
                    role="checkbox"
                    aria-checked={g.stage === 'yes'}
                    disabled={busy}
                    onClick={() => update(g, { stage: g.stage === 'yes' ? 'pending' : 'yes' })}
                    aria-label={(g.stage === 'yes' ? 'Desmarcar ' : 'Confirmar ') + g.name + ' ' + g.ref}
                  >
                    {g.stage === 'yes' ? <CheckCircle2 /> : g.stage === 'no' ? <X /> : <Circle />}
                  </button>
                  <div className="min-w-0">
                    <button className="guest-name" onClick={() => edit(g)}>
                      {g.name}
                    </button>
                    <small>
                      {[g.ref, g.group].filter(Boolean).join(' · ')}
                      {g.review && <em> · Revisar</em>}
                    </small>
                    {g.note && g.note !== 'Conferir grafia' && (
                      <small className="truncate" title={g.note}>
                        {g.note.replace(' · Conferir grafia', '')}
                      </small>
                    )}
                  </div>
                </div>
                {['adults', 'kids'].map((key) => (
                  <People
                    key={key}
                    label={(key === 'adults' ? 'Adultos' : 'Crianças') + ' de ' + g.name}
                    disabled={busy}
                    value={g[key]}
                    change={(num) => update(g, { [key]: num })}
                  />
                ))}
                <select
                  className="status"
                  disabled={busy}
                  aria-label={'Resposta de ' + g.name}
                  value={g.stage}
                  onChange={(e) => update(g, { stage: e.target.value })}
                >
                  {options}
                </select>
                <button
                  className={'mail ' + (g.sent ? 'sent' : '')}
                  disabled={busy}
                  aria-pressed={g.sent}
                  aria-label={'Convite enviado para ' + g.name}
                  onClick={() => update(g, { sent: !g.sent })}
                >
                  {g.sent ? <MailCheck /> : <Mail />}
                  <span>{g.sent ? 'Enviado' : 'Não enviado'}</span>
                </button>
                <Actions row={g} edit={edit} remove={remove} disabled={busy} />
              </article>
            ))}
          </div>
        )}
      </section>
      {exporting && (
        <Modal title="Exportar para Excel" close={() => show(false)}>
          <div className="stack">
            <p>
              O arquivo do buffet inclui {k.adults} adultos e {k.kids} crianças, em um total de {k.total}{' '}
              pessoas confirmadas.
            </p>
            <button className="primary" disabled={!k.yes} onClick={() => exportFile(true)}>
              <FileSpreadsheet />
              Confirmados para o buffet
            </button>
            <button className="secondary" onClick={() => exportFile(false)}>
              <Download />
              Lista completa ({rows.length} registros)
            </button>
            <p className="hint">
              Os arquivos CSV consideram a lista inteira, sem filtros, e mantêm os recados e observações
              privados.
            </p>
          </div>
        </Modal>
      )}
    </>
  )
}
function asCents(value) {
  const raw = String(value || '0')
    .trim()
    .replace(/^R\$\s*/, '')
  const number = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(raw) ? raw.replaceAll('.', '') : raw
  if (!/^\d{1,8}([.,]\d{1,2})?$/.test(number)) return NaN
  const [amount, d = ''] = number.split(/[.,]/)
  return Number(amount) * 100 + Number(d.padEnd(2, '0'))
}
function Form({ row, table, write, busy, close, existing = [] }) {
  const [value, set] = useState(row),
    [error, fail] = useState('')
  const [total, price] = useState(row.total ? (row.total / 100).toFixed(2).replace('.', ',') : ''),
    [paid, pay] = useState(row.paid ? (row.paid / 100).toFixed(2).replace('.', ',') : '')
  const change = (key, val) => {
    set({ ...value, [key]: val })
    fail('')
  }
  const field = (key, label, max = 110, type = 'text', required = true) => (
    <Field
      label={label}
      type={type}
      value={value[key]}
      required={required}
      maxLength={max}
      onChange={(e) => change(key, e.target.value)}
    />
  )
  const area = (key, label, max, required = true) => (
    <label className="field">
      {label}
      <textarea
        rows={2}
        maxLength={max}
        value={value[key]}
        required={required}
        onChange={(e) => change(key, e.target.value)}
      />
    </label>
  )
  const check = (key, label) => (
    <label className="check">
      <input type="checkbox" checked={value[key]} onChange={(e) => change(key, e.target.checked)} />
      {label}
    </label>
  )
  const submit = async (e) => {
    e.preventDefault()
    let next = { ...value }
    if (table === 'suppliers') {
      next.total = asCents(total)
      next.paid = asCents(paid)
    }
    if (table === 'guests' && !next.review) next.note = next.note.replace(/( · )?Conferir grafia$/, '')
    const parsed = schemas[table].safeParse(next)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      fail(
        issue.code === 'custom'
          ? issue.message
          : table === 'settings'
            ? 'Confira os campos, as datas e o link https:// do mapa.'
            : table === 'suppliers'
              ? 'Confira os campos e os valores em reais.'
              : 'Confira os dados preenchidos.',
      )
      return
    }
    const feedback =
      table === 'guests'
        ? row.version
          ? 'Cadastro atualizado'
          : value.name + ' entrou na lista'
        : table === 'settings'
          ? 'Ajustes privados salvos'
          : 'Alterações salvas'
    const saved = await write('save', { table, value: parsed.data }, feedback)
    if (saved) close()
    else fail('Não foi possível salvar. Confira a conexão e a versão atual do registro.')
  }
  return (
    <form className="stack" onSubmit={submit}>
      {table === 'guests' && (
        <>
          {field('name', row.ref ? 'Nome · ' + row.ref : 'Nome')}
          {existing.some((r) => r.id !== value.id && norm(r.name) === norm(value.name)) && (
            <p className="hint gold">Já existe esse nome. Salve apenas se for outra pessoa.</p>
          )}
          {field('group', 'Grupo (opcional)', 65, 'text', false)}
          <div className="flex justify-around gap-2">
            {['adults', 'kids'].map((key) => (
              <People
                key={key}
                label={key === 'adults' ? 'Adultos' : 'Crianças'}
                value={value[key]}
                change={(v) => change(key, v)}
              />
            ))}
          </div>
          <label className="field">
            Resposta
            <select value={value.stage} onChange={(e) => change('stage', e.target.value)}>
              {options}
            </select>
          </label>
          {check('sent', 'Convite enviado')}
          {row.review && check('review', 'Ainda preciso conferir a grafia')}
          {area('note', 'Observações (opcional)', 400, false)}
        </>
      )}
      {table === 'tasks' && (
        <>
          {field('title', 'Tarefa', 160)}
          <label className="field">
            Categoria
            <select value={value.category} onChange={(e) => change('category', e.target.value)}>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          {check('done', 'Concluída')}
        </>
      )}
      {table === 'suppliers' && (
        <>
          {field('name', 'Fornecedor')}
          {field('service', 'Serviço ou produto', 120)}
          <div className="grid grid-cols-2 gap-3">
            <Field
              required
              inputMode="decimal"
              label="Contratado (R$)"
              placeholder="0,00"
              value={total}
              onChange={(e) => price(e.target.value)}
            />
            <Field
              inputMode="decimal"
              label="Já pago (R$)"
              placeholder="0,00"
              value={paid}
              onChange={(e) => pay(e.target.value)}
            />
          </div>
          <p>
            Saldo a pagar{' '}
            <b className="gold">
              {asCents(total) >= asCents(paid) ? cash(asCents(total) - asCents(paid)) : '—'}
            </b>
          </p>
        </>
      )}
      {table === 'settings' && (
        <>
          <div className="grid sm:grid-cols-3 gap-4">
            {field('date', 'Data da festa', 10, 'date')}
            {field('time', 'Horário de Brasília', 5, 'time')}
            {field('deadline', 'Confirmar até', 10, 'date')}
          </div>
          {field('venue', 'Local da festa', 150)}
          {field('city', 'Cidade ou endereço completo', 100)}
          {field('map', 'Link do mapa (opcional)', 1500, 'url', false)}
          <p className="hint">Sem link, o mapa usará o nome do local e o endereço para fazer a busca.</p>
          <h3>Textos</h3>
          {field('title', 'Título do convite', 45)}
          {area('intro', 'Mensagem de abertura', 190)}
          {field('instructions', 'Orientação de confirmação (antes de “até” e da data)', 120)}
          {field('signature', 'Assinatura da família', 100)}
          <h3>Presentes</h3>
          {field('pix', 'Chave Pix (opcional)', 145, 'text', false)}
          <p className="hint">
            A chave aparece apenas na prévia privada. Deixe em branco para ocultar a seção.
          </p>
          {area('gift', 'Mensagem sobre presentes', 200)}
        </>
      )}
      <ErrorBox msg={error} />
      <button className="primary" disabled={busy}>
        <Save />
        {table === 'guests' ? 'Salvar convidado' : 'Salvar alterações'}
      </button>
    </form>
  )
}
function Management({ data, view, edit, remove, busy, write, showTransfer }) {
  const [filter, show] = useState('')
  const rows = view === 'messages' ? [...data[view]].sort((a, b) => b.updated - a.updated) : data[view]
  const actions = (r) => (
    <Actions row={r} edit={view === 'messages' ? null : edit} remove={remove} disabled={busy} />
  )
  if (view === 'settings')
    return (
      <section className="board settings">
        <h2>Ajustes do convite</h2>
        {!offline && (
          <div className="private-note stack">
            <p className="hint">
              Estes ajustes ficam na prévia da família. O convite público é separado e mantém o endereço
              reservado.
            </p>
            <div className="flex items-center gap-3 flex-wrap">
              <a className="secondary" href="/previa" target="_blank" rel="noreferrer">
                <Eye />
                Prévia privada
              </a>
              <button className="secondary" disabled={busy} onClick={() => showTransfer(true)}>
                <Upload />
                Importar do computador
              </button>
            </div>
          </div>
        )}
        <Form row={rows} table={view} key={rows.version} close={() => {}} write={write} busy={busy} />
      </section>
    )
  if (view === 'messages')
    return (
      <section className="board">
        <div className="section-head">
          <h2>Recados para o Pedro</h2>
          <span className="hint">{rows.length} recebidos</span>
        </div>
        {!rows.length ? (
          <div className="empty">
            <MessageCircleHeart />
            <h3>Ainda não há recados</h3>
            <p>Os recados em texto importados do computador aparecem aqui.</p>
          </div>
        ) : (
          <div className="notes">
            {rows.map((m) => (
              <article key={m.id}>
                <div className="flex justify-between gap-2">
                  <div className="min-w-0">
                    <h3>{m.name}</h3>
                    <small>{stamp(m.updated)}</small>
                  </div>
                  {actions(m)}
                </div>
                <p>{m.message}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    )
  if (view === 'tasks') {
    const done = rows.filter((t) => t.done).length,
      list = rows.filter((t) => !filter || filter === t.category)
    return (
      <section className="board">
        <div className="section-head">
          <h2>Tarefas da festa</h2>
          <div className="toolbar">
            <select aria-label="Categoria" value={filter} onChange={(e) => show(e.target.value)}>
              <option value="">Todas as categorias</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <button
              className="primary"
              onClick={() => edit({ ...fresh(), title: '', category: filter || 'Buffet', done: false })}
            >
              <Plus />
              Nova tarefa
            </button>
          </div>
        </div>
        <p>
          {done} de {rows.length} tarefas concluídas
        </p>
        <progress value={done} max={rows.length || 1} aria-label="Progresso das tarefas" />
        {!list.length && <div className="empty">Nenhuma tarefa nesta seleção.</div>}
        {list.map((t) => (
          <div key={t.id} className="task">
            <label className="check">
              <input
                type="checkbox"
                checked={t.done}
                disabled={busy}
                onChange={() => write('save', { table: view, value: { ...t, done: !t.done } }, '')}
              />
              <span>
                <small>{t.category}</small>
                <span className={t.done ? 'line-through opacity-70' : ''}>{t.title}</span>
              </span>
            </label>
            {actions(t)}
          </div>
        ))}
      </section>
    )
  }
  const f = finance(rows)
  const moneyFields = (a, b, c) => (
    <>
      <div>
        <span>Contratado</span>
        <strong>{cash(a)}</strong>
      </div>
      <div>
        <span>Já pago</span>
        <strong>{cash(b)}</strong>
      </div>
      <div>
        <span>A pagar</span>
        <strong className="gold">{cash(c)}</strong>
      </div>
    </>
  )
  return (
    <section className="board">
      <div className="section-head">
        <h2>Controle financeiro</h2>
        <button
          className="primary"
          onClick={() => edit({ ...fresh(), name: '', service: '', total: 0, paid: 0 })}
        >
          <Plus />
          Novo fornecedor
        </button>
      </div>
      <div className="money">{moneyFields(f.total, f.paid, f.due)}</div>
      {!rows.length ? (
        <div className="empty">
          <Wallet />
          <h3>Nenhum fornecedor cadastrado</h3>
          <p>Cadastre os contratos e atualize o valor já pago a cada parcela.</p>
        </div>
      ) : (
        rows.map((r) => (
          <div className="contract" key={r.id}>
            <div>
              <h3>{r.name}</h3>
              <span>{r.service}</span>
            </div>
            {moneyFields(r.total, r.paid, r.total - r.paid)}
            {actions(r)}
          </div>
        ))
      )}
    </section>
  )
}
export function Dashboard({ signedOut, send = request }) {
  const [transfer, showTransfer] = useState(false)
  const [data, set] = useState(null),
    [view, browse] = useState('guests'),
    [row, edit] = useState(null),
    [deletion, remove] = useState(null)
  const [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [issue, notify] = useState(''),
    [feedback, info] = useState(''),
    [ready, stampTime] = useState(0)
  const lock = useRef(false),
    serial = useRef(0),
    timer = useRef()
  const refresh = useCallback(
    async (force = false) => {
      if (lock.current && !force) return
      const id = ++serial.current
      try {
        const next = await send('board')
        if (id !== serial.current) return
        set(next)
        stampTime(Date.now())
        notify('')
      } catch (e) {
        if (id !== serial.current) return
        if (e.status === 401) signedOut()
        else notify(e.message)
      }
    },
    [send, signedOut],
  )
  useEffect(() => {
    const poll = () => {
      if (!document.hidden) refresh()
    }
    refresh()
    const t = setInterval(poll, 5000)
    window.addEventListener('focus', poll)
    document.addEventListener('visibilitychange', poll)
    return () => {
      clearInterval(t)
      clearTimeout(timer.current)
      serial.current++
      window.removeEventListener('focus', poll)
      document.removeEventListener('visibilitychange', poll)
    }
  }, [refresh])
  const write = async (path, payload, message) => {
    if (lock.current) return false
    lock.current = true
    serial.current++
    wait(true)
    fail('')
    info('')
    const next = payload.value
    if (path === 'save' && payload.table === 'guests' && next?.version) {
      set({
        ...data,
        guests: data.guests.map((g) => (g.id === next.id ? { ...next, version: g.version + 1 } : g)),
      })
    }
    try {
      await send(path, payload)
      await refresh(true)
      if (message) {
        clearTimeout(timer.current)
        info(message)
        timer.current = setTimeout(() => info(''), 3300)
      }
      return true
    } catch (e) {
      set(data)
      if (e.status === 401) signedOut()
      else {
        fail(e.message)
        await refresh(true)
      }
      return false
    } finally {
      lock.current = false
      wait(false)
    }
  }
  async function leave() {
    try {
      await send('logout', {})
      signedOut()
    } catch (e) {
      fail(e.message)
    }
  }
  const banner = issue && (
    <div className="error" role="alert">
      {issue}{' '}
      <button className="underline" onClick={() => refresh()}>
        Atualizar
      </button>
    </div>
  )
  if (!data) return <main className="center">{banner || 'Carregando a festa…'}</main>
  const s = data.settings
  const props = { data, edit, remove, browse, write, busy, view, showTransfer }
  const title =
    view === 'guests'
      ? row?.version
        ? 'Editar convidado'
        : row?.kids
          ? 'Adicionar criança'
          : 'Adicionar adulto'
      : view === 'tasks'
        ? row?.version
          ? 'Editar tarefa'
          : 'Nova tarefa'
        : row?.version
          ? 'Editar fornecedor'
          : 'Novo fornecedor'
  return (
    <main className="dash">
      <header className="top">
        <div className="wrap flex justify-between items-center gap-2">
          <Brand />
          <div className="flex items-center gap-1">
            <a
              href={hrefHome}
              className="secondary"
              target={offline ? '_self' : '_blank'}
              rel="noreferrer"
              aria-label="Ver convite"
            >
              <Eye />
              <span>Ver convite</span>
            </a>
            <button disabled={busy} onClick={leave} className="secondary" aria-label="Sair">
              <LogOut />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </header>
      <div className="wrap">
        <div className="dash-head">
          <div>
            <h1>Painel da família</h1>
            <p>
              <CalendarDays size={17} />
              {dateBR(s.date)} às {s.time}
            </p>
          </div>
          <div className="dash-tools">
            {!offline && (
              <button className="secondary" disabled={busy} onClick={() => showTransfer(true)}>
                <Upload />
                Importar do computador
              </button>
            )}
            <button className="sync" disabled={busy} onClick={() => refresh()} title="Atualizar agora">
              <RefreshCw size={16} className={busy ? 'animate-spin' : ''} />
              {busy
                ? 'Salvando…'
                : issue
                  ? 'Sem conexão'
                  : 'Atualizado às ' +
                    new Date(ready).toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit',
                      timeZone: 'America/Sao_Paulo',
                    })}
            </button>
          </div>
        </div>
        {banner}
        <nav className="tabs" aria-label="Organização da festa">
          {tabs.map(([id, label, Icon]) => (
            <button
              key={id}
              aria-current={id === view ? 'page' : undefined}
              onClick={() => {
                browse(id)
                fail('')
              }}
            >
              <Icon />
              {label}
            </button>
          ))}
        </nav>
        {view === 'guests' ? <Guests {...props} /> : <Management {...props} />}
        <p className="hint text-center py-7">Universo do Pedro · Área da família</p>
      </div>
      {!offline && transfer && (
        <Transfer
          data={data}
          refresh={() => refresh(true)}
          signedOut={signedOut}
          close={() => showTransfer(false)}
        />
      )}
      {row && (
        <Modal
          title={title}
          close={() => {
            if (!busy) edit(null)
          }}
        >
          <Form
            row={row}
            table={view}
            write={write}
            busy={busy}
            close={() => edit(null)}
            existing={data.guests}
          />
        </Modal>
      )}
      {deletion && (
        <Modal
          title="Excluir registro?"
          close={() => {
            if (!busy) remove(null)
          }}
        >
          <div className="stack">
            <p>“{deletion.name || deletion.title}” será excluído permanentemente.</p>
            <ErrorBox msg={error} />
            <div className="flex flex-wrap gap-3">
              <button className="secondary grow" onClick={() => remove(null)} disabled={busy}>
                Cancelar
              </button>
              <button
                className="danger grow"
                disabled={busy}
                onClick={async () => {
                  if (
                    await write(
                      'delete',
                      { table: view, id: deletion.id, version: deletion.version },
                      'Registro excluído',
                    )
                  )
                    remove(null)
                }}
              >
                Excluir
              </button>
            </div>
          </div>
        </Modal>
      )}
      {error && !row && !deletion && (
        <button className="toast error" role="alert" onClick={() => fail('')}>
          {error} · Fechar
        </button>
      )}
      {!error && feedback && (
        <div className="toast" role="status">
          <Check />
          {feedback}
        </div>
      )}
    </main>
  )
}
