import { useState, useEffect, useRef } from 'react'
import {
  CalendarDays,
  CalendarPlus,
  Clock3,
  Check,
  Copy,
  Gift,
  Heart,
  LockKeyhole,
  MapPin,
  Menu,
  MessageCircleHeart,
  Music2,
  Navigation,
  Send,
  Volume2,
  X,
  Stars,
} from 'lucide-react'
import { initial, dateBR, moment } from '../shared/model.js'
import { request, download, hrefAdmin, offline } from './data.js'
import { Modal, Night, Brand, Field, ErrorBox } from './ui.jsx'
import avatar from './art/pedro.webp'
function Music() {
  const player = useRef(),
    timer = useRef()
  const [on, set] = useState(false)
  const stop = () => {
    clearInterval(timer.current)
    player.current?.close().catch(() => {})
    player.current = null
  }
  useEffect(() => stop, [])
  async function toggle() {
    if (on) {
      stop()
      set(false)
      return
    }
    try {
      const ctx = (player.current = new AudioContext())
      await ctx.resume()
      const notes = [
        72,
        76,
        79,
        84,
        83,
        79,
        76,
        null,
        74,
        77,
        81,
        84,
        88,
        84,
        79,
        null,
        76,
        79,
        83,
        86,
        84,
        81,
        77,
        null,
        74,
        76,
        79,
        81,
        79,
        76,
        72,
        null,
      ]
      let i = 0
      function tone(note, gain, duration) {
        const wave = ctx.createOscillator(),
          amp = ctx.createGain(),
          now = ctx.currentTime
        wave.type = 'sine'
        wave.frequency.value = 440 * Math.pow(2, (note - 69) / 12)
        amp.gain.setValueAtTime(0.0001, now)
        amp.gain.exponentialRampToValueAtTime(gain, now + 0.035)
        amp.gain.exponentialRampToValueAtTime(0.0001, now + duration)
        wave.connect(amp).connect(ctx.destination)
        wave.start(now)
        wave.stop(now + duration + 0.03)
      }
      function play() {
        const n = notes[i]
        if (n) {
          tone(n, 0.047, 1.7)
          tone(n + 12, 0.009, 0.72)
        }
        if (i % 4 === 0) tone([48, 43, 50, 45, 40, 41, 43, 48][i / 4], 0.037, 2.1)
        i = (i + 1) % notes.length
      }
      play()
      timer.current = setInterval(play, 475)
      set(true)
    } catch {
      stop()
      set(false)
    }
  }
  return (
    <button
      className={'icon music ' + (on ? 'gold' : '')}
      aria-label={on ? 'Pausar música' : 'Tocar música'}
      aria-pressed={on}
      onClick={toggle}
    >
      {on ? <Volume2 /> : <Music2 />}
    </button>
  )
}
function Countdown({ s }) {
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const i = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(i)
  }, [])
  const sec = Math.max(0, Math.floor((moment(s) - now) / 1000))
  if (!sec)
    return (
      <h2>
        {now < Date.parse(s.date + 'T23:59:59-03:00')
          ? 'Hoje é o grande dia!'
          : 'Obrigado por fazer parte do meu universo!'}
      </h2>
    )
  return (
    <>
      <h2>Contagem regressiva</h2>
      <div className="clock" role="timer">
        {[
          [Math.floor(sec / 86400), 'Dias'],
          [Math.floor(sec / 3600) % 24, 'Horas'],
          [Math.floor(sec / 60) % 60, 'Minutos'],
          [sec % 60, 'Segundos'],
        ].map(([v, u]) => (
          <div key={u}>
            <b>{String(v).padStart(2, '0')}</b>
            <span>{u}</span>
          </div>
        ))}
      </div>
    </>
  )
}
function Calendar({ s, close }) {
  const format = (d) => d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const escape = (v) =>
    v
      .replaceAll('\\', '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replace(/([;,])/g, '\\$1')
  const start = format(moment(s)),
    where = s.venue + ', ' + s.city,
    title = s.title + ' • 1 aninho'
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Familia//Universo do Pedro//PT-BR',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    'UID:universo-pedro-1@' + (location.hostname || 'local'),
    'DTSTAMP:' + format(new Date()),
    'DTSTART:' + start,
    'LOCATION:' + escape(where),
    'SUMMARY:' + escape(title),
    'DESCRIPTION:' + escape(s.intro),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Festa do Pedro',
    'TRIGGER:-P1D',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map((line) => {
      let result = '',
        size = 0
      for (const char of line) {
        const n = new TextEncoder().encode(char).length
        if (size + n > 74) {
          result += '\r\n '
          size = 1
        }
        result += char
        size += n
      }
      return result
    })
    .join('\r\n')
  const link =
    'https://calendar.google.com/calendar/render?' +
    new URLSearchParams({
      action: 'TEMPLATE',
      text: title,
      dates: start + '/' + start,
      details: s.intro,
      location: where,
    })
  return (
    <Modal title="Adicionar à agenda" close={close}>
      <div className="stack">
        <p>
          {dateBR(s.date)} às {s.time} · Horário de Brasília
        </p>
        <a href={link} target="_blank" rel="noreferrer" className="primary">
          <CalendarPlus />
          Google Agenda
        </a>
        <button
          className="secondary"
          onClick={() => download('Universo_do_Pedro.ics', 'text/calendar;charset=utf-8', ics)}
        >
          <CalendarDays />
          Baixar para Apple ou Outlook
        </button>
      </div>
    </Modal>
  )
}
function Note({ close }) {
  const [name, n] = useState(''),
    [message, m] = useState(''),
    [busy, b] = useState(false),
    [sent, ok] = useState(false),
    [error, fail] = useState('')
  async function send(e) {
    e.preventDefault()
    if (busy) return
    b(true)
    fail('')
    try {
      await request('message', { name, message })
      ok(true)
    } catch (e) {
      fail(e.message)
    } finally {
      b(false)
    }
  }
  return (
    <Modal
      title={sent ? 'Recado enviado!' : 'Um recado para o Pedro'}
      close={() => {
        if (!busy) close()
      }}
    >
      {sent ? (
        <div className="stack">
          <Heart className="gold" />
          <p>Obrigado pelo carinho, {name.trim()}! Seu recado ficou guardado para a família.</p>
          <button className="primary" onClick={close}>
            <Check />
            Voltar ao convite
          </button>
        </div>
      ) : (
        <form className="stack" onSubmit={send}>
          <Field
            label="Seu nome"
            required
            maxLength={90}
            autoComplete="name"
            placeholder="Como você quer assinar?"
            value={name}
            onChange={(e) => n(e.target.value)}
          />
          <label className="field">
            Seu recado
            <textarea
              required
              value={message}
              rows={5}
              maxLength={650}
              placeholder="Escreva uma lembrança ou um desejo para o Pedro…"
              onChange={(e) => m(e.target.value)}
            />
          </label>
          <p className="hint">
            {offline
              ? 'Este teste será salvo somente neste navegador.'
              : 'Só os pais poderão ler o recado. Combine sua presença diretamente com a família.'}
          </p>
          <ErrorBox msg={error} />
          <button className="primary" disabled={busy || !name.trim() || !message.trim()}>
            <Send />
            {busy ? 'Enviando…' : 'Enviar recado'}
          </button>
        </form>
      )}
    </Modal>
  )
}
export default function Invite() {
  const [s, set] = useState(initial),
    [error, fail] = useState(''),
    [menu, open] = useState(false),
    [panel, show] = useState(null),
    [onDetails, active] = useState(false),
    [copied, copy] = useState('')
  async function load() {
    try {
      const data = await request('event')
      set(data)
      document.title = data.title + ' • 1 aninho'
      fail('')
    } catch (e) {
      if (!offline && e.status === 401) {
        window.location.replace(hrefAdmin)
        return
      }
      fail('Não foi possível atualizar o convite.')
    }
  }
  useEffect(() => {
    load()
    const refresh = () => {
      if (!document.hidden) load()
    }
    const scroll = () =>
      active(document.querySelector('#festa').getBoundingClientRect().top < innerHeight * 0.43)
    const t = setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    window.addEventListener('scroll', scroll, { passive: true })
    return () => {
      clearInterval(t)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('scroll', scroll)
    }
  }, [])
  const go = (id) => {
    open(false)
    document.querySelector(id).scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
    })
  }
  const close = () => {
    show(null)
    copy('')
  }
  const day = moment(s),
    weekday = day.toLocaleDateString('pt-BR', { weekday: 'long', timeZone: 'America/Sao_Paulo' }),
    month = day.toLocaleDateString('pt-BR', { month: 'long', timeZone: 'America/Sao_Paulo' })
  const map =
    s.map || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.venue + ', ' + s.city)
  const passed = Date.now() > Date.parse(s.deadline + 'T23:59:59-03:00')
  return (
    <main id="convite" className="invite">
      <Night />
      {!offline && (
        <div className="text-center p-2 bg-slate-800 text-sm">
          Prévia privada da família ·{' '}
          <a href={hrefAdmin} className="underline">
            Voltar ao painel
          </a>
        </div>
      )}
      <header className="landing-nav wrapper">
        <Brand />
        <nav id="menu" aria-label="Convite" className={menu ? 'opened' : ''}>
          <button className={onDetails ? '' : 'current'} onClick={() => go('#convite')}>
            Convite
          </button>
          <button className={onDetails ? 'current' : ''} onClick={() => go('#festa')}>
            A festa
          </button>
          <button
            onClick={() => {
              open(false)
              show('note')
            }}
          >
            Recados
          </button>
          {s.pix && (
            <button
              onClick={() => {
                open(false)
                show('gift')
              }}
            >
              Presentes
            </button>
          )}
          <a className="mobile-parents" href={hrefAdmin}>
            <LockKeyhole size={16} />
            Área dos pais
          </a>
        </nav>
        <div className="tools">
          <Music />
          <a className="parents" href={hrefAdmin}>
            <LockKeyhole />
            Área dos pais
          </a>
          <button
            className="icon menu-toggle"
            aria-label={menu ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={menu}
            aria-controls="menu"
            onClick={() => open(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      {error && (
        <div className="wrapper text-center">
          {error}{' '}
          <button onClick={load} className="underline gold">
            Tentar novamente
          </button>
        </div>
      )}
      <section className="hero wrapper">
        <div className="headline">
          <div className="eyebrow">
            <span />1 aninho
            <span />
          </div>
          <h1 className={s.title === initial.title ? 'party-title' : 'party-title custom'}>
            {s.title === initial.title ? (
              <>
                <span>Universo do</span>{' '}
                <strong>
                  Pedro
                  <svg aria-hidden viewBox="0 0 400 55">
                    <path d="M14 40C94 13 260 0 369 22C255 12 106 26 14 40Z" fill="#86ccff" />
                    <path
                      d="M309 19q35 1 63 8"
                      stroke="#bfeaff"
                      fill="none"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <path d="M375 3Q377 22 397 23Q373 25 375 43Q373 25 354 23Q373 22 375 3Z" fill="#ffda74" />
                  </svg>
                </strong>
              </>
            ) : (
              s.title
            )}
          </h1>
        </div>
        <div className="portrait">
          <div className="glow" />
          <img
            src={avatar}
            width="896"
            height="1195"
            fetchPriority="high"
            alt="Pedro de astronauta sorrindo entre estrelas e planetas"
          />
          <svg className="orbit" viewBox="0 0 720 654" fill="none" aria-hidden>
            <path
              d="M184 172C96 242 26 354 33 438C44 567 276 514 461 406C635 304 721 174 656 132C634 118 583 121 547 129"
              stroke="#b3dcff"
              strokeWidth="1.5"
              strokeDasharray="6 8"
              opacity=".65"
            />
            <path d="M45 473c64 82 294 6 451-93" stroke="#b9dfff" strokeWidth="1.2" opacity=".48" />
            <g transform="translate(109,254) rotate(-21)">
              <ellipse rx="12" ry="12" fill="#ffd166" />
              <ellipse cx="-2" cy="-4" rx="8" ry="6" fill="#ffe8aa" />
              <ellipse rx="20" ry="4" stroke="#ffdc8a" strokeWidth="1.8" />
            </g>
            <circle cx="631" cy="271" r="5" fill="#fff5ce" />
            <g transform="translate(606 487)">
              <path d="M0 -15Q1 -1 12 0Q1 1 0 15Q-1 1 -12 0Q-1 -1 0 -15" fill="#ffdc89" />
            </g>
          </svg>
        </div>
        <div className="hero-action">
          <p>{s.intro}</p>
          <div className="actions">
            <button className="primary" onClick={() => show('calendar')}>
              <CalendarPlus />
              Adicionar à agenda
            </button>
            <button className="secondary" onClick={() => show('note')}>
              <MessageCircleHeart />
              Deixar recado
            </button>
          </div>
        </div>
      </section>
      <section className="details wrapper" id="festa" aria-label="Informações da festa">
        <div className="ticket">
          <div className="item">
            <span className="disc">
              <CalendarDays />
            </span>
            <div>
              <h3>Data</h3>
              <strong>
                {Number(s.date.slice(-2))} de {month} de {s.date.slice(0, 4)}
              </strong>
              <span className="capitalize">{weekday}</span>
            </div>
          </div>
          <div className="item">
            <span className="disc purple">
              <Clock3 />
            </span>
            <div>
              <h3>Horário</h3>
              <strong>
                {s.time.slice(0, 2)}h{s.time.endsWith(':00') ? '' : s.time.slice(3)}
              </strong>
              <span>Horário de Brasília</span>
            </div>
          </div>
          <div className="item place">
            <span className="disc blue">
              <MapPin />
            </span>
            <div>
              <h3>Local</h3>
              <strong>{s.venue}</strong>
              <span>{s.city}</span>
            </div>
            <a href={map} target="_blank" rel="noreferrer" className="map">
              <Navigation />
              Ver mapa
            </a>
          </div>
        </div>
        <p className="reminder">
          <Heart size={18} />
          <span>
            {passed ? 'Prazo para confirmação encerrado em ' : s.instructions + ' até '}
            <b>{dateBR(s.deadline)}</b>
          </span>
        </p>
      </section>
      <section className="countdown wrapper">
        <div className="count-text">
          <Countdown s={s} />
        </div>
        <div className="note-block">
          <Stars />
          <h2>Para ler quando eu crescer</h2>
          <p>Deixe uma mensagem para eu guardar de lembrança do meu primeiro aninho.</p>
          <div className="flex justify-center gap-3 flex-wrap">
            <button className="primary" onClick={() => show('note')}>
              <Send />
              Escrever recado
            </button>
            {s.pix && (
              <button className="secondary" onClick={() => show('gift')}>
                <Gift />
                Presentes
              </button>
            )}
          </div>
        </div>
      </section>
      <footer className="wrapper">
        <span>
          {s.signature} <Heart size={16} />
        </span>
        <a href={hrefAdmin}>
          <LockKeyhole size={16} />
          Área dos pais
        </a>
      </footer>
      {panel === 'note' && <Note close={close} />}
      {panel === 'calendar' && <Calendar close={close} s={s} />}
      {panel === 'gift' && s.pix && (
        <Modal title="Presentes" close={close}>
          <div className="stack">
            <p>{s.gift}</p>
            <Field label="Chave Pix" readOnly value={s.pix} onFocus={(e) => e.target.select()} />
            <button
              className="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(s.pix)
                  copy('Chave copiada!')
                } catch {
                  copy('Selecione e copie a chave acima.')
                }
              }}
            >
              <Copy />
              Copiar chave Pix
            </button>
            <p role="status">{copied}</p>
          </div>
        </Modal>
      )}
    </main>
  )
}
