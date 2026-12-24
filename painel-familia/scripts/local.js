import fs from 'node:fs'
const content = (name) => fs.readFileSync('offline' + name, 'utf8')
let html = content('/index.html')
  .replace(
    /<script[^>]+src="([^"]+)"[^>]*><\/script>/,
    (_, path) => '<script type="module">' + content(path).replaceAll('</script', '<\\/script') + '</script>',
  )
  .replace(
    /<link[^>]+stylesheet[^>]+href="([^"]+)"[^>]*>/,
    (_, path) => '<style>' + content(path) + '</style>',
  )
  .replace(/<link[^>]+modulepreload[^>]*>/g, '')
  .replace(
    /\/assets\/logo-[a-zA-Z0-9_-]+\.svg/g,
    (path) => 'data:image/svg+xml;base64,' + Buffer.from(content(path)).toString('base64'),
  )
if (html.includes('/assets/')) throw Error('Arquivo local incompleto')
fs.writeFileSync('offline/Universo_do_Pedro_local.html', html)
