import fsSync from 'node:fs'
import { defineTool } from '@deepseek-ai/dsh-tools'
import Schema from '@deepseek-ai/schemastery'
import {
  TASK_DEFINITIONS,
  VALID_ENTRY_TYPES,
  checkRepoAvailable,
  createMoment,
  createPost,
  getTaskState,
  listTaskMeta,
  readAlbumPhotos,
  readEntry,
  resolveSafeMediaFile,
  resolveShironeRoot,
  runAllowlistedTask,
  scanWorkspaceOverview,
  updateEntry,
} from './studio.js'

export const name = 'dsh-shirone-studio'
export const inject = ['tools']

export const Config = Schema.object({
  repoPath: Schema.string().description(
    '可选，Shirone 博客仓库绝对路径（留空则读取 SHIRONE_REPO_PATH 或自动探测当前工作区 ./Shirone）',
  ),
  defaultBundle: Schema.boolean()
    .default(true)
    .description('新建文章时默认使用 Page Bundle（<slug>/index.md）结构'),
  defaultDraft: Schema.boolean()
    .default(true)
    .description('新建文章时默认标记为草稿（draft: true）'),
  taskTimeoutMs: Schema.number()
    .default(180000)
    .description('白名单脚本任务超时时间（毫秒），默认 180000'),
})

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data)
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

async function readJsonBody(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let total = 0
    req.on('data', (chunk) => {
      total += chunk.length
      if (total > maxBytes) {
        reject(new Error('Request body too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(new Error('Invalid JSON body'))
      }
    })
    req.on('error', reject)
  })
}

const SEVERITY_LABELS = {
  error: '错误',
  warning: '警告',
  info: '建议',
}

function escapeCell(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
}

function formatDuration(ms) {
  if (!Number.isFinite(ms)) return '-'
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(1)}s`
}

export function apply(ctx, config = {}) {
  // 1. 博客全景概览
  ctx.tools.register(
    defineTool({
      name: 'shirone_get_overview',
      description:
        '查看 Shirone 博客工作区全景状态：文章/草稿/置顶/随笔/系列/相册/独立页面统计、缩略图缺失数、校验问题汇总、Git 状态及 edgeone.json 部署摘要。',
      parameters: {},
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [{ type: 'text', text: value }],
      },
      async execute() {
        const snap = await scanWorkspaceOverview(config)
        if (!snap.repo.exists) {
          return `未找到有效的 Shirone 仓库：\`${snap.repo.repoRoot}\`\n\n请通过插件配置 \`repoPath\` 或环境变量 \`SHIRONE_REPO_PATH\` 指定路径。`
        }
        const s = snap.stats
        const lines = [
          `### Shirone 博客工作台：${snap.siteMeta?.title || 'Shirone'}`,
          '',
          `- **仓库路径**：\`${snap.repo.repoRoot}\`（Shirone \`v${snap.repo.packageVersion || '?'}\`）`,
          `- **依赖状态**：${snap.repo.nodeModules ? '已安装 `node_modules`' : '未安装 `node_modules`（部分构建/缩略图任务不可用）'}`,
          `- **内容分离配置**：${snap.repo.hasContentConfig ? '已启用 `shirone.content.json`' : '未启用（单仓库模式）'}`,
          `- **Git 状态**：${snap.git.isRepo ? `分支 \`${snap.git.branch || 'HEAD'}\` / 提交 \`${snap.git.head || '-'}\` / 未提交改动 ${snap.git.dirtyCount} 项` : '非 Git 仓库'}`,
          '',
          '| 维度 | 统计 |',
          '| --- | --- |',
          `| 文章 | 共 ${s.postsTotal} 篇（已发布 ${s.postsPublished} / 草稿 ${s.postsDraft} / 置顶 ${s.postsPinned} / 加密 ${s.postsEncrypted} / Bundle ${s.postsBundle}） |`,
          `| 总字数估算 | 约 ${s.totalWords.toLocaleString()} 字 |`,
          `| 随笔动态 | ${s.momentsTotal} 条（草稿 ${s.momentsDraft}） |`,
          `| 系列 / 独立页 | ${s.seriesTotal} 个系列 / ${s.specTotal} 个页面 |`,
          `| 相册 / 照片 | ${s.albumsTotal} 个相册 / ${s.albumPhotosTotal} 张照片 |`,
          `| 缺失缩略图 | ${s.missingThumbsTotal} 个文件（随笔缺失 ${snap.thumbnails.moments.missingCount} / 相册缺失 ${snap.thumbnails.albums.missingCount}） |`,
          `| 校验诊断 | 错误 ${s.issueCounts.error} / 警告 ${s.issueCounts.warning} / 建议 ${s.issueCounts.info} |`,
        ]
        if (snap.siteMeta?.edgeone) {
          const eo = snap.siteMeta.edgeone
          lines.push(
            '',
            `**EdgeOne 部署配置**：构建命令 \`${eo.buildCommand}\`，输出目录 \`${eo.outputDirectory}\`，缓存头规则 ${eo.headerRuleCount} 条。`,
          )
        }
        return lines.join('\n')
      },
    }),
  )

  // 2. 列出并筛选内容
  ctx.tools.register(
    defineTool({
      name: 'shirone_list_content',
      description:
        '列出 Shirone 博客中的文章（posts）、随笔（moments）、系列（series）、相册（albums）或独立页面（spec），支持按关键词、分类、系列、标签与草稿状态筛选。',
      parameters: {
        type: {
          type: 'string',
          description: '内容类型："posts"（默认）、"moments"、"series"、"albums" 或 "spec"。',
        },
        keyword: {
          type: 'string',
          description: '可选，按标题、slug、摘要或正文关键词筛选。',
        },
        category: {
          type: 'string',
          description: '可选，仅用于 posts，按分类筛选。',
        },
        series: {
          type: 'string',
          description: '可选，仅用于 posts，按系列 slug 筛选。',
        },
        tag: {
          type: 'string',
          description: '可选，按标签筛选。',
        },
        draftOnly: {
          type: 'boolean',
          description: '可选，为 true 时仅返回草稿。',
        },
      },
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [{ type: 'text', text: value }],
      },
      async execute(args) {
        const snap = await scanWorkspaceOverview(config)
        if (!snap.repo.exists) {
          throw new Error(`未找到 Shirone 仓库：${snap.repo.repoRoot}`)
        }
        const kind = args.type || 'posts'
        const kw = String(args.keyword || '').trim().toLowerCase()
        const tag = String(args.tag || '').trim().toLowerCase()

        if (kind === 'moments') {
          const list = snap.moments.filter((m) => {
            if (args.draftOnly && !m.draft) return false
            if (tag && !m.tags.some((t) => t.toLowerCase() === tag)) return false
            if (kw && !`${m.slug} ${m.location} ${m.bodyPreview}`.toLowerCase().includes(kw)) return false
            return true
          })
          if (list.length === 0) return '没有匹配的随笔动态。'
          const lines = [
            `### 随笔列表（共 ${list.length} 条）`,
            '',
            '| ID | 发布时间 | 状态 | 位置 | 配图 | 内容预览 |',
            '| --- | --- | --- | --- | --- | --- |',
            ...list.map(
              (m) =>
                `| \`${m.slug}\` | ${m.published || '-'} | ${m.draft ? '草稿' : m.pinned ? '置顶' : '已发布'} | ${escapeCell(m.location || '-')} | ${m.images.length} | ${escapeCell(m.bodyPreview.slice(0, 40))} |`,
            ),
          ]
          return lines.join('\n')
        }

        if (kind === 'series') {
          const lines = [
            `### 系列列表（共 ${snap.series.length} 个）`,
            '',
            '| Slug | 标题 | 状态 | 默认分类 | 文章数 |',
            '| --- | --- | --- | --- | --- |',
            ...snap.series.map(
              (s) =>
                `| \`${s.slug}\` | ${escapeCell(s.title)} | ${s.status === 'completed' ? '已完结' : '连载中'} | ${escapeCell(s.defaultCategory || '-')} | ${s.postCount} |`,
            ),
          ]
          return lines.join('\n')
        }

        if (kind === 'albums') {
          const lines = [
            `### 相册列表（共 ${snap.albums.length} 个）`,
            '',
            '| 目录 | 标题 | 照片数 | 缩略图 | 布局 | 状态 |',
            '| --- | --- | --- | --- | --- | --- |',
            ...snap.albums.map(
              (a) =>
                `| \`${a.id}\` | ${escapeCell(a.title)} | ${a.photoCount} | ${a.thumbPresent}/${a.photoCount}${a.thumbMissing > 0 ? `（缺 ${a.thumbMissing}）` : ''} | ${a.layout} / ${a.columns}列 | ${a.hidden ? '隐藏' : '公开'} |`,
            ),
          ]
          return lines.join('\n')
        }

        if (kind === 'spec') {
          const lines = [
            `### 独立页面（共 ${snap.spec.length} 个）`,
            '',
            '| Slug | 路径 | 字数估算 | 预览 |',
            '| --- | --- | --- | --- |',
            ...snap.spec.map(
              (p) =>
                `| \`${p.slug}\` | \`${p.relPath}\` | ${p.wordCount} | ${escapeCell(p.bodyPreview.slice(0, 40))} |`,
            ),
          ]
          return lines.join('\n')
        }

        const cat = String(args.category || '').trim().toLowerCase()
        const ser = String(args.series || '').trim().toLowerCase()
        const list = snap.posts.filter((p) => {
          if (args.draftOnly && !p.draft) return false
          if (cat && p.category.toLowerCase() !== cat) return false
          if (ser && p.series.toLowerCase() !== ser) return false
          if (tag && !p.tags.some((t) => t.toLowerCase() === tag)) return false
          if (kw && !`${p.title} ${p.slug} ${p.description}`.toLowerCase().includes(kw)) return false
          return true
        })
        if (list.length === 0) return '没有匹配的文章。'
        const lines = [
          `### 文章列表（共 ${list.length} 篇）`,
          '',
          '| 标题 | Slug | 状态 | 分类 | 系列 | 发布日期 | 字数 |',
          '| --- | --- | --- | --- | --- | --- | --- |',
          ...list.map(
            (p) =>
              `| ${escapeCell(p.title)} | \`${p.slug}\`${p.isBundle ? ' (Bundle)' : ''} | ${p.draft ? '草稿' : p.pinned ? '置顶' : '已发布'} | ${escapeCell(p.category || '-')} | ${escapeCell(p.series || '-')} | ${p.published.slice(0, 10) || '-'} | ${p.wordCount} |`,
          ),
        ]
        return lines.join('\n')
      },
    }),
  )

  // 3. 读取指定条目详情
  ctx.tools.register(
    defineTool({
      name: 'shirone_read_entry',
      description: '读取指定文章、随笔、系列或独立页面的 Frontmatter 元数据与 Markdown 正文。',
      parameters: {
        type: {
          type: 'string',
          description: '条目类型："post"（默认）、"moment"、"series" 或 "spec"。',
        },
        id: {
          type: 'string',
          description: '条目的 slug 或文件名（例如 "AstrBot" 或 "2026-09-20-hello"）。',
        },
      },
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [{ type: 'text', text: value }],
      },
      async execute(args) {
        const type = args.type || 'post'
        const entry = await readEntry(config, type, args.id)
        return [
          `### \`${entry.relPath}\``,
          '',
          '```json',
          JSON.stringify(entry.frontmatter, null, 2),
          '```',
          '',
          '---',
          '',
          entry.body || '（正文为空）',
        ].join('\n')
      },
    }),
  )

  // 4. 创建文章草稿
  ctx.tools.register(
    defineTool({
      name: 'shirone_create_post',
      description:
        '在 Shirone 博客中新建一篇文章（默认创建为 Page Bundle `<slug>/index.md` 且默认 draft: true），自动写入符合 content.config.ts 的 Frontmatter。',
      parameters: {
        title: {
          type: 'string',
          description: '文章标题（必填）。',
        },
        slug: {
          type: 'string',
          description: '可选，目录名/文件名 slug；留空则根据标题自动生成。',
        },
        description: {
          type: 'string',
          description: '可选，文章摘要/描述。',
        },
        category: {
          type: 'string',
          description: '可选，分类名。',
        },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: '可选，标签数组。',
        },
        series: {
          type: 'string',
          description: '可选，所属系列 slug。',
        },
        seriesOrder: {
          type: 'integer',
          description: '可选，系列内排序序号。',
        },
        image: {
          type: 'string',
          description: '可选，封面图路径（例如 "./cover.webp"）。',
        },
        bundle: {
          type: 'boolean',
          description: '可选，是否创建为 Page Bundle 目录（默认 true）。',
        },
        draft: {
          type: 'boolean',
          description: '可选，是否标记为草稿（默认 true）。',
        },
        pinned: {
          type: 'boolean',
          description: '可选，是否置顶。',
        },
        body: {
          type: 'string',
          description: '可选，初始 Markdown 正文。',
        },
      },
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [{ type: 'text', text: value }],
      },
      async execute(args) {
        const created = await createPost(config, {
          ...args,
          createImagesDir: args.bundle !== false,
        })
        return `已创建文章：**${created.frontmatter.title}**\n- 路径：\`${created.relPath}\`\n- Slug：\`${created.slug}\`\n- 模式：${created.isBundle ? 'Page Bundle' : '单文件'}\n- 状态：${created.frontmatter.draft ? '草稿' : '已发布'}`
      },
    }),
  )

  // 5. 创建随笔动态
  ctx.tools.register(
    defineTool({
      name: 'shirone_create_moment',
      description: '在 Shirone 博客 `src/content/moments/` 中新建一条随笔动态。',
      parameters: {
        body: {
          type: 'string',
          description: '随笔 Markdown 正文（必填）。',
        },
        slug: {
          type: 'string',
          description: '可选，文件名后缀（自动补齐 YYYY-MM-DD- 前缀）。',
        },
        location: {
          type: 'string',
          description: '可选，发布位置。',
        },
        mood: {
          type: 'string',
          description: '可选，心情图标 Iconify 名称（如 material-symbols:coffee-outline-rounded）。',
        },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: '可选，标签数组。',
        },
        pinned: {
          type: 'boolean',
          description: '可选，是否置顶。',
        },
        draft: {
          type: 'boolean',
          description: '可选，是否保存为草稿。',
        },
      },
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [{ type: 'text', text: value }],
      },
      async execute(args) {
        const created = await createMoment(config, args)
        return `已创建随笔：**\`${created.relPath}\`**（状态：${created.frontmatter.draft ? '草稿' : '已发布'}）。`
      },
    }),
  )

  // 6. 更新文章/随笔/系列/页面
  ctx.tools.register(
    defineTool({
      name: 'shirone_update_entry',
      description:
        '更新 Shirone 博客已有条目的 Frontmatter 字段（保留未修改的既有字段如 password/alias/permalink）或替换正文内容。',
      parameters: {
        type: {
          type: 'string',
          description: '条目类型："post"（默认）、"moment"、"series" 或 "spec"。',
        },
        id: {
          type: 'string',
          description: '目标条目 slug 或文件名。',
        },
        title: { type: 'string', description: '可选，更新标题。' },
        description: { type: 'string', description: '可选，更新摘要。' },
        category: { type: 'string', description: '可选，更新分类。' },
        series: { type: 'string', description: '可选，更新所属系列 slug。' },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: '可选，替换标签列表。',
        },
        image: { type: 'string', description: '可选，更新封面路径。' },
        draft: { type: 'boolean', description: '可选，切换草稿状态。' },
        pinned: { type: 'boolean', description: '可选，切换置顶状态。' },
        comment: { type: 'boolean', description: '可选，开关评论区。' },
        touchUpdated: {
          type: 'boolean',
          description: '可选，为 true 时将文章 updated 更新为当前时间。',
        },
        body: { type: 'string', description: '可选，替换 Markdown 正文。' },
      },
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [{ type: 'text', text: value }],
      },
      async execute(args) {
        const type = args.type || 'post'
        const frontmatter = {}
        for (const key of [
          'title',
          'description',
          'category',
          'series',
          'tags',
          'image',
          'draft',
          'pinned',
          'comment',
        ]) {
          if (args[key] !== undefined) frontmatter[key] = args[key]
        }
        const updated = await updateEntry(config, type, args.id, {
          frontmatter,
          body: args.body,
          touchUpdated: args.touchUpdated,
        })
        return `已更新 \`${updated.relPath}\`（title: ${updated.frontmatter.title || updated.id}）。`
      },
    }),
  )

  // 7. 本地快速校验
  ctx.tools.register(
    defineTool({
      name: 'shirone_validate',
      description:
        '对 Shirone 博客进行只读快速校验：Frontmatter 必填项与日期合法性、封面图与正文图片路径是否存在、系列引用是否悬空、以及随笔/相册缩略图是否缺失。',
      parameters: {
        minSeverity: {
          type: 'string',
          description: '最低输出级别："error"、"warning"（默认）或 "info"。',
        },
      },
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [{ type: 'text', text: value }],
      },
      async execute(args) {
        const snap = await scanWorkspaceOverview(config)
        const levelRank = { error: 3, warning: 2, info: 1 }
        const minRank = levelRank[args.minSeverity] || 2
        const filtered = snap.issues.filter((i) => (levelRank[i.severity] || 0) >= minRank)
        if (filtered.length === 0) {
          return `校验通过：在 ${args.minSeverity || 'warning'} 及以上级别未发现问题（info 建议共 ${snap.stats?.issueCounts.info ?? 0} 条）。`
        }
        const lines = [
          `### Shirone 校验结果（共 ${filtered.length} 条，错误 ${snap.stats?.issueCounts.error ?? 0} / 警告 ${snap.stats?.issueCounts.warning ?? 0} / 建议 ${snap.stats?.issueCounts.info ?? 0}）`,
          '',
          '| 级别 | 规则 | 目标 | 说明 |',
          '| --- | --- | --- | --- |',
          ...filtered.slice(0, 60).map(
            (i) =>
              `| ${SEVERITY_LABELS[i.severity] || i.severity} | \`${i.code}\` | \`${escapeCell(i.relPath || i.targetId)}\` | ${escapeCell(i.message)} |`,
          ),
        ]
        if (filtered.length > 60) {
          lines.push('', `（仅展示前 60 条，共 ${filtered.length} 条）`)
        }
        return lines.join('\n')
      },
    }),
  )

  // 8. 执行白名单脚本任务
  ctx.tools.register(
    defineTool({
      name: 'shirone_run_task',
      description: `安全执行 Shirone 白名单脚本任务（无 shell 拼接）。可选任务：${Object.keys(TASK_DEFINITIONS).join('、')}。`,
      parameters: {
        taskId: {
          type: 'string',
          description: `白名单任务 ID：${Object.keys(TASK_DEFINITIONS).join(' | ')}`,
        },
      },
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [{ type: 'text', text: value }],
      },
      async execute(args) {
        const run = await runAllowlistedTask(config, String(args.taskId || '').trim())
        const statusText = run.ok ? '成功' : run.status === 'timeout' ? '超时' : '失败'
        const tail = (run.output || '（无输出）').slice(-4000)
        return [
          `### 任务执行结果：${run.label}（\`${run.taskId}\`）`,
          `- **状态**：${statusText}（exitCode: \`${run.exitCode}\`，耗时 ${formatDuration(run.durationMs)}）`,
          '',
          '```text',
          tail,
          '```',
        ].join('\n')
      },
    }),
  )

  // 9. 注册 Web 工作台后端 HTTP API
  ctx.inject(['webServer'], (webCtx) => {
    const dispose = webCtx.webServer.register({
      kind: 'prefix',
      path: '/api/dsh-shirone-studio',
      // DSH 0.3 requires an explicit authentication policy on named WebRoutes.
      auth: 'required',
      handler: async (req, res) => {
        try {
          const url = new URL(req.url || '/', 'http://127.0.0.1')
          const pathname = url.pathname

          if (req.method === 'GET' && pathname === '/api/dsh-shirone-studio/overview') {
            const data = await scanWorkspaceOverview(config)
            sendJson(res, 200, { ok: true, data })
            return
          }

          if (req.method === 'GET' && pathname === '/api/dsh-shirone-studio/tasks') {
            const repoRoot = resolveShironeRoot(config)
            const repo = await checkRepoAvailable(repoRoot)
            sendJson(res, 200, {
              ok: true,
              data: {
                tasks: listTaskMeta(repo),
                taskState: getTaskState(),
              },
            })
            return
          }

          if (req.method === 'GET' && pathname === '/api/dsh-shirone-studio/entry') {
            const type = url.searchParams.get('type') || 'post'
            const id = url.searchParams.get('id') || ''
            if (!VALID_ENTRY_TYPES.includes(type) || !id) {
              sendJson(res, 400, { ok: false, error: '缺少有效的 type 或 id 参数' })
              return
            }
            const entry = await readEntry(config, type, id)
            sendJson(res, 200, { ok: true, data: entry })
            return
          }

          if (req.method === 'GET' && pathname === '/api/dsh-shirone-studio/album') {
            const id = url.searchParams.get('id') || ''
            if (!id) {
              sendJson(res, 400, { ok: false, error: '缺少有效的相册 id 参数' })
              return
            }
            const album = await readAlbumPhotos(config, id)
            sendJson(res, 200, { ok: true, data: album })
            return
          }

          if (req.method === 'GET' && pathname === '/api/dsh-shirone-studio/media') {
            const scope = url.searchParams.get('scope') || ''
            const relPath = url.searchParams.get('path') || ''
            const resolved = resolveSafeMediaFile(config, scope, relPath)
            if (!resolved) {
              sendJson(res, 404, { ok: false, error: 'Image Not Found' })
              return
            }
            res.writeHead(200, {
              'Content-Type': resolved.mimeType,
              'Cache-Control': 'private, max-age=300',
              'X-Content-Type-Options': 'nosniff',
            })
            fsSync.createReadStream(resolved.filePath).pipe(res)
            return
          }

          if (req.method === 'POST' && pathname === '/api/dsh-shirone-studio/posts') {
            const body = await readJsonBody(req)
            const created = await createPost(config, body)
            const overview = await scanWorkspaceOverview(config)
            sendJson(res, 201, { ok: true, data: { created, overview } })
            return
          }

          if (req.method === 'POST' && pathname === '/api/dsh-shirone-studio/moments') {
            const body = await readJsonBody(req)
            const created = await createMoment(config, body)
            const overview = await scanWorkspaceOverview(config)
            sendJson(res, 201, { ok: true, data: { created, overview } })
            return
          }

          if (req.method === 'POST' && pathname === '/api/dsh-shirone-studio/entry/update') {
            const body = await readJsonBody(req)
            const type = body.type || 'post'
            const id = String(body.id || '').trim()
            if (!VALID_ENTRY_TYPES.includes(type) || !id) {
              sendJson(res, 400, { ok: false, error: '缺少有效的 type 或 id' })
              return
            }
            const updated = await updateEntry(config, type, id, {
              frontmatter: body.frontmatter,
              body: body.body,
              touchUpdated: Boolean(body.touchUpdated),
            })
            const overview = await scanWorkspaceOverview(config)
            sendJson(res, 200, { ok: true, data: { updated, overview } })
            return
          }

          if (req.method === 'POST' && pathname === '/api/dsh-shirone-studio/tasks/run') {
            const body = await readJsonBody(req)
            const taskId = String(body.taskId || '').trim()
            if (!taskId || !TASK_DEFINITIONS[taskId]) {
              sendJson(res, 400, { ok: false, error: `未知任务 ID：${taskId}` })
              return
            }
            const run = await runAllowlistedTask(config, taskId)
            const overview = await scanWorkspaceOverview(config)
            sendJson(res, 200, { ok: true, data: { run, overview } })
            return
          }

          sendJson(res, 404, { ok: false, error: 'Not Found' })
        } catch (err) {
          sendJson(res, 500, {
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          })
        }
      },
    })

    if (typeof dispose === 'function') {
      webCtx.effect(() => dispose)
    }
  })
}
