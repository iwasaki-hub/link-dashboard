import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'

const server = await createServer({ cacheDir: `node_modules/.vite-tests-${process.pid}`, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
after(() => server.close())
const { STORAGE_KEY, loadDashboard, saveDashboard, validateData } = await server.ssrLoadModule('/src/storage/dashboardStorage.ts')
const { upsertLink, removeLink, upsertCategory, removeCategory } = await server.ssrLoadModule('/src/utils/dashboardActions.ts')
const { getSafeExternalUrl } = await server.ssrLoadModule('/src/utils/safeUrl.ts')
const { createId } = await server.ssrLoadModule('/src/utils/createId.ts')
const { LinkCard } = await server.ssrLoadModule('/src/components/LinkCard.tsx')
const { appendDummyLinks } = await server.ssrLoadModule('/src/data/dummyLinks.ts')
const { resolveView, visibleCategories, viewLinks, matchesQuery } = await server.ssrLoadModule('/src/utils/dashboardView.ts')
const { SidebarNavigation } = await server.ssrLoadModule('/src/components/SidebarNavigation.tsx')
const { Header } = await server.ssrLoadModule('/src/components/Header.tsx')
const { AppLayout } = await server.ssrLoadModule('/src/components/AppLayout.tsx')
const { Dialog } = await server.ssrLoadModule('/src/components/Dialog.tsx')
const { readFileSync } = await import('node:fs')
const { moveLink, moveCategory, applyDrop, acceptsMoveTarget } = await server.ssrLoadModule('/src/utils/dashboardOrder.ts')
const { recordAccess, sortLinks, getFrequentLinks, shouldRecordActivation, claimAccessEvent } = await server.ssrLoadModule('/src/utils/linkUsage.ts')
const memory = (initial = null) => {
  let value = initial
  return { getItem: key => { assert.equal(key, STORAGE_KEY); return value }, setItem: (key, next) => { assert.equal(key, STORAGE_KEY); value = next } }
}

test('first load uses independent samples; saved empty data never reseeds', () => {
  const storage = memory()
  const first = loadDashboard(storage)
  assert.equal(first.data.categories.length, 3)
  assert.equal(first.data.categories.flatMap(category => category.links).length, 9)
  const other = loadDashboard(storage)
  first.data.categories.length = 0
  assert.equal(other.data.categories.length, 3)
  saveDashboard(storage, first.data, null)
  assert.deepEqual(loadDashboard(storage).data.categories, [])
})

test('link/category CRUD, move, counts, stable IDs and full deletion survive reload', () => {
  const storage = memory()
  let { data, raw } = loadDashboard(storage)
  const persist = () => { raw = saveDashboard(storage, data, raw); data = loadDashboard(storage).data }
  const category = { id: createId(), name: '新カテゴリー', description: '', links: [] }
  data = upsertCategory(data, category); persist()
  const link = { id: createId(), name: 'サイト', url: 'https://example.com/', description: '' }
  data = upsertLink(data, link, category.id); persist()
  assert.equal(data.categories.at(-1).links.length, 1)
  assert.throws(() => removeCategory(data, category.id))
  data = upsertCategory(data, { ...category, name: '改名' }); persist()
  assert.equal(data.categories.at(-1).links.length, 1)
  data = upsertLink(data, { ...link, name: '編集済み' }, data.categories[0].id); persist()
  assert.equal(data.categories.at(-1).links.length, 0)
  assert.equal(data.categories[0].links.at(-1).name, '編集済み')
  assert.equal(data.categories[0].links.at(-1).id, link.id)
  assert.throws(() => upsertLink(data, link, 'missing'))
  data = removeCategory(data, category.id); persist()
  for (const item of data.categories.flatMap(category => category.links)) data = removeLink(data, item.id)
  persist()
  assert.equal(data.categories.flatMap(category => category.links).length, 0)
  assert.equal(loadDashboard(storage).data.categories.length, 3)
  for (const item of data.categories) data = removeCategory(data, item.id)
  persist()
  assert.deepEqual(loadDashboard(storage).data.categories, [])
})

test('corrupt, unsupported and unsafe persisted data are rejected without writes', () => {
  for (const raw of ['{', 'null', JSON.stringify({ version: 2, categories: [] }), JSON.stringify({ version: 1, categories: [{}] })]) {
    const storage = memory(raw)
    assert.throws(() => loadDashboard(storage))
    assert.equal(storage.getItem(STORAGE_KEY), raw)
  }
  const sample = loadDashboard(memory()).data
  for (const url of ['javascript:alert(1)', 'data:text/html,test', 'file:///etc/passwd', '//example.com', 'https://user:secret@example.com/', 'garbage']) {
    assert.equal(getSafeExternalUrl(url), null)
    const invalid = structuredClone(sample)
    invalid.categories[0].links[0].url = url
    assert.equal(validateData(invalid), false)
    assert.throws(() => saveDashboard(memory(), invalid, null))
  }
  for (const mutate of [data => { data.categories[0].name = ' ' }, data => { data.categories[0].links[0].description = 1 }, data => { data.categories[1].id = data.categories[0].id }, data => { data.categories[0].links[1].id = data.categories[0].links[0].id }, data => { data.categories[0].links[0].id = data.categories[0].id }]) {
    const invalid = structuredClone(sample); mutate(invalid); assert.equal(validateData(invalid), false)
  }
})

test('quota, denied access and concurrent edits preserve previous contents', () => {
  const original = loadDashboard(memory()).data
  const raw = JSON.stringify(original)
  const full = { getItem: () => raw, setItem: () => { throw new DOMException('full', 'QuotaExceededError') } }
  assert.throws(() => saveDashboard(full, { ...original, categories: [] }, raw), /full/)
  assert.equal(full.getItem(), raw)
  assert.throws(() => loadDashboard({ getItem: () => { throw new Error('denied') } }), /denied/)
  const changed = memory('other tab')
  assert.throws(() => saveDashboard(changed, original, raw), /別のタブ/)
  assert.equal(changed.getItem(STORAGE_KEY), 'other tab')
})

test('user input is escaped and external links retain new-tab protection', () => {
  const html = renderToStaticMarkup(createElement(LinkCard, { link: { id: '__proto__', name: '<script>alert(1)</script>', url: 'https://example.com/', description: '<img src=x onerror=alert(1)>' } }))
  assert.ok(html.includes('target="_blank"'))
  assert.ok(html.includes('rel="noopener noreferrer"'))
  assert.ok(!html.includes('<script>'))
  assert.ok(!html.includes('<img src=x'))
  const invalid = renderToStaticMarkup(createElement(LinkCard, { link: { id: 'x', name: 'bad', url: 'javascript:alert(1)', description: '' } }))
  assert.ok(!invalid.includes('<a '))
  assert.equal(new Set(Array.from({ length: 1000 }, createId)).size, 1000)
})



test('reorders cards both ways, preserves IDs and source data, clamps positions', () => {
  const { data } = loadDashboard(memory())
  const before = JSON.stringify(data)
  const category = data.categories[0]
  const [a, b, c] = category.links
  const down = moveLink(data, a.id, category.id, 2)
  assert.deepEqual(down.categories[0].links.map(link => link.id), [b.id, c.id, a.id])
  const up = moveLink(down, a.id, category.id, 0)
  assert.deepEqual(up, data)
  assert.equal(JSON.stringify(data), before)
  assert.equal(moveLink(data, a.id, category.id, 0), data)
  assert.equal(moveLink(data, 'missing', category.id, 1), data)
  assert.equal(moveLink(data, a.id, 'missing', 1), data)
  assert.equal(moveLink(data, a.id, category.id, NaN), data)
  assert.equal(moveLink(data, a.id, category.id, 999).categories[0].links.at(-1).id, a.id)
  assert.equal(moveLink(data, c.id, category.id, -100).categories[0].links[0].id, c.id)
})

test('moves between categories including empty targets and restores order from storage', () => {
  const storage = memory()
  let { data } = loadDashboard(storage)
  data = upsertCategory(data, { id: 'empty', name: '空', description: '', links: [] })
  const source = data.categories[0]
  const card = source.links[0]
  const moved = moveLink(data, card.id, 'empty', 0)
  assert.equal(moved.categories[0].links.length, 2)
  assert.equal(moved.categories.at(-1).links[0].id, card.id)
  assert.equal(moved.categories.flatMap(category => category.links).length, 9)
  const reordered = moveCategory(moved, 'empty', 0)
  saveDashboard(storage, reordered, null)
  assert.deepEqual(loadDashboard(storage).data, reordered)
  const returned = moveLink(reordered, card.id, source.id, 1)
  assert.equal(returned.categories.find(category => category.id === source.id).links[1].id, card.id)
  assert.equal(returned.categories[0].links.length, 0)
  assert.equal(moveCategory(data, data.categories[0].id, 0), data)
  assert.equal(moveCategory(data, 'missing', 0), data)
  assert.equal(moveCategory(data, data.categories[0].id, NaN), data)
  assert.equal(moveCategory(data, data.categories[0].id, 999).categories.at(-1).id, data.categories[0].id)
})

test('drop routing separates category and link targets and does not write storage during moves', () => {
  const storage = memory()
  const { data } = loadDashboard(storage)
  let writes = 0
  const originalSet = storage.setItem
  storage.setItem = (key, value) => { writes++; originalSet(key, value) }
  const category = data.categories[0]
  const [a, b] = category.links
  const source = { kind: 'link', entityId: a.id, label: a.name }
  const target = { kind: 'link', entityId: b.id, categoryId: category.id, index: 1, label: b.name }
  const next = applyDrop(data, source, target)
  assert.equal(next.categories[0].links[1].id, a.id)
  assert.equal(writes, 0)
  saveDashboard(storage, next, null)
  assert.equal(writes, 1)
  assert.equal(applyDrop(data, source, { ...target, entityId: a.id }), data)
  assert.equal(applyDrop(data, source, { ...target, kind: 'category' }), data)
  assert.equal(applyDrop(data, { ...source, kind: 'category', entityId: category.id }, target), data)
  const categoryMove = applyDrop(data, { kind: 'category', entityId: category.id, label: category.name }, { kind: 'category', entityId: data.categories[1].id, categoryId: '', index: 1, label: '' })
  assert.equal(categoryMove.categories[1].id, category.id)
  const failed = { getItem: () => JSON.stringify(data), setItem: () => { throw new Error('quota') } }
  assert.throws(() => saveDashboard(failed, next, JSON.stringify(data)), /quota/)
  assert.deepEqual(JSON.parse(failed.getItem()), data)
})

test('CRUD after ordering retains the new order and card identity', () => {
  let { data } = loadDashboard(memory())
  const category = data.categories[0]
  const card = category.links[0]
  data = moveLink(data, card.id, category.id, 2)
  data = moveCategory(data, category.id, 2)
  const ids = data.categories.map(category => category.id)
  data = upsertLink(data, { ...card, name: '編集後' }, category.id)
  assert.equal(data.categories[2].links[2].id, card.id)
  data = upsertCategory(data, { ...data.categories[2], name: '編集カテゴリー' })
  assert.deepEqual(data.categories.map(category => category.id), ids)
  data = removeLink(data, card.id)
  assert.equal(data.categories[2].links.length, 2)
  assert.ok(validateData(data))
})


test('v1 migration preserves all data, IDs, manual order and empty categories', () => {
  const old = { version: 1, categories: [{ id: 'old-category', name: '既存', description: '説明', links: [{ id: 'old-link', name: '既存サイト', url: 'https://example.com/', description: '既存説明' }] }, { id: 'empty', name: '空', description: '', links: [] }] }
  const original = JSON.stringify(old)
  const storage = memory(original)
  const migrated = loadDashboard(storage, '2026-12-05T10:00:00.000Z')
  assert.equal(storage.getItem(STORAGE_KEY), original)
  assert.equal(migrated.needsSave, true)
  assert.equal(migrated.data.version, 2)
  assert.equal(migrated.data.viewMode, 'manual')
  assert.deepEqual(migrated.data.categories.map(category => category.id), ['old-category', 'empty'])
  assert.deepEqual(migrated.data.categories[0].links[0], { ...old.categories[0].links[0], clickCount: 0, lastAccessedAt: null, createdAt: '2026-12-05T10:00:00.000Z' })
  saveDashboard(storage, migrated.data, migrated.raw)
  const restored = loadDashboard(storage)
  assert.equal(restored.needsSave, false)
  assert.deepEqual(restored.data, migrated.data)
  const empty = memory(JSON.stringify({ version: 1, categories: [] }))
  assert.deepEqual(loadDashboard(empty).data.categories, [])
  const failed = { getItem: () => original, setItem: () => { throw new Error('quota') } }
  assert.throws(() => saveDashboard(failed, migrated.data, original), /quota/)
  assert.equal(failed.getItem(), original)
})

test('history increments, timestamps and mode persist without changing manual order', () => {
  const storage = memory()
  let { data, raw } = loadDashboard(storage, '2026-12-01T00:00:00.000Z')
  const before = structuredClone(data)
  const card = data.categories[0].links[2]
  data = recordAccess(data, card.id, '2026-12-02T00:00:00.000Z')
  data = recordAccess(data, card.id, '2026-12-03T00:00:00.000Z')
  assert.equal(data.categories[0].links[2].clickCount, 2)
  assert.equal(data.categories[0].links[2].lastAccessedAt, '2026-12-03T00:00:00.000Z')
  assert.equal(data.categories[0].links[2].createdAt, card.createdAt)
  assert.equal(before.categories[0].links[2].clickCount, 0)
  assert.equal(recordAccess(data, 'missing'), data)
  for (const viewMode of ['popular', 'recent', 'created', 'manual']) {
    data = { ...data, viewMode }
    raw = saveDashboard(storage, data, raw)
    data = loadDashboard(storage).data
    assert.equal(data.viewMode, viewMode)
    assert.deepEqual(data.categories.map(category => category.links.map(link => link.id)), before.categories.map(category => category.links.map(link => link.id)))
  }
  assert.equal(data.categories[0].links[2].clickCount, 2)
  const all = data.categories.flatMap(category => category.links)
  assert.equal(sortLinks(all, 'popular')[0].id, card.id)
  assert.equal(sortLinks(all, 'recent')[0].id, card.id)
  assert.deepEqual(data.categories.map(category => category.links.map(link => link.id)), before.categories.map(category => category.links.map(link => link.id)))
})

test('frequent area excludes unused links, caps six, breaks ties by manual order', () => {
  let { data } = loadDashboard(memory())
  assert.deepEqual(getFrequentLinks(data), [])
  const links = data.categories.flatMap(category => category.links)
  links.slice(0, 8).forEach((link, index) => { for (let count = 0; count < index + 1; count++) data = recordAccess(data, link.id) })
  assert.deepEqual(getFrequentLinks(data).map(link => link.id), links.slice(2, 8).reverse().map(link => link.id))
  const { data: tied } = loadDashboard(memory())
  const tie = recordAccess(recordAccess(tied, links[1].id), links[0].id)
  assert.deepEqual(getFrequentLinks(tie).map(link => link.id), [links[0].id, links[1].id])
  const created = links.slice(0, 3).map((link, index) => ({ ...link, createdAt: `2026-12-0${index + 1}T00:00:00.000Z` }))
  assert.deepEqual(sortLinks(created, 'created').map(link => link.id), created.map(link => link.id).reverse())
  assert.equal(sortLinks(created, 'manual'), created)
})

test('edits, moves, deletes preserve history; automatic mode rejects drags', () => {
  let { data } = loadDashboard(memory())
  const card = data.categories[0].links[0]
  data = recordAccess(data, card.id, '2026-12-05T10:00:00.000Z')
  data = upsertLink(data, { ...card, name: '改名' }, data.categories[1].id)
  const edited = data.categories[1].links.at(-1)
  assert.equal(edited.clickCount, 1)
  assert.equal(edited.lastAccessedAt, '2026-12-05T10:00:00.000Z')
  assert.equal(edited.createdAt, card.createdAt)
  data = moveLink(data, card.id, data.categories[1].id, 0)
  assert.equal(data.categories[1].links[0].clickCount, 1)
  const auto = { ...data, viewMode: 'popular' }
  assert.equal(applyDrop(auto, { kind: 'link', entityId: card.id }, { kind: 'link', entityId: 'x', categoryId: auto.categories[0].id, index: 0 }), auto)
  assert.equal(applyDrop(auto, { kind: 'category', entityId: auto.categories[0].id }, { kind: 'category', index: 1 }), auto)
  data = removeLink(data, card.id)
  assert.deepEqual(getFrequentLinks(data), [])
  data = upsertLink(data, { id: 'new-history', name: '新規', url: 'https://example.com/', description: '' }, data.categories[0].id)
  const added = data.categories[0].links.at(-1)
  assert.equal(added.clickCount, 0)
  assert.equal(added.lastAccessedAt, null)
  assert.ok(Number.isFinite(Date.parse(added.createdAt)))
})

test('records only valid link activations and claims each native event once', () => {
  const event = { type: 'click', button: 0, detail: 1, defaultPrevented: false }
  assert.ok(shouldRecordActivation(event))
  assert.ok(shouldRecordActivation({ ...event, detail: 0 }))
  assert.ok(shouldRecordActivation({ ...event, detail: 2 }))
  assert.ok(shouldRecordActivation({ ...event, type: 'auxclick', button: 1 }))
  for (const overrides of [{ defaultPrevented: true }, { button: 1 }, { button: 2 }, { type: 'contextmenu' }, { type: 'dragend' }, { type: 'auxclick', button: 0 }]) assert.equal(shouldRecordActivation({ ...event, ...overrides }), false)
  const claimed = new WeakSet()
  const native = new Event('click')
  assert.ok(claimAccessEvent(claimed, native))
  assert.equal(claimAccessEvent(claimed, native), false)
  assert.ok(claimAccessEvent(claimed, new Event('click')))
})

test('invalid v2 history or mode is rejected without overwriting', () => {
  const { data } = loadDashboard(memory())
  for (const mutate of [value => { value.viewMode = 'invalid' }, value => { value.categories[0].links[0].clickCount = -1 }, value => { value.categories[0].links[0].clickCount = 1.5 }, value => { value.categories[0].links[0].clickCount = Number.MAX_SAFE_INTEGER + 1 }, value => { value.categories[0].links[0].createdAt = 'invalid' }, value => { value.categories[0].links[0].lastAccessedAt = 'invalid' }, value => { delete value.categories[0].links[0].clickCount }]) {
    const invalid = structuredClone(data); mutate(invalid)
    const raw = JSON.stringify(invalid)
    const storage = memory(raw)
    assert.equal(validateData(invalid), false)
    assert.throws(() => loadDashboard(storage))
    assert.equal(storage.getItem(STORAGE_KEY), raw)
  }
})

test('dnd-kit rejects self drop targets and accepts other cards and categories', async () => {
  const { Draggable, Droppable } = await import('@dnd-kit/dom')
  const card = new Draggable({ id: 'link:a', type: 'link', register: false }, undefined)
  const otherCard = new Draggable({ id: 'link:b', type: 'link', register: false }, undefined)
  const category = new Draggable({ id: 'category:a', type: 'category', register: false }, undefined)
  const otherCategory = new Draggable({ id: 'category:b', type: 'category', register: false }, undefined)
  const cardTarget = new Droppable({ id: 'link:a', register: false, accept: source => acceptsMoveTarget(source, 'link:a', 'link') }, undefined)
  const categoryTarget = new Droppable({ id: 'category:a', register: false, accept: source => acceptsMoveTarget(source, 'category:a', 'category') }, undefined)
  const emptyTarget = new Droppable({ id: 'zone:empty', register: false, accept: 'link' }, undefined)
  assert.equal(cardTarget.accepts(card), false)
  assert.equal(cardTarget.accepts(otherCard), true)
  assert.equal(cardTarget.accepts(category), false)
  assert.equal(categoryTarget.accepts(category), false)
  assert.equal(categoryTarget.accepts(otherCategory), true)
  assert.equal(categoryTarget.accepts(card), false)
  assert.equal(emptyTarget.accepts(card), true)
  assert.equal(emptyTarget.accepts(category), false)
})

test('sidebar views and search preserve data, metadata and original manual order', () => {
  const storage = memory()
  let { data } = loadDashboard(storage)
  data = recordAccess(data, data.categories[0].links[0].id, '2026-12-01T00:00:00.000Z')
  data = recordAccess(data, data.categories[1].links[0].id, '2026-12-02T00:00:00.000Z')
  saveDashboard(storage, data, null)
  const before = JSON.stringify(data)
  const raw = storage.getItem(STORAGE_KEY)
  const selected = { kind: 'category', id: data.categories[1].id }
  assert.equal(visibleCategories(data, selected, '').length, 1)
  assert.equal(visibleCategories(data, selected, '')[0].id, data.categories[1].id)
  assert.equal(visibleCategories(data, { kind: 'all' }, '').length, 3)
  assert.equal(visibleCategories(data, { kind: 'all' }, 'ＧＩＴＨＵＢ')[0].links[0].name, 'GitHub')
  assert.equal(visibleCategories(data, { kind: 'all' }, 'not-a-real-site-xyz').length, 0)
  assert.ok(matchesQuery(data.categories[0].links[0], ' notion '))
  assert.equal(viewLinks(data, 'recent', '')[0].id, data.categories[1].links[0].id)
  assert.equal(viewLinks(data, 'frequent', '').length, 2)
  assert.equal(viewLinks(data, 'recent', 'NOTION')[0].name, 'Notion')
  assert.deepEqual(resolveView(data, { kind: 'category', id: 'removed' }), { kind: 'all' })
  assert.deepEqual(resolveView(data, selected), selected)
  assert.equal(JSON.stringify(data), before)
  assert.equal(storage.getItem(STORAGE_KEY), raw)
  assert.deepEqual(loadDashboard(storage).data, data)
})

test('sidebar selection exposes one current item and labels survive collapse', () => {
  const props = { active: { kind: 'recent' }, onSelect: () => {}, total: 9, frequent: 2, recent: 3 }
  for (const collapsed of [false, true]) {
    const html = renderToStaticMarkup(createElement(SidebarNavigation, { ...props, collapsed }))
    assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1)
    assert.ok(html.includes('aria-label="最近利用したサイト、3件"'))
    assert.ok(html.includes('aria-disabled="true"'))
    assert.ok(html.includes('お気に入り、未実装'))
  }
})

test('layout, header and drawer expose accessible controls without external assets', () => {
  const callbacks = { onToggle: () => {}, onQuery: () => {}, onAdd: () => {} }
  for (const collapsed of [false, true]) {
    const html = renderToStaticMarkup(createElement(AppLayout, { sidebar: 'nav', collapsed }, 'main'))
    assert.ok(html.includes('id="workspace-navigation"'))
    assert.ok(html.includes(collapsed ? 'lg:pl-sidebar-rail' : 'lg:pl-sidebar'))
  }
  const mobile = renderToStaticMarkup(createElement(Header, { ...callbacks, title: 'すべてのリンク', desktop: false, collapsed: false, drawerOpen: true, query: '', disabled: false, canAdd: true }))
  assert.ok(mobile.includes('aria-controls="workspace-navigation"'))
  assert.ok(mobile.includes('aria-expanded="true"'))
  assert.ok(mobile.includes('role="search"'))
  assert.ok(mobile.includes('for="link-search"'))
  const drawer = renderToStaticMarkup(createElement(Dialog, { title: 'ワークスペース', variant: 'drawer', onClose: () => {} }, 'navigation'))
  assert.ok(drawer.includes('drawer-panel'))
  assert.ok(drawer.includes('aria-labelledby='))
  assert.ok(drawer.includes('id="workspace-navigation"'))
  assert.ok(!mobile.includes('<img'))
})

test('sidebar drag IDs persist entity identity and category index through filtered views', () => {
  const { data } = loadDashboard(memory())
  const source = data.categories[0]
  const target = data.categories[2]
  const moved = applyDrop(data, { kind: 'category', entityId: source.id, label: source.name }, { kind: 'category', entityId: target.id, categoryId: target.id, index: 2, label: target.name })
  assert.equal(moved.categories[2].id, source.id)
  const selected = visibleCategories(moved, { kind: 'category', id: source.id }, '')[0]
  assert.equal(moved.categories.findIndex(category => category.id === selected.id), 2)
  const card = source.links[0]
  const transferred = applyDrop(data, { kind: 'link', entityId: card.id, label: card.name }, { kind: 'zone', entityId: target.id, categoryId: target.id, index: target.links.length, label: target.name })
  assert.equal(transferred.categories[2].links.at(-1).id, card.id)
  assert.equal(transferred.categories[2].links.at(-1).createdAt, card.createdAt)
})

test('design tokens meet core contrast targets and retain reduced-motion support', () => {
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
  const token = name => css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`))[1]
  const luminance = color => {
    const rgb = [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16) / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
  }
  const ratio = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05)
  for (const text of ['ink', 'muted', 'brand']) for (const background of ['canvas', 'sidebar']) assert.ok(ratio(token(text), token(background)) >= 4.5, `${text}/${background}`)
  assert.ok(ratio(token('brand'), '#ffffff') >= 4.5)
  assert.ok(ratio(token('control-border'), token('canvas')) >= 3)
  assert.ok(ratio(token('focus'), token('sidebar')) >= 3)
  assert.ok(css.includes('prefers-reduced-motion: reduce'))
})

test('dummy batch adds exactly three per category once and preserves existing data', () => {
  const storage = memory()
  const { data } = loadDashboard(storage)
  const before = structuredClone(data)
  const expanded = appendDummyLinks(data, '2026-12-06T00:00:00.000Z')
  assert.ok(validateData(expanded))
  expanded.categories.forEach((category, index) => {
    assert.equal(category.links.length, before.categories[index].links.length + 3)
    assert.deepEqual(category.links.slice(0, -3), before.categories[index].links)
    assert.ok(category.links.slice(-3).every(link => link.url.startsWith('https://example.com/') && link.clickCount === 0))
  })
  assert.deepEqual(data, before)
  saveDashboard(storage, expanded, null)
  const restored = loadDashboard(storage).data
  assert.equal(appendDummyLinks(restored), restored)
  const deleted = removeLink(restored, restored.categories[0].links.at(-1).id)
  assert.equal(appendDummyLinks(deleted), deleted)
  const empty = appendDummyLinks({ ...data, categories: [] })
  assert.deepEqual(empty.categories, [])
  assert.equal(appendDummyLinks(empty), empty)
  const ids = expanded.categories.flatMap(category => category.links.map(link => link.id))
  assert.equal(new Set(ids).size, ids.length)
})
