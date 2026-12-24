import { newGuest } from '../../shared/model.js'

// O lote existe somente nos testes. O servidor nunca importa esta amostra.
export function convidadosFicticios() {
  const lista = []
  for (const [grupo, limite, lacunas] of [['A', 79, [24, 25]], ['C', 20, [8, 16, 17]]]) {
    for (let i = 1; i <= limite; i++) {
      if (lacunas.includes(i)) continue
      const ref = grupo + String(i).padStart(2, '0')
      lista.push({
        ...newGuest(grupo === 'C'),
        ref,
        name: lista.length < 3 ? 'Pessoa de teste repetida' : 'Cadastro de teste ' + ref,
        review: lista.length < 13,
      })
    }
  }
  return lista
}
