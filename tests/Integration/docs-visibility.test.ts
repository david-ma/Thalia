import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { fetchFromServer, startTestServer, stopTestServer } from './helpers.js'

for (const node_env of ['production', 'test', 'development']) {
  describe(`Project docs in ${node_env}`, () => {
    const project = 'docs-visibility'
    const development = node_env === 'development'
    let rootPath: string
    let port: number

    beforeAll(async () => {
      rootPath = mkdtempSync(join(tmpdir(), 'thalia-docs-'))
      for (const folder of ['config', 'docs/notes', 'data', 'src']) {
        mkdirSync(join(rootPath, folder), { recursive: true })
      }
      writeFileSync(join(rootPath, 'config/config.ts'), 'export const config = {}')
      writeFileSync(join(rootPath, 'docs/incident.md'), '# Diary entry')
      writeFileSync(join(rootPath, 'docs/notes/detail.txt'), 'Internal note')
      writeFileSync(join(rootPath, 'docs/report.pdf'), '%PDF-fixture')
      writeFileSync(join(rootPath, 'docs/export.json.gz'), gzipSync('{"internal":true}'))
      writeFileSync(join(rootPath, 'docs/shared.txt'), 'Documentation copy')
      writeFileSync(join(rootPath, 'data/shared.txt'), 'Data copy')
      writeFileSync(join(rootPath, 'src/article.md'), '# Published article')
      const server = await startTestServer(project, { rootPath, node_env })
      port = server.port
    })

    afterAll(async () => {
      try {
        await stopTestServer(project, { node_env })
      } finally {
        if (rootPath) rmSync(rootPath, { recursive: true, force: true })
      }
    })

    for (const [url, marker] of [
      ['/incident.md', 'Diary entry'],
      ['/incident', 'Diary entry'],
      ['/incident.md?raw=true', '# Diary entry'],
      ['/notes/detail.txt', 'Internal note'],
      ['/report', '%PDF-fixture'],
      ['/report.pdf', '%PDF-fixture'],
      ['/export.json', 'internal'],
      ['/docs', 'incident.md'],
      ['/notes', 'detail.txt'],
    ] as const) {
      test(url, async () => {
        const response = await fetchFromServer(url, port, { headers: { 'Accept-Encoding': 'gzip' } })
        const body = await response.text()
        expect(response.status).toBe(development ? 200 : 404)
        if (development) expect(body).toContain(marker)
        else expect(body).not.toContain(marker)
      })
    }

    test('skipping docs still permits data at the same URL', async () => {
      const response = await fetchFromServer('/shared.txt', port)
      expect(response.status).toBe(200)
      expect(await response.text()).toBe(development ? 'Documentation copy' : 'Data copy')
    })

    test('site Markdown remains available', async () => {
      const response = await fetchFromServer('/article', port)
      expect(response.status).toBe(200)
      expect(await response.text()).toContain('Published article')
    })
  })
}
