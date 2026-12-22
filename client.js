window.__ModuleLoader__.load({
  id: 'dsh-shirone-studio',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports

    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useCallback, useMemo } = React

    const PANEL_ID = 'shirone-studio'
    const STYLE_ID = 'dsh-shirone-studio-styles'
    const API_BASE = '/api/dsh-shirone-studio'

    const MOOD_PRESETS = [
      { label: '开心', value: 'material-symbols:sentiment-excited-outline-rounded' },
      { label: '咖啡', value: 'material-symbols:coffee-outline-rounded' },
      { label: '灵光', value: 'material-symbols:auto-awesome-outline-rounded' },
      { label: '折腾', value: 'material-symbols:terminal-rounded' },
      { label: '晚安', value: 'material-symbols:bedtime-outline-rounded' },
    ]

    const TASK_GROUPS = {
      content: '内容同步与诊断',
      media: '缩略图与图标',
      quality: '规范与类型检查',
      build: '生产构建',
    }

    const SEVERITY_META = {
      error: { label: '错误', cls: 'err' },
      warning: { label: '警告', cls: 'warn' },
      info: { label: '建议', cls: 'info' },
    }

    const CSS_TEXT = `
.sh-root {
  --sh-surface: var(--dsw-alias-bg-layer, var(--dsw-alias-bg-elevated, rgba(127, 127, 127, 0.06)));
  --sh-surface-2: var(--dsw-alias-bg-subtle, rgba(127, 127, 127, 0.11));
  --sh-surface-solid: var(--dsw-alias-bg-elevated, var(--dsw-alias-bg-base, #1e222a));
  --sh-border: var(--dsw-alias-border-subtle, var(--dsw-alias-border-default, rgba(127, 127, 127, 0.2)));
  --sh-text: var(--dsw-alias-text-primary, inherit);
  --sh-text-2: var(--dsw-alias-text-secondary, rgba(127, 127, 127, 0.85));
  --sh-muted: var(--dsw-alias-text-tertiary, rgba(127, 127, 127, 0.62));
  --sh-accent: rgb(96, 155, 224);
  --sh-accent-grad: linear-gradient(135deg, rgb(147, 186, 241), rgb(148, 211, 229));
  --sh-accent-soft: rgba(147, 186, 241, 0.16);
  --sh-ok: #10b981;
  --sh-ok-soft: rgba(16, 185, 129, 0.14);
  --sh-warn: #f59e0b;
  --sh-warn-soft: rgba(245, 158, 11, 0.14);
  --sh-err: #ef4444;
  --sh-err-soft: rgba(239, 68, 68, 0.14);
  --sh-purple: #8b5cf6;
  --sh-purple-soft: rgba(139, 92, 246, 0.14);
  --sh-radius: var(--dsw-radius-lg, 14px);

  height: 100%;
  width: 100%;
  overflow-y: auto;
  box-sizing: border-box;
  padding: 24px 28px 48px;
  color: var(--sh-text);
  font-family: inherit;
}

.sh-inner {
  max-width: 1280px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.sh-inner.with-preview {
  max-width: 1560px;
}

.sh-split-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(360px, 0.95fr);
  gap: 18px;
  align-items: start;
}

@media (max-width: 1080px) {
  .sh-split-layout {
    grid-template-columns: 1fr;
  }
}

.sh-split-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.sh-preview-pane {
  position: sticky;
  top: 0;
  max-height: calc(100vh - 110px);
  border: 1px solid var(--sh-border);
  border-radius: var(--sh-radius);
  background: var(--sh-surface);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

@media (max-width: 1080px) {
  .sh-preview-pane {
    position: static;
    max-height: 75vh;
  }
}

.sh-preview-head {
  padding: 11px 14px;
  border-bottom: 1px solid var(--sh-border);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  background: var(--sh-surface);
}

.sh-preview-body {
  padding: 16px 18px 24px;
  overflow-y: auto;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.sh-preview-cover {
  width: 100%;
  max-height: 220px;
  object-fit: cover;
  border-radius: 10px;
  border: 1px solid var(--sh-border);
  cursor: zoom-in;
  display: block;
}

.sh-clickable {
  cursor: pointer;
}

.sh-selected {
  border-color: var(--sh-accent) !important;
  box-shadow: 0 0 0 2px var(--sh-accent-soft);
}

.sh-md {
  font-size: 13.5px;
  line-height: 1.7;
  color: var(--sh-text);
  word-break: break-word;
}

.sh-md h1, .sh-md h2, .sh-md h3, .sh-md h4 {
  margin: 16px 0 8px;
  line-height: 1.35;
  font-weight: 650;
}

.sh-md h1 { font-size: 19px; border-bottom: 1px solid var(--sh-border); padding-bottom: 6px; }
.sh-md h2 { font-size: 16.5px; border-bottom: 1px solid var(--sh-border); padding-bottom: 4px; }
.sh-md h3 { font-size: 14.5px; }
.sh-md h4 { font-size: 13.5px; }

.sh-md p {
  margin: 0 0 10px;
}

.sh-md blockquote {
  margin: 10px 0;
  padding: 8px 12px;
  border-left: 3px solid var(--sh-accent);
  background: var(--sh-surface-2);
  border-radius: 0 8px 8px 0;
  color: var(--sh-text-2);
}

.sh-md pre {
  margin: 10px 0;
  padding: 11px 13px;
  border-radius: 9px;
  border: 1px solid var(--sh-border);
  background: rgba(15, 20, 28, 0.85);
  color: #e2e8f0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.5;
  overflow-x: auto;
}

.sh-md code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  background: var(--sh-surface-2);
  padding: 1px 5px;
  border-radius: 5px;
}

.sh-md pre code {
  background: transparent;
  padding: 0;
  color: inherit;
}

.sh-md ul, .sh-md ol {
  margin: 6px 0 10px;
  padding-left: 20px;
}

.sh-md li {
  margin: 3px 0;
}

.sh-md hr {
  border: none;
  border-top: 1px solid var(--sh-border);
  margin: 14px 0;
}

.sh-md a {
  color: var(--sh-accent);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.sh-md img {
  max-width: 100%;
  height: auto;
  border-radius: 9px;
  border: 1px solid var(--sh-border);
  margin: 8px 0;
  display: block;
  cursor: zoom-in;
}

.sh-md table {
  width: 100%;
  border-collapse: collapse;
  margin: 10px 0;
  font-size: 12.5px;
}

.sh-md th, .sh-md td {
  border: 1px solid var(--sh-border);
  padding: 6px 9px;
  text-align: left;
}

.sh-md th {
  background: var(--sh-surface-2);
  font-weight: 600;
}

.sh-md-directive {
  margin: 10px 0;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--sh-border);
  background: var(--sh-surface-2);
}

.sh-md-directive-title {
  font-size: 11.5px;
  font-weight: 650;
  color: var(--sh-accent);
  margin-bottom: 6px;
}

.sh-album-photo-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: 8px;
}

.sh-album-photo-tile {
  position: relative;
  aspect-ratio: 4 / 3;
  border-radius: 9px;
  overflow: hidden;
  border: 1px solid var(--sh-border);
  background: var(--sh-surface-2);
  cursor: zoom-in;
}

.sh-album-photo-tile img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.sh-album-photo-cap {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 3px 6px;
  font-size: 10.5px;
  color: #ffffff;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.72));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sh-iframe-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--sh-border);
}

.sh-iframe {
  width: 100%;
  height: calc(100vh - 230px);
  min-height: 460px;
  border: none;
  background: #ffffff;
  display: block;
}

.sh-modal.wide {
  width: min(1240px, 96vw);
}

.sh-editor-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 14px;
  align-items: stretch;
}

@media (max-width: 900px) {
  .sh-editor-split {
    grid-template-columns: 1fr;
  }
}

.sh-editor-preview-box {
  border: 1px solid var(--sh-border);
  border-radius: 10px;
  background: var(--sh-surface);
  padding: 14px 16px;
  min-height: 300px;
  max-height: 460px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sh-lightbox-backdrop {
  position: fixed;
  inset: 0;
  z-index: 10050;
  background: rgba(8, 12, 20, 0.84);
  backdrop-filter: blur(5px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px;
  gap: 12px;
}

.sh-lightbox-img {
  max-width: 92vw;
  max-height: 82vh;
  border-radius: 10px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.55);
  object-fit: contain;
}

.sh-lightbox-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  color: #f1f5f9;
  font-size: 13px;
}

.sh-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.sh-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.sh-title-mark {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--sh-accent-grad);
  box-shadow: 0 0 0 3px var(--sh-accent-soft);
}

.sh-title {
  margin: 0;
  font-size: 20px;
  font-weight: 650;
  letter-spacing: -0.01em;
}

.sh-subtitle {
  margin-top: 4px;
  font-size: 12.5px;
  color: var(--sh-text-2);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.sh-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.sh-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 10px;
  border: 1px solid var(--sh-border);
  background: var(--sh-surface);
  color: var(--sh-text);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.sh-btn:hover:not(:disabled) {
  border-color: var(--sh-accent);
  background: var(--sh-accent-soft);
}

.sh-btn.primary {
  background: var(--sh-accent);
  border-color: var(--sh-accent);
  color: #ffffff;
}

.sh-btn.primary:hover:not(:disabled) {
  filter: brightness(1.06);
}

.sh-btn.sm {
  padding: 4px 9px;
  font-size: 11.5px;
  border-radius: 8px;
}

.sh-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.sh-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

@media (max-width: 980px) {
  .sh-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 560px) {
  .sh-kpi-grid { grid-template-columns: 1fr; }
}

.sh-kpi-card {
  border: 1px solid var(--sh-border);
  border-radius: var(--sh-radius);
  background: var(--sh-surface);
  padding: 15px 17px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.sh-kpi-label {
  font-size: 12px;
  color: var(--sh-text-2);
}

.sh-kpi-val {
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.15;
}

.sh-kpi-sub {
  font-size: 11.5px;
  color: var(--sh-muted);
}

.sh-tabs {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  border-bottom: 1px solid var(--sh-border);
  padding-bottom: 10px;
}

.sh-tab-group {
  display: inline-flex;
  flex-wrap: wrap;
  padding: 3px;
  border-radius: 10px;
  background: var(--sh-surface);
  border: 1px solid var(--sh-border);
  gap: 3px;
}

.sh-tab {
  border: none;
  background: transparent;
  color: var(--sh-text-2);
  font-size: 12.5px;
  font-weight: 500;
  padding: 6px 12px;
  border-radius: 7px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: all 0.14s ease;
}

.sh-tab:hover {
  color: var(--sh-text);
  background: var(--sh-surface-2);
}

.sh-tab.active {
  background: var(--sh-accent);
  color: #ffffff;
}

.sh-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 550;
  border: 1px solid transparent;
  white-space: nowrap;
}

.sh-badge.neutral { background: var(--sh-surface-2); color: var(--sh-text-2); border-color: var(--sh-border); }
.sh-badge.accent { background: var(--sh-accent-soft); color: var(--sh-accent); }
.sh-badge.ok { background: var(--sh-ok-soft); color: var(--sh-ok); }
.sh-badge.warn { background: var(--sh-warn-soft); color: var(--sh-warn); }
.sh-badge.err { background: var(--sh-err-soft); color: var(--sh-err); }
.sh-badge.info { background: var(--sh-accent-soft); color: var(--sh-accent); }
.sh-badge.purple { background: var(--sh-purple-soft); color: var(--sh-purple); }

.sh-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.sh-input, .sh-select, .sh-textarea {
  padding: 7px 11px;
  border-radius: 9px;
  border: 1px solid var(--sh-border);
  background: var(--sh-surface);
  color: var(--sh-text);
  font-size: 12.5px;
  font-family: inherit;
  outline: none;
  box-sizing: border-box;
}

.sh-input:focus, .sh-select:focus, .sh-textarea:focus {
  border-color: var(--sh-accent);
}

.sh-search {
  min-width: 210px;
  flex: 1;
}

.sh-textarea {
  width: 100%;
  min-height: 90px;
  resize: vertical;
  line-height: 1.55;
}

.sh-textarea.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12.5px;
  min-height: 300px;
}

.sh-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.sh-post-card {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr) auto;
  gap: 14px;
  align-items: center;
  padding: 12px 14px;
  border: 1px solid var(--sh-border);
  border-radius: var(--sh-radius);
  background: var(--sh-surface);
  transition: border-color 0.14s ease;
}

.sh-post-card:hover {
  border-color: rgba(147, 186, 241, 0.55);
}

@media (max-width: 780px) {
  .sh-post-card {
    grid-template-columns: 1fr;
    align-items: flex-start;
  }
}

.sh-cover {
  width: 92px;
  height: 58px;
  border-radius: 9px;
  border: 1px solid var(--sh-border);
  background: var(--sh-surface-2);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--sh-muted);
  font-size: 11px;
}

.sh-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.sh-post-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.sh-post-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.sh-post-title {
  font-size: 14.5px;
  font-weight: 600;
  color: var(--sh-text);
}

.sh-post-desc {
  font-size: 12px;
  color: var(--sh-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sh-post-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
  color: var(--sh-muted);
}

.sh-post-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.sh-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.sh-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

@media (max-width: 980px) {
  .sh-grid-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 680px) {
  .sh-grid-2, .sh-grid-3 { grid-template-columns: 1fr; }
}

.sh-card {
  border: 1px solid var(--sh-border);
  border-radius: var(--sh-radius);
  background: var(--sh-surface);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.sh-album-card {
  border: 1px solid var(--sh-border);
  border-radius: var(--sh-radius);
  background: var(--sh-surface);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.sh-album-cover {
  height: 140px;
  background: var(--sh-surface-2);
  border-bottom: 1px solid var(--sh-border);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--sh-muted);
  overflow: hidden;
}

.sh-album-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.sh-album-body {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.sh-progress-track {
  height: 6px;
  border-radius: 999px;
  background: var(--sh-surface-2);
  overflow: hidden;
}

.sh-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--sh-accent-grad);
  transition: width 0.25s ease;
}

.sh-section-title {
  margin: 4px 0 0;
  font-size: 13.5px;
  font-weight: 650;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sh-moment-thumbs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.sh-moment-thumbs img {
  width: 58px;
  height: 58px;
  object-fit: cover;
  border-radius: 7px;
  border: 1px solid var(--sh-border);
}

.sh-terminal {
  border: 1px solid var(--sh-border);
  border-radius: 10px;
  background: rgba(15, 20, 28, 0.85);
  color: #e2e8f0;
  padding: 12px 14px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11.5px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 290px;
  overflow-y: auto;
}

.sh-issue-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 10px;
  border: 1px solid var(--sh-border);
  background: var(--sh-surface);
  font-size: 12.5px;
}

.sh-banner {
  border-radius: 10px;
  padding: 10px 14px;
  font-size: 12.5px;
  border: 1px solid transparent;
}

.sh-banner.err {
  background: var(--sh-err-soft);
  border-color: rgba(239, 68, 68, 0.35);
  color: var(--sh-err);
}

.sh-banner.warn {
  background: var(--sh-warn-soft);
  border-color: rgba(245, 158, 11, 0.35);
  color: var(--sh-warn);
}

.sh-banner.ok {
  background: var(--sh-ok-soft);
  border-color: rgba(16, 185, 129, 0.35);
  color: var(--sh-ok);
}

.sh-empty {
  border: 1px dashed var(--sh-border);
  border-radius: var(--sh-radius);
  padding: 32px 20px;
  text-align: center;
  color: var(--sh-text-2);
  font-size: 13px;
}

.sh-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(10, 14, 22, 0.62);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.sh-modal {
  width: min(880px, 100%);
  max-height: 90vh;
  overflow-y: auto;
  border-radius: 16px;
  border: 1px solid var(--sh-border);
  background: var(--sh-surface-solid);
  color: var(--sh-text);
  box-shadow: 0 22px 60px rgba(0, 0, 0, 0.45);
  display: flex;
  flex-direction: column;
}

.sh-modal-head {
  padding: 15px 18px;
  border-bottom: 1px solid var(--sh-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.sh-modal-body {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.sh-modal-foot {
  padding: 12px 18px;
  border-top: 1px solid var(--sh-border);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.sh-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.sh-field label {
  font-size: 11.5px;
  color: var(--sh-text-2);
  font-weight: 500;
}

.sh-check-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  font-size: 12.5px;
}

.sh-check-row label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.sh-spin {
  animation: sh-spin 0.9s linear infinite;
}

@keyframes sh-spin {
  to { transform: rotate(360deg); }
}

.sh-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11.5px;
  background: var(--sh-surface-2);
  padding: 1px 5px;
  border-radius: 5px;
}
`

    function ensureStyles() {
      if (typeof document === 'undefined') return () => {}
      let el = document.getElementById(STYLE_ID)
      if (!el) {
        el = document.createElement('style')
        el.id = STYLE_ID
        el.textContent = CSS_TEXT
        document.head.appendChild(el)
      }
      return () => {
        const node = document.getElementById(STYLE_ID)
        if (node) node.remove()
      }
    }

    function mediaUrl(query) {
      return query ? `${API_BASE}/media?${query}` : ''
    }

    function normalizePosixPath(parts) {
      const stack = []
      for (const part of parts) {
        for (const seg of String(part || '').split('/')) {
          if (!seg || seg === '.') continue
          if (seg === '..') {
            if (stack.length === 0) return null
            stack.pop()
          } else {
            stack.push(seg)
          }
        }
      }
      return stack.join('/')
    }

    function resolvePreviewImageUrl(rawSrc, ctx) {
      const src = String(rawSrc || '').trim()
      if (!src) return ''
      if (/^(https?:|data:|\/\/)/i.test(src)) return src
      if (src.startsWith('/')) {
        return `${API_BASE}/media?scope=public&path=${encodeURIComponent(src.replace(/^\/+/, ''))}`
      }
      if (ctx && ctx.type === 'post') {
        const joined = normalizePosixPath([ctx.postDir || '', src])
        if (joined) {
          return `${API_BASE}/media?scope=post&path=${encodeURIComponent(joined)}`
        }
      }
      return ''
    }

    function cleanAltCaption(alt) {
      return String(alt || '')
        .replace(/\s+w-\d+%?\b/gi, '')
        .trim()
    }

    function renderInlineNodes(text, imageContext, onZoom, keyPrefix) {
      const str = String(text || '')
      const tokenRe =
        /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|\[([^\]]+)\]\(([^)\s]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|~~([^~]+)~~|\*([^*]+)\*/g
      const nodes = []
      let lastIndex = 0
      let idx = 0
      let match
      while ((match = tokenRe.exec(str)) !== null) {
        if (match.index > lastIndex) {
          nodes.push(str.slice(lastIndex, match.index))
        }
        const key = `${keyPrefix}-${idx++}`
        if (match[2] !== undefined) {
          const alt = cleanAltCaption(match[1])
          const resolved = resolvePreviewImageUrl(match[2], imageContext)
          if (resolved) {
            nodes.push(
              h('img', {
                key,
                src: resolved,
                alt: alt || match[2],
                loading: 'lazy',
                onClick: (e) => {
                  e.stopPropagation()
                  if (onZoom) onZoom({ src: resolved, caption: alt || match[2] })
                },
              }),
            )
          } else {
            nodes.push(h('span', { key, className: 'sh-badge warn' }, `图片: ${match[2]}`))
          }
        } else if (match[4] !== undefined) {
          const href = match[4]
          const safeHref = /^(https?:|\/|#)/i.test(href) ? href : '#'
          nodes.push(
            h(
              'a',
              {
                key,
                href: safeHref,
                target: /^https?:/i.test(safeHref) ? '_blank' : undefined,
                rel: /^https?:/i.test(safeHref) ? 'noopener noreferrer' : undefined,
              },
              match[3],
            ),
          )
        } else if (match[5] !== undefined) {
          nodes.push(h('code', { key }, match[5]))
        } else if (match[6] !== undefined) {
          nodes.push(h('strong', { key }, match[6]))
        } else if (match[7] !== undefined) {
          nodes.push(h('del', { key }, match[7]))
        } else if (match[8] !== undefined) {
          nodes.push(h('em', { key }, match[8]))
        }
        lastIndex = tokenRe.lastIndex
      }
      if (lastIndex < str.length) {
        nodes.push(str.slice(lastIndex))
      }
      return nodes.length > 0 ? nodes : [str]
    }

    function MarkdownPreview(props) {
      const { markdown, imageContext, onZoom } = props
      const blocks = useMemo(() => {
        const lines = String(markdown || '')
          .replace(/\r\n/g, '\n')
          .split('\n')
        const out = []
        let i = 0
        let k = 0

        while (i < lines.length) {
          const line = lines[i]
          const trimmed = line.trim()

          if (!trimmed) {
            i += 1
            continue
          }

          // Fenced code block
          if (trimmed.startsWith('```')) {
            const lang = trimmed.slice(3).trim()
            const codeLines = []
            i += 1
            while (i < lines.length && !lines[i].trim().startsWith('```')) {
              codeLines.push(lines[i])
              i += 1
            }
            if (i < lines.length) i += 1
            out.push(
              h(
                'pre',
                { key: `code-${k++}`, title: lang || undefined },
                h('code', null, codeLines.join('\n')),
              ),
            )
            continue
          }

          // Shirone ::: directive / tabs block
          if (/^:::\s*[a-zA-Z0-9_-]+/.test(trimmed)) {
            const header = trimmed.replace(/^:::\s*/, '')
            const dirLines = []
            i += 1
            while (i < lines.length && lines[i].trim() !== ':::') {
              dirLines.push(lines[i])
              i += 1
            }
            if (i < lines.length) i += 1
            out.push(
              h(
                'div',
                { key: `dir-${k++}`, className: 'sh-md-directive' },
                h('div', { className: 'sh-md-directive-title' }, `:::${header}`),
                dirLines.map((dl, di) => {
                  const dt = dl.trim()
                  if (!dt) return null
                  if (dt.startsWith('@tab ')) {
                    return h(
                      'div',
                      { key: di, style: { fontWeight: 600, marginTop: di > 0 ? '8px' : 0, color: 'var(--sh-text)' } },
                      `▸ ${dt.slice(5)}`,
                    )
                  }
                  return h(
                    'p',
                    { key: di, style: { margin: '3px 0' } },
                    renderInlineNodes(dt, imageContext, onZoom, `dir-${k}-${di}`),
                  )
                }),
              ),
            )
            continue
          }

          // Horizontal rule
          if (/^([-*_])\1{2,}$/.test(trimmed)) {
            out.push(h('hr', { key: `hr-${k++}` }))
            i += 1
            continue
          }

          // Heading
          const hMatch = trimmed.match(/^(#{1,6})\s+(.*)$/)
          if (hMatch) {
            const level = Math.min(4, hMatch[1].length)
            out.push(
              h(
                `h${level}`,
                { key: `h-${k++}` },
                renderInlineNodes(hMatch[2], imageContext, onZoom, `h-${k}`),
              ),
            )
            i += 1
            continue
          }

          // Blockquote
          if (trimmed.startsWith('>')) {
            const qLines = []
            while (i < lines.length && lines[i].trim().startsWith('>')) {
              qLines.push(lines[i].trim().replace(/^>\s?/, ''))
              i += 1
            }
            out.push(
              h(
                'blockquote',
                { key: `q-${k++}` },
                qLines.map((ql, qi) =>
                  h(
                    'div',
                    { key: qi },
                    ql ? renderInlineNodes(ql, imageContext, onZoom, `q-${k}-${qi}`) : '\u00A0',
                  ),
                ),
              ),
            )
            continue
          }

          // Pipe table
          if (
            trimmed.includes('|') &&
            i + 1 < lines.length &&
            /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(lines[i + 1].trim())
          ) {
            const parseRow = (rowStr) =>
              rowStr
                .trim()
                .replace(/^\||\|$/g, '')
                .split('|')
                .map((c) => c.trim())
            const headers = parseRow(line)
            i += 2
            const rows = []
            while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
              rows.push(parseRow(lines[i]))
              i += 1
            }
            out.push(
              h(
                'table',
                { key: `tbl-${k++}` },
                h(
                  'thead',
                  null,
                  h(
                    'tr',
                    null,
                    headers.map((cell, ci) =>
                      h('th', { key: ci }, renderInlineNodes(cell, imageContext, onZoom, `th-${k}-${ci}`)),
                    ),
                  ),
                ),
                h(
                  'tbody',
                  null,
                  rows.map((r, ri) =>
                    h(
                      'tr',
                      { key: ri },
                      r.map((cell, ci) =>
                        h('td', { key: ci }, renderInlineNodes(cell, imageContext, onZoom, `td-${k}-${ri}-${ci}`)),
                      ),
                    ),
                  ),
                ),
              ),
            )
            continue
          }

          // Unordered list
          if (/^[-*+]\s+/.test(trimmed)) {
            const items = []
            while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
              items.push(lines[i].trim().replace(/^[-*+]\s+/, ''))
              i += 1
            }
            out.push(
              h(
                'ul',
                { key: `ul-${k++}` },
                items.map((it, ii) =>
                  h('li', { key: ii }, renderInlineNodes(it, imageContext, onZoom, `ul-${k}-${ii}`)),
                ),
              ),
            )
            continue
          }

          // Ordered list
          if (/^\d+\.\s+/.test(trimmed)) {
            const items = []
            while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
              items.push(lines[i].trim().replace(/^\d+\.\s+/, ''))
              i += 1
            }
            out.push(
              h(
                'ol',
                { key: `ol-${k++}` },
                items.map((it, ii) =>
                  h('li', { key: ii }, renderInlineNodes(it, imageContext, onZoom, `ol-${k}-${ii}`)),
                ),
              ),
            )
            continue
          }

          // Normal paragraph
          const pLines = []
          while (
            i < lines.length &&
            lines[i].trim() !== '' &&
            !/^(#{1,6}\s|```|:::|>|[-*+]\s|\d+\.\s|([-*_])\2{2,}$)/.test(lines[i].trim())
          ) {
            pLines.push(lines[i])
            i += 1
          }
          const pText = pLines.join(' ')
          out.push(
            h(
              'p',
              { key: `p-${k++}` },
              renderInlineNodes(pText, imageContext, onZoom, `p-${k}`),
            ),
          )
        }

        return out
      }, [markdown, imageContext, onZoom])

      if (!markdown || !String(markdown).trim()) {
        return h('div', { style: { fontSize: '12.5px', color: 'var(--sh-muted)' } }, '（正文为空）')
      }
      return h('div', { className: 'sh-md' }, blocks)
    }

    function ImageLightbox(props) {
      const { item, onClose } = props
      useEffect(() => {
        if (!item) return
        const onKey = (e) => {
          if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [item, onClose])

      if (!item) return null
      return h(
        'div',
        {
          className: 'sh-lightbox-backdrop',
          onMouseDown: (e) => {
            if (e.target === e.currentTarget) onClose()
          },
        },
        h('img', { className: 'sh-lightbox-img', src: item.src, alt: item.caption || '' }),
        h(
          'div',
          { className: 'sh-lightbox-bar' },
          item.caption && h('span', null, item.caption),
          h(
            'button',
            { type: 'button', className: 'sh-btn sm', onClick: onClose },
            '关闭 (Esc)',
          ),
        ),
      )
    }

    function RightPreviewPane(props) {
      const {
        target,
        mode,
        onModeChange,
        siteBaseUrl,
        onlineSiteUrl,
        onSiteBaseUrlChange,
        refreshTick,
        onEdit,
        onClose,
        onZoom,
      } = props

      const [loading, setLoading] = useState(false)
      const [error, setError] = useState('')
      const [entryData, setEntryData] = useState(null)
      const [albumData, setAlbumData] = useState(null)
      const [iframePath, setIframePath] = useState('/')
      const [iframeLoaded, setIframeLoaded] = useState(false)
      const [iframeKey, setIframeKey] = useState(0)

      useEffect(() => {
        if (mode !== 'content' || !target) return
        let cancelled = false
        setLoading(true)
        setError('')
        if (target.type === 'album') {
          setEntryData(null)
          apiJson(`${API_BASE}/album?id=${encodeURIComponent(target.id)}`)
            .then((data) => {
              if (!cancelled) setAlbumData(data)
            })
            .catch((err) => {
              if (!cancelled) setError(err.message || String(err))
            })
            .finally(() => {
              if (!cancelled) setLoading(false)
            })
        } else {
          setAlbumData(null)
          apiJson(`${API_BASE}/entry?type=${encodeURIComponent(target.type)}&id=${encodeURIComponent(target.id)}`)
            .then((data) => {
              if (!cancelled) setEntryData(data)
            })
            .catch((err) => {
              if (!cancelled) setError(err.message || String(err))
            })
            .finally(() => {
              if (!cancelled) setLoading(false)
            })
        }
        return () => {
          cancelled = true
        }
      }, [target, mode, refreshTick])

      const suggestedSitePath = useMemo(() => {
        if (!target) return '/'
        if (target.type === 'post') return `/posts/${String(target.id).toLowerCase()}/`
        if (target.type === 'moment') return '/moments/'
        if (target.type === 'series') return `/series/${encodeURIComponent(target.id)}/`
        if (target.type === 'album') return `/albums/${encodeURIComponent(target.id)}/`
        if (target.type === 'spec') return `/${encodeURIComponent(target.id)}/`
        return '/'
      }, [target])

      const fullIframeUrl = useMemo(() => {
        const base = String(siteBaseUrl || 'http://localhost:4321').replace(/\/+$/, '')
        const p = iframePath.startsWith('/') ? iframePath : `/${iframePath}`
        return `${base}${p}`
      }, [siteBaseUrl, iframePath])

      const imageContext = useMemo(() => {
        if (!entryData) return null
        return { type: entryData.type, postDir: entryData.postDir || '' }
      }, [entryData])

      const fm = entryData?.frontmatter || {}
      const coverUrl = entryData?.coverMediaQuery
        ? mediaUrl(entryData.coverMediaQuery)
        : fm.image
          ? resolvePreviewImageUrl(fm.image, imageContext)
          : ''

      return h(
        'aside',
        { className: 'sh-preview-pane' },
        h(
          'div',
          { className: 'sh-preview-head' },
          h(
            'div',
            { className: 'sh-tab-group' },
            h(
              'button',
              {
                type: 'button',
                className: `sh-tab${mode === 'content' ? ' active' : ''}`,
                style: { padding: '4px 10px', fontSize: '12px' },
                onClick: () => onModeChange('content'),
              },
              '内容预览',
            ),
            h(
              'button',
              {
                type: 'button',
                className: `sh-tab${mode === 'site' ? ' active' : ''}`,
                style: { padding: '4px 10px', fontSize: '12px' },
                onClick: () => {
                  onModeChange('site')
                  setIframePath(suggestedSitePath)
                },
              },
              '站点预览',
            ),
          ),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
            mode === 'content' &&
              target &&
              target.type !== 'album' &&
              h(
                'button',
                {
                  type: 'button',
                  className: 'sh-btn sm primary',
                  onClick: () => onEdit(target),
                },
                '编辑',
              ),
            h(
              'button',
              { type: 'button', className: 'sh-btn sm', onClick: onClose },
              '收起',
            ),
          ),
        ),

        mode === 'site'
          ? h(
              React.Fragment,
              null,
              h(
                'div',
                { className: 'sh-iframe-bar' },
                h('input', {
                  className: 'sh-input',
                  style: { width: '190px', padding: '5px 8px', fontSize: '12px' },
                  value: siteBaseUrl,
                  placeholder: 'http://localhost:4321',
                  onChange: (e) => onSiteBaseUrlChange(e.target.value),
                }),
                h('input', {
                  className: 'sh-input',
                  style: { flex: 1, minWidth: '90px', padding: '5px 8px', fontSize: '12px' },
                  value: iframePath,
                  placeholder: '/',
                  onChange: (e) => setIframePath(e.target.value),
                }),
                onlineSiteUrl &&
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'sh-btn sm',
                      onClick: () => {
                        onSiteBaseUrlChange(onlineSiteUrl)
                      },
                    },
                    '线上站',
                  ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'sh-btn sm',
                    onClick: () => {
                      onSiteBaseUrlChange('http://localhost:4321')
                    },
                  },
                  '本地4321',
                ),
                target &&
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'sh-btn sm',
                      onClick: () => {
                        setIframePath(suggestedSitePath)
                        if (iframeLoaded) setIframeKey((v) => v + 1)
                      },
                    },
                    '定位当前',
                  ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'sh-btn sm primary',
                    onClick: () => {
                      setIframeLoaded(true)
                      setIframeKey((v) => v + 1)
                    },
                  },
                  iframeLoaded ? '刷新' : '加载预览',
                ),
                iframeLoaded &&
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'sh-btn sm',
                      onClick: () => setIframeLoaded(false),
                    },
                    '卸载',
                  ),
                h(
                  'a',
                  {
                    className: 'sh-btn sm',
                    href: fullIframeUrl,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                    style: { textDecoration: 'none' },
                  },
                  '新窗口',
                ),
              ),
              iframeLoaded
                ? h('iframe', {
                    key: `${fullIframeUrl}-${iframeKey}`,
                    className: 'sh-iframe',
                    src: fullIframeUrl,
                    title: 'Shirone 站点预览',
                  })
                : h(
                    'div',
                    { className: 'sh-preview-body' },
                    h(
                      'div',
                      { className: 'sh-empty' },
                      h('div', { style: { fontWeight: 600, marginBottom: '6px' } }, '站点预览默认不自动加载（按需触发）'),
                      h(
                        'div',
                        { style: { fontSize: '12px', color: 'var(--sh-muted)', marginBottom: '12px' } },
                        `目标地址：${fullIframeUrl}（不会在后台启动 Astro 服务）`,
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'sh-btn sm primary',
                          onClick: () => {
                            setIframeLoaded(true)
                            setIframeKey((v) => v + 1)
                          },
                        },
                        '立即加载此地址',
                      ),
                    ),
                  ),
              h(
                'div',
                { style: { padding: '8px 12px', fontSize: '11.5px', color: 'var(--sh-muted)', borderTop: '1px solid var(--sh-border)' } },
                '纯按需嵌入：本地地址需手动运行 ',
                h('span', { className: 'sh-code' }, 'pnpm dev'),
                ' 或 ',
                h('span', { className: 'sh-code' }, 'pnpm preview'),
                '，也可切到「线上站」查看已发布站点。',
              ),
            )
          : h(
              'div',
              { className: 'sh-preview-body' },
              !target &&
                h('div', { className: 'sh-empty' }, '点击左侧任意文章、随笔、系列、页面或相册，即可在右侧实时预览。'),
              error && h('div', { className: 'sh-banner err' }, error),
              loading && h('div', { className: 'sh-empty' }, '正在加载预览…'),

              !loading &&
                !error &&
                target &&
                target.type === 'album' &&
                albumData &&
                h(
                  React.Fragment,
                  null,
                  albumData.coverMediaQuery &&
                    h('img', {
                      className: 'sh-preview-cover',
                      src: mediaUrl(albumData.coverMediaQuery),
                      alt: albumData.title,
                      onClick: () =>
                        onZoom({ src: mediaUrl(albumData.coverMediaQuery), caption: `${albumData.title}（封面）` }),
                    }),
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' } },
                    h('strong', { style: { fontSize: '16px' } }, albumData.title),
                    h('span', { className: 'sh-badge accent' }, `${albumData.photoCount} 张照片`),
                  ),
                  albumData.description &&
                    h('div', { style: { fontSize: '12.5px', color: 'var(--sh-text-2)' } }, albumData.description),
                  h(
                    'div',
                    { className: 'sh-post-meta' },
                    h('span', { className: 'sh-code' }, `public/images/albums/${albumData.id}`),
                    albumData.date && h('span', null, albumData.date),
                    (albumData.tags || []).map((t) => h('span', { key: t, className: 'sh-badge neutral' }, `#${t}`)),
                  ),
                  albumData.photos.length === 0
                    ? h('div', { className: 'sh-empty' }, '该相册下暂无照片。')
                    : h(
                        'div',
                        { className: 'sh-album-photo-grid' },
                        albumData.photos.map((photo) => {
                          const thumbSrc = mediaUrl(photo.thumbMediaQuery || photo.mediaQuery)
                          const fullSrc = mediaUrl(photo.mediaQuery)
                          return h(
                            'div',
                            {
                              key: photo.name,
                              className: 'sh-album-photo-tile',
                              onClick: () => onZoom({ src: fullSrc, caption: `${photo.title} (${photo.name})` }),
                            },
                            h('img', { src: thumbSrc, alt: photo.alt, loading: 'lazy' }),
                            h('div', { className: 'sh-album-photo-cap' }, photo.title),
                          )
                        }),
                      ),
                ),

              !loading &&
                !error &&
                target &&
                target.type !== 'album' &&
                entryData &&
                h(
                  React.Fragment,
                  null,
                  coverUrl &&
                    h('img', {
                      className: 'sh-preview-cover',
                      src: coverUrl,
                      alt: String(fm.title || entryData.id),
                      onClick: () => onZoom({ src: coverUrl, caption: String(fm.title || entryData.id) }),
                    }),
                  h(
                    'div',
                    { style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
                    h('div', { style: { fontSize: '17px', fontWeight: 680, lineHeight: 1.35 } }, String(fm.title || entryData.id)),
                    h(
                      'div',
                      { className: 'sh-post-meta' },
                      h('span', { className: 'sh-code' }, entryData.relPath),
                      fm.published && h('span', null, String(fm.published)),
                      fm.category && h('span', { className: 'sh-badge accent' }, String(fm.category)),
                      fm.series && h('span', { className: 'sh-badge purple' }, `系列: ${fm.series}`),
                      fm.location && h('span', { className: 'sh-badge neutral' }, String(fm.location)),
                      fm.draft && h('span', { className: 'sh-badge warn' }, '草稿'),
                      fm.pinned && h('span', { className: 'sh-badge purple' }, '置顶'),
                    ),
                    Array.isArray(fm.tags) &&
                      fm.tags.length > 0 &&
                      h(
                        'div',
                        { style: { display: 'flex', flexWrap: 'wrap', gap: '5px' } },
                        fm.tags.map((t) => h('span', { key: t, className: 'sh-badge neutral' }, `#${t}`)),
                      ),
                    fm.description &&
                      h('div', { style: { fontSize: '12.5px', color: 'var(--sh-text-2)' } }, String(fm.description)),
                  ),
                  entryData.type === 'moment' &&
                    Array.isArray(fm.images) &&
                    fm.images.length > 0 &&
                    h(
                      'div',
                      { className: 'sh-album-photo-grid' },
                      fm.images.map((img, idx) => {
                        const rawSrc = typeof img === 'string' ? img : img?.src
                        const alt = typeof img === 'string' ? '' : img?.alt || ''
                        const resolved = resolvePreviewImageUrl(rawSrc, imageContext)
                        if (!resolved) {
                          return h('span', { key: idx, className: 'sh-badge warn' }, `缺图: ${rawSrc}`)
                        }
                        return h(
                          'div',
                          {
                            key: idx,
                            className: 'sh-album-photo-tile',
                            onClick: () => onZoom({ src: resolved, caption: alt || rawSrc }),
                          },
                          h('img', { src: resolved, alt, loading: 'lazy' }),
                          alt && h('div', { className: 'sh-album-photo-cap' }, alt),
                        )
                      }),
                    ),
                  h('hr', { style: { border: 'none', borderTop: '1px solid var(--sh-border)', margin: '2px 0' } }),
                  h(MarkdownPreview, {
                    markdown: entryData.body,
                    imageContext,
                    onZoom,
                  }),
                ),
            ),
      )
    }

    function formatDuration(ms) {
      if (!Number.isFinite(ms)) return '-'
      if (ms < 1000) return `${ms}ms`
      return `${(ms / 1000).toFixed(1)}s`
    }

    function svgIcon(size, children, extraClass) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.9,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          className: extraClass || undefined,
        },
        children,
      )
    }

    function ShironeSidebarIcon(props) {
      const size = (props && props.size) || 16
      return svgIcon(size, [
        h('path', { key: '1', d: 'M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20' }),
        h('path', { key: '2', d: 'm12 7 1.1 2.2L15.5 10l-2.4.8L12 13l-1.1-2.2L8.5 10l2.4-.8z' }),
      ])
    }

    async function apiJson(url, options) {
      const res = await fetch(url, options)
      const json = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))
      if (!res.ok || !json.ok) {
        throw new Error(json.error || `请求失败（HTTP ${res.status}）`)
      }
      return json.data
    }

    /* ---------------- 弹窗编辑器（新建文章 / 新建随笔 / 编辑条目） ---------------- */

    function EntryEditorModal(props) {
      const { mode, target, snapshot, onClose, onSaved, onZoom } = props
      const [loading, setLoading] = useState(mode === 'edit')
      const [saving, setSaving] = useState(false)
      const [error, setError] = useState('')
      const [relPath, setRelPath] = useState('')
      const [postDir, setPostDir] = useState('')
      const [showSplitPreview, setShowSplitPreview] = useState(false)

      // 通用与文章字段
      const [title, setTitle] = useState('')
      const [slug, setSlug] = useState('')
      const [bundle, setBundle] = useState(true)
      const [description, setDescription] = useState('')
      const [category, setCategory] = useState('')
      const [series, setSeries] = useState('')
      const [seriesOrder, setSeriesOrder] = useState('')
      const [tagsText, setTagsText] = useState('')
      const [image, setImage] = useState('')
      const [draft, setDraft] = useState(mode === 'create-post')
      const [pinned, setPinned] = useState(false)
      const [comment, setComment] = useState(true)
      const [touchUpdated, setTouchUpdated] = useState(true)

      // 随笔字段
      const [location, setLocation] = useState('')
      const [mood, setMood] = useState('')
      const [imagesText, setImagesText] = useState('')

      // 系列字段
      const [seriesStatus, setSeriesStatus] = useState('ongoing')
      const [defaultCategory, setDefaultCategory] = useState('')

      const [body, setBody] = useState('')

      const entryType = mode === 'edit' ? target?.type || 'post' : mode === 'create-moment' ? 'moment' : 'post'

      useEffect(() => {
        if (mode !== 'edit' || !target) return
        let cancelled = false
        setLoading(true)
        setError('')
        apiJson(`${API_BASE}/entry?type=${encodeURIComponent(target.type)}&id=${encodeURIComponent(target.id)}`)
          .then((entry) => {
            if (cancelled) return
            const fm = entry.frontmatter || {}
            setRelPath(entry.relPath)
            setPostDir(entry.postDir || '')
            setTitle(String(fm.title || ''))
            setSlug(String(target.id || ''))
            setDescription(String(fm.description || ''))
            setCategory(String(fm.category || ''))
            setSeries(String(fm.series || ''))
            setSeriesOrder(fm.seriesOrder != null && fm.seriesOrder !== '' ? String(fm.seriesOrder) : '')
            setTagsText(Array.isArray(fm.tags) ? fm.tags.join(', ') : String(fm.tags || ''))
            setImage(String(fm.image || ''))
            setDraft(Boolean(fm.draft))
            setPinned(Boolean(fm.pinned))
            setComment(fm.comment === false ? false : true)
            setLocation(String(fm.location || ''))
            setMood(String(fm.mood || ''))
            if (Array.isArray(fm.images)) {
              setImagesText(
                fm.images
                  .map((it) => (typeof it === 'string' ? it : `${it.src || ''}${it.alt ? ` | ${it.alt}` : ''}`))
                  .filter(Boolean)
                  .join('\n'),
              )
            } else {
              setImagesText('')
            }
            setSeriesStatus(fm.status === 'completed' ? 'completed' : 'ongoing')
            setDefaultCategory(String(fm.defaultCategory || ''))
            setBody(String(entry.body || ''))
          })
          .catch((err) => {
            if (!cancelled) setError(err.message || String(err))
          })
          .finally(() => {
            if (!cancelled) setLoading(false)
          })
        return () => {
          cancelled = true
        }
      }, [mode, target])

      const parseTags = () =>
        tagsText
          .split(/[,，\n]/)
          .map((s) => s.trim())
          .filter(Boolean)

      const parseImages = () =>
        imagesText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const parts = line.split('|')
            return {
              src: (parts[0] || '').trim(),
              alt: (parts.slice(1).join('|') || '').trim(),
            }
          })
          .filter((item) => item.src)

      const handleSubmit = useCallback(async () => {
        setSaving(true)
        setError('')
        try {
          if (mode === 'create-post') {
            if (!title.trim()) throw new Error('请输入文章标题')
            const data = await apiJson(`${API_BASE}/posts`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                title: title.trim(),
                slug: slug.trim() || undefined,
                bundle,
                createImagesDir: bundle,
                description: description.trim(),
                category: category.trim(),
                series: series.trim(),
                seriesOrder: seriesOrder.trim() ? Number(seriesOrder) : undefined,
                tags: parseTags(),
                image: image.trim(),
                draft,
                pinned,
                comment,
                body,
              }),
            })
            onSaved(data.overview, `已创建文章：${data.created.relPath}`)
            onClose()
            return
          }

          if (mode === 'create-moment') {
            if (!body.trim()) throw new Error('请输入随笔正文')
            const data = await apiJson(`${API_BASE}/moments`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                slug: slug.trim() || undefined,
                location: location.trim(),
                mood: mood.trim(),
                tags: parseTags(),
                images: parseImages(),
                draft,
                pinned,
                body,
              }),
            })
            onSaved(data.overview, `已创建随笔：${data.created.relPath}`)
            onClose()
            return
          }

          const frontmatter = {}
          if (entryType === 'post') {
            frontmatter.title = title.trim()
            frontmatter.description = description.trim()
            frontmatter.category = category.trim()
            frontmatter.series = series.trim()
            if (seriesOrder.trim() && Number.isInteger(Number(seriesOrder))) {
              frontmatter.seriesOrder = Number(seriesOrder)
            } else {
              frontmatter.seriesOrder = null
            }
            frontmatter.tags = parseTags()
            frontmatter.image = image.trim()
            frontmatter.draft = draft
            frontmatter.pinned = pinned
            frontmatter.comment = comment
          } else if (entryType === 'moment') {
            frontmatter.location = location.trim()
            frontmatter.mood = mood.trim()
            frontmatter.tags = parseTags()
            frontmatter.images = parseImages()
            frontmatter.draft = draft
            frontmatter.pinned = pinned
          } else if (entryType === 'series') {
            frontmatter.title = title.trim()
            frontmatter.status = seriesStatus
            frontmatter.defaultCategory = defaultCategory.trim()
          }

          const data = await apiJson(`${API_BASE}/entry/update`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: entryType,
              id: target.id,
              frontmatter,
              body,
              touchUpdated: entryType === 'post' && touchUpdated,
            }),
          })
          onSaved(data.overview, `已保存：${data.updated.relPath}`)
          onClose()
        } catch (err) {
          setError(err.message || String(err))
        } finally {
          setSaving(false)
        }
      }, [
        mode,
        entryType,
        target,
        title,
        slug,
        bundle,
        description,
        category,
        series,
        seriesOrder,
        tagsText,
        image,
        draft,
        pinned,
        comment,
        touchUpdated,
        location,
        mood,
        imagesText,
        seriesStatus,
        defaultCategory,
        body,
        onSaved,
        onClose,
      ])

      useEffect(() => {
        const onKeyDown = (e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
            e.preventDefault()
            if (!saving && !loading) handleSubmit()
          } else if (e.key === 'Escape') {
            onClose()
          }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [handleSubmit, onClose, saving, loading])

      const modalTitle =
        mode === 'create-post'
          ? '新建博客文章'
          : mode === 'create-moment'
            ? '新建随笔动态'
            : `编辑：${relPath || target?.id || ''}`

      const editorImageContext = useMemo(() => {
        if (entryType !== 'post') return { type: entryType, postDir: '' }
        if (mode === 'edit') return { type: 'post', postDir }
        return { type: 'post', postDir: bundle ? slug.trim() : '' }
      }, [entryType, mode, postDir, bundle, slug])

      const liveCoverUrl = useMemo(() => {
        if (entryType !== 'post' || !image.trim()) return ''
        return resolvePreviewImageUrl(image.trim(), editorImageContext)
      }, [entryType, image, editorImageContext])

      const liveMomentImages = useMemo(() => {
        if (entryType !== 'moment') return []
        return imagesText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const parts = line.split('|')
            const src = (parts[0] || '').trim()
            const alt = (parts.slice(1).join('|') || '').trim()
            return { src, alt, url: resolvePreviewImageUrl(src, editorImageContext) }
          })
          .filter((item) => item.src)
      }, [entryType, imagesText, editorImageContext])

      return h(
        'div',
        {
          className: 'sh-modal-backdrop',
          onMouseDown: (e) => {
            if (e.target === e.currentTarget) onClose()
          },
        },
        h(
          'div',
          { className: `sh-modal${showSplitPreview ? ' wide' : ''}` },
          h(
            'div',
            { className: 'sh-modal-head' },
            h('strong', { style: { fontSize: '14.5px' } }, modalTitle),
            h(
              'div',
              { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
              h(
                'button',
                {
                  type: 'button',
                  className: `sh-btn sm${showSplitPreview ? ' primary' : ''}`,
                  onClick: () => setShowSplitPreview((v) => !v),
                },
                showSplitPreview ? '右侧实时预览：开' : '右侧实时预览：关',
              ),
              h(
                'button',
                { type: 'button', className: 'sh-btn sm', onClick: onClose },
                '关闭',
              ),
            ),
          ),
          h(
            'div',
            { className: 'sh-modal-body' },
            error && h('div', { className: 'sh-banner err' }, error),
            loading
              ? h('div', { className: 'sh-empty' }, '正在读取文件…')
              : h(
                  React.Fragment,
                  null,
                  entryType === 'post' &&
                    h(
                      React.Fragment,
                      null,
                      h(
                        'div',
                        { className: 'sh-grid-2' },
                        h(
                          'div',
                          { className: 'sh-field' },
                          h('label', null, '文章标题 (title)'),
                          h('input', {
                            className: 'sh-input',
                            value: title,
                            placeholder: '例如：Shirone 主题折腾记录',
                            onChange: (e) => setTitle(e.target.value),
                          }),
                        ),
                        mode === 'create-post'
                          ? h(
                              'div',
                              { className: 'sh-field' },
                              h('label', null, '目录/文件名 Slug（留空自动生成）'),
                              h('input', {
                                className: 'sh-input',
                                value: slug,
                                placeholder: 'shirone-notes',
                                onChange: (e) => setSlug(e.target.value),
                              }),
                            )
                          : h(
                              'div',
                              { className: 'sh-field' },
                              h('label', null, '封面图路径 (image)'),
                              h('input', {
                                className: 'sh-input',
                                value: image,
                                placeholder: './cover.webp',
                                onChange: (e) => setImage(e.target.value),
                              }),
                            ),
                      ),
                      h(
                        'div',
                        { className: 'sh-grid-3' },
                        h(
                          'div',
                          { className: 'sh-field' },
                          h('label', null, '分类 (category)'),
                          h('input', {
                            className: 'sh-input',
                            list: 'sh-category-list',
                            value: category,
                            placeholder: '例如：Bot',
                            onChange: (e) => setCategory(e.target.value),
                          }),
                          h(
                            'datalist',
                            { id: 'sh-category-list' },
                            (snapshot?.categories || []).map((c) =>
                              h('option', { key: c.name, value: c.name }),
                            ),
                          ),
                        ),
                        h(
                          'div',
                          { className: 'sh-field' },
                          h('label', null, '所属系列 (series)'),
                          h(
                            'select',
                            {
                              className: 'sh-select',
                              value: series,
                              onChange: (e) => setSeries(e.target.value),
                            },
                            h('option', { value: '' }, '（无）'),
                            (snapshot?.series || []).map((s) =>
                              h('option', { key: s.slug, value: s.slug }, `${s.title} (${s.slug})`),
                            ),
                          ),
                        ),
                        h(
                          'div',
                          { className: 'sh-field' },
                          h('label', null, '系列序号 (seriesOrder)'),
                          h('input', {
                            className: 'sh-input',
                            value: seriesOrder,
                            placeholder: '可选整数',
                            onChange: (e) => setSeriesOrder(e.target.value),
                          }),
                        ),
                      ),
                      h(
                        'div',
                        { className: 'sh-grid-2' },
                        h(
                          'div',
                          { className: 'sh-field' },
                          h('label', null, '标签 (tags，逗号分隔)'),
                          h('input', {
                            className: 'sh-input',
                            value: tagsText,
                            placeholder: 'Astro, 教程',
                            onChange: (e) => setTagsText(e.target.value),
                          }),
                        ),
                        mode === 'create-post'
                          ? h(
                              'div',
                              { className: 'sh-field' },
                              h('label', null, '封面图路径 (image)'),
                              h('input', {
                                className: 'sh-input',
                                value: image,
                                placeholder: './cover.webp',
                                onChange: (e) => setImage(e.target.value),
                              }),
                            )
                          : h(
                              'div',
                              { className: 'sh-field' },
                              h('label', null, '摘要 (description)'),
                              h('input', {
                                className: 'sh-input',
                                value: description,
                                placeholder: 'SEO 与列表摘要',
                                onChange: (e) => setDescription(e.target.value),
                              }),
                            ),
                      ),
                      mode === 'create-post' &&
                        h(
                          'div',
                          { className: 'sh-field' },
                          h('label', null, '摘要 (description)'),
                          h('input', {
                            className: 'sh-input',
                            value: description,
                            placeholder: 'SEO 与列表摘要',
                            onChange: (e) => setDescription(e.target.value),
                          }),
                        ),
                      h(
                        'div',
                        { className: 'sh-check-row' },
                        mode === 'create-post' &&
                          h(
                            'label',
                            null,
                            h('input', {
                              type: 'checkbox',
                              checked: bundle,
                              onChange: (e) => setBundle(e.target.checked),
                            }),
                            'Page Bundle 目录（<slug>/index.md + images/）',
                          ),
                        h(
                          'label',
                          null,
                          h('input', {
                            type: 'checkbox',
                            checked: draft,
                            onChange: (e) => setDraft(e.target.checked),
                          }),
                          '草稿 (draft)',
                        ),
                        h(
                          'label',
                          null,
                          h('input', {
                            type: 'checkbox',
                            checked: pinned,
                            onChange: (e) => setPinned(e.target.checked),
                          }),
                          '置顶 (pinned)',
                        ),
                        h(
                          'label',
                          null,
                          h('input', {
                            type: 'checkbox',
                            checked: comment,
                            onChange: (e) => setComment(e.target.checked),
                          }),
                          '开启评论 (comment)',
                        ),
                        mode === 'edit' &&
                          h(
                            'label',
                            null,
                            h('input', {
                              type: 'checkbox',
                              checked: touchUpdated,
                              onChange: (e) => setTouchUpdated(e.target.checked),
                            }),
                            '自动更新 updated 时间戳',
                          ),
                      ),
                    ),

                  entryType === 'moment' &&
                    h(
                      React.Fragment,
                      null,
                      h(
                        'div',
                        { className: 'sh-grid-2' },
                        mode === 'create-moment'
                          ? h(
                              'div',
                              { className: 'sh-field' },
                              h('label', null, '文件名后缀（自动加日期前缀，可留空）'),
                              h('input', {
                                className: 'sh-input',
                                value: slug,
                                placeholder: 'coffee-note',
                                onChange: (e) => setSlug(e.target.value),
                              }),
                            )
                          : null,
                        h(
                          'div',
                          { className: 'sh-field' },
                          h('label', null, '位置 (location)'),
                          h('input', {
                            className: 'sh-input',
                            value: location,
                            placeholder: '书桌前 / 家里',
                            onChange: (e) => setLocation(e.target.value),
                          }),
                        ),
                        h(
                          'div',
                          { className: 'sh-field' },
                          h('label', null, '标签 (tags，逗号分隔)'),
                          h('input', {
                            className: 'sh-input',
                            value: tagsText,
                            placeholder: '日常, 折腾',
                            onChange: (e) => setTagsText(e.target.value),
                          }),
                        ),
                      ),
                      h(
                        'div',
                        { className: 'sh-field' },
                        h('label', null, '心情图标 (Iconify 名称)'),
                        h('input', {
                          className: 'sh-input',
                          value: mood,
                          placeholder: 'material-symbols:coffee-outline-rounded',
                          onChange: (e) => setMood(e.target.value),
                        }),
                        h(
                          'div',
                          { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' } },
                          MOOD_PRESETS.map((preset) =>
                            h(
                              'button',
                              {
                                key: preset.value,
                                type: 'button',
                                className: 'sh-btn sm',
                                onClick: () => setMood(preset.value),
                              },
                              preset.label,
                            ),
                          ),
                        ),
                      ),
                      h(
                        'div',
                        { className: 'sh-field' },
                        h('label', null, '配图列表（每行一张，格式：/images/moments/...webp | alt 描述）'),
                        h('textarea', {
                          className: 'sh-textarea',
                          style: { minHeight: '72px' },
                          value: imagesText,
                          placeholder: '/images/moments/daily/morning.webp | 清晨的壁纸',
                          onChange: (e) => setImagesText(e.target.value),
                        }),
                      ),
                      h(
                        'div',
                        { className: 'sh-check-row' },
                        h(
                          'label',
                          null,
                          h('input', {
                            type: 'checkbox',
                            checked: pinned,
                            onChange: (e) => setPinned(e.target.checked),
                          }),
                          '置顶 (pinned)',
                        ),
                        h(
                          'label',
                          null,
                          h('input', {
                            type: 'checkbox',
                            checked: draft,
                            onChange: (e) => setDraft(e.target.checked),
                          }),
                          '草稿 (draft)',
                        ),
                      ),
                    ),

                  entryType === 'series' &&
                    h(
                      'div',
                      { className: 'sh-grid-3' },
                      h(
                        'div',
                        { className: 'sh-field' },
                        h('label', null, '系列标题 (title)'),
                        h('input', {
                          className: 'sh-input',
                          value: title,
                          onChange: (e) => setTitle(e.target.value),
                        }),
                      ),
                      h(
                        'div',
                        { className: 'sh-field' },
                        h('label', null, '连载状态 (status)'),
                        h(
                          'select',
                          {
                            className: 'sh-select',
                            value: seriesStatus,
                            onChange: (e) => setSeriesStatus(e.target.value),
                          },
                          h('option', { value: 'ongoing' }, 'ongoing（连载中）'),
                          h('option', { value: 'completed' }, 'completed（已完结）'),
                        ),
                      ),
                      h(
                        'div',
                        { className: 'sh-field' },
                        h('label', null, '默认分类 (defaultCategory)'),
                        h('input', {
                          className: 'sh-input',
                          value: defaultCategory,
                          onChange: (e) => setDefaultCategory(e.target.value),
                        }),
                      ),
                    ),

                  showSplitPreview
                    ? h(
                        'div',
                        { className: 'sh-editor-split' },
                        h(
                          'div',
                          { className: 'sh-field' },
                          h('label', null, 'Markdown 正文（支持 Ctrl/Cmd + S 快速保存）'),
                          h('textarea', {
                            className: 'sh-textarea mono',
                            style: { minHeight: '360px' },
                            value: body,
                            onChange: (e) => setBody(e.target.value),
                          }),
                        ),
                        h(
                          'div',
                          { className: 'sh-field' },
                          h('label', null, '右侧实时预览'),
                          h(
                            'div',
                            { className: 'sh-editor-preview-box' },
                            liveCoverUrl &&
                              h('img', {
                                className: 'sh-preview-cover',
                                style: { maxHeight: '160px' },
                                src: liveCoverUrl,
                                alt: title || '封面',
                                onClick: () => onZoom && onZoom({ src: liveCoverUrl, caption: title || '封面' }),
                              }),
                            entryType === 'post' &&
                              title.trim() &&
                              h('div', { style: { fontSize: '16px', fontWeight: 680 } }, title),
                            entryType === 'moment' &&
                              liveMomentImages.length > 0 &&
                              h(
                                'div',
                                { className: 'sh-moment-thumbs' },
                                liveMomentImages.map((it, idx) =>
                                  it.url
                                    ? h('img', {
                                        key: idx,
                                        src: it.url,
                                        alt: it.alt,
                                        style: { cursor: 'zoom-in' },
                                        onClick: () => onZoom && onZoom({ src: it.url, caption: it.alt || it.src }),
                                      })
                                    : h('span', { key: idx, className: 'sh-badge warn' }, it.src),
                                ),
                              ),
                            h(MarkdownPreview, {
                              markdown: body,
                              imageContext: editorImageContext,
                              onZoom,
                            }),
                          ),
                        ),
                      )
                    : h(
                        'div',
                        { className: 'sh-field' },
                        h('label', null, 'Markdown 正文（支持 Ctrl/Cmd + S 快速保存）'),
                        h('textarea', {
                          className: 'sh-textarea mono',
                          value: body,
                          onChange: (e) => setBody(e.target.value),
                        }),
                      ),
                ),
          ),
          h(
            'div',
            { className: 'sh-modal-foot' },
            h(
              'span',
              { style: { fontSize: '11.5px', color: 'var(--sh-muted)' } },
              mode === 'edit' ? '局部更新 Frontmatter，保留未编辑的既有字段（如 password / alias / permalink）' : '保存后即时写入 Shirone 仓库目录',
            ),
            h(
              'div',
              { style: { display: 'flex', gap: '8px' } },
              h(
                'button',
                { type: 'button', className: 'sh-btn', onClick: onClose },
                '取消',
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'sh-btn primary',
                  disabled: saving || loading,
                  onClick: handleSubmit,
                },
                saving ? '保存中…' : mode === 'edit' ? '保存修改' : '立即创建',
              ),
            ),
          ),
        ),
      )
    }

    /* ---------------- 主工作台面板 ---------------- */

    function ShironeStudioPanel() {
      const [snapshot, setSnapshot] = useState(null)
      const [loading, setLoading] = useState(true)
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [activeTab, setActiveTab] = useState('posts')

      // 文章筛选
      const [postQuery, setPostQuery] = useState('')
      const [postCategory, setPostCategory] = useState('')
      const [postSeries, setPostSeries] = useState('')
      const [postStatus, setPostStatus] = useState('all')

      // 校验筛选
      const [issueFilter, setIssueFilter] = useState('all')

      // 任务执行
      const [runningTaskId, setRunningTaskId] = useState('')
      const [selectedRunId, setSelectedRunId] = useState('')

      // 编辑器弹窗与按需右侧预览
      const [editorState, setEditorState] = useState(null)
      const [previewOpen, setPreviewOpen] = useState(false)
      const [previewTarget, setPreviewTarget] = useState(null)
      const [previewMode, setPreviewMode] = useState('content')
      const [siteBaseUrl, setSiteBaseUrl] = useState('http://localhost:4321')
      const [previewRefreshTick, setPreviewRefreshTick] = useState(0)
      const [lightboxItem, setLightboxItem] = useState(null)

      const openPreview = useCallback((type, id) => {
        setPreviewTarget({ type, id })
        setPreviewMode('content')
        setPreviewOpen(true)
      }, [])

      const isPreviewing = useCallback(
        (type, id) => previewOpen && previewTarget?.type === type && previewTarget?.id === id,
        [previewOpen, previewTarget],
      )

      const showNotice = useCallback((msg) => {
        setNotice(msg)
        setTimeout(() => {
          setNotice((prev) => (prev === msg ? '' : prev))
        }, 4200)
      }, [])

      const loadOverview = useCallback(async () => {
        setLoading(true)
        setError('')
        try {
          const data = await apiJson(`${API_BASE}/overview`)
          setSnapshot(data)
          if (data?.taskState?.history?.length && !selectedRunId) {
            setSelectedRunId(data.taskState.history[0].runId)
          }
        } catch (err) {
          setError(err.message || String(err))
        } finally {
          setLoading(false)
        }
      }, [selectedRunId])

      useEffect(() => {
        loadOverview()
      }, [])

      const handleQuickToggle = useCallback(
        async (type, id, patch, label) => {
          setError('')
          try {
            const data = await apiJson(`${API_BASE}/entry/update`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ type, id, frontmatter: patch }),
            })
            setSnapshot(data.overview)
            setPreviewRefreshTick((v) => v + 1)
            showNotice(label)
          } catch (err) {
            setError(err.message || String(err))
          }
        },
        [showNotice],
      )

      const handleRunTask = useCallback(
        async (taskId) => {
          setRunningTaskId(taskId)
          setError('')
          try {
            const data = await apiJson(`${API_BASE}/tasks/run`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ taskId }),
            })
            setSnapshot(data.overview)
            setSelectedRunId(data.run.runId)
            showNotice(
              data.run.ok
                ? `任务「${data.run.label}」执行成功（${formatDuration(data.run.durationMs)}）`
                : `任务「${data.run.label}」结束：${data.run.status}（exit ${data.run.exitCode}）`,
            )
          } catch (err) {
            setError(err.message || String(err))
          } finally {
            setRunningTaskId('')
          }
        },
        [showNotice],
      )

      const filteredPosts = useMemo(() => {
        const list = snapshot?.posts || []
        const kw = postQuery.trim().toLowerCase()
        return list.filter((p) => {
          if (postCategory && p.category !== postCategory) return false
          if (postSeries && p.series !== postSeries) return false
          if (postStatus === 'published' && p.draft) return false
          if (postStatus === 'draft' && !p.draft) return false
          if (postStatus === 'pinned' && !p.pinned) return false
          if (postStatus === 'issues' && p.issueCounts.error + p.issueCounts.warning === 0) return false
          if (kw) {
            const hay = `${p.title} ${p.slug} ${p.description} ${p.tags.join(' ')} ${p.category}`.toLowerCase()
            if (!hay.includes(kw)) return false
          }
          return true
        })
      }, [snapshot, postQuery, postCategory, postSeries, postStatus])

      const filteredIssues = useMemo(() => {
        const list = snapshot?.issues || []
        if (issueFilter === 'all') return list
        return list.filter((i) => i.severity === issueFilter)
      }, [snapshot, issueFilter])

      const taskHistory = snapshot?.taskState?.history || []
      const selectedRun =
        taskHistory.find((r) => r.runId === selectedRunId) || taskHistory[0] || null

      const stats = snapshot?.stats
      const repo = snapshot?.repo
      const siteMeta = snapshot?.siteMeta
      const thumbs = snapshot?.thumbnails
      const git = snapshot?.git

      const tasksByGroup = useMemo(() => {
        const grouped = {}
        for (const t of snapshot?.tasks || []) {
          if (!grouped[t.group]) grouped[t.group] = []
          grouped[t.group].push(t)
        }
        return grouped
      }, [snapshot])

      const mainBody = h(
        React.Fragment,
        null,
        loading && !snapshot && h('div', { className: 'sh-empty' }, '正在扫描 Shirone 工作区…'),

        // TAB 1: 文章管理
        activeTab === 'posts' &&
          snapshot &&
          h(
            React.Fragment,
            null,
            h(
              'div',
              { className: 'sh-toolbar' },
              h('input', {
                className: 'sh-input sh-search',
                placeholder: '搜索标题、slug、摘要、标签…',
                value: postQuery,
                onChange: (e) => setPostQuery(e.target.value),
              }),
              h(
                'select',
                {
                  className: 'sh-select',
                  value: postCategory,
                  onChange: (e) => setPostCategory(e.target.value),
                },
                h('option', { value: '' }, '全部分类'),
                (snapshot.categories || []).map((c) =>
                  h('option', { key: c.name, value: c.name }, `${c.name} (${c.count})`),
                ),
              ),
              h(
                'select',
                {
                  className: 'sh-select',
                  value: postSeries,
                  onChange: (e) => setPostSeries(e.target.value),
                },
                h('option', { value: '' }, '全部系列'),
                (snapshot.series || []).map((s) =>
                  h('option', { key: s.slug, value: s.slug }, `${s.title} (${s.postCount})`),
                ),
              ),
              h(
                'select',
                {
                  className: 'sh-select',
                  value: postStatus,
                  onChange: (e) => setPostStatus(e.target.value),
                },
                h('option', { value: 'all' }, '全部状态'),
                h('option', { value: 'published' }, '已发布'),
                h('option', { value: 'draft' }, '仅草稿'),
                h('option', { value: 'pinned' }, '仅置顶'),
                h('option', { value: 'issues' }, '有错误/警告'),
              ),
            ),
            filteredPosts.length === 0
              ? h('div', { className: 'sh-empty' }, '没有符合筛选条件的文章。')
              : h(
                  'div',
                  { className: 'sh-list' },
                  filteredPosts.map((p) => {
                    const errWarn = p.issueCounts.error + p.issueCounts.warning
                    const coverSrc = p.coverMediaQuery ? mediaUrl(p.coverMediaQuery) : ''
                    return h(
                      'div',
                      {
                        key: p.slug,
                        className: `sh-post-card${isPreviewing('post', p.slug) ? ' sh-selected' : ''}`,
                      },
                      h(
                        'div',
                        {
                          className: `sh-cover${coverSrc ? ' sh-clickable' : ''}`,
                          title: coverSrc ? '点击查看大图' : undefined,
                          onClick: coverSrc ? () => setLightboxItem({ src: coverSrc, caption: p.title }) : undefined,
                        },
                        coverSrc
                          ? h('img', { src: coverSrc, alt: p.title, loading: 'lazy' })
                          : p.image
                            ? h('span', { style: { color: 'var(--sh-warn)' } }, '封面缺失')
                            : h('span', null, '无封面'),
                      ),
                      h(
                        'div',
                        { className: 'sh-post-main' },
                        h(
                          'div',
                          { className: 'sh-post-title-row' },
                          h('span', { className: 'sh-post-title' }, p.title),
                          p.draft
                            ? h('span', { className: 'sh-badge warn' }, '草稿')
                            : h('span', { className: 'sh-badge ok' }, '已发布'),
                          p.pinned && h('span', { className: 'sh-badge purple' }, '置顶'),
                          p.encrypted && h('span', { className: 'sh-badge neutral' }, '加密'),
                          p.isBundle && h('span', { className: 'sh-badge neutral' }, 'Bundle'),
                          errWarn > 0 &&
                            h(
                              'span',
                              { className: `sh-badge ${p.issueCounts.error > 0 ? 'err' : 'warn'}` },
                              `${errWarn} 项异常`,
                            ),
                        ),
                        p.description && h('div', { className: 'sh-post-desc' }, p.description),
                        h(
                          'div',
                          { className: 'sh-post-meta' },
                          h('span', { className: 'sh-code' }, p.slug),
                          h('span', null, `发布 ${p.published.slice(0, 10) || '-'}`),
                          p.category && h('span', null, `分类：${p.category}`),
                          p.series && h('span', null, `系列：${p.series}`),
                          h('span', null, `约 ${p.wordCount} 字`),
                          p.assetImagesCount > 0 && h('span', null, `${p.assetImagesCount} 张附件图`),
                          p.tags.slice(0, 4).map((t) =>
                            h('span', { key: t, className: 'sh-badge neutral' }, `#${t}`),
                          ),
                        ),
                      ),
                      h(
                        'div',
                        { className: 'sh-post-actions' },
                        h(
                          'button',
                          {
                            type: 'button',
                            className: 'sh-btn sm',
                            onClick: () =>
                              handleQuickToggle(
                                'post',
                                p.slug,
                                { draft: !p.draft },
                                p.draft ? `已发布「${p.title}」` : `已将「${p.title}」转为草稿`,
                              ),
                          },
                          p.draft ? '发布' : '转草稿',
                        ),
                        h(
                          'button',
                          {
                            type: 'button',
                            className: 'sh-btn sm',
                            onClick: () =>
                              handleQuickToggle(
                                'post',
                                p.slug,
                                { pinned: !p.pinned },
                                p.pinned ? `已取消置顶「${p.title}」` : `已置顶「${p.title}」`,
                              ),
                          },
                          p.pinned ? '取消置顶' : '置顶',
                        ),
                        h(
                          'button',
                          {
                            type: 'button',
                            className: `sh-btn sm${isPreviewing('post', p.slug) ? ' primary' : ''}`,
                            onClick: () => openPreview('post', p.slug),
                          },
                          '预览',
                        ),
                        h(
                          'button',
                          {
                            type: 'button',
                            className: 'sh-btn sm primary',
                            onClick: () => setEditorState({ mode: 'edit', target: { type: 'post', id: p.slug } }),
                          },
                          '编辑',
                        ),
                      ),
                    )
                  }),
                ),
          ),

        // TAB 2: 随笔与系列
        activeTab === 'moments' &&
          snapshot &&
          h(
            React.Fragment,
            null,
            h(
              'div',
              { className: 'sh-section-title' },
              h('span', null, `随笔动态（${snapshot.moments.length}）`),
              h(
                'button',
                {
                  type: 'button',
                  className: 'sh-btn sm primary',
                  onClick: () => setEditorState({ mode: 'create-moment' }),
                },
                '发一条随笔',
              ),
            ),
            h(
              'div',
              { className: 'sh-grid-2' },
              snapshot.moments.map((m) =>
                h(
                  'div',
                  {
                    key: m.slug,
                    className: `sh-card${isPreviewing('moment', m.slug) ? ' sh-selected' : ''}`,
                  },
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' } },
                    h(
                      'div',
                      { style: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' } },
                      h('span', { className: 'sh-code' }, m.published || m.slug),
                      m.pinned && h('span', { className: 'sh-badge purple' }, '置顶'),
                      m.draft && h('span', { className: 'sh-badge warn' }, '草稿'),
                      m.location && h('span', { className: 'sh-badge neutral' }, m.location),
                    ),
                    h(
                      'div',
                      { style: { display: 'flex', gap: '6px' } },
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'sh-btn sm',
                          onClick: () =>
                            handleQuickToggle(
                              'moment',
                              m.slug,
                              { draft: !m.draft },
                              m.draft ? `随笔 ${m.slug} 已发布` : `随笔 ${m.slug} 已设为草稿`,
                            ),
                        },
                        m.draft ? '发布' : '草稿',
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: `sh-btn sm${isPreviewing('moment', m.slug) ? ' primary' : ''}`,
                          onClick: () => openPreview('moment', m.slug),
                        },
                        '预览',
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'sh-btn sm',
                          onClick: () => setEditorState({ mode: 'edit', target: { type: 'moment', id: m.slug } }),
                        },
                        '编辑',
                      ),
                    ),
                  ),
                  h('div', { style: { fontSize: '13px', lineHeight: 1.55, color: 'var(--sh-text)' } }, m.bodyPreview || '（空正文）'),
                  m.images.length > 0 &&
                    h(
                      'div',
                      { className: 'sh-moment-thumbs' },
                      m.images.map((img, idx) =>
                        img.mediaQuery
                          ? h('img', {
                              key: idx,
                              src: mediaUrl(img.mediaQuery),
                              alt: img.alt || '',
                              loading: 'lazy',
                              style: { cursor: 'zoom-in' },
                              onClick: () => setLightboxItem({ src: mediaUrl(img.mediaQuery), caption: img.alt || img.src }),
                            })
                          : h(
                              'span',
                              { key: idx, className: 'sh-badge warn' },
                              `缺图: ${img.src}`,
                            ),
                      ),
                    ),
                  h(
                    'div',
                    { className: 'sh-post-meta' },
                    m.tags.map((t) => h('span', { key: t, className: 'sh-badge neutral' }, `#${t}`)),
                    m.mood && h('span', { className: 'sh-code' }, m.mood),
                  ),
                ),
              ),
            ),

            h('div', { className: 'sh-section-title' }, h('span', null, `文章系列（${snapshot.series.length}）`)),
            h(
              'div',
              { className: 'sh-grid-3' },
              snapshot.series.map((s) =>
                h(
                  'div',
                  {
                    key: s.slug,
                    className: `sh-card${isPreviewing('series', s.slug) ? ' sh-selected' : ''}`,
                  },
                  h(
                    'div',
                    { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' } },
                    h('strong', { style: { fontSize: '14px' } }, s.title),
                    h(
                      'span',
                      { className: `sh-badge ${s.status === 'completed' ? 'ok' : 'accent'}` },
                      s.status === 'completed' ? '已完结' : '连载中',
                    ),
                  ),
                  h('div', { style: { fontSize: '12px', color: 'var(--sh-text-2)' } }, s.bodyPreview || '（暂无系列简介）'),
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', gap: '6px' } },
                    h(
                      'span',
                      { className: 'sh-post-meta' },
                      h('span', { className: 'sh-code' }, s.slug),
                      h('span', null, `${s.postCount} 篇文章`),
                    ),
                    h(
                      'div',
                      { style: { display: 'flex', gap: '6px' } },
                      h(
                        'button',
                        {
                          type: 'button',
                          className: `sh-btn sm${isPreviewing('series', s.slug) ? ' primary' : ''}`,
                          onClick: () => openPreview('series', s.slug),
                        },
                        '预览',
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'sh-btn sm',
                          onClick: () => setEditorState({ mode: 'edit', target: { type: 'series', id: s.slug } }),
                        },
                        '编辑',
                      ),
                    ),
                  ),
                ),
              ),
            ),

            h('div', { className: 'sh-section-title' }, h('span', null, `独立页面 spec/（${snapshot.spec.length}）`)),
            h(
              'div',
              { className: 'sh-grid-3' },
              snapshot.spec.map((sp) =>
                h(
                  'div',
                  {
                    key: sp.slug,
                    className: `sh-card${isPreviewing('spec', sp.slug) ? ' sh-selected' : ''}`,
                  },
                  h(
                    'div',
                    { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
                    h('strong', { style: { fontSize: '13.5px' } }, sp.slug),
                    h('span', { className: 'sh-badge neutral' }, `约 ${sp.wordCount} 字`),
                  ),
                  h('div', { style: { fontSize: '12px', color: 'var(--sh-text-2)' } }, sp.bodyPreview || '（空页面）'),
                  h(
                    'div',
                    { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' } },
                    h('span', { className: 'sh-code' }, sp.relPath),
                    h(
                      'div',
                      { style: { display: 'flex', gap: '6px' } },
                      h(
                        'button',
                        {
                          type: 'button',
                          className: `sh-btn sm${isPreviewing('spec', sp.slug) ? ' primary' : ''}`,
                          onClick: () => openPreview('spec', sp.slug),
                        },
                        '预览',
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'sh-btn sm',
                          onClick: () => setEditorState({ mode: 'edit', target: { type: 'spec', id: sp.slug } }),
                        },
                        '编辑',
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),

        // TAB 3: 相册与缩略图
        activeTab === 'albums' &&
          snapshot &&
          h(
            React.Fragment,
            null,
            h(
              'div',
              { className: 'sh-grid-2' },
              h(
                'div',
                { className: 'sh-card' },
                h(
                  'div',
                  { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } },
                  h('strong', { style: { fontSize: '14px' } }, '随笔缩略图（192 / 384 / 640px）'),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'sh-btn sm primary',
                      disabled: !repo?.nodeModules || Boolean(runningTaskId),
                      onClick: () => handleRunTask('images:moments'),
                    },
                    runningTaskId === 'images:moments' ? '生成中…' : '一键生成',
                  ),
                ),
                h(
                  'div',
                  { className: 'sh-kpi-sub' },
                  `源图 ${thumbs.moments.sourceCount} 张 · 应有 ${thumbs.moments.expectedCount} 个 · 已有 ${thumbs.moments.presentCount} 个 · 缺失 ${thumbs.moments.missingCount} 个`,
                ),
                h(
                  'div',
                  { className: 'sh-progress-track' },
                  h('div', {
                    className: 'sh-progress-fill',
                    style: {
                      width: thumbs.moments.expectedCount
                        ? `${Math.round((thumbs.moments.presentCount / thumbs.moments.expectedCount) * 100)}%`
                        : '100%',
                    },
                  }),
                ),
              ),
              h(
                'div',
                { className: 'sh-card' },
                h(
                  'div',
                  { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } },
                  h('strong', { style: { fontSize: '14px' } }, '相册缩略图（640px）'),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'sh-btn sm primary',
                      disabled: !repo?.nodeModules || Boolean(runningTaskId),
                      onClick: () => handleRunTask('images:albums'),
                    },
                    runningTaskId === 'images:albums' ? '生成中…' : '一键生成',
                  ),
                ),
                h(
                  'div',
                  { className: 'sh-kpi-sub' },
                  `照片 ${thumbs.albums.photoCount} 张 · 已有 ${thumbs.albums.presentCount} 个 · 缺失 ${thumbs.albums.missingCount} 个`,
                ),
                h(
                  'div',
                  { className: 'sh-progress-track' },
                  h('div', {
                    className: 'sh-progress-fill',
                    style: {
                      width: thumbs.albums.expectedCount
                        ? `${Math.round((thumbs.albums.presentCount / thumbs.albums.expectedCount) * 100)}%`
                        : '100%',
                    },
                  }),
                ),
              ),
            ),
            !repo?.nodeModules &&
              h(
                'div',
                { className: 'sh-banner warn' },
                '当前 Shirone 目录未检测到 node_modules，缩略图脚本依赖 sharp。请在 Shirone 目录执行 pnpm install 后再一键生成。',
              ),
            h(
              'div',
              { className: 'sh-grid-3' },
              snapshot.albums.map((a) => {
                const pct = a.photoCount ? Math.round((a.thumbPresent / a.photoCount) * 100) : 100
                const coverSrc = a.coverMediaQuery ? mediaUrl(a.coverMediaQuery) : ''
                return h(
                  'div',
                  {
                    key: a.id,
                    className: `sh-album-card${isPreviewing('album', a.id) ? ' sh-selected' : ''}`,
                  },
                  h(
                    'div',
                    {
                      className: `sh-album-cover${coverSrc ? ' sh-clickable' : ''}`,
                      title: coverSrc ? '点击查看大图' : undefined,
                      onClick: coverSrc ? () => setLightboxItem({ src: coverSrc, caption: `${a.title}（封面）` }) : undefined,
                    },
                    coverSrc
                      ? h('img', { src: coverSrc, alt: a.title, loading: 'lazy' })
                      : h('span', null, '无封面'),
                  ),
                  h(
                    'div',
                    { className: 'sh-album-body' },
                    h(
                      'div',
                      { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' } },
                      h('strong', { style: { fontSize: '14px' } }, a.title),
                      a.hidden
                        ? h('span', { className: 'sh-badge neutral' }, '隐藏')
                        : h('span', { className: 'sh-badge ok' }, '公开'),
                    ),
                    a.description && h('div', { style: { fontSize: '12px', color: 'var(--sh-text-2)' } }, a.description),
                    h(
                      'div',
                      { className: 'sh-post-meta' },
                      h('span', { className: 'sh-code' }, a.id),
                      h('span', null, `${a.photoCount} 张`),
                      h('span', null, `${a.layout} / ${a.columns}列`),
                    ),
                    h(
                      'div',
                      { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', color: 'var(--sh-muted)', gap: '6px' } },
                      h('span', null, `缩略图 ${a.thumbPresent}/${a.photoCount}`),
                      h(
                        'span',
                        { style: { color: a.thumbMissing > 0 ? 'var(--sh-warn)' : 'var(--sh-ok)' } },
                        a.thumbMissing > 0 ? `缺 ${a.thumbMissing}` : '就绪',
                      ),
                    ),
                    h(
                      'div',
                      { className: 'sh-progress-track' },
                      h('div', { className: 'sh-progress-fill', style: { width: `${pct}%` } }),
                    ),
                    h(
                      'div',
                      { style: { display: 'flex', justifyContent: 'flex-end', marginTop: '4px' } },
                      h(
                        'button',
                        {
                          type: 'button',
                          className: `sh-btn sm${isPreviewing('album', a.id) ? ' primary' : ''}`,
                          onClick: () => openPreview('album', a.id),
                        },
                        '浏览全部照片',
                      ),
                    ),
                  ),
                )
              }),
            ),
          ),

        // TAB 4: 校验与构建
        activeTab === 'tasks' &&
          snapshot &&
          h(
            React.Fragment,
            null,
            h(
              'div',
              { className: 'sh-section-title' },
              h('span', null, `白名单脚本任务${runningTaskId ? `（正在运行：${runningTaskId}）` : ''}`),
              h(
                'button',
                {
                  type: 'button',
                  className: 'sh-btn sm',
                  disabled: !repo?.nodeModules || Boolean(runningTaskId),
                  onClick: () => handleRunTask('images:generate'),
                },
                '一键补齐缩略图',
              ),
            ),
            Object.entries(tasksByGroup).map(([groupKey, list]) =>
              h(
                'div',
                { key: groupKey, style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
                h(
                  'div',
                  { style: { fontSize: '12px', fontWeight: 600, color: 'var(--sh-text-2)' } },
                  TASK_GROUPS[groupKey] || groupKey,
                ),
                h(
                  'div',
                  { className: 'sh-grid-3' },
                  list.map((t) =>
                    h(
                      'div',
                      { key: t.id, className: 'sh-card' },
                      h(
                        'div',
                        { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } },
                        h('strong', { style: { fontSize: '13.5px' } }, t.label),
                        h('span', { className: 'sh-code' }, t.id),
                      ),
                      h('div', { style: { fontSize: '12px', color: 'var(--sh-text-2)', lineHeight: 1.45 } }, t.description),
                      h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', gap: '8px' } },
                        !t.available
                          ? h('span', { className: 'sh-badge warn' }, '需 node_modules')
                          : t.writesDisk
                            ? h('span', { className: 'sh-badge neutral' }, '写入磁盘')
                            : h('span', { className: 'sh-badge ok' }, '只读'),
                        h(
                          'button',
                          {
                            type: 'button',
                            className: `sh-btn sm${t.available ? ' primary' : ''}`,
                            disabled: !t.available || Boolean(runningTaskId),
                            onClick: () => handleRunTask(t.id),
                          },
                          runningTaskId === t.id ? '执行中…' : '运行',
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),

            selectedRun &&
              h(
                'div',
                { className: 'sh-card' },
                h(
                  'div',
                  { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' } },
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
                    h('strong', { style: { fontSize: '13.5px' } }, `任务日志：${selectedRun.label}`),
                    h(
                      'span',
                      { className: `sh-badge ${selectedRun.ok ? 'ok' : 'err'}` },
                      selectedRun.ok ? `成功 · ${formatDuration(selectedRun.durationMs)}` : `${selectedRun.status} · exit ${selectedRun.exitCode}`,
                    ),
                  ),
                  taskHistory.length > 1 &&
                    h(
                      'select',
                      {
                        className: 'sh-select',
                        value: selectedRun.runId,
                        onChange: (e) => setSelectedRunId(e.target.value),
                      },
                      taskHistory.map((r) =>
                        h(
                          'option',
                          { key: r.runId, value: r.runId },
                          `${r.label} (${r.ok ? '成功' : r.status})`,
                        ),
                      ),
                    ),
                ),
                h('div', { className: 'sh-terminal' }, selectedRun.output || '（无输出）'),
              ),

            h(
              'div',
              { className: 'sh-section-title' },
              h('span', null, `本地校验问题（${filteredIssues.length}）`),
              h(
                'div',
                { className: 'sh-tab-group' },
                ['all', 'error', 'warning', 'info'].map((lv) =>
                  h(
                    'button',
                    {
                      key: lv,
                      type: 'button',
                      className: `sh-tab${issueFilter === lv ? ' active' : ''}`,
                      style: { padding: '4px 9px', fontSize: '11.5px' },
                      onClick: () => setIssueFilter(lv),
                    },
                    lv === 'all' ? '全部' : SEVERITY_META[lv].label,
                  ),
                ),
              ),
            ),
            filteredIssues.length === 0
              ? h('div', { className: 'sh-empty' }, '当前级别未发现校验问题。')
              : h(
                  'div',
                  { className: 'sh-list' },
                  filteredIssues.slice(0, 60).map((item, idx) => {
                    const canEdit = ['post', 'moment', 'series', 'spec'].includes(item.targetType)
                    const meta = SEVERITY_META[item.severity] || { label: item.severity, cls: 'neutral' }
                    return h(
                      'div',
                      { key: `${item.code}-${item.targetId}-${idx}`, className: 'sh-issue-row' },
                      h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
                        h('span', { className: `sh-badge ${meta.cls}` }, meta.label),
                        h('span', { className: 'sh-code' }, item.code),
                        h('span', null, item.message),
                        h('span', { style: { color: 'var(--sh-muted)', fontSize: '11.5px' } }, item.relPath),
                      ),
                      canEdit &&
                        h(
                          'div',
                          { style: { display: 'flex', gap: '6px' } },
                          h(
                            'button',
                            {
                              type: 'button',
                              className: 'sh-btn sm',
                              onClick: () => openPreview(item.targetType, item.targetId),
                            },
                            '预览',
                          ),
                          h(
                            'button',
                            {
                              type: 'button',
                              className: 'sh-btn sm',
                              onClick: () =>
                                setEditorState({
                                  mode: 'edit',
                                  target: { type: item.targetType, id: item.targetId },
                                }),
                            },
                            '打开修复',
                          ),
                        ),
                    )
                  }),
                ),

            git?.isRepo &&
              h(
                'div',
                { className: 'sh-grid-2' },
                h(
                  'div',
                  { className: 'sh-card' },
                  h('strong', { style: { fontSize: '13.5px' } }, `Git 最近提交（分支 ${git.branch || 'HEAD'}）`),
                  h(
                    'div',
                    { style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
                    (git.commits || []).map((c) =>
                      h(
                        'div',
                        { key: c.hash, style: { display: 'flex', gap: '8px', fontSize: '12px', alignItems: 'baseline' } },
                        h('span', { className: 'sh-code' }, c.hash),
                        h('span', { style: { color: 'var(--sh-muted)', whiteSpace: 'nowrap' } }, c.date),
                        h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, c.message),
                      ),
                    ),
                  ),
                ),
                h(
                  'div',
                  { className: 'sh-card' },
                  h('strong', { style: { fontSize: '13.5px' } }, '部署与未提交改动'),
                  siteMeta?.edgeone &&
                    h(
                      'div',
                      { style: { fontSize: '12px', color: 'var(--sh-text-2)' } },
                      `EdgeOne：构建命令 `,
                      h('span', { className: 'sh-code' }, siteMeta.edgeone.buildCommand),
                      ` · 输出 `,
                      h('span', { className: 'sh-code' }, siteMeta.edgeone.outputDirectory),
                      ` · 缓存头 ${siteMeta.edgeone.headerRuleCount} 条`,
                    ),
                  git.dirtyCount === 0
                    ? h('div', { style: { fontSize: '12px', color: 'var(--sh-ok)' } }, '当前没有未提交改动。')
                    : h(
                        'div',
                        { style: { display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '160px', overflowY: 'auto' } },
                        git.changes.map((ch, idx) =>
                          h(
                            'div',
                            { key: idx, style: { fontSize: '12px', display: 'flex', gap: '8px' } },
                            h('span', { className: 'sh-code' }, ch.code),
                            h('span', null, ch.path),
                          ),
                        ),
                      ),
                ),
              ),
          ),
      )

      return h(
        'div',
        { className: 'sh-root' },
        h(
          'div',
          { className: `sh-inner${previewOpen ? ' with-preview' : ''}` },

          // 顶部 Header
          h(
            'div',
            { className: 'sh-header' },
            h(
              'div',
              null,
              h(
                'div',
                { className: 'sh-title-row' },
                h('span', { className: 'sh-title-mark' }),
                h('h1', { className: 'sh-title' }, 'Shirone 工作室'),
                siteMeta?.title && h('span', { className: 'sh-badge accent' }, siteMeta.title),
                git?.isRepo &&
                  h(
                    'span',
                    { className: `sh-badge ${git.dirtyCount > 0 ? 'warn' : 'ok'}` },
                    `${git.branch || 'HEAD'} · ${git.dirtyCount > 0 ? `${git.dirtyCount} 项未提交` : '工作区干净'}`,
                  ),
              ),
              h(
                'div',
                { className: 'sh-subtitle' },
                repo?.repoRoot && h('span', { className: 'sh-code' }, repo.repoRoot),
                repo?.packageVersion && h('span', null, `Shirone v${repo.packageVersion}`),
                siteMeta?.site && h('span', null, siteMeta.site),
                repo &&
                  h(
                    'span',
                    { style: { color: repo.nodeModules ? 'var(--sh-ok)' : 'var(--sh-warn)' } },
                    repo.nodeModules ? '已就绪 (node_modules)' : '未安装 node_modules（只读/写作可用）',
                  ),
              ),
            ),
            h(
              'div',
              { className: 'sh-actions' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'sh-btn primary',
                  disabled: !repo?.exists,
                  onClick: () => setEditorState({ mode: 'create-post' }),
                },
                svgIcon(14, [h('path', { key: '1', d: 'M12 5v14M5 12h14' })]),
                '新建文章',
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'sh-btn',
                  disabled: !repo?.exists,
                  onClick: () => setEditorState({ mode: 'create-moment' }),
                },
                '新建随笔',
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: `sh-btn${previewOpen ? ' primary' : ''}`,
                  disabled: !repo?.exists,
                  onClick: () => setPreviewOpen((v) => !v),
                },
                previewOpen ? '收起预览' : '右侧预览',
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'sh-btn',
                  disabled: loading,
                  onClick: loadOverview,
                },
                svgIcon(
                  14,
                  [
                    h('path', { key: '1', d: 'M21 12a9 9 0 1 1-2.64-6.36' }),
                    h('path', { key: '2', d: 'M21 3v6h-6' }),
                  ],
                  loading ? 'sh-spin' : '',
                ),
                '刷新',
              ),
            ),
          ),

          error && h('div', { className: 'sh-banner err' }, error),
          notice && h('div', { className: 'sh-banner ok' }, notice),

          // KPI 概览
          stats &&
            h(
              'div',
              { className: 'sh-kpi-grid' },
              h(
                'div',
                { className: 'sh-kpi-card' },
                h('div', { className: 'sh-kpi-label' }, '博客文章'),
                h('div', { className: 'sh-kpi-val' }, String(stats.postsTotal)),
                h(
                  'div',
                  { className: 'sh-kpi-sub' },
                  `已发布 ${stats.postsPublished} · 草稿 ${stats.postsDraft} · 置顶 ${stats.postsPinned} · 约 ${(stats.totalWords / 1000).toFixed(1)}k 字`,
                ),
              ),
              h(
                'div',
                { className: 'sh-kpi-card' },
                h('div', { className: 'sh-kpi-label' }, '随笔 / 系列 / 页面'),
                h('div', { className: 'sh-kpi-val' }, `${stats.momentsTotal} / ${stats.seriesTotal} / ${stats.specTotal}`),
                h(
                  'div',
                  { className: 'sh-kpi-sub' },
                  `随笔草稿 ${stats.momentsDraft} · Bundle 文章 ${stats.postsBundle} 篇`,
                ),
              ),
              h(
                'div',
                { className: 'sh-kpi-card' },
                h('div', { className: 'sh-kpi-label' }, '相册与缩略图'),
                h(
                  'div',
                  {
                    className: 'sh-kpi-val',
                    style: { color: stats.missingThumbsTotal > 0 ? 'var(--sh-warn)' : 'var(--sh-ok)' },
                  },
                  stats.missingThumbsTotal > 0 ? `缺 ${stats.missingThumbsTotal}` : '完整',
                ),
                h(
                  'div',
                  { className: 'sh-kpi-sub' },
                  `${stats.albumsTotal} 个相册 · ${stats.albumPhotosTotal} 张照片 · 随笔图 ${thumbs?.moments?.sourceCount || 0} 张`,
                ),
              ),
              h(
                'div',
                { className: 'sh-kpi-card' },
                h('div', { className: 'sh-kpi-label' }, '校验诊断'),
                h(
                  'div',
                  {
                    className: 'sh-kpi-val',
                    style: {
                      color:
                        stats.issueCounts.error > 0
                          ? 'var(--sh-err)'
                          : stats.issueCounts.warning > 0
                            ? 'var(--sh-warn)'
                            : 'var(--sh-ok)',
                    },
                  },
                  `${stats.issueCounts.error} / ${stats.issueCounts.warning}`,
                ),
                h(
                  'div',
                  { className: 'sh-kpi-sub' },
                  `错误 ${stats.issueCounts.error} · 警告 ${stats.issueCounts.warning} · 建议 ${stats.issueCounts.info}`,
                ),
              ),
            ),

          // Tabs
          h(
            'div',
            { className: 'sh-tabs' },
            h(
              'div',
              { className: 'sh-tab-group' },
              [
                { id: 'posts', label: '文章管理', count: stats?.postsTotal },
                { id: 'moments', label: '随笔与系列', count: (stats?.momentsTotal || 0) + (stats?.seriesTotal || 0) },
                { id: 'albums', label: '相册与缩略图', count: stats?.albumsTotal },
                {
                  id: 'tasks',
                  label: '校验与构建',
                  count: stats ? stats.issueCounts.error + stats.issueCounts.warning : 0,
                },
              ].map((t) =>
                h(
                  'button',
                  {
                    key: t.id,
                    type: 'button',
                    className: `sh-tab${activeTab === t.id ? ' active' : ''}`,
                    onClick: () => setActiveTab(t.id),
                  },
                  t.label,
                  t.count != null && h('span', { style: { opacity: 0.78, fontSize: '11px' } }, String(t.count)),
                ),
              ),
            ),
            siteMeta?.edgeone &&
              h(
                'span',
                { className: 'sh-badge neutral' },
                `EdgeOne · ${siteMeta.edgeone.outputDirectory || 'dist'} · ${siteMeta.edgeone.headerRuleCount} 条缓存规则`,
              ),
          ),

          previewOpen
            ? h(
                'div',
                { className: 'sh-split-layout' },
                h('div', { className: 'sh-split-main' }, mainBody),
                h(RightPreviewPane, {
                  target: previewTarget,
                  mode: previewMode,
                  onModeChange: setPreviewMode,
                  siteBaseUrl,
                  onlineSiteUrl: siteMeta?.site ? String(siteMeta.site).replace(/\/+$/, '') : '',
                  onSiteBaseUrlChange: setSiteBaseUrl,
                  refreshTick: previewRefreshTick,
                  onEdit: (target) => setEditorState({ mode: 'edit', target }),
                  onClose: () => setPreviewOpen(false),
                  onZoom: setLightboxItem,
                }),
              )
            : mainBody,
        ),

        editorState &&
          h(EntryEditorModal, {
            mode: editorState.mode,
            target: editorState.target,
            snapshot,
            onClose: () => setEditorState(null),
            onZoom: setLightboxItem,
            onSaved: (nextOverview, msg) => {
              if (nextOverview) setSnapshot(nextOverview)
              setPreviewRefreshTick((v) => v + 1)
              if (msg) showNotice(msg)
            },
          }),

        h(ImageLightbox, {
          item: lightboxItem,
          onClose: () => setLightboxItem(null),
        }),
      )
    }

    exports.name = 'dsh-shirone-studio'
    exports.inject = ['slots']
    exports.apply = function apply(ctx) {
      const disposeStyles = ensureStyles()
      ctx.effect(() => disposeStyles)

      ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register(
          {
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 35,
            label: 'Shirone',
          },
          ShironeSidebarIcon,
        ),
      )

      ctx.slots.inject('main', () =>
        ctx.slots.register(
          {
            name: 'main',
            key: PANEL_ID,
          },
          ShironeStudioPanel,
        ),
      )
    }

    return module.exports
  },
})
