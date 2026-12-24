import { useEffect, useRef, useId } from 'react'
import { X } from 'lucide-react'
import logo from './art/logo.svg'
import { hrefHome } from './data.js'
export function Brand() {
  return (
    <a className="brand" href={hrefHome}>
      <img src={logo} width="48" height="43" alt="" />
      <span>
        Universo do <b>Pedro</b>
      </span>
    </a>
  )
}
export const ErrorBox = ({ msg }) =>
  msg ? (
    <p className="error" role="alert">
      {msg}
    </p>
  ) : null
export function Field({ label, ...props }) {
  return (
    <label className="field">
      {label}
      <input {...props} />
    </label>
  )
}
export function Modal({ title, close, children }) {
  const d = useRef(),
    id = useId()
  useEffect(() => {
    const dialog = d.current
    dialog.showModal()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = old
    }
  }, [])
  return (
    <dialog
      ref={d}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === d.current) close()
      }}
    >
      <div className="modal-body">
        <div className="flex justify-between items-center mb-5 gap-3">
          <h2 id={id}>{title}</h2>
          <button type="button" className="icon" aria-label="Fechar" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
const specks = Array.from({ length: 185 }, (_, i) => ({
  top: ((i * 147.227) % 100) + '%',
  left: ((i * 43.419) % 100) + '%',
  opacity: 0.32 + (i % 7) * 0.099,
  animationDelay: -(i % 15) * 0.5 + 's',
  width: (i % 17 === 3 ? 3 : i % 5 === 2 ? 2 : 1) + 'px',
}))
export function Night() {
  return (
    <div aria-hidden className="sky">
      <div className="dust">
        {specks.map((style, i) => (
          <i key={i} style={style} />
        ))}
      </div>
      <svg viewBox="0 0 1440 810" preserveAspectRatio="xMidYMid slice" className="constellations">
        <defs>
          <path id="star" d="M0-10Q1-1 7 0Q1 1 0 10Q-1 1 -7 0Q-1-1 0-10" />
        </defs>
        {[
          [100, 224],
          [219, 102],
          [545, 138],
          [45, 446],
          [660, 492],
          [586, 656],
          [794, 98],
          [1190, 136],
          [1327, 426],
          [1289, 231],
          [735, 312],
          [143, 559],
          [1202, 558],
          [812, 621],
          [938, 222],
          [348, 593],
          [1351, 717],
        ].map(([x, y], i) => (
          <use
            key={i}
            href="#star"
            fill={i % 3 === 0 ? '#ffd979' : '#b7ddff'}
            transform={'translate(' + x + ' ' + y + ') scale(' + (0.55 + (i % 4) * 0.27) + ')'}
          />
        ))}
      </svg>
    </div>
  )
}
