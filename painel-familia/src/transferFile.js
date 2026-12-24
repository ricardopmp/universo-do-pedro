export async function openFile(file) {
  if (!file.size || file.size > 32 * 1024 * 1024) throw new Error('Escolha um arquivo válido de até 32 MB.')
  const bytes = await file.arrayBuffer()
  const worker = new Worker(new URL('./import.worker.js', import.meta.url), { type: 'module' })
  let timer
  try {
    return await new Promise((resolve, reject) => {
      worker.onmessage = ({ data }) => (data.error ? reject(new Error(data.error)) : resolve(data.result))
      worker.onerror = () =>
        reject(new Error('O leitor não abriu. Verifique a conexão e recarregue a página.'))
      timer = setTimeout(
        () => reject(new Error('Tempo de leitura esgotado. Selecione uma cópia verificada.')),
        30000,
      )
      worker.postMessage(bytes, [bytes])
    })
  } finally {
    clearTimeout(timer)
    worker.terminate()
  }
}
