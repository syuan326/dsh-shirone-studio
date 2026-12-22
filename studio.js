import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import fsSync from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url))

const IMAGE_EXTENSIONS = new Set(['.avif', '.jpeg', '.jpg', '.png', '.webp', '.gif'])
const MEDIA_MIME_TYPES = {
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
}

const MOMENT_THUMB_WIDTHS = [192, 384, 640]
const ALBUM_THUMB_WIDTH = 640
const MAX_TASK_LOG_BYTES = 64 * 1024
const MAX_TASK_HISTORY = 20

export const VALID_ENTRY_TYPES = ['post', 'moment', 'series', 'spec']

export const TASK_DEFINITIONS = {
  'content:status': {
    id: 'content:status',
    label: '内容分离诊断',
    group: 'content',
    description: '只读检查 shirone.content.json、Git 状态、物化新旧与配置覆盖层。',
    runner: 'node',
    script: 'scripts/content/status.mjs',
    args: [],
    requiresNodeModules: false,
    writesDisk: false,
  },
  'content:validate': {
    id: 'content:validate',
    label: '内容同步预检',
    group: 'content',
    description: '执行 scripts/content/sync.mjs --dry-run，无磁盘写入。',
    runner: 'node',
    script: 'scripts/content/sync.mjs',
    args: ['--dry-run'],
    requiresNodeModules: false,
    writesDisk: false,
  },
  'content:sync': {
    id: 'content:sync',
    label: '执行内容同步',
    group: 'content',
    description: '增量同步独立内容仓到主题仓库并编译配置覆盖层。',
    runner: 'node',
    script: 'scripts/content/sync.mjs',
    args: [],
    requiresNodeModules: false,
    writesDisk: true,
  },
  'images:moments': {
    id: 'images:moments',
    label: '生成随笔缩略图',
    group: 'media',
    description: '基于 sharp 为 public/images/moments 生成 192/384/640px WebP 缩略图。',
    runner: 'node',
    script: 'scripts/images/generate-moment-thumbnails.mjs',
    args: [],
    requiresNodeModules: true,
    writesDisk: true,
  },
  'images:albums': {
    id: 'images:albums',
    label: '生成相册缩略图',
    group: 'media',
    description: '基于 sharp 为 public/images/albums 生成 640px WebP 缩略图（跳过 cover.*）。',
    runner: 'node',
    script: 'scripts/images/generate-album-thumbnails.mjs',
    args: [],
    requiresNodeModules: true,
    writesDisk: true,
  },
  'images:generate': {
    id: 'images:generate',
    label: '全部缩略图',
    group: 'media',
    description: '依次运行随笔与相册缩略图生成脚本。',
    runner: 'sequence',
    steps: ['images:moments', 'images:albums'],
    requiresNodeModules: true,
    writesDisk: true,
  },
  'icons:generate': {
    id: 'icons:generate',
    label: '生成本地图标',
    group: 'media',
    description: '运行 scripts/icons/generate-local-icons.mjs 更新本地 Iconify 子集。',
    runner: 'node',
    script: 'scripts/icons/generate-local-icons.mjs',
    args: [],
    requiresNodeModules: true,
    writesDisk: true,
  },
  'design:lint': {
    id: 'design:lint',
    label: '设计规范检查',
    group: 'quality',
    description: '校验 DESIGN.md（调用 @google/design.md）。',
    runner: 'node',
    script: 'scripts/check-design.mjs',
    args: [],
    requiresNodeModules: false,
    writesDisk: false,
  },
  check: {
    id: 'check',
    label: 'Astro 检查',
    group: 'quality',
    description: '运行 pnpm check（astro check 模板与类型诊断）。',
    runner: 'pnpm',
    args: ['check'],
    requiresNodeModules: true,
    writesDisk: false,
  },
  'type-check': {
    id: 'type-check',
    label: 'TS 类型检查',
    group: 'quality',
    description: '运行 pnpm type-check（tsc --noEmit --isolatedDeclarations）。',
    runner: 'pnpm',
    args: ['type-check'],
    requiresNodeModules: true,
    writesDisk: false,
  },
  build: {
    id: 'build',
    label: '完整生产构建',
    group: 'build',
    description: '运行 pnpm build（同步、图标、缩略图、Astro 构建、Pagefind 索引与字体校验）。',
    runner: 'pnpm',
    args: ['build'],
    requiresNodeModules: true,
    writesDisk: true,
  },
}

const taskRuns = []
let activeTaskId = null
let taskSeq = 0

function toPosix(p) {
  return String(p || '').replace(/\\/g, '/')
}

function normalizeText(value) {
  return String(value || '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
}

function isPathInside(rootDir, targetPath) {
  const rel = path.relative(path.resolve(rootDir), path.resolve(targetPath))
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

function safeJoinInside(rootDir, ...segments) {
  const resolvedRoot = path.resolve(rootDir)
  const resolvedTarget = path.resolve(resolvedRoot, ...segments)
  if (!isPathInside(resolvedRoot, resolvedTarget)) {
    throw new Error('路径超出允许目录范围')
  }
  return resolvedTarget
}

function formatLocalTimestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function formatLocalDate(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function isShironeRepo(candidate) {
  if (!candidate) return false
  try {
    const resolved = path.resolve(candidate)
    if (!fsSync.existsSync(path.join(resolved, 'src', 'content'))) return false
    const pkgPath = path.join(resolved, 'package.json')
    if (fsSync.existsSync(pkgPath)) {
      const pkg = JSON.parse(fsSync.readFileSync(pkgPath, 'utf8'))
      if (pkg?.name === 'shirone') return true
    }
    return fsSync.existsSync(path.join(resolved, 'astro.config.mjs'))
  } catch {
    return false
  }
}

export function resolveShironeRoot(config = {}) {
  const candidates = [
    config?.repoPath,
    process.env.SHIRONE_REPO_PATH,
    path.resolve(process.cwd(), 'Shirone'),
    process.cwd(),
    path.resolve(PLUGIN_DIR, '..', 'Shirone'),
  ].filter(Boolean)

  for (const candidate of candidates) {
    if (isShironeRepo(candidate)) {
      return path.resolve(candidate)
    }
  }
  if (config?.repoPath) return path.resolve(config.repoPath)
  if (process.env.SHIRONE_REPO_PATH) return path.resolve(process.env.SHIRONE_REPO_PATH)
  return path.resolve(PLUGIN_DIR, '..', 'Shirone')
}

export async function checkRepoAvailable(repoRoot) {
  const exists = isShironeRepo(repoRoot)
  let nodeModules = false
  let hasContentConfig = false
  let packageVersion = null
  try {
    nodeModules = fsSync.existsSync(path.join(repoRoot, 'node_modules'))
    hasContentConfig = fsSync.existsSync(path.join(repoRoot, 'shirone.content.json'))
    const pkgRaw = await fs.readFile(path.join(repoRoot, 'package.json'), 'utf8')
    packageVersion = JSON.parse(pkgRaw)?.version || null
  } catch {
    // ignore
  }
  return {
    repoRoot,
    exists,
    nodeModules,
    hasContentConfig,
    packageVersion,
  }
}

/* ---------------- Frontmatter 解析与安全序列化 ---------------- */

function unquoteScalar(raw) {
  const trimmed = raw.trim()
  if (trimmed === '' || trimmed === 'null' || trimmed === '~') return null
  if (trimmed === 'true') return true
  if (trimmed === 'false') return false
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    const inner = trimmed.slice(1, -1)
    if (trimmed.startsWith('"')) {
      return inner
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '\r')
        .replace(/\\t/g, '\t')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\')
    }
    return inner.replace(/''/g, "'")
  }
  // 去掉行尾未加引号的注释
  const commentIdx = trimmed.indexOf(' #')
  const cleaned = commentIdx >= 0 ? trimmed.slice(0, commentIdx).trim() : trimmed
  if (cleaned === '' || cleaned === 'null' || cleaned === '~') return null
  if (cleaned === 'true') return true
  if (cleaned === 'false') return false
  if (/^-?\d+$/.test(cleaned)) {
    const num = Number(cleaned)
    if (Number.isSafeInteger(num)) return num
  }
  return cleaned
}

function parseInlineArray(raw) {
  const trimmed = raw.trim()
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) return null
  const inner = trimmed.slice(1, -1).trim()
  if (!inner) return []
  const items = []
  let current = ''
  let quote = null
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i]
    if (quote) {
      if (ch === '\\' && quote === '"' && i + 1 < inner.length) {
        current += ch + inner[i + 1]
        i += 1
      } else if (ch === quote) {
        current += ch
        quote = null
      } else {
        current += ch
      }
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      current += ch
      continue
    }
    if (ch === ',') {
      const val = unquoteScalar(current)
      if (val !== null && val !== '') items.push(String(val))
      current = ''
      continue
    }
    current += ch
  }
  const last = unquoteScalar(current)
  if (last !== null && last !== '') items.push(String(last))
  return items
}

function splitFrontmatter(rawContent) {
  const text = normalizeText(rawContent)
  if (!text.startsWith('---\n')) {
    return { hasFrontmatter: false, rawFrontmatter: '', body: text }
  }
  const endMatch = text.slice(4).search(/^---[ \t]*$/m)
  if (endMatch < 0) {
    return { hasFrontmatter: false, rawFrontmatter: '', body: text }
  }
  const rawFrontmatter = text.slice(4, 4 + endMatch)
  const afterFence = 4 + endMatch
  const nextNewline = text.indexOf('\n', afterFence)
  const body = nextNewline >= 0 ? text.slice(nextNewline + 1).replace(/^\n/, '') : ''
  return { hasFrontmatter: true, rawFrontmatter, body }
}

function parseYamlFrontmatter(rawFrontmatter) {
  const data = {}
  const lines = normalizeText(rawFrontmatter).split('\n')
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim() || line.trimStart().startsWith('#')) {
      i += 1
      continue
    }
    const kvMatch = line.match(/^([A-Za-z_][A-Za-z0-9_-]*)\s*:\s*(.*)$/)
    if (!kvMatch) {
      i += 1
      continue
    }
    const key = kvMatch[1]
    const rest = kvMatch[2]
    const trimmedRest = rest.trim()

    if (trimmedRest.startsWith('[') && trimmedRest.endsWith(']')) {
      data[key] = parseInlineArray(trimmedRest) ?? []
      i += 1
      continue
    }

    if (trimmedRest === '') {
      // 检查后续是否为块数组或对象数组
      const list = []
      let j = i + 1
      let isBlockList = false
      while (j < lines.length) {
        const sub = lines[j]
        if (!sub.trim() || sub.trimStart().startsWith('#')) {
          j += 1
          continue
        }
        const itemMatch = sub.match(/^[ \t]*-\s*(.*)$/)
        if (!itemMatch) break
        isBlockList = true
        const itemRest = itemMatch[1].trim()
        const objFirst = itemRest.match(/^([A-Za-z_][A-Za-z0-9_-]*)\s*:\s*(.*)$/)
        if (objFirst && !itemRest.startsWith('"') && !itemRest.startsWith("'")) {
          const obj = {}
          obj[objFirst[1]] = unquoteScalar(objFirst[2]) ?? ''
          const baseIndent = sub.match(/^([ \t]*)/)[1].length
          let k = j + 1
          while (k < lines.length) {
            const propLine = lines[k]
            if (!propLine.trim() || propLine.trimStart().startsWith('#')) {
              k += 1
              continue
            }
            const propIndent = propLine.match(/^([ \t]*)/)[1].length
            if (propIndent <= baseIndent) break
            const propKv = propLine.trim().match(/^([A-Za-z_][A-Za-z0-9_-]*)\s*:\s*(.*)$/)
            if (!propKv) break
            obj[propKv[1]] = unquoteScalar(propKv[2]) ?? ''
            k += 1
          }
          list.push(obj)
          j = k
        } else {
          const scalar = unquoteScalar(itemRest)
          if (scalar !== null) list.push(typeof scalar === 'string' ? scalar : String(scalar))
          j += 1
        }
      }
      data[key] = isBlockList ? list : ''
      i = j
      continue
    }

    if (trimmedRest === '|' || trimmedRest === '>') {
      const blockLines = []
      let j = i + 1
      while (j < lines.length) {
        const sub = lines[j]
        if (sub.trim() && !/^[ \t]/.test(sub)) break
        blockLines.push(sub.replace(/^[ \t]{2}/, ''))
        j += 1
      }
      data[key] = blockLines.join(trimmedRest === '|' ? '\n' : ' ').trim()
      i = j
      continue
    }

    const scalar = unquoteScalar(rest)
    data[key] = scalar === null ? '' : scalar
    i += 1
  }
  return data
}

function parseFrontmatterDocument(rawContent) {
  const split = splitFrontmatter(rawContent)
  if (!split.hasFrontmatter) {
    return { ...split, data: {} }
  }
  return {
    ...split,
    data: parseYamlFrontmatter(split.rawFrontmatter),
  }
}

function yamlQuoteString(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ')
  if (str === '') return '""'
  if (/[:#[\]{}&*!|>'"%@`]|^\s|\s$|^(true|false|null|~|-?\d+(\.\d+)?)$/i.test(str)) {
    return `"${str.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
  }
  return str
}

function serializeYamlValue(key, value) {
  if (value === undefined) return null
  if (value === null) return `${key}: ""`
  if (typeof value === 'boolean') return `${key}: ${value ? 'true' : 'false'}`
  if (typeof value === 'number' && Number.isFinite(value)) return `${key}: ${value}`
  if (Array.isArray(value)) {
    if (value.length === 0) return `${key}: []`
    const isObjArray = value.every((item) => item && typeof item === 'object' && !Array.isArray(item))
    if (isObjArray) {
      const lines = [`${key}:`]
      for (const item of value) {
        const entries = Object.entries(item).filter(([, v]) => v !== undefined)
        entries.forEach(([k, v], idx) => {
          const prefix = idx === 0 ? '  - ' : '    '
          lines.push(`${prefix}${k}: ${yamlQuoteString(v)}`)
        })
      }
      return lines.join('\n')
    }
    const lines = [`${key}:`]
    for (const item of value) {
      lines.push(`  - ${yamlQuoteString(item)}`)
    }
    return lines.join('\n')
  }
  // date/datetime 字符串不额外加引号以兼容 Astro z.date()
  const str = String(value)
  if (
    (key === 'published' || key === 'updated' || key === 'publishedAt' || key === 'updatedAt') &&
    /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?(Z|[+-]\d{2}:?\d{2})?$/.test(str.trim())
  ) {
    return `${key}: ${str.trim()}`
  }
  return `${key}: ${yamlQuoteString(str)}`
}

/**
 * 局部更新已有 Frontmatter，尽可能保留未改动字段及注释（如 password / alias / permalink）
 */
function patchFrontmatter(rawContent, patch) {
  const split = splitFrontmatter(rawContent)
  const lines = split.hasFrontmatter ? split.rawFrontmatter.split('\n') : []
  const handled = new Set()
  const outputLines = []

  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const kvMatch = line.match(/^([A-Za-z_][A-Za-z0-9_-]*)\s*:/)
    if (!kvMatch) {
      outputLines.push(line)
      i += 1
      continue
    }
    const key = kvMatch[1]
    // 找到该键名所属的完整行范围
    let j = i + 1
    while (j < lines.length) {
      const sub = lines[j]
      if (sub.trim() === '' || sub.trimStart().startsWith('#')) {
        // 只有在后面仍跟缩进行时才视为当前键块的空行
        let peek = j + 1
        while (peek < lines.length && lines[peek].trim() === '') peek += 1
        if (peek < lines.length && /^[ \t]+/.test(lines[peek])) {
          j = peek + 1
          continue
        }
        break
      }
      if (/^[ \t]+/.test(sub)) {
        j += 1
        continue
      }
      break
    }

    if (Object.prototype.hasOwnProperty.call(patch, key)) {
      handled.add(key)
      const val = patch[key]
      if (val !== undefined) {
        const serialized = serializeYamlValue(key, val)
        if (serialized !== null) {
          outputLines.push(serialized)
        }
      }
    } else {
      for (let k = i; k < j; k += 1) {
        outputLines.push(lines[k])
      }
    }
    i = j
  }

  for (const [key, val] of Object.entries(patch)) {
    if (handled.has(key) || val === undefined) continue
    // 跳过无意义的空可选字段新增
    if (val === '' && !['title', 'published', 'description'].includes(key)) continue
    const serialized = serializeYamlValue(key, val)
    if (serialized !== null) {
      outputLines.push(serialized)
    }
  }

  const fmText = outputLines.join('\n').replace(/\n+$/, '')
  return `---\n${fmText}\n---\n\n${split.body}`
}

function buildNewFrontmatter(fields, body = '') {
  const lines = []
  for (const [key, val] of Object.entries(fields)) {
    if (val === undefined) continue
    const serialized = serializeYamlValue(key, val)
    if (serialized !== null) lines.push(serialized)
  }
  const cleanBody = normalizeText(body).replace(/^\n+/, '')
  return `---\n${lines.join('\n')}\n---\n\n${cleanBody}${cleanBody.endsWith('\n') || !cleanBody ? '' : '\n'}`
}

function parseDateValue(value) {
  if (!value) return { valid: false, iso: '', ms: 0, raw: '' }
  const raw = String(value).trim()
  const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T')
  const parsed = new Date(normalized)
  if (Number.isNaN(parsed.getTime())) {
    return { valid: false, iso: '', ms: 0, raw }
  }
  return { valid: true, iso: parsed.toISOString(), ms: parsed.getTime(), raw }
}

function estimateWordCount(markdown) {
  const cleaned = String(markdown || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_~\-|]/g, ' ')
  const cjk = (cleaned.match(/[\u4e00-\u9fff\u3040-\u30ff]/g) || []).length
  const latin = cleaned
    .replace(/[\u4e00-\u9fff\u3040-\u30ff]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length
  return cjk + latin
}

function extractMarkdownImageLinks(markdown) {
  const links = []
  const cleaned = String(markdown || '').replace(/```[\s\S]*?```/g, '')
  const regex = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g
  let match
  while ((match = regex.exec(cleaned)) !== null) {
    links.push({ alt: match[1], src: match[2].trim() })
  }
  return links
}

function isRemoteUrl(src) {
  return /^(https?:|data:|\/\/)/i.test(String(src || '').trim())
}

function resolveImageOnDisk(repoRoot, docPath, imageSrc) {
  const src = String(imageSrc || '').trim()
  if (!src || isRemoteUrl(src)) return { status: 'remote', path: null, mediaQuery: null }
  try {
    if (src.startsWith('/')) {
      const target = safeJoinInside(path.join(repoRoot, 'public'), src.replace(/^\/+/, ''))
      const exists = fsSync.existsSync(target)
      return {
        status: exists ? 'ok' : 'missing',
        path: target,
        mediaQuery: exists ? `scope=public&path=${encodeURIComponent(src.replace(/^\/+/, ''))}` : null,
      }
    }
    const baseDir = path.dirname(docPath)
    const target = path.resolve(baseDir, src)
    const postsRoot = path.join(repoRoot, 'src', 'content', 'posts')
    if (!isPathInside(repoRoot, target)) {
      return { status: 'outside', path: target, mediaQuery: null }
    }
    const exists = fsSync.existsSync(target)
    let mediaQuery = null
    if (exists && isPathInside(postsRoot, target)) {
      const rel = toPosix(path.relative(postsRoot, target))
      mediaQuery = `scope=post&path=${encodeURIComponent(rel)}`
    } else if (exists && isPathInside(path.join(repoRoot, 'public'), target)) {
      const rel = toPosix(path.relative(path.join(repoRoot, 'public'), target))
      mediaQuery = `scope=public&path=${encodeURIComponent(rel)}`
    }
    return {
      status: exists ? 'ok' : 'missing',
      path: target,
      mediaQuery,
    }
  } catch {
    return { status: 'missing', path: null, mediaQuery: null }
  }
}

async function listFilesRecursive(dirPath, filterFn) {
  const results = []
  async function walk(curr) {
    let entries
    try {
      entries = await fs.readdir(curr, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const full = path.join(curr, entry.name)
      if (entry.isDirectory()) {
        await walk(full)
      } else if (entry.isFile() && (!filterFn || filterFn(full, entry.name))) {
        results.push(full)
      }
    }
  }
  await walk(dirPath)
  return results
}

function normalizeTagArray(val) {
  if (Array.isArray(val)) return [...new Set(val.map((s) => String(s).trim()).filter(Boolean))]
  if (typeof val === 'string' && val.trim()) {
    return [...new Set(val.split(/[,，\n]/).map((s) => s.trim()).filter(Boolean))]
  }
  return []
}

function sanitizeSlug(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/\.(md|mdx)$/i, '')
    .replace(/\/index$/i, '')
    .replace(/^\/+|\/+$/g, '')
  if (!cleaned) throw new Error('slug 不能为空')
  if (cleaned.includes('..') || /[<>:"|?*\0]/.test(cleaned)) {
    throw new Error(`非法 slug：${cleaned}`)
  }
  return cleaned
}

/* ---------------- 站点与部署配置读取 ---------------- */

async function readSiteMeta(repoRoot) {
  const meta = {
    title: 'Shirone Blog',
    site: '',
    lang: 'zh_CN',
    timeZone: 'Asia/Shanghai',
    edgeone: null,
  }
  try {
    const raw = await fs.readFile(path.join(repoRoot, 'src', 'config', 'siteConfig.ts'), 'utf8')
    const titleMatch = raw.match(/\btitle:\s*["']([^"']+)["']/)
    const siteMatch = raw.match(/\bsite:\s*["']([^"']+)["']/)
    const langMatch = raw.match(/\blang:\s*["']([^"']+)["']/)
    const tzMatch = raw.match(/\btimeZone:\s*["']([^"']+)["']/)
    if (titleMatch) meta.title = titleMatch[1]
    if (siteMatch) meta.site = siteMatch[1]
    if (langMatch) meta.lang = langMatch[1]
    if (tzMatch) meta.timeZone = tzMatch[1]
  } catch {
    // ignore
  }
  try {
    const eoRaw = await fs.readFile(path.join(repoRoot, 'edgeone.json'), 'utf8')
    const eo = JSON.parse(eoRaw)
    meta.edgeone = {
      buildCommand: eo.buildCommand || '',
      outputDirectory: eo.outputDirectory || '',
      headerRuleCount: Array.isArray(eo.headers) ? eo.headers.length : 0,
    }
  } catch {
    // ignore
  }
  return meta
}

/* ---------------- 内容全量扫描与校验 ---------------- */

function normalizeEntryId(type, slugOrName) {
  return String(slugOrName || '').trim().replace(/\\/g, '/')
}

async function resolveEntryFilePath(repoRoot, type, id) {
  const cleanId = String(id || '').trim().replace(/\\/g, '/')
  if (!cleanId || cleanId.includes('..') || path.isAbsolute(cleanId)) {
    throw new Error(`非法条目 ID：${id}`)
  }

  if (type === 'post') {
    const baseDir = path.join(repoRoot, 'src', 'content', 'posts')
    const candidates = [
      cleanId,
      `${cleanId}.md`,
      `${cleanId}.mdx`,
      `${cleanId}/index.md`,
      `${cleanId}/index.mdx`,
    ]
    for (const rel of candidates) {
      const candidate = safeJoinInside(baseDir, rel)
      if (fsSync.existsSync(candidate) && fsSync.statSync(candidate).isFile()) {
        return candidate
      }
    }
    throw new Error(`未找到文章：${id}`)
  }

  if (type === 'moment') {
    const baseDir = path.join(repoRoot, 'src', 'content', 'moments')
    const candidates = cleanId.endsWith('.md') ? [cleanId] : [`${cleanId}.md`]
    for (const rel of candidates) {
      const candidate = safeJoinInside(baseDir, rel)
      if (fsSync.existsSync(candidate) && fsSync.statSync(candidate).isFile()) {
        return candidate
      }
    }
    throw new Error(`未找到随笔：${id}`)
  }

  if (type === 'series') {
    const baseDir = path.join(repoRoot, 'src', 'content', 'series')
    const candidates = cleanId.endsWith('.md') ? [cleanId] : [`${cleanId}.md`]
    for (const rel of candidates) {
      const candidate = safeJoinInside(baseDir, rel)
      if (fsSync.existsSync(candidate) && fsSync.statSync(candidate).isFile()) {
        return candidate
      }
    }
    throw new Error(`未找到系列：${id}`)
  }

  if (type === 'spec') {
    const baseDir = path.join(repoRoot, 'src', 'content', 'spec')
    const candidates = /\.(md|mdx)$/i.test(cleanId) ? [cleanId] : [`${cleanId}.md`, `${cleanId}.mdx`]
    for (const rel of candidates) {
      const candidate = safeJoinInside(baseDir, rel)
      if (fsSync.existsSync(candidate) && fsSync.statSync(candidate).isFile()) {
        return candidate
      }
    }
    throw new Error(`未找到页面：${id}`)
  }

  throw new Error(`不支持的条目类型：${type}`)
}

async function scanSeries(repoRoot) {
  const dir = path.join(repoRoot, 'src', 'content', 'series')
  const files = await listFilesRecursive(dir, (_, name) => name.endsWith('.md'))
  const items = []
  for (const fullPath of files.sort()) {
    const raw = await fs.readFile(fullPath, 'utf8')
    const doc = parseFrontmatterDocument(raw)
    const rel = toPosix(path.relative(dir, fullPath))
    const slug = rel.replace(/\.md$/i, '')
    const stat = await fs.stat(fullPath)
    items.push({
      id: slug,
      slug,
      relPath: `src/content/series/${rel}`,
      title: String(doc.data.title || slug),
      status: doc.data.status === 'completed' ? 'completed' : 'ongoing',
      defaultCategory: String(doc.data.defaultCategory || ''),
      bodyPreview: doc.body.trim().slice(0, 140),
      mtime: stat.mtime.toISOString(),
      postCount: 0,
    })
  }
  return items
}

async function scanSpec(repoRoot) {
  const dir = path.join(repoRoot, 'src', 'content', 'spec')
  const files = await listFilesRecursive(dir, (_, name) => /\.(md|mdx)$/i.test(name))
  const items = []
  for (const fullPath of files.sort()) {
    const raw = await fs.readFile(fullPath, 'utf8')
    const doc = parseFrontmatterDocument(raw)
    const rel = toPosix(path.relative(dir, fullPath))
    const slug = rel.replace(/\.(md|mdx)$/i, '')
    const stat = await fs.stat(fullPath)
    items.push({
      id: slug,
      slug,
      relPath: `src/content/spec/${rel}`,
      title: String(doc.data.title || slug),
      wordCount: estimateWordCount(doc.body),
      bodyPreview: doc.body.trim().slice(0, 140),
      mtime: stat.mtime.toISOString(),
    })
  }
  return items
}

async function scanPosts(repoRoot, seriesSlugs) {
  const dir = path.join(repoRoot, 'src', 'content', 'posts')
  const files = await listFilesRecursive(dir, (_, name) => /\.(md|mdx)$/i.test(name))
  const posts = []
  const issues = []

  for (const fullPath of files.sort()) {
    const raw = await fs.readFile(fullPath, 'utf8')
    const doc = parseFrontmatterDocument(raw)
    const rel = toPosix(path.relative(dir, fullPath))
    const isBundle = /(^|\/)index\.(md|mdx)$/i.test(rel)
    const slug = isBundle
      ? rel.replace(/\/?index\.(md|mdx)$/i, '')
      : rel.replace(/\.(md|mdx)$/i, '')
    const stat = await fs.stat(fullPath)
    const d = doc.data
    const pubInfo = parseDateValue(d.published)
    const updInfo = parseDateValue(d.updated || d.updatedAt)
    const imageSrc = String(d.image || '').trim()
    const coverInfo = imageSrc ? resolveImageOnDisk(repoRoot, fullPath, imageSrc) : null
    const tags = normalizeTagArray(d.tags)
    const category = String(d.category || '').trim()
    const series = String(d.series || '').trim()
    const postIssues = []

    const addIssue = (severity, code, message) => {
      const entry = {
        severity,
        code,
        message,
        targetType: 'post',
        targetId: slug,
        targetTitle: String(d.title || slug),
        relPath: `src/content/posts/${rel}`,
      }
      postIssues.push(entry)
      issues.push(entry)
    }

    if (!String(d.title || '').trim()) {
      addIssue('error', 'POST_NO_TITLE', '缺少必填字段 title')
    }
    if (!pubInfo.valid) {
      addIssue('error', 'POST_BAD_DATE', `发布日期 published 无效或缺失（${pubInfo.raw || '空'}）`)
    }
    if (imageSrc && coverInfo?.status === 'missing') {
      addIssue('warning', 'POST_MISSING_COVER', `封面图不存在：${imageSrc}`)
    }
    if (series && !seriesSlugs.has(series)) {
      addIssue('warning', 'POST_UNKNOWN_SERIES', `引用了不存在的系列 slug：${series}`)
    }
    if (!String(d.description || '').trim()) {
      addIssue('info', 'POST_NO_DESC', '建议补充 description（用于 SEO 与列表摘要）')
    }
    if (tags.length === 0) {
      addIssue('info', 'POST_NO_TAGS', '未设置 tags 标签')
    }

    const mdImages = extractMarkdownImageLinks(doc.body)
    let brokenBodyImages = 0
    for (const img of mdImages) {
      const resolved = resolveImageOnDisk(repoRoot, fullPath, img.src)
      if (resolved.status === 'missing') {
        brokenBodyImages += 1
        addIssue('warning', 'POST_BROKEN_IMAGE', `正文图片不存在：${img.src}`)
      }
    }

    let assetImagesCount = 0
    if (isBundle) {
      const bundleDir = path.dirname(fullPath)
      const bundleFiles = await listFilesRecursive(bundleDir, (_, name) =>
        IMAGE_EXTENSIONS.has(path.extname(name).toLowerCase()),
      )
      assetImagesCount = bundleFiles.length
    }

    posts.push({
      id: slug,
      slug,
      relPath: `src/content/posts/${rel}`,
      isBundle,
      title: String(d.title || slug),
      description: String(d.description || ''),
      published: pubInfo.raw,
      publishedIso: pubInfo.iso,
      publishedMs: pubInfo.ms,
      updated: updInfo.raw,
      updatedIso: updInfo.iso,
      draft: Boolean(d.draft),
      pinned: Boolean(d.pinned),
      comment: d.comment === false ? false : true,
      encrypted: Boolean(d.encrypted),
      category,
      series,
      seriesOrder: Number.isInteger(d.seriesOrder) ? d.seriesOrder : null,
      tags,
      lang: String(d.lang || ''),
      image: imageSrc,
      coverExists: coverInfo ? coverInfo.status === 'ok' || coverInfo.status === 'remote' : false,
      coverMediaQuery: coverInfo?.mediaQuery || null,
      assetImagesCount,
      bodyImageCount: mdImages.length,
      brokenBodyImages,
      wordCount: estimateWordCount(doc.body),
      issueCounts: {
        error: postIssues.filter((x) => x.severity === 'error').length,
        warning: postIssues.filter((x) => x.severity === 'warning').length,
        info: postIssues.filter((x) => x.severity === 'info').length,
      },
      mtime: stat.mtime.toISOString(),
    })
  }

  posts.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    return (b.publishedMs || 0) - (a.publishedMs || 0)
  })

  return { posts, issues }
}

async function scanMoments(repoRoot) {
  const dir = path.join(repoRoot, 'src', 'content', 'moments')
  const files = await listFilesRecursive(dir, (_, name) => name.endsWith('.md'))
  const moments = []
  const issues = []

  for (const fullPath of files.sort()) {
    const raw = await fs.readFile(fullPath, 'utf8')
    const doc = parseFrontmatterDocument(raw)
    const rel = toPosix(path.relative(dir, fullPath))
    const slug = rel.replace(/\.md$/i, '')
    const stat = await fs.stat(fullPath)
    const d = doc.data
    const pubInfo = parseDateValue(d.published)
    const images = Array.isArray(d.images)
      ? d.images
          .map((item) =>
            typeof item === 'string'
              ? { src: item, alt: '' }
              : { src: String(item?.src || ''), alt: String(item?.alt || '') },
          )
          .filter((item) => item.src)
      : []

    if (!pubInfo.valid) {
      issues.push({
        severity: 'error',
        code: 'MOMENT_BAD_DATE',
        message: `随笔 published 日期无效或缺失（${pubInfo.raw || '空'}）`,
        targetType: 'moment',
        targetId: slug,
        targetTitle: slug,
        relPath: `src/content/moments/${rel}`,
      })
    }

    const enrichedImages = images.map((img) => {
      const resolved = resolveImageOnDisk(repoRoot, fullPath, img.src)
      if (resolved.status === 'missing') {
        issues.push({
          severity: 'warning',
          code: 'MOMENT_BROKEN_IMAGE',
          message: `随笔配图不存在：${img.src}`,
          targetType: 'moment',
          targetId: slug,
          targetTitle: slug,
          relPath: `src/content/moments/${rel}`,
        })
      }
      return {
        ...img,
        exists: resolved.status === 'ok' || resolved.status === 'remote',
        mediaQuery: resolved.mediaQuery,
      }
    })

    moments.push({
      id: slug,
      slug,
      relPath: `src/content/moments/${rel}`,
      published: pubInfo.raw,
      publishedIso: pubInfo.iso,
      publishedMs: pubInfo.ms,
      pinned: Boolean(d.pinned),
      draft: Boolean(d.draft),
      location: String(d.location || ''),
      mood: String(d.mood || ''),
      tags: normalizeTagArray(d.tags),
      images: enrichedImages,
      bodyPreview: doc.body.trim().slice(0, 220),
      wordCount: estimateWordCount(doc.body),
      mtime: stat.mtime.toISOString(),
    })
  }

  moments.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    return (b.publishedMs || 0) - (a.publishedMs || 0)
  })

  return { moments, issues }
}

async function scanThumbnailsAndAlbums(repoRoot) {
  const issues = []
  // 1. 随笔缩略图检查（192 / 384 / 640）
  const momentSrcDir = path.join(repoRoot, 'public', 'images', 'moments')
  const momentThumbDir = path.join(repoRoot, 'public', 'assets', 'moments', 'thumbnails')
  const momentSrcFiles = await listFilesRecursive(momentSrcDir, (_, name) =>
    IMAGE_EXTENSIONS.has(path.extname(name).toLowerCase()) && !name.toLowerCase().endsWith('.gif'),
  )
  let momentExpected = 0
  let momentPresent = 0
  const momentMissing = []

  for (const fullPath of momentSrcFiles.sort()) {
    const rel = toPosix(path.relative(momentSrcDir, fullPath))
    const parsed = path.posix.parse(rel)
    const missingWidths = []
    for (const width of MOMENT_THUMB_WIDTHS) {
      momentExpected += 1
      const thumbPath = path.join(momentThumbDir, parsed.dir, `${parsed.name}-${width}.webp`)
      if (fsSync.existsSync(thumbPath)) {
        momentPresent += 1
      } else {
        missingWidths.push(width)
      }
    }
    if (missingWidths.length > 0) {
      momentMissing.push({
        source: `/images/moments/${rel}`,
        missingWidths,
      })
    }
  }
  if (momentMissing.length > 0) {
    issues.push({
      severity: 'warning',
      code: 'THUMB_MOMENT_MISSING',
      message: `${momentMissing.length} 张随笔图片缺少缩略图（共缺失 ${momentExpected - momentPresent} 个尺寸文件），请运行生成随笔缩略图`,
      targetType: 'media',
      targetId: 'moments',
      targetTitle: '随笔缩略图',
      relPath: 'public/assets/moments/thumbnails',
    })
  }

  // 2. 相册 & 相册缩略图检查（640px，跳过 cover.*）
  const albumsDir = path.join(repoRoot, 'public', 'images', 'albums')
  const albumThumbDir = path.join(repoRoot, 'public', 'assets', 'albums', 'thumbnails')
  const albums = []
  let albumPhotoTotal = 0
  let albumThumbPresentTotal = 0
  const albumMissingSamples = []

  let albumEntries = []
  try {
    albumEntries = await fs.readdir(albumsDir, { withFileTypes: true })
  } catch {
    albumEntries = []
  }

  for (const entry of albumEntries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue
    const albumName = entry.name
    const albumDir = path.join(albumsDir, albumName)
    let info = {}
    const infoPath = path.join(albumDir, 'info.json')
    const hasInfoJson = fsSync.existsSync(infoPath)
    if (hasInfoJson) {
      try {
        info = JSON.parse(await fs.readFile(infoPath, 'utf8'))
      } catch {
        issues.push({
          severity: 'error',
          code: 'ALBUM_BAD_JSON',
          message: `相册 ${albumName}/info.json JSON 解析失败`,
          targetType: 'album',
          targetId: albumName,
          targetTitle: albumName,
          relPath: `public/images/albums/${albumName}/info.json`,
        })
      }
    }

    const photoFiles = await listFilesRecursive(
      albumDir,
      (_, name) =>
        IMAGE_EXTENSIONS.has(path.extname(name).toLowerCase()) &&
        !name.toLowerCase().endsWith('.gif') &&
        !/^cover\.(?:webp|jpe?g|png|avif)$/i.test(name),
    )

    let missingThumbs = 0
    for (const file of photoFiles) {
      const rel = toPosix(path.relative(albumDir, file))
      const parsed = path.posix.parse(rel)
      const thumbPath = path.join(albumThumbDir, albumName, parsed.dir, `${parsed.name}-${ALBUM_THUMB_WIDTH}.webp`)
      albumPhotoTotal += 1
      if (fsSync.existsSync(thumbPath)) {
        albumThumbPresentTotal += 1
      } else {
        missingThumbs += 1
        if (albumMissingSamples.length < 30) {
          albumMissingSamples.push(`/images/albums/${albumName}/${rel}`)
        }
      }
    }

    const coverSrc = String(info.cover || '').trim()
    let coverMediaQuery = null
    if (coverSrc && coverSrc.startsWith('/')) {
      const coverRel = coverSrc.replace(/^\/+/, '')
      if (fsSync.existsSync(path.join(repoRoot, 'public', coverRel))) {
        coverMediaQuery = `scope=public&path=${encodeURIComponent(coverRel)}`
      }
    } else if (photoFiles.length > 0) {
      const rel = toPosix(path.relative(path.join(repoRoot, 'public'), photoFiles[0]))
      coverMediaQuery = `scope=public&path=${encodeURIComponent(rel)}`
    }

    albums.push({
      id: albumName,
      title: String(info.title || albumName),
      description: String(info.description || ''),
      date: String(info.date || ''),
      location: String(info.location || ''),
      layout: String(info.layout || 'masonry'),
      columns: Number(info.columns) || 3,
      hidden: Boolean(info.hidden),
      hasInfoJson,
      tags: normalizeTagArray(info.tags),
      cover: coverSrc,
      coverMediaQuery,
      photoCount: photoFiles.length,
      thumbPresent: photoFiles.length - missingThumbs,
      thumbMissing: missingThumbs,
    })

    if (missingThumbs > 0) {
      issues.push({
        severity: 'warning',
        code: 'THUMB_ALBUM_MISSING',
        message: `相册「${info.title || albumName}」缺少 ${missingThumbs} 张 640px 缩略图`,
        targetType: 'album',
        targetId: albumName,
        targetTitle: String(info.title || albumName),
        relPath: `public/assets/albums/thumbnails/${albumName}`,
      })
    }
  }

  return {
    albums,
    thumbnails: {
      moments: {
        sourceCount: momentSrcFiles.length,
        expectedCount: momentExpected,
        presentCount: momentPresent,
        missingCount: momentExpected - momentPresent,
        missingItems: momentMissing,
      },
      albums: {
        photoCount: albumPhotoTotal,
        expectedCount: albumPhotoTotal,
        presentCount: albumThumbPresentTotal,
        missingCount: albumPhotoTotal - albumThumbPresentTotal,
        missingSamples: albumMissingSamples,
      },
    },
    issues,
  }
}

/* ---------------- Git 状态（只读） ---------------- */

function runGitReadOnly(repoRoot, args, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const child = spawn(
      'git',
      ['--no-optional-locks', '-c', 'core.quotepath=false', ...args],
      {
        cwd: repoRoot,
        shell: false,
        windowsHide: true,
        env: {
          ...process.env,
          GIT_OPTIONAL_LOCKS: '0',
          GIT_TERMINAL_PROMPT: '0',
        },
      },
    )
    let stdout = ''
    let stderr = ''
    const timer = setTimeout(() => child.kill('SIGTERM'), timeoutMs)
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8')
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8')
    })
    child.on('error', (err) => {
      clearTimeout(timer)
      resolve({ ok: false, stdout: '', stderr: err.message })
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      resolve({ ok: code === 0, stdout: stdout.trim(), stderr: stderr.trim() })
    })
  })
}

export async function getGitSummary(repoRoot) {
  if (!fsSync.existsSync(path.join(repoRoot, '.git'))) {
    return { isRepo: false, branch: '', head: '', dirtyCount: 0, changes: [], commits: [] }
  }
  const [statusRes, logRes] = await Promise.all([
    runGitReadOnly(repoRoot, ['status', '--short', '--branch']),
    runGitReadOnly(repoRoot, ['log', '-n', '8', '--pretty=format:%h|%cs|%s']),
  ])
  let branch = ''
  const changes = []
  if (statusRes.ok && statusRes.stdout) {
    const lines = statusRes.stdout.split('\n')
    for (const line of lines) {
      if (line.startsWith('## ')) {
        branch = line.slice(3).split('...')[0].trim()
      } else if (line.trim()) {
        changes.push({ code: line.slice(0, 2).trim(), path: line.slice(3).trim() })
      }
    }
  }
  const commits = []
  if (logRes.ok && logRes.stdout) {
    for (const line of logRes.stdout.split('\n')) {
      const [hash, date, ...rest] = line.split('|')
      if (hash) commits.push({ hash, date, message: rest.join('|') })
    }
  }
  return {
    isRepo: true,
    branch,
    head: commits[0]?.hash || '',
    dirtyCount: changes.length,
    changes: changes.slice(0, 40),
    commits,
  }
}

/* ---------------- 聚合快照 ---------------- */

export async function scanWorkspaceOverview(config = {}) {
  const repoRoot = resolveShironeRoot(config)
  const repo = await checkRepoAvailable(repoRoot)
  if (!repo.exists) {
    return {
      repo,
      siteMeta: null,
      stats: null,
      posts: [],
      moments: [],
      series: [],
      spec: [],
      albums: [],
      thumbnails: null,
      issues: [
        {
          severity: 'error',
          code: 'REPO_NOT_FOUND',
          message: `未在 ${repoRoot} 找到有效的 Shirone 博客仓库（缺少 src/content 或 astro.config.mjs）。请在插件配置 repoPath 或环境变量 SHIRONE_REPO_PATH 中指定正确路径。`,
          targetType: 'repo',
          targetId: repoRoot,
          targetTitle: 'Shirone 仓库',
          relPath: repoRoot,
        },
      ],
      categories: [],
      tags: [],
      git: { isRepo: false, branch: '', head: '', dirtyCount: 0, changes: [], commits: [] },
      tasks: listTaskMeta(repo),
      taskState: getTaskState(),
      scannedAt: new Date().toISOString(),
    }
  }

  const [siteMeta, series, spec, momentsRes, mediaRes, git] = await Promise.all([
    readSiteMeta(repoRoot),
    scanSeries(repoRoot),
    scanSpec(repoRoot),
    scanMoments(repoRoot),
    scanThumbnailsAndAlbums(repoRoot),
    getGitSummary(repoRoot),
  ])

  const seriesMap = new Map(series.map((s) => [s.slug, s]))
  const postsRes = await scanPosts(repoRoot, new Set(seriesMap.keys()))

  const categoryCounts = new Map()
  const tagCounts = new Map()
  for (const p of postsRes.posts) {
    if (p.category) {
      categoryCounts.set(p.category, (categoryCounts.get(p.category) || 0) + 1)
    }
    for (const t of p.tags) {
      tagCounts.set(t, (tagCounts.get(t) || 0) + 1)
    }
    if (p.series && seriesMap.has(p.series)) {
      seriesMap.get(p.series).postCount += 1
    }
  }

  const issues = [...postsRes.issues, ...momentsRes.issues, ...mediaRes.issues]
  const issueCounts = {
    error: issues.filter((i) => i.severity === 'error').length,
    warning: issues.filter((i) => i.severity === 'warning').length,
    info: issues.filter((i) => i.severity === 'info').length,
  }

  const stats = {
    postsTotal: postsRes.posts.length,
    postsPublished: postsRes.posts.filter((p) => !p.draft).length,
    postsDraft: postsRes.posts.filter((p) => p.draft).length,
    postsPinned: postsRes.posts.filter((p) => p.pinned).length,
    postsEncrypted: postsRes.posts.filter((p) => p.encrypted).length,
    postsBundle: postsRes.posts.filter((p) => p.isBundle).length,
    totalWords: postsRes.posts.reduce((sum, p) => sum + p.wordCount, 0),
    momentsTotal: momentsRes.moments.length,
    momentsDraft: momentsRes.moments.filter((m) => m.draft).length,
    seriesTotal: series.length,
    specTotal: spec.length,
    albumsTotal: mediaRes.albums.length,
    albumPhotosTotal: mediaRes.thumbnails.albums.photoCount,
    missingThumbsTotal:
      mediaRes.thumbnails.moments.missingCount + mediaRes.thumbnails.albums.missingCount,
    issueCounts,
  }

  return {
    repo,
    siteMeta,
    stats,
    posts: postsRes.posts,
    moments: momentsRes.moments,
    series,
    spec,
    albums: mediaRes.albums,
    thumbnails: mediaRes.thumbnails,
    issues,
    categories: [...categoryCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count })),
    tags: [...tagCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count })),
    git,
    tasks: listTaskMeta(repo),
    taskState: getTaskState(),
    scannedAt: new Date().toISOString(),
  }
}

/* ---------------- 读取 / 创建 / 更新 ---------------- */

export async function readEntry(config, type, id) {
  if (!VALID_ENTRY_TYPES.includes(type)) {
    throw new Error(`无效条目类型：${type}`)
  }
  const repoRoot = resolveShironeRoot(config)
  const filePath = await resolveEntryFilePath(repoRoot, type, id)
  const raw = await fs.readFile(filePath, 'utf8')
  const doc = parseFrontmatterDocument(raw)
  const relPath = toPosix(path.relative(repoRoot, filePath))
  let postDir = ''
  if (type === 'post') {
    const postsRoot = path.join(repoRoot, 'src', 'content', 'posts')
    const relDir = toPosix(path.relative(postsRoot, path.dirname(filePath)))
    postDir = relDir === '.' ? '' : relDir
  }
  const imageSrc = String(doc.data.image || '').trim()
  const coverInfo = imageSrc ? resolveImageOnDisk(repoRoot, filePath, imageSrc) : null
  return {
    type,
    id: String(id),
    relPath,
    postDir,
    coverMediaQuery: coverInfo?.mediaQuery || null,
    frontmatter: doc.data,
    body: doc.body,
    raw,
  }
}

export async function readAlbumPhotos(config, albumId) {
  const cleanId = String(albumId || '').trim().replace(/\\/g, '/')
  if (!cleanId || cleanId.includes('..') || cleanId.includes('/') || cleanId.includes('\0')) {
    throw new Error(`非法相册 ID：${albumId}`)
  }
  const repoRoot = resolveShironeRoot(config)
  const albumsRoot = path.join(repoRoot, 'public', 'images', 'albums')
  const albumDir = safeJoinInside(albumsRoot, cleanId)
  if (!fsSync.existsSync(albumDir) || !fsSync.statSync(albumDir).isDirectory()) {
    throw new Error(`未找到相册：${cleanId}`)
  }

  let info = {}
  const infoPath = path.join(albumDir, 'info.json')
  if (fsSync.existsSync(infoPath)) {
    try {
      info = JSON.parse(await fs.readFile(infoPath, 'utf8'))
    } catch {
      info = {}
    }
  }

  const infoPhotosMap = new Map()
  if (Array.isArray(info.photos)) {
    for (const item of info.photos) {
      if (item && typeof item === 'object' && item.src) {
        infoPhotosMap.set(String(item.src).trim(), item)
      }
    }
  }

  const publicRoot = path.join(repoRoot, 'public')
  const albumThumbDir = path.join(repoRoot, 'public', 'assets', 'albums', 'thumbnails', cleanId)
  const files = await listFilesRecursive(
    albumDir,
    (_, name) =>
      IMAGE_EXTENSIONS.has(path.extname(name).toLowerCase()) &&
      !/^cover\.(?:webp|jpe?g|png|avif)$/i.test(name),
  )

  const photos = files
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((file) => {
      const relInAlbum = toPosix(path.relative(albumDir, file))
      const relInPublic = toPosix(path.relative(publicRoot, file))
      const publicSrc = `/${relInPublic}`
      const meta = infoPhotosMap.get(publicSrc) || {}
      const parsed = path.posix.parse(relInAlbum)
      const thumbPath = path.join(albumThumbDir, parsed.dir, `${parsed.name}-${ALBUM_THUMB_WIDTH}.webp`)
      const hasThumb = fsSync.existsSync(thumbPath)
      const thumbRel = hasThumb ? toPosix(path.relative(publicRoot, thumbPath)) : null
      return {
        name: relInAlbum,
        src: publicSrc,
        title: String(meta.title || parsed.name),
        alt: String(meta.alt || meta.title || parsed.name),
        tags: normalizeTagArray(meta.tags),
        mediaQuery: `scope=public&path=${encodeURIComponent(relInPublic)}`,
        thumbMediaQuery: thumbRel ? `scope=public&path=${encodeURIComponent(thumbRel)}` : null,
        hasThumb,
      }
    })

  const coverSrc = String(info.cover || '').trim()
  let coverMediaQuery = null
  if (coverSrc && coverSrc.startsWith('/')) {
    const coverRel = coverSrc.replace(/^\/+/, '')
    if (fsSync.existsSync(path.join(publicRoot, coverRel))) {
      coverMediaQuery = `scope=public&path=${encodeURIComponent(coverRel)}`
    }
  } else if (photos.length > 0) {
    coverMediaQuery = photos[0].thumbMediaQuery || photos[0].mediaQuery
  }

  return {
    id: cleanId,
    title: String(info.title || cleanId),
    description: String(info.description || ''),
    date: String(info.date || ''),
    location: String(info.location || ''),
    layout: String(info.layout || 'masonry'),
    columns: Number(info.columns) || 3,
    hidden: Boolean(info.hidden),
    tags: normalizeTagArray(info.tags),
    cover: coverSrc,
    coverMediaQuery,
    photoCount: photos.length,
    photos,
  }
}

export async function createPost(config = {}, input = {}) {
  const repoRoot = resolveShironeRoot(config)
  const repo = await checkRepoAvailable(repoRoot)
  if (!repo.exists) throw new Error(`未找到 Shirone 仓库：${repoRoot}`)

  const title = String(input.title || '').trim()
  if (!title) throw new Error('文章标题 title 不能为空')

  const rawSlug = String(input.slug || title)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w\u4e00-\u9fff/-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  const slug = sanitizeSlug(rawSlug || `post-${Date.now()}`)

  const bundle = input.bundle !== undefined ? Boolean(input.bundle) : config.defaultBundle !== false
  const postsRoot = path.join(repoRoot, 'src', 'content', 'posts')
  const targetPath = bundle
    ? safeJoinInside(postsRoot, slug, 'index.md')
    : safeJoinInside(postsRoot, `${slug}.md`)

  if (fsSync.existsSync(targetPath)) {
    throw new Error(`目标文件已存在：${toPosix(path.relative(repoRoot, targetPath))}`)
  }

  const published = String(input.published || formatLocalTimestamp()).trim()
  const draft = input.draft !== undefined ? Boolean(input.draft) : config.defaultDraft !== false
  const tags = normalizeTagArray(input.tags)
  const fields = {
    title,
    published,
    description: String(input.description || '').trim(),
    image: String(input.image || '').trim(),
    tags,
    category: String(input.category || '').trim(),
    draft,
    lang: String(input.lang || '').trim(),
  }
  if (input.pinned === true) fields.pinned = true
  if (input.comment === false) fields.comment = false
  if (input.series && String(input.series).trim()) {
    fields.series = String(input.series).trim()
    if (Number.isInteger(Number(input.seriesOrder)) && String(input.seriesOrder).trim() !== '') {
      fields.seriesOrder = Number(input.seriesOrder)
    }
  }

  const body =
    input.body !== undefined
      ? String(input.body)
      : `## 引言\n\n在这里开始写「${title}」。\n`

  await fs.mkdir(path.dirname(targetPath), { recursive: true })
  if (bundle && input.createImagesDir) {
    await fs.mkdir(path.join(path.dirname(targetPath), 'images'), { recursive: true })
  }
  const content = buildNewFrontmatter(fields, body)
  await fs.writeFile(targetPath, content, 'utf8')

  return {
    type: 'post',
    id: slug,
    slug,
    isBundle: bundle,
    relPath: toPosix(path.relative(repoRoot, targetPath)),
    frontmatter: fields,
  }
}

export async function createMoment(config = {}, input = {}) {
  const repoRoot = resolveShironeRoot(config)
  const repo = await checkRepoAvailable(repoRoot)
  if (!repo.exists) throw new Error(`未找到 Shirone 仓库：${repoRoot}`)

  const body = String(input.body || '').trim()
  if (!body) throw new Error('随笔正文不能为空')

  const datePart = formatLocalDate()
  const rawSlug = String(input.slug || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  const fallbackSuffix = String(Date.now()).slice(-5)
  const fileBase = rawSlug
    ? rawSlug.startsWith(datePart)
      ? rawSlug
      : `${datePart}-${rawSlug}`
    : `${datePart}-${fallbackSuffix}`

  const momentsRoot = path.join(repoRoot, 'src', 'content', 'moments')
  const targetPath = safeJoinInside(momentsRoot, `${fileBase}.md`)
  if (fsSync.existsSync(targetPath)) {
    throw new Error(`随笔文件已存在：${toPosix(path.relative(repoRoot, targetPath))}`)
  }

  const fields = {
    published: String(input.published || formatLocalTimestamp()).trim(),
  }
  if (input.pinned === true) fields.pinned = true
  if (input.draft === true) fields.draft = true
  if (input.mood && String(input.mood).trim()) fields.mood = String(input.mood).trim()
  if (input.location && String(input.location).trim()) fields.location = String(input.location).trim()
  const tags = normalizeTagArray(input.tags)
  if (tags.length > 0) fields.tags = tags
  if (Array.isArray(input.images) && input.images.length > 0) {
    const cleanImages = input.images
      .map((item) =>
        typeof item === 'string'
          ? { src: item.trim(), alt: '' }
          : { src: String(item?.src || '').trim(), alt: String(item?.alt || '').trim() },
      )
      .filter((item) => item.src)
    if (cleanImages.length > 0) fields.images = cleanImages
  }

  await fs.mkdir(momentsRoot, { recursive: true })
  await fs.writeFile(targetPath, buildNewFrontmatter(fields, body), 'utf8')

  return {
    type: 'moment',
    id: fileBase,
    slug: fileBase,
    relPath: toPosix(path.relative(repoRoot, targetPath)),
    frontmatter: fields,
  }
}

export async function updateEntry(config = {}, type, id, payload = {}) {
  if (!VALID_ENTRY_TYPES.includes(type)) {
    throw new Error(`无效条目类型：${type}`)
  }
  const repoRoot = resolveShironeRoot(config)
  const filePath = await resolveEntryFilePath(repoRoot, type, id)
  const raw = await fs.readFile(filePath, 'utf8')
  const doc = parseFrontmatterDocument(raw)

  let nextRaw = raw
  const fmPatch = payload.frontmatter && typeof payload.frontmatter === 'object' ? { ...payload.frontmatter } : {}

  // 允许标签传字符串或数组
  if (Object.prototype.hasOwnProperty.call(fmPatch, 'tags')) {
    fmPatch.tags = normalizeTagArray(fmPatch.tags)
  }
  if (Object.prototype.hasOwnProperty.call(fmPatch, 'seriesOrder')) {
    if (fmPatch.seriesOrder === '' || fmPatch.seriesOrder === null) {
      fmPatch.seriesOrder = undefined
    } else if (Number.isInteger(Number(fmPatch.seriesOrder))) {
      fmPatch.seriesOrder = Number(fmPatch.seriesOrder)
    }
  }
  if (type === 'post' && payload.touchUpdated) {
    fmPatch.updated = formatLocalTimestamp()
  }

  if (Object.keys(fmPatch).length > 0) {
    nextRaw = patchFrontmatter(nextRaw, fmPatch)
  }

  if (typeof payload.body === 'string') {
    const splitAfter = splitFrontmatter(nextRaw)
    const cleanBody = normalizeText(payload.body).replace(/^\n+/, '')
    nextRaw = splitAfter.hasFrontmatter
      ? `---\n${splitAfter.rawFrontmatter.replace(/\n+$/, '')}\n---\n\n${cleanBody}${cleanBody.endsWith('\n') || !cleanBody ? '' : '\n'}`
      : cleanBody
  }

  await fs.writeFile(filePath, nextRaw, 'utf8')
  const updatedDoc = parseFrontmatterDocument(nextRaw)

  return {
    type,
    id: String(id),
    relPath: toPosix(path.relative(repoRoot, filePath)),
    frontmatter: updatedDoc.data,
    previousTitle: doc.data.title || id,
  }
}

/* ---------------- 安全白名单任务执行器 ---------------- */

export function listTaskMeta(repoInfo) {
  return Object.values(TASK_DEFINITIONS).map((def) => ({
    id: def.id,
    label: def.label,
    group: def.group,
    description: def.description,
    requiresNodeModules: Boolean(def.requiresNodeModules),
    writesDisk: Boolean(def.writesDisk),
    available: !def.requiresNodeModules || Boolean(repoInfo?.nodeModules),
  }))
}

export function getTaskState() {
  return {
    activeTaskId,
    history: taskRuns.slice(0, MAX_TASK_HISTORY),
  }
}

function appendBounded(current, chunk) {
  const next = current + chunk
  if (next.length <= MAX_TASK_LOG_BYTES) return next
  return `${next.slice(next.length - MAX_TASK_LOG_BYTES)}`
}

function executeSpawnStep(repoRoot, command, args, timeoutMs) {
  return new Promise((resolve) => {
    const started = Date.now()
    const child = spawn(command, args, {
      cwd: repoRoot,
      shell: false,
      windowsHide: true,
      env: {
        ...process.env,
        FORCE_COLOR: '0',
        NO_COLOR: '1',
      },
    })
    let output = ''
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGTERM')
      setTimeout(() => child.kill('SIGKILL'), 2500).unref?.()
    }, timeoutMs)

    child.stdout.on('data', (chunk) => {
      output = appendBounded(output, chunk.toString('utf8'))
    })
    child.stderr.on('data', (chunk) => {
      output = appendBounded(output, chunk.toString('utf8'))
    })
    child.on('error', (err) => {
      clearTimeout(timer)
      resolve({
        exitCode: -1,
        ok: false,
        output: appendBounded(output, `\n[spawn error] ${err.message}\n`),
        durationMs: Date.now() - started,
        timedOut,
      })
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      resolve({
        exitCode: code ?? -1,
        ok: !timedOut && code === 0,
        output,
        durationMs: Date.now() - started,
        timedOut,
      })
    })
  })
}

async function runSingleTaskDefinition(repoRoot, def, timeoutMs) {
  if (def.runner === 'node') {
    const scriptPath = safeJoinInside(repoRoot, def.script)
    if (!fsSync.existsSync(scriptPath)) {
      return {
        exitCode: -1,
        ok: false,
        output: `未找到脚本文件：${def.script}`,
        durationMs: 0,
        timedOut: false,
      }
    }
    return executeSpawnStep(repoRoot, process.execPath, [scriptPath, ...def.args], timeoutMs)
  }

  if (def.runner === 'pnpm') {
    const pnpmCmd = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'
    return executeSpawnStep(repoRoot, pnpmCmd, def.args, timeoutMs)
  }

  throw new Error(`未知任务 runner：${def.runner}`)
}

export async function runAllowlistedTask(config = {}, taskId) {
  const def = TASK_DEFINITIONS[taskId]
  if (!def) {
    throw new Error(`不支持的任务：${taskId}。可选：${Object.keys(TASK_DEFINITIONS).join(', ')}`)
  }
  if (activeTaskId) {
    throw new Error(`当前已有任务正在执行：${activeTaskId}，请等待完成后重试`)
  }

  const repoRoot = resolveShironeRoot(config)
  const repo = await checkRepoAvailable(repoRoot)
  if (!repo.exists) {
    throw new Error(`未找到 Shirone 仓库：${repoRoot}`)
  }
  if (def.requiresNodeModules && !repo.nodeModules) {
    throw new Error(`任务「${def.label}」依赖 Shirone/node_modules，请先在 Shirone 目录执行 pnpm install。`)
  }

  const timeoutMs = Number(config?.taskTimeoutMs) > 0 ? Number(config.taskTimeoutMs) : 180_000
  const runId = `task_${Date.now()}_${++taskSeq}`
  const startedAt = new Date().toISOString()
  activeTaskId = taskId

  const record = {
    runId,
    taskId,
    label: def.label,
    status: 'running',
    ok: false,
    exitCode: null,
    startedAt,
    finishedAt: null,
    durationMs: 0,
    output: '',
  }
  taskRuns.unshift(record)
  if (taskRuns.length > MAX_TASK_HISTORY) taskRuns.length = MAX_TASK_HISTORY

  const startedMs = Date.now()
  try {
    if (def.runner === 'sequence') {
      let combinedOutput = ''
      let lastCode = 0
      for (const stepId of def.steps) {
        const stepDef = TASK_DEFINITIONS[stepId]
        combinedOutput = appendBounded(combinedOutput, `=== ${stepDef.label} (${stepId}) ===\n`)
        const res = await runSingleTaskDefinition(repoRoot, stepDef, timeoutMs)
        combinedOutput = appendBounded(combinedOutput, `${res.output.trim()}\n\n`)
        lastCode = res.exitCode
        if (!res.ok) {
          record.ok = false
          record.status = res.timedOut ? 'timeout' : 'failed'
          record.exitCode = lastCode
          record.output = combinedOutput.trim()
          return record
        }
      }
      record.ok = true
      record.status = 'succeeded'
      record.exitCode = 0
      record.output = combinedOutput.trim()
      return record
    }

    const res = await runSingleTaskDefinition(repoRoot, def, timeoutMs)
    record.ok = res.ok
    record.status = res.ok ? 'succeeded' : res.timedOut ? 'timeout' : 'failed'
    record.exitCode = res.exitCode
    record.output = res.output.trim()
    return record
  } finally {
    record.finishedAt = new Date().toISOString()
    record.durationMs = Date.now() - startedMs
    activeTaskId = null
  }
}

/* ---------------- 安全媒体预览解析 ---------------- */

export function resolveSafeMediaFile(config = {}, scope, relPath) {
  const repoRoot = resolveShironeRoot(config)
  const cleanRel = String(relPath || '').trim().replace(/^\/+/, '')
  if (!cleanRel || cleanRel.includes('..') || cleanRel.includes('\0')) {
    return null
  }
  const baseDir =
    scope === 'post'
      ? path.join(repoRoot, 'src', 'content', 'posts')
      : scope === 'public'
        ? path.join(repoRoot, 'public')
        : null
  if (!baseDir) return null
  const target = safeJoinInside(baseDir, cleanRel)
  const ext = path.extname(target).toLowerCase()
  const mimeType = MEDIA_MIME_TYPES[ext]
  if (!mimeType) return null
  if (!fsSync.existsSync(target) || !fsSync.statSync(target).isFile()) return null
  return { filePath: target, mimeType }
}
