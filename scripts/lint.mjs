import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const roots = ['shared/src', 'tests', 'miniprogram', 'admin/src']
const forbidden = [
  {
    pattern: /totalAmount\s*[:=]\s*[^,\n]+(?:\.\d+|\*\s*0\.01|\/\s*100)/,
    message: '金额字段不能使用浮点元计算'
  },
  {
    pattern: /payAmount\s*[:=]\s*[^,\n]+(?:\.\d+|\*\s*0\.01|\/\s*100)/,
    message: '支付金额不能使用浮点元计算'
  }
]

async function walk(dir) {
  let entries = []
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return []
  }
  const files = []
  for (const entry of entries) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await walk(path)))
    } else if (/\.(ts|vue|js)$/.test(entry.name)) {
      files.push(path)
    }
  }
  return files
}

const files = (await Promise.all(roots.map(walk))).flat()
const failures = []

for (const file of files) {
  const content = await readFile(file, 'utf8')
  for (const rule of forbidden) {
    if (rule.pattern.test(content)) {
      failures.push(`${file}: ${rule.message}`)
    }
  }
}

if (failures.length) {
  console.error(failures.join('\n'))
  process.exit(1)
}

console.log(`lint ok: checked ${files.length} files`)
