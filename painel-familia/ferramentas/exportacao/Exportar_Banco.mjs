import { DatabaseSync, backup } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  copyFileSync,
  lstatSync,
  readFileSync,
  constants,
  writeFileSync,
} from 'node:fs'

import { createHash } from 'node:crypto'
process.umask(0o077)
const root = resolve(process.env.PEDRO_DADOS || fileURLToPath(new URL('.', import.meta.url)))
const source = join(root, 'pedro.sqlite')
const directory = join(root, 'Backups')

function readDb(path) {
  const db = new DatabaseSync(path, { readOnly: true })
  db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON; PRAGMA busy_timeout=5000;')
  return db
}

function inspect(db) {
  const tables = new Set(
    db
      .prepare("SELECT name FROM sqlite_schema WHERE type='table'")
      .all()
      .map((t) => t.name),
  )
  const missing = [
    'parents',
    'settings',
    'guests',
    'tasks',
    'suppliers',
    'messages',
    'sessions',
    'limits',
    '_migrations',
  ].filter((t) => !tables.has(t))
  if (missing.length) throw new Error('Nao foi possivel identificar o banco do Universo do Pedro.')
  if (!db.prepare('SELECT 1 FROM parents WHERE id=1').get()) {
    throw new Error('Crie a senha inicial no painel dos pais e tente novamente.')
  }
}

function dateLabel() {
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date())
  const d = Object.fromEntries(parts.map((p) => [p.type, p.value]))
  return (
    [d.day, d.month, d.year].join('-') +
    '_' +
    [d.hour, d.minute, d.second].join('h').replace(/h(\d+)$/, 'm$1s')
  )
}

async function run() {
  if (!existsSync(source)) {
    throw new Error(
      'Nao encontrei pedro.sqlite ao lado deste arquivo. Copie os dois arquivos Exportar_Banco para a pasta onde usa Iniciar.cmd.',
    )
  }
  const original = readDb(source)
  let temp, dir
  try {
    inspect(original)
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    dir = mkdtempSync(join(directory, dateLabel() + '_'))
    temp = join(dir, 'em-verificacao.tmp')
    await backup(original, temp)
  } finally {
    original.close()
  }

  const copy = readDb(temp)
  let summary,
    count = 0,
    messages = 0
  try {
    inspect(copy)
    const check = copy.prepare('PRAGMA integrity_check').all()
    if (
      check.length !== 1 ||
      check[0].integrity_check !== 'ok' ||
      copy.prepare('PRAGMA foreign_key_check').get()
    ) {
      throw new Error('A copia nao passou na verificacao de integridade.')
    }
    const rows = copy.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='attachments'").get()
      ? copy.prepare('SELECT folder,file,bytes,sha256,message_id FROM attachments ORDER BY rowid').all()
      : []
    const assoc = new Map()
    const media = join(dir, 'Anexos')
    mkdirSync(media, { mode: 0o700 })
    for (const row of rows) {
      if (
        !/^[a-z0-9-]{1,32}~[0-9a-f]{16}$/.test(row.folder) ||
        !/^[a-f0-9]{32}-[1-4]\.(jpg|png|webp|mov|mp4)$/.test(row.file)
      ) {
        throw Error('Referência de mídia não reconhecida.')
      }
      const folder = join(root, 'Anexos', row.folder),
        original = join(folder, row.file)
      const dest = join(media, row.folder),
        file = join(dest, row.file)
      if (
        !lstatSync(join(root, 'Anexos')).isDirectory() ||
        !lstatSync(folder).isDirectory() ||
        !lstatSync(original).isFile() ||
        lstatSync(original).size !== row.bytes ||
        row.bytes > 40000000
      )
        throw Error('Anexo inválido ou incompleto.')
      mkdirSync(dest, { recursive: true, mode: 0o700 })
      copyFileSync(original, file, constants.COPYFILE_EXCL)
      if (createHash('sha256').update(readFileSync(file)).digest('hex') !== row.sha256)
        throw Error('Falha na verificação de um anexo. Confira a pasta original.')
      count++
      if (!assoc.has(row.message_id)) assoc.set(row.message_id, [])
      assoc.get(row.message_id).push(row.folder + '/' + row.file)
    }
    // Leituras antigas e novas ficam disponíveis também em TXT, sem duplicar as mídias.
    const letters = join(dir, 'Textos')
    mkdirSync(letters, { mode: 0o700 })
    for (const row of copy.prepare('SELECT * FROM messages ORDER BY rowid').all()) {
      const attachments = assoc.get(row.id) || []
      const content = [
        'Universo do Pedro',
        'De ' + row.name,
        new Date(row.updated).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) + ' (Brasília)',
        '',
        row.message || 'Recado em anexo',
        '',
        ...attachments.map((f) => 'Anexos/' + f),
      ]
      const name = /^[a-f0-9-]{36}$/.test(row.id)
        ? row.id.replaceAll('-', '')
        : createHash('sha256').update(row.id).digest('hex')
      writeFileSync(join(letters, name + '-recado.txt'), '\uFEFF' + content.join('\r\n'), {
        mode: 0o600,
        flag: 'wx',
      })
      messages++
    }
    summary = copy
      .prepare(
        "SELECT count(*) AS cadastros, COALESCE(sum(CASE WHEN stage='yes' THEN adults ELSE 0 END),0) AS adultos, COALESCE(sum(CASE WHEN stage='yes' THEN kids ELSE 0 END),0) AS criancas FROM guests",
      )
      .get()
  } finally {
    copy.close()
  }
  const file = join(dir, 'pedro.sqlite')
  renameSync(temp, file)
  console.log('Backup do Universo do Pedro criado e verificado.')
  console.log(
    'Cadastros:',
    summary.cadastros,
    '| Adultos confirmados:',
    summary.adultos,
    '| Criancas confirmadas:',
    summary.criancas,
  )
  console.log('\n' + file + '\n')
  console.log('Guarde uma copia em outro local privado. Este arquivo contem dados da familia.')
  console.log(
    'Recados:',
    messages,
    '| Anexos verificados:',
    count,
    '\nGuarde a pasta completa com pedro.sqlite, Anexos e Textos.',
  )
}

run().catch((error) => {
  console.error('A exportacao nao foi concluida. O banco original foi aberto somente para leitura.')
  console.error(error.message)
  console.error('Use apenas uma copia identificada como pedro.sqlite, nunca um arquivo temporario.')
  process.exitCode = 1
})
