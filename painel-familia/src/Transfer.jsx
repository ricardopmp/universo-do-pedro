import { useRef, useState, useLayoutEffect } from 'react'
import { Upload, Download, History, FileCheck2, CheckCircle2, LockKeyhole, ShieldCheck } from 'lucide-react'
import { Modal, ErrorBox, Field } from './ui.jsx'
import { dateBR, totals, finance, cash, stamp } from '../shared/model.js'
import { sections, take, transferName } from '../shared/transfer.js'
import { request, download } from './data.js'
import { openFile } from './transferFile.js'

const labels = {
  guests: 'Convidados',
  tasks: 'Tarefas',
  suppliers: 'Finanças',
  messages: 'Recados em texto',
  settings: 'Ajustes privados',
}
function detail(data, key) {
  const rows = data[key]
  switch (key) {
    case 'guests': {
      const { adults, kids, sent, total } = totals(rows)
      return (
        <>
          <strong>{rows.length} cadastros</strong>
          <span>{total} confirmados</span>
          <small>
            {adults} adultos · {kids} crianças
          </small>
          <small>{sent} convites enviados</small>
        </>
      )
    }
    case 'tasks':
      return (
        <>
          {rows.filter((x) => x.done).length} de {rows.length} concluídas
        </>
      )
    case 'suppliers': {
      const { total, paid } = finance(rows)
      return (
        <>
          <strong>{rows.length} fornecedores</strong>
          <span>{cash(total)}</span>
          <small>Pago {cash(paid)}</small>
        </>
      )
    }
    case 'messages':
      return <>{rows.length} recados</>
    case 'settings':
      return (
        <>
          <strong>
            {dateBR(rows.date)} às {rows.time}
          </strong>
          <small>Confirmação até {dateBR(rows.deadline)}</small>
          <span>{rows.venue}</span>
          <small>{rows.city}</small>
        </>
      )
  }
}
function saveCopy(data) {
  const date = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }).replaceAll('/', '-')
  download(
    'Universo_do_Pedro_' + date + '.json',
    'application/json',
    JSON.stringify({ format: transferName, data: take(data) }),
  )
}
export default function Transfer({ data, refresh, close, signedOut }) {
  const [preview, set] = useState(null),
    [selected, select] = useState([]),
    [error, fail] = useState(''),
    [busy, wait] = useState(''),
    [done, finish] = useState(false)
  const [password, pw] = useState(''),
    [confirmed, confirm] = useState(false)
  const input = useRef(),
    box = useRef()
  useLayoutEffect(() => {
    box.current?.closest('dialog')?.scrollTo(0, 0)
  }, [preview, done])
  const stale = !!preview && data.revision !== preview.base.revision
  function reset() {
    set(null)
    select([])
    fail('')
    pw('')
    confirm(false)
  }
  async function view(load, name, restore = false) {
    if (busy) return
    reset()
    wait('Conferindo a cópia…')
    try {
      const copy = await load()
      select(sections.filter((k) => restore || k === 'settings' || copy.data[k].length > 0))
      set({ ...copy, base: data, name, restore })
    } catch (e) {
      if (e.status === 401) signedOut()
      else fail(e.message)
    } finally {
      wait('')
    }
  }
  async function send(e) {
    e.preventDefault()
    if (!selected.length || !confirmed || !password || busy || stale) return
    wait('Salvando e criando a cópia de segurança…')
    fail('')
    try {
      await request('import', {
        selected: take(preview.data, selected),
        revision: preview.base.revision,
        password,
        confirmed,
      })
      finish(true)
      set(null)
      await refresh()
    } catch (e) {
      if (e.status === 401) signedOut()
      else
        fail(
          e.status === 0
            ? 'A conexão caiu. Atualize o painel e confira os totais antes de repetir.'
            : e.message,
        )
      await refresh()
    } finally {
      pw('')
      wait('')
    }
  }
  function toggle(k) {
    select((v) => (v.includes(k) ? v.filter((x) => x !== k) : [...v, k]))
    confirm(false)
  }
  const backupButton = (
    <button className="copy-link" type="button" onClick={() => saveCopy(data)} disabled={!!busy}>
      <Download size={17} /> Baixar cópia do painel atual
    </button>
  )
  return (
    <Modal
      title={done ? 'Importação concluída' : preview ? 'Conferir alterações' : 'Importar do computador'}
      close={() => {
        if (!busy) close()
      }}
    >
      <div className="transfer stack" ref={box}>
        {done ? (
          <div className="stack">
            <CheckCircle2 size={36} className="gold" />
            <p>Os dados selecionados foram salvos online. A senha da família continua a mesma.</p>
            <p className="hint">
              Confira os totais no painel. Para desfazer, abra a importação de novo e escolha a cópia
              anterior.
            </p>
            <button className="primary" onClick={close}>
              Voltar ao painel
            </button>
          </div>
        ) : !preview ? (
          <>
            <p>
              Feche o programa local com <b>Ctrl+C</b> e execute <b>Exportar_Banco.cmd</b>. Na pasta{' '}
              <b>Backups</b>, abra a cópia mais recente e selecione <b>pedro.sqlite</b>.
            </p>
            <input
              hidden
              ref={input}
              type="file"
              accept=".sqlite,.json"
              aria-label="Arquivo de backup"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) view(() => openFile(file), file.name)
              }}
            />
            <button type="button" className="primary" disabled={!!busy} onClick={() => input.current.click()}>
              <Upload />
              Escolher arquivo
            </button>
            <p className="hint">
              <ShieldCheck size={17} /> O navegador lê a cópia neste aparelho. Você escolhe o que enviar
              depois de conferir os totais. Senhas, fotos e vídeos ficam fora da importação.
            </p>
            <div className="copies stack">
              <h3>Cópias de segurança</h3>
              {backupButton}
              <p className="hint">
                Guarde o JSON em local privado. Para recuperar os dados, use “Escolher arquivo”. O painel
                mantém as três últimas cópias anteriores às importações.
              </p>
              {data.history.map((h) => (
                <button
                  type="button"
                  className="copy-link"
                  key={h.id}
                  disabled={!!busy}
                  onClick={() =>
                    view(
                      async () => ({ data: await request('previous', { id: h.id }) }),
                      stamp(h.recorded),
                      true,
                    )
                  }
                >
                  <History size={17} />
                  Revisar cópia de {stamp(h.recorded)}
                </button>
              ))}
            </div>
          </>
        ) : (
          <form className="stack" onSubmit={send}>
            <p className="file-chip">
              <FileCheck2 size={18} />
              {preview.name}
            </p>
            <p>
              As seções marcadas serão <b>substituídas por inteiro</b>. Desmarque as que preferir manter como
              estão online.
            </p>
            {!!preview.attachments && (
              <p className="hint gold">
                A cópia tem {preview.attachments} anexos. Guarde a pasta Anexos. Só os textos são importados.
                Recados sem texto ficam no computador ({preview.skipped}).
              </p>
            )}
            <div className="compare">
              <div className="compare-head">
                <b>Seção</b>
                <b>Online</b>
                <b>{preview.restore ? 'Cópia' : 'Arquivo'}</b>
              </div>
              {sections.map((k) => (
                <label key={k} className={'compare-row ' + (selected.includes(k) ? 'chosen' : '')}>
                  <span className="section-label">
                    <input
                      type="checkbox"
                      checked={selected.includes(k)}
                      disabled={!!busy}
                      onChange={() => toggle(k)}
                    />
                    {labels[k]}
                  </span>
                  <span>{detail(preview.base, k)}</span>
                  <span>{detail(preview.data, k)}</span>
                </label>
              ))}
            </div>
            <p className="hint">
              Ajustes incluem os textos, o endereço e o Pix da prévia privada. O convite público continua com
              o local reservado.
            </p>
            {backupButton}
            {stale ? (
              <p role="alert" className="error">
                O painel mudou durante a conferência. Selecione a cópia novamente para atualizar a comparação.
              </p>
            ) : (
              <>
                <label className="check consent">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    disabled={!!busy || !selected.length}
                    required
                    onChange={(e) => confirm(e.target.checked)}
                  />
                  <span>
                    Conferi os dados e quero substituir as seções marcadas. O painel vai guardar a versão
                    anterior.
                  </span>
                </label>
                <Field
                  label="Senha da família do painel online"
                  required
                  minLength={10}
                  maxLength={128}
                  value={password}
                  onChange={(e) => pw(e.target.value)}
                  type="password"
                  autoComplete="current-password"
                />
              </>
            )}
            <div className="transfer-actions">
              <button className="secondary" type="button" disabled={!!busy} onClick={reset}>
                Voltar
              </button>
              <button
                className="primary"
                type="submit"
                disabled={!selected.length || !!busy || stale || !confirmed || password.length < 10}
              >
                <LockKeyhole />
                {preview.restore ? 'Restaurar seleção' : 'Confirmar importação'}
              </button>
            </div>
          </form>
        )}
        {!!busy && (
          <p className="hint" role="status">
            {busy}
          </p>
        )}
        <ErrorBox msg={error} />
      </div>
    </Modal>
  )
}
