import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { expect, test } from 'vitest'

test('all JSR exports resolve to explicit TypeScript files', () => {
  const configUrl = new URL('../jsr.json', import.meta.url)
  const { config } = ts.parseConfigFileTextToJson('jsr.json', readFileSync(configUrl, 'utf8'))
  const exports = config.exports as Record<string, string>
  const pending = Object.values(exports).map((target) => new URL(target, configUrl))
  const visited = new Set<string>()

  while (pending.length) {
    const file = pending.pop()!
    if (visited.has(file.href)) continue
    visited.add(file.href)

    const source = readFileSync(file, 'utf8')
    for (const { fileName } of ts.preProcessFile(source).importedFiles) {
      if (!/^\.\.?(?:\/|$)/.test(fileName)) continue
      expect(fileName, `Import from ${file.pathname}`).toMatch(/\.ts$/)
      pending.push(new URL(fileName, file))
    }
  }
})
