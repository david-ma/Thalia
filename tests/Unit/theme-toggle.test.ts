/**
 * Unit tests: theme registry helpers (`src/js/theme-toggle.ts`).
 */
import { describe, expect, test } from 'bun:test'
import fs from 'fs'
import path from 'path'
import {
  CYCLE_BINARY,
  CYCLE_SYSTEM,
  PALETTE_IDS,
  THEMES,
  cycleThemeId,
  isThemeId,
  resolveColorScheme,
  themeMeta,
} from '../../src/js/theme-toggle.ts'

const root = path.resolve(import.meta.dirname, '../..')

describe('theme-toggle registry', () => {
  test('isThemeId accepts known ids', () => {
    expect(isThemeId('thalia')).toBe(true)
    expect(isThemeId('thalia-dark')).toBe(true)
    expect(isThemeId('agency')).toBe(true)
    expect(isThemeId('jaffle')).toBe(false)
    expect(isThemeId(null)).toBe(false)
  })

  test('cycleThemeId system and binary', () => {
    expect(cycleThemeId('system', 'system')).toBe('light')
    expect(cycleThemeId('light', 'system')).toBe('dark')
    expect(cycleThemeId('dark', 'system')).toBe('system')
    expect(cycleThemeId('light', 'binary')).toBe('dark')
    expect(cycleThemeId('dark', 'binary')).toBe('light')
    expect(cycleThemeId('solarized-dark', 'binary')).toBe(CYCLE_BINARY[0])
  })

  test('resolveColorScheme', () => {
    expect(resolveColorScheme('thalia', true)).toBe('light')
    expect(resolveColorScheme('thalia-dark', false)).toBe('dark')
    expect(resolveColorScheme('system', true)).toBe('dark')
    expect(resolveColorScheme('system', false)).toBe('light')
  })

  test('palette includes first-ship packs', () => {
    expect(PALETTE_IDS).toContain('thalia')
    expect(PALETTE_IDS).toContain('agency')
    expect(PALETTE_IDS).not.toContain('jaffle')
    expect(CYCLE_SYSTEM).toEqual(['system', 'light', 'dark'])
    expect(themeMeta('agency').scheme).toBe('light')
  })

  test('palette markup stays in sync with the palette registry', () => {
    const template = fs.readFileSync(path.join(root, 'src/views/partials/theme-toggle.hbs'), 'utf8')
    const templateIds = Array.from(template.matchAll(/data-theme-set="([^"]+)"/g), (match) => match[1])
    expect(templateIds).toEqual(PALETTE_IDS)
  })

  test('every non-system registry theme has an SCSS selector', () => {
    const scss = fs.readFileSync(path.join(root, 'src/css/thalia-themes.scss'), 'utf8')
    const scssIds = Array.from(scss.matchAll(/data-theme="([^"]+)"/g), (match) => match[1]).sort()
    const registryIds = THEMES.map(({ id }) => id).filter((id) => id !== 'system').sort()
    expect(scssIds).toEqual(registryIds)
  })

  test('every theme pack implements the same Thalia token contract', () => {
    const scss = fs.readFileSync(path.join(root, 'src/css/thalia-themes.scss'), 'utf8')
    const packs = Array.from(
      scss.matchAll(/@mixin thalia-theme-([a-z0-9-]+) \{([\s\S]*?)^\}/gm),
      (match) => ({
        id: match[1],
        tokens: Array.from(match[2].matchAll(/^\s*(--thalia-[a-z0-9-]+):/gm), (token) => token[1]).sort(),
      }),
    )

    expect(packs.length).toBeGreaterThan(0)
    const expected = packs[0].tokens
    for (const pack of packs) expect(pack.tokens, pack.id).toEqual(expected)
  })

  test('markdown prose consumes foundation tokens instead of hardcoded ink', () => {
    const scss = fs.readFileSync(path.join(root, 'src/css/markdown.scss'), 'utf8')
    expect(scss).toMatch(/\.markdown-doc \.markdown-body \{[\s\S]*color:\s*var\(--thalia-ink/)
    expect(scss).not.toMatch(/\.markdown-doc \.markdown-body \{[\s\S]*color:\s*\$markdown-prose-fg/)
  })

  test('body uses canvas and div.page uses paper', () => {
    const scss = fs.readFileSync(path.join(root, 'src/css/main.scss'), 'utf8')
    expect(scss).toMatch(/body\s*\{[\s\S]*background-color:\s*var\(--thalia-canvas/)
    expect(scss).toMatch(/div\.page\s*\{[\s\S]*background-color:\s*var\(--thalia-paper/)
  })

  test('palette swatch uses paper fill and accent border; labels use sans', () => {
    const main = fs.readFileSync(path.join(root, 'src/css/main.scss'), 'utf8')
    const themes = fs.readFileSync(path.join(root, 'src/css/thalia-themes.scss'), 'utf8')
    const template = fs.readFileSync(path.join(root, 'src/views/partials/theme-toggle.hbs'), 'utf8')
    expect(main).toMatch(/\.theme-toggle__swatch\s*\{[\s\S]*background-color:\s*var\(--thalia-paper/)
    expect(main).toMatch(/\.theme-toggle__swatch\s*\{[\s\S]*border:[^;]*var\(--thalia-accent/)
    expect(main).toMatch(/\.theme-toggle__menu \.theme-toggle__item\s*\{[\s\S]*font-family:\s*var\(--thalia-font-sans/)
    expect(themes).toMatch(/\.theme-toggle__item\[data-theme-set="thalia-dark"\]/)
    expect(template).not.toMatch(/theme-toggle__swatch"[^>]*style=/)
  })

  test('early boot registry and dark schemes stay in sync', () => {
    const boot = fs.readFileSync(path.join(root, 'src/views/partials/theme-boot.hbs'), 'utf8')
    const idsFromObject = (name: 'KNOWN' | 'DARK') => {
      const body = boot.match(new RegExp(`var ${name} = \\{([\\s\\S]*?)\\};`))?.[1] ?? ''
      return Array.from(body.matchAll(/(?:"([^"]+)"|([a-z][a-z0-9-]*))\s*:\s*1/g), (match) => match[1] ?? match[2]).sort()
    }
    const registered = THEMES.filter(({ id }) => id !== 'system').map(({ id }) => id).sort()
    const dark = THEMES.filter(({ scheme }) => scheme === 'dark').map(({ id }) => id).sort()
    expect(idsFromObject('KNOWN')).toEqual(registered)
    expect(idsFromObject('DARK')).toEqual(dark)
  })

})
