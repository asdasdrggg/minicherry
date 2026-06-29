import { readdir, readFile, stat } from 'node:fs/promises'
import { join, relative } from 'node:path'

const targets = ['miniprogram', 'shared', 'mock-server', 'admin/src', 'docs', 'README.md']
const forbiddenTerms = ['山东果园', '山东车厘子', '烟台车厘子', '山东', '烟台']
// 生产就绪类误导文案：禁止出现“Mock/测试支付可直接上线/发布/提审”等肯定性表述。
// 允许否定形式（如“不能直接上线”），因为它们不含下列子串。
const misleadingTerms = [
  '可直接上线',
  '可直接发布',
  '可直接提审',
  '可直接投产',
  '可直接生产',
  '测试支付可直接',
  'mock可直接',
  'mock 可直接'
]
const ignoredDirs = new Set(['node_modules', 'dist', '.tools', '.wechat-agent', 'coverage'])
const textFilePattern = /\.(ts|js|json|wxml|wxss|vue|md|txt|css|html)$/i

async function collectFiles(path) {
  let info
  try {
    info = await stat(path)
  } catch {
    return []
  }

  if (info.isFile()) {
    return textFilePattern.test(path) || path === 'README.md' ? [path] : []
  }

  const entries = await readdir(path, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    if (entry.isDirectory() && ignoredDirs.has(entry.name)) continue
    const next = join(path, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(next)))
    } else if (textFilePattern.test(entry.name)) {
      files.push(next)
    }
  }
  return files
}

const files = (await Promise.all(targets.map(collectFiles))).flat()
const failures = []

for (const file of files) {
  const content = await readFile(file, 'utf8')
  const lines = content.split(/\r?\n/)
  lines.forEach((line, index) => {
    forbiddenTerms.forEach((term) => {
      if (line.includes(term)) {
        failures.push({
          file: relative(process.cwd(), file),
          line: index + 1,
          term,
          kind: 'forbidden-origin',
          text: line.trim()
        })
      }
    })
    misleadingTerms.forEach((term) => {
      if (line.toLowerCase().includes(term.toLowerCase())) {
        failures.push({
          file: relative(process.cwd(), file),
          line: index + 1,
          term,
          kind: 'misleading-production',
          text: line.trim()
        })
      }
    })
  })
}

if (failures.length > 0) {
  console.error('content check failed')
  failures.forEach((item) => {
    console.error(`${item.kind} ${item.file}:${item.line}: ${item.term}: ${item.text}`)
  })
  process.exit(1)
}

console.log(`content ok: checked ${files.length} files`)
