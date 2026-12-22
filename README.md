# dsh-shirone-studio

DeepSeek Harness (DSH) 插件，为 **Shirone**（Astro 7 + Svelte 5）博客提供零第三方运行时依赖、免构建的 **可视化内容工作台与 Agent 工具集**。

## 功能特性

1. **左侧栏独立「Shirone」工作台入口**（原生跟随 DSH 明暗主题）：
   - **顶部全景 KPI**：文章统计（已发布 / 草稿 / 置顶 / 加密 / 字数）、随笔与系列、相册与缩略图完成度、校验问题摘要。
   - **文章管理**：封面预览缩略图（点击灯箱放大）、按关键词 / 分类 / 系列 / 状态（全部 / 已发布 / 草稿 / 置顶 / 有问题）筛选、行内一键切换发布/草稿与置顶、内置 Frontmatter + Markdown 编辑器（默认纯编辑模式，按需开启右侧分屏预览；保留未修改的既有字段，如 `password`、`alias`、`permalink`）。
   - **随笔与系列**：随笔时间线（位置、心情图标、标签、配图预览与灯箱放大、草稿切换、新建与编辑）、系列进度卡片（关联文章数、连载/完结状态）、`spec/` 独立页快捷编辑与按需预览。
   - **相册与缩略图**：相册卡片与封面预览、右侧按需浏览相册全部照片与灯箱放大、精确对齐 `generate-moment-thumbnails.mjs`（192/384/640px）与 `generate-album-thumbnails.mjs`（640px）的缺失缩略图检测，一键补生成。
   - **按需右侧预览**：主工作台与编辑器均默认关闭预览，零常驻进程；点击顶部 **「右侧预览」** 或任意条目的 **「预览」/「浏览全部照片」** 按钮时按需展开右侧预览栏（支持本地 Markdown 渲染、相对路径图片解析、相册图库浏览，以及纯按需触发的「站点预览」iframe，支持一键切换线上站与本地 4321）。
   - **校验、构建与部署状态**：本地快速校验问题清单（点击问题直接跳转编辑对应条目）、白名单脚本执行器（`content:status`、`content:validate`、`content:sync`、`images:generate`、`icons:generate`、`design:lint`、`check`、`type-check`、`build`）、只读 Git 分支与最近提交记录、`edgeone.json` 部署配置摘要。
2. **安全边界**：
   - 所有文件读写与图片预览接口严格限制在仓库允许目录内，防止路径穿越。
   - 所有脚本任务使用白名单 + `child_process.spawn(..., { shell: false })`，无 shell 字符串拼接，带并发锁与超时控制。
   - 局部 YAML Frontmatter 更新机制避免破坏既有注释与扩展字段。
3. **8 个 Agent 对话工具**：

| 工具名 | 说明 |
| --- | --- |
| `shirone_get_overview` | 查看博客全景统计、缩略图缺失、校验汇总、Git 与 EdgeOne 配置 |
| `shirone_list_content` | 列出并筛选文章 / 随笔 / 系列 / 相册 / 独立页面 |
| `shirone_read_entry` | 读取指定条目的 Frontmatter 与 Markdown 正文 |
| `shirone_create_post` | 新建文章（默认 Page Bundle `<slug>/index.md` 且 `draft: true`） |
| `shirone_create_moment` | 新建随笔动态（自动补齐 `YYYY-MM-DD-` 前缀） |
| `shirone_update_entry` | 局部更新 Frontmatter 或替换正文（支持 `touchUpdated`） |
| `shirone_validate` | 只读快速校验必填字段、日期、封面/正文图片路径、系列引用与缩略图 |
| `shirone_run_task` | 执行白名单脚本任务并返回耗时、退出码与日志尾部 |

## 安装方式

```bash
dsh plugin --profile web add link:/绝对路径/dsh-shirone-studio
```

安装后重启 `dsh web`（或重启 Docker 容器）并强制刷新浏览器，即可在左侧导航栏看到 **「Shirone」** 入口。

## 配置说明

插件默认会自动探测 Shirone 仓库位置，顺序为：
1. `cordis.patch.yml` 中的 `config.repoPath`
2. 环境变量 `SHIRONE_REPO_PATH`
3. 当前工作目录 `./Shirone` 或当前工作目录本身
4. 本插件同级目录下的 `../Shirone`

如需显式指定或修改默认值，可在 profile 的 `cordis.patch.yml` 中覆盖：

```yaml
- id: shirone-studio
  config:
    repoPath: "/绝对路径/Shirone"
    defaultBundle: true
    defaultDraft: true
    taskTimeoutMs: 180000
```

> 说明：`images:*`、`icons:generate`、`check`、`type-check` 与 `build` 任务依赖 `Shirone/node_modules`。若尚未安装依赖，工作台会自动禁用对应按钮并给出提示；内容浏览、新建/编辑、快速校验与 `content:status` / `content:validate` 等纯只读诊断可直接使用。
