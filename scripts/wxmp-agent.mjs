import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { homedir } from 'node:os'

const [, , tool, ...args] = process.argv

function findDevtoolsCli(baseDirs) {
  const found = []

  for (const baseDir of baseDirs.filter(Boolean)) {
    if (!existsSync(baseDir)) {
      continue
    }

    const stack = [baseDir]
    while (stack.length > 0) {
      const current = stack.pop()
      if (!current) {
        continue
      }

      let entries = []
      try {
        entries = readdirSync(current, { withFileTypes: true })
      } catch {
        continue
      }

      for (const entry of entries) {
        const fullPath = join(current, entry.name)
        if (entry.isDirectory()) {
          stack.push(fullPath)
        } else if (entry.isFile() && entry.name.toLowerCase() === 'cli.bat') {
          found.push(fullPath)
        }
      }
    }
  }

  return found
}

const cliCandidates = [
  process.env.WECHAT_DEVTOOLS_CLI,
  process.env.WXMP_CLI,
  `${process.env.LOCALAPPDATA || ''}\\Programs\\wechatwebdevtools\\cli.bat`,
  ...findDevtoolsCli([
    'C:\\Program Files (x86)\\Tencent',
    'C:\\Program Files\\Tencent',
    process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Programs') : ''
  ])
].filter(Boolean)

const cliPath = cliCandidates.find((candidate) => existsSync(candidate))

function ensureAsciiCliShim() {
  const shimDir = join(homedir(), '.wechat-agent-bin')
  const shimPath = join(shimDir, 'wechat-devtools-cli.cmd')
  mkdirSync(shimDir, { recursive: true })
  writeFileSync(
    shimPath,
    [
      '@echo off',
      'setlocal enabledelayedexpansion',
      'set "CLI="',
      'if defined WECHAT_DEVTOOLS_REAL_CLI (',
      '  if exist "%WECHAT_DEVTOOLS_REAL_CLI%" (',
      '    set "CLI=%WECHAT_DEVTOOLS_REAL_CLI%"',
      '    goto :found',
      '  )',
      ')',
      'for %%B in ("%ProgramFiles(x86)%\\Tencent" "%ProgramFiles%\\Tencent" "%LOCALAPPDATA%\\Programs") do (',
      '  if exist "%%~B" (',
      '    for /f "delims=" %%F in (\'where /r "%%~B" cli.bat 2^>nul\') do (',
      '      set "CLI=%%F"',
      '      goto :found',
      '    )',
      '  )',
      ')',
      ':found',
      'if not defined CLI (',
      '  echo Cannot find WeChat DevTools cli.bat. Set WECHAT_DEVTOOLS_CLI to the real cli.bat path. 1>&2',
      '  exit /b 1',
      ')',
      'call "%CLI%" %*',
      ''
    ].join('\r\n'),
    'utf8'
  )
  return shimPath
}

if (!tool || !['devtools', 'runner'].includes(tool)) {
  console.error('Usage: node scripts/wxmp-agent.mjs <devtools|runner> <command> [args...]')
  process.exit(1)
}

if (!cliPath) {
  console.error('Cannot find WeChat DevTools CLI. Set WECHAT_DEVTOOLS_CLI or WXMP_CLI to cli.bat path.')
  process.exit(1)
}

const cliShimPath = ensureAsciiCliShim()

const binPath = resolve(
  '.tools',
  'miniprogram-agent-bridge',
  'bin',
  tool === 'devtools' ? 'devtools.js' : 'runner.js'
)

if (!existsSync(binPath)) {
  console.error(`Cannot find miniprogram-agent-bridge binary: ${binPath}`)
  console.error('Expected local clone at .tools/miniprogram-agent-bridge')
  process.exit(1)
}

const result = spawnSync(process.execPath, [binPath, ...args], {
  cwd: process.cwd(),
  stdio: 'inherit',
  env: {
    ...process.env,
    WECHAT_DEVTOOLS_REAL_CLI: cliPath,
    WECHAT_DEVTOOLS_CLI: cliShimPath,
    WECHAT_AGENT_OUTPUT_DIR:
      process.env.WECHAT_AGENT_OUTPUT_DIR || join(homedir(), '.wechat-agent-runs')
  }
})

process.exit(result.status ?? 1)
