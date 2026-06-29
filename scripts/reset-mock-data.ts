import { rm, writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSeedState } from '../shared/src/index'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dbPath = resolve(root, 'mock-server/db.json')
const uploadDir = resolve(root, 'mock-server/uploads')

await mkdir(dirname(dbPath), { recursive: true })
await writeFile(dbPath, `${JSON.stringify(createSeedState(), null, 2)}\n`, 'utf8')
await rm(uploadDir, { recursive: true, force: true })

console.log(`Mock data reset: ${dbPath}`)
console.log(`Mock uploads cleared: ${uploadDir}`)
