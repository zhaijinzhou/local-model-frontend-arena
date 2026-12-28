#!/usr/bin/env node
// ============================================================
// scripts/experiments.mjs —— 本地模型能力测试台账
//
// 单一事实来源：experiments/runs/<runId>/record.json
//   npm run bench:validate   只校验，不写文件
//   npm run bench:sync       校验 + 生成 index.json / COMPARISON.md / docs/benchmark.html
//
// 不依赖第三方包；新增一轮测试只需追加一个 run 目录，不改本脚本、不覆盖旧记录。
// ============================================================
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const EXP = join(ROOT, 'experiments');
const RUNS_DIR = join(EXP, 'runs');
const command = process.argv[2] || 'sync';
const errors = [];
const warnings = [];

const posix = (p) => p.split(sep).join('/');
const sha256File = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isFiniteNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isInt = (v) => Number.isInteger(v);
const fmtInt = (n) => (isFiniteNum(n) ? Math.round(n).toLocaleString('en-US') : '—');
const fmtNum = (n, d = 2) => (isFiniteNum(n) ? n.toFixed(d) : '—');
const html = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = (s) => String(s ?? '—').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
const fmtDuration = (s) => {
  if (!isFiniteNum(s)) return '—';
  if (s < 90) return `${s.toFixed(2)} s`;
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s - h * 3600) / 60);
    const sec = s - h * 3600 - m * 60;
    return `${h} 小时 ${m} 分 ${sec.toFixed(2)} 秒`;
  }
  const m = Math.floor(s / 60);
  return `${m} 分 ${(s - m * 60).toFixed(2)} 秒`;
};
const short = (s, a = 10, b = 4) => (typeof s === 'string' && s.length > a + b + 1 ? `${s.slice(0, a)}…${s.slice(-b)}` : String(s ?? ''));

// ---------- 通用字段校验 ----------
function reqString(obj, key, where, { allowEmpty = false } = {}) {
  const v = obj?.[key];
  if (typeof v !== 'string' || (!allowEmpty && !v.trim())) errors.push(`${where}.${key}: 必须是非空字符串`);
  return typeof v === 'string' ? v : '';
}
function reqNum(obj, key, where, { integer = false, min = 0, nullable = false } = {}) {
  const v = obj?.[key];
  if (nullable && v === null) return;
  if (!(integer ? isInt(v) : isFiniteNum(v)) || v < min) errors.push(`${where}.${key}: 必须是${integer ? '整数' : '数字'}且 ≥ ${min}`);
}
function optDate(v, where) {
  if (v === undefined || v === null) return;
  if (typeof v !== 'string' || Number.isNaN(Date.parse(v))) errors.push(`${where}: 必须是 ISO 日期时间字符串`);
}

// ---------- 发现并校验 runs ----------
function discoverRuns() {
  const out = [];
  if (!existsSync(RUNS_DIR)) { errors.push('缺少 experiments/runs 目录'); return out; }
  const dirs = readdirSync(RUNS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('_') && !d.name.startsWith('.')).sort((a, b) => a.name.localeCompare(b.name));
  const ids = new Set();
  for (const dirent of dirs) {
    const runId = dirent.name;
    const where = `runs/${runId}`;
    const file = join(RUNS_DIR, runId, 'record.json');
    if (!existsSync(file)) { errors.push(`${where}: 缺少 record.json`); continue; }
    let r;
    try { r = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { errors.push(`${where}/record.json: JSON 解析失败：${e.message}`); continue; }
    validateRecord(r, runId, where);
    if (ids.has(r.runId)) errors.push(`${where}: runId 重复 ${r.runId}`);
    ids.add(r.runId);
    out.push({ record: r, dir: runId, file: posix(relative(ROOT, file)) });
  }
  return out;
}

function validateRecord(r, dirName, where) {
  if (!isObj(r)) { errors.push(`${where}: 根节点必须是对象`); return; }
  if (r.schemaVersion !== 'local-model-eval/run/v1') errors.push(`${where}.schemaVersion: 应为 local-model-eval/run/v1`);
  if (!/^[0-9]{8}-[0-9]{3}-[a-z0-9][a-z0-9-]+$/.test(r.runId || '')) errors.push(`${where}.runId: 格式应为 YYYYMMDD-NNN-<slug>`);
  if (r.runId !== dirName) errors.push(`${where}.runId: 必须与目录名完全一致（当前 ${r.runId}）`);
  reqString(r, 'title', where);
  if (!r.createdAt || Number.isNaN(Date.parse(r.createdAt))) errors.push(`${where}.createdAt: 必须可解析为日期`);
  optDate(r.updatedAt, `${where}.updatedAt`);
  if (!['completed', 'partial', 'failed', 'aborted'].includes(r.status)) errors.push(`${where}.status: 必须是 completed/partial/failed/aborted`);
  if (r.tags !== undefined && (!Array.isArray(r.tags) || r.tags.some((x) => typeof x !== 'string'))) errors.push(`${where}.tags: 必须是字符串数组`);

  // ---- prompt ----
  if (!isObj(r.prompt)) errors.push(`${where}.prompt: 必须是对象`);
  else {
    if (!/^[a-z0-9][a-z0-9-]+$/.test(r.prompt.id || '')) errors.push(`${where}.prompt.id: 只允许小写字母数字和连字符`);
    reqNum(r.prompt, 'version', `${where}.prompt`, { integer: true, min: 1 });
    reqNum(r.prompt, 'characters', `${where}.prompt`, { integer: true, min: 1 });
    optDate(r.prompt.deliveredAt, `${where}.prompt.deliveredAt`);
    const rel = reqString(r.prompt, 'file', `${where}.prompt`);
    if (rel) {
      const abs = resolve(ROOT, rel);
      if (!abs.startsWith(resolve(ROOT) + sep)) errors.push(`${where}.prompt.file: 不允许逃出仓库根目录`);
      else if (!existsSync(abs) || !statSync(abs).isFile()) errors.push(`${where}.prompt.file: 找不到文件 ${rel}`);
      else {
        const raw = readFileSync(abs);
        const text = raw.toString('utf8');
        const actualHash = sha256File(abs);
        if (r.prompt.sha256 !== actualHash) errors.push(`${where}.prompt.sha256: 与文件不一致（记录 ${r.prompt.sha256}，实际 ${actualHash}）`);
        const chars = [...text].length;
        if (r.prompt.characters !== chars) errors.push(`${where}.prompt.characters: 记录 ${r.prompt.characters}，文件实际 ${chars}`);
        if (r.prompt.bytes !== undefined && r.prompt.bytes !== raw.length) errors.push(`${where}.prompt.bytes: 记录 ${r.prompt.bytes}，文件实际 ${raw.length}`);
        const lines = text.split('\n').length;
        if (r.prompt.lines !== undefined && r.prompt.lines !== lines) errors.push(`${where}.prompt.lines: 记录 ${r.prompt.lines}，文件实际 ${lines}`);
        if (!/^[a-f0-9]{64}$/.test(r.prompt.sha256 || '')) errors.push(`${where}.prompt.sha256: 必须是小写 64 位十六进制`);
        if (!abs.startsWith(join(EXP, 'prompts') + sep)) warnings.push(`${where}.prompt.file: 规范提示词建议放在 experiments/prompts/ 下（当前 ${rel}）`);
      }
    }
  }

  // ---- model ----
  if (!isObj(r.model)) errors.push(`${where}.model: 必须是对象`);
  else { reqString(r.model, 'provider', `${where}.model`); reqString(r.model, 'modelId', `${where}.model`); reqString(r.model, 'displayName', `${where}.model`); }

  // ---- deployment ----
  if (!isObj(r.deployment)) errors.push(`${where}.deployment: 必须是对象`);
  else {
    if (!['local-machine', 'lan-server', 'remote-api'].includes(r.deployment.scope)) errors.push(`${where}.deployment.scope: local-machine/lan-server/remote-api`);
    if (!isObj(r.deployment.runtime)) errors.push(`${where}.deployment.runtime: 必须是对象`);
    else { reqString(r.deployment.runtime, 'name', `${where}.deployment.runtime`); reqString(r.deployment.runtime, 'version', `${where}.deployment.runtime`); }
  }

  // ---- inference ----
  if (!isObj(r.inference)) errors.push(`${where}.inference: 必须是对象`);
  else {
    reqString(r.inference, 'reasoningEffort', `${where}.inference`);
    reqNum(r.inference, 'maxTokens', `${where}.inference`, { integer: true, min: 1 });
    if (r.inference.declaredContextWindow !== undefined) reqNum(r.inference, 'declaredContextWindow', `${where}.inference`, { integer: true, min: 1 });
    const s = r.inference.sampling;
    if (isObj(s)) {
      if (!['observed', 'not-recorded', 'default-assumed'].includes(s.status)) errors.push(`${where}.inference.sampling.status: observed/not-recorded/default-assumed`);
      if (s.status === 'observed') {
        for (const k of ['temperature', 'topP']) if (!isFiniteNum(s[k])) errors.push(`${where}.inference.sampling.${k}: status=observed 时必须填写实测数字`);
        if (!isFiniteNum(s.temperature) || s.temperature < 0) errors.push(`${where}.inference.sampling.temperature: 需为非负数字`);
        if (!isFiniteNum(s.topP) || s.topP <= 0 || s.topP > 1) errors.push(`${where}.inference.sampling.topP: 需在 (0,1]`);
      } else if (s.temperature !== null && s.temperature !== undefined) warnings.push(`${where}.inference.sampling.status=${s.status} 但填了 temperature；未实测值应保持 null`);
    } else if (s !== undefined) errors.push(`${where}.inference.sampling: 必须是对象`);
    else warnings.push(`${where}.inference.sampling: 未声明采样参数是否已记录`);
  }

  // ---- timeline ----
  if (!Array.isArray(r.timeline) || r.timeline.length === 0) errors.push(`${where}.timeline: 至少需要一轮`);
  else {
    r.timeline.forEach((t, i) => {
      const w = `${where}.timeline[${i}]`;
      if (!isObj(t)) { errors.push(`${w}: 必须是对象`); return; }
      reqNum(t, 'turn', w, { integer: true, min: 1 });
      reqString(t, 'outcome', w);
      if (t.wallSeconds !== undefined) reqNum(t, 'wallSeconds', w, { min: 0 });
      if (t.usage !== undefined && !isObj(t.usage)) errors.push(`${w}.usage: 必须是对象`);
    });
  }

  // ---- totals ----
  if (!isObj(r.totals)) errors.push(`${where}.totals: 必须是对象`);
  else {
    reqNum(r.totals, 'wallSeconds', `${where}.totals`, { min: 0 });
    const publicTrack = ['public-web', 'public-api', 'remote-api'].includes(r.deployment?.scope);
    for (const k of ['outputTokens', 'modelMessages', 'toolCalls']) {
      if (publicTrack && r.totals[k] === null) continue; // 公开平台可不披露 tokens/工具统计：null = 未公布，不是 0
      reqNum(r.totals, k, `${where}.totals`, { integer: true, min: 0 });
    }
    for (const k of ['uncachedInputTokens', 'cacheReadTokens']) if (r.totals[k] === null && !publicTrack) errors.push(`${where}.totals.${k}: 本地模型核心用量字段不能为 null`);
    for (const k of ['llmMs', 'toolMs', 'decodeMs', 'decodeTokens', 'averageDecodeTokensPerSecond']) if (r.totals[k] !== undefined && r.totals[k] !== null) reqNum(r.totals, k, `${where}.totals`, { min: 0 });
    if (Array.isArray(r.timeline) && r.timeline.length && r.timeline.every((t) => isFiniteNum(t?.usage?.outputTokens))) {
      const sum = r.timeline.reduce((a, t) => a + t.usage.outputTokens, 0);
      if (isFiniteNum(r.totals.outputTokens) && sum !== r.totals.outputTokens) errors.push(`${where}.totals.outputTokens (${r.totals.outputTokens}) 与 timeline 各轮 usage.outputTokens 之和 (${sum}) 不一致`);
    }
    if (isFiniteNum(r.totals.decodeMs) && r.totals.decodeMs > 0 && isFiniteNum(r.totals.averageDecodeTokensPerSecond)) {
      const tokens = isFiniteNum(r.totals.decodeTokens) ? r.totals.decodeTokens : r.totals.outputTokens;
      const expected = tokens / r.totals.decodeMs * 1000;
      if (Math.abs(expected - r.totals.averageDecodeTokensPerSecond) > Math.max(0.15, expected * 0.01)) warnings.push(`${where}.totals.averageDecodeTokensPerSecond=${r.totals.averageDecodeTokensPerSecond} 与 decodeTokens/decodeMs=${expected.toFixed(2)} 有偏差`);
    }
  }

  // ---- evaluation（可选；有则检查人工分不得越界，未评分必须是 null）----
  if (r.evaluation !== undefined) {
    if (!isObj(r.evaluation)) errors.push(`${where}.evaluation: 必须是对象`);
    else if (r.evaluation.rubric !== undefined) {
      const rb = r.evaluation.rubric;
      if (!isObj(rb) || !['not-yet-scored', 'scored'].includes(rb.status)) errors.push(`${where}.evaluation.rubric.status: not-yet-scored/scored`);
      else for (const k of ['instructionCoverage', 'visualQuality', 'interaction', 'codeQuality', 'robustness']) {
        const v = rb[k];
        if (v !== undefined && v !== null && (!isFiniteNum(v) || v < 0 || v > 5)) errors.push(`${where}.evaluation.rubric.${k}: 必须是 0–5 或 null`);
        if (rb.status === 'not-yet-scored' && v !== null && v !== undefined) errors.push(`${where}.evaluation.rubric.${k}: 未评分状态必须为 null`);
        if (rb.status === 'scored' && !isFiniteNum(v)) errors.push(`${where}.evaluation.rubric.${k}: 已评分状态必须给出 0–5 数字`);
      }
    }
  }

  // ---- artifacts ----
  if (!Array.isArray(r.artifacts) || r.artifacts.length === 0) errors.push(`${where}.artifacts: 至少需要一项产物`);
  else r.artifacts.forEach((a, i) => {
    const w = `${where}.artifacts[${i}]`;
    if (!isObj(a)) { errors.push(`${w}: 必须是对象`); return; }
    reqString(a, 'type', w);
    if (a.publicPath) {
      const abs = resolve(ROOT, a.publicPath);
      if (!abs.startsWith(resolve(ROOT) + sep)) errors.push(`${w}.publicPath: 不允许逃出仓库根目录`);
      else if (!existsSync(abs)) errors.push(`${w}.publicPath: 找不到 ${a.publicPath}`);
      else if (a.sha256 && statSync(abs).isFile()) {
        const actual = sha256File(abs);
        if (actual !== a.sha256) warnings.push(`${w}.sha256: 文件 ${a.publicPath} 已变化（记录 ${short(a.sha256)}，当前 ${short(actual)}）；若为后续试验，请保留历史快照或更新记录`);
      }
    }
    if (a.sha256 !== undefined && !/^[a-f0-9]{64}$/.test(a.sha256 || '')) errors.push(`${w}.sha256: 必须是小写 64 位十六进制`);
    if (a.url !== undefined && !/^https?:\/\//.test(a.url)) errors.push(`${w}.url: 必须是 http(s) URL`);
    if (a.publicPath && !/^(https?:\/\/|\.?\/)/.test(a.publicPath) && a.type !== 'source-tree') { /* publicPath 为仓库相对路径，渲染时统一转换 */ }
  });
}

// ---------- 汇总索引 ----------
function tps(r) {
  const t = r.totals || {};
  if (isFiniteNum(t.averageDecodeTokensPerSecond)) return t.averageDecodeTokensPerSecond;
  if (isFiniteNum(t.decodeMs) && t.decodeMs > 0) return (isFiniteNum(t.decodeTokens) ? t.decodeTokens : t.outputTokens) / t.decodeMs * 1000;
  return null;
}
function summaryOf(entry) {
  const r = entry.record;
  const e = r.evaluation || {};
  const obj = e.objective || {};
  const rt = obj.finalArtifactRuntime || {};
  const sw = rt.softwareFallback || {};
  return {
    runId: r.runId, title: r.title, createdAt: r.createdAt, updatedAt: r.updatedAt || null, status: r.status, isBaseline: !!r.isBaseline, tags: r.tags || [],
    prompt: { id: r.prompt.id, version: r.prompt.version, label: r.prompt.label || '', language: r.prompt.language || '', sha256: r.prompt.sha256, characters: r.prompt.characters, file: r.prompt.file },
    model: { provider: r.model.provider, modelId: r.model.modelId, displayName: r.model.displayName, quantization: r.model.quantization || null },
    deployment: { scope: r.deployment.scope, runtime: `${r.deployment.runtime.name} ${r.deployment.runtime.version}`, precision: r.deployment.weights?.precision || r.model.quantization || null, hostGpu: r.deployment.host?.gpu || null },
    inference: { reasoningEffort: r.inference.reasoningEffort, reasoningEffortMapped: r.inference.reasoningEffortMapped || null, harnessPreset: r.inference.harnessPreset || null, maxTokens: r.inference.maxTokens, declaredContextWindow: r.inference.declaredContextWindow ?? null, serverMaxContext: r.inference.serverMaxContext ?? null, kvCacheType: r.inference.kvCacheType || null, samplingStatus: r.inference.sampling?.status || 'not-declared', temperature: r.inference.sampling?.temperature ?? null, topP: r.inference.sampling?.topP ?? null, topK: r.inference.sampling?.topK ?? null },
    totals: { wallSeconds: r.totals.wallSeconds, outputTokens: r.totals.outputTokens, uncachedInputTokens: r.totals.uncachedInputTokens ?? null, cacheReadTokens: r.totals.cacheReadTokens ?? null, modelMessages: r.totals.modelMessages, toolCalls: r.totals.toolCalls, decodeMs: r.totals.decodeMs ?? null, decodeTokens: r.totals.decodeTokens ?? null, averageDecodeTokensPerSecond: tps(r) },
    evaluation: { outcome: e.outcome || r.status, summary: e.summary || '', coverImage: e.coverImage || null, rubricStatus: e.rubric?.status || 'not-yet-scored', objective: { viteBuildPassed: obj.viteBuildPassed ?? null, noBuildStep: obj.noBuildStep === true, singleFileDelivered: obj.singleFileDelivered ?? null, offlineOpenVerified: obj.offlineOpenVerified ?? null, webglRendered: obj.webglRendered ?? null, finalArtifactHasPostGenerationChanges: obj.finalArtifactHasPostGenerationChanges ?? null }, finalArtifactRuntime: { hardwareFps: rt.hardwareFps ?? null, softwareFps: Array.isArray(sw.fps) ? sw.fps : null, drawCalls: rt.overview?.drawCalls ?? rt.oneFrameRender?.calls ?? rt.oneFrameRender?.drawCalls ?? null, triangles: rt.overview?.triangles ?? rt.oneFrameRender?.triangles ?? null, resolution: rt.resolution || rt.viewport || null, adapter: rt.adapter || null } },
    artifacts: (r.artifacts || []).map((a) => ({ type: a.type, publicPath: a.publicPath || null, url: a.url || null, producer: a.producer || null })),
    recordPath: entry.file
  };
}

function buildIndex(runs) {
  const summaries = runs.map(summaryOf).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const models = new Set(), prompts = new Set(), groups = new Set();
  for (const s of summaries) { models.add(`${s.model.provider}/${s.model.modelId}`); prompts.add(`${s.prompt.id}@v${s.prompt.version}`); groups.add(`${s.prompt.id}@v${s.prompt.version}`); }
  return {
    schema: 'local-model-eval/index/v1', generatedAt: new Date().toISOString(), generator: 'scripts/experiments.mjs',
    totals: { runs: summaries.length, models: models.size, prompts: prompts.size, comparisonGroups: groups.size, outputTokens: summaries.reduce((a, s) => a + (s.totals.outputTokens || 0), 0), wallSeconds: summaries.reduce((a, s) => a + (s.totals.wallSeconds || 0), 0) },
    runs: summaries
  };
}

// ---------- Markdown 对比表 ----------
function buildComparison(index) {
  const L = [];
  L.push('# 🧪 本地模型前端极限评测场 · Local Model Frontend Arena · 自动对比台账', '');
  L.push('> 本文件由 `npm run bench:sync` 从 `experiments/runs/*/record.json` 自动生成，请勿手改；请改记录后重新同步。', '');
  L.push(`生成时间：\`${index.generatedAt}\` · 已登记 **${index.totals.runs}** 轮 · **${index.totals.models}** 个模型 · **${index.totals.prompts}** 个提示词版本`, '');
  L.push('## 总览', '', '| 指标 | 累计 / 覆盖 |', '| --- | ---: |', `| 已登记 Run | ${index.totals.runs} |`, `| 被测模型（provider/model） | ${index.totals.models} |`, `| 提示词版本（id@version） | ${index.totals.prompts} |`, `| 同提示词对比组 | ${index.totals.comparisonGroups} |`, `| 模型输出 tokens 合计（含 reasoning/工具参数口径） | ${fmtInt(index.totals.outputTokens)} |`, `| 墙钟耗时合计（各 run 含间隔） | ${fmtDuration(index.totals.wallSeconds)} |`, '');
  L.push('## ⓪ 跨提示词事实一览（只并列记录，不按不同题排名）', '');
  L.push('| Run | 模型 | 提示词 | 状态 | 墙钟 | 输出 tokens | 平均 tok/s | 模型回复 / 工具调用 |', '| --- | --- | --- | --- | ---: | ---: | ---: | ---: |');
  for (const s of [...index.runs].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))) {
    L.push(`| ${s.isBaseline ? '★ ' : ''}\`${s.runId}\` | ${md(s.model.displayName)}<br>\`${s.model.provider}/${s.model.modelId}\` · ${md(s.inference.reasoningEffort)} · preset ${md(s.inference.harnessPreset || '—')} | \`${s.prompt.id}@v${s.prompt.version}\`<br>${md(s.prompt.label)} | ${s.status} | ${fmtDuration(s.totals.wallSeconds)} | ${fmtInt(s.totals.outputTokens)} | ${fmtNum(s.totals.averageDecodeTokensPerSecond, 1)} | ${s.totals.modelMessages} / ${s.totals.toolCalls} |`);
  }
  L.push('', '> 不同提示词对应的任务规模/目标不同：上表只让事实可见，不把绝对耗时或 tokens 当作同题优劣评分；同题对照请看 ①。', '');
  L.push('## ① 生成效率与推理参数（同提示词分组对比）', '');
  const groups = new Map();
  for (const s of [...index.runs].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))) {
    const k = `${s.prompt.id}@v${s.prompt.version}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(s);
  }
  for (const [key, rows] of groups) {
    const first = rows[0];
    L.push(`### \`${key}\` · ${md(first.prompt.label)}`, '');
    L.push(rows.length < 2 ? `> 当前该提示词组只有 ${rows.length} 条${rows[0].isBaseline ? '基线' : ''}记录；再追加同 \`prompt.id@version\` 的新 run 后，会自动在下方并排。` : `> 共 ${rows.length} 条同提示词结果，可按列横向比较。`, '');
    L.push('| Run | 提交时间 | 模型 | 运行时 / 量化 | reasoningEffort | maxTokens | temperature / top_p | 状态 | 墙钟 | 输出 tokens | 平均 tok/s | 模型回复 | 工具调用 |', '| --- | --- | --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |');
    for (const s of rows) {
      const temp = s.inference.temperature === null && s.inference.topP === null ? '未记录' : `${s.inference.temperature ?? '—'} / ${s.inference.topP ?? '—'}`;
    L.push(`| ${s.isBaseline ? '★ ' : ''}\`${s.runId}\` | ${s.createdAt.replace('T', ' ').replace(/([+-]\d\d:\d\d|Z)$/, '')} | **${md(s.model.displayName)}**<br>\`${s.model.provider}/${s.model.modelId}\` | ${md(s.deployment.runtime)} · ${md(s.deployment.precision || '—')} | \`${s.inference.reasoningEffort}\`${s.inference.reasoningEffortMapped ? ` → ${s.inference.reasoningEffortMapped}` : ''}<br>preset \`${md(s.inference.harnessPreset || '—')}\` | ${s.inference.maxTokens} | ${temp} | ${s.status} | ${fmtDuration(s.totals.wallSeconds)} | ${fmtInt(s.totals.outputTokens)} | ${fmtNum(s.totals.averageDecodeTokensPerSecond, 1)} | ${s.totals.modelMessages} | ${s.totals.toolCalls} |`);
    }
    L.push('');
  }
  L.push('## ② 产物质量与下游实测（只登记有证据的指标）', '', '| Run | 构建 / 运行方式 | 单文件交付 | 离线本地打开验证 | WebGL 渲染 | 产物硬件 GPU fps | 软件回退 fps | Draw calls | 三角面 | 人工 Rubric |', '| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |');
  const yn = (v) => (v === true ? '✅' : v === false ? '❌' : '—');
  for (const s of [...index.runs].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))) {
    const o = s.evaluation.objective, rt = s.evaluation.finalArtifactRuntime;
    const sw = rt.softwareFps && rt.softwareFps.length ? `${Math.min(...rt.softwareFps)}–${Math.max(...rt.softwareFps)}` : '—';
    const build = o.noBuildStep ? '✅ 无需构建（原生 HTML/ESM 直跑）' : yn(o.viteBuildPassed);
    const single = o.noBuildStep && o.singleFileDelivered === false ? '— 本提示词不要求' : yn(o.singleFileDelivered);
    L.push(`| \`${s.runId}\` | ${build} | ${single} | ${yn(o.offlineOpenVerified)} | ${yn(o.webglRendered)} | ${rt.hardwareFps ?? '—'} | ${sw} | ${rt.drawCalls ?? '—'} | ${rt.triangles ? fmtInt(rt.triangles) : '—'} | ${s.evaluation.rubricStatus === 'scored' ? '已评分' : '待评分（null）'} |`);
  }
  L.push('', '> 产物 fps 是生成物在浏览器里的 WebGL 渲染性能，不是大语言模型推理速度；若产物经过发布阶段人工加固，须在 `evaluation.objective.finalArtifactHasPostGenerationChanges` 标注，不能冒充模型原始成绩。不同提示词对交付形态要求不同（单文件 HTML、原生 ESM 多文件……），「不要求」不等于失败。', '');
  const publicRuns = index.runs.filter((s) => s.deployment.scope && s.deployment.scope !== 'local-machine');
  L.push('## 公开平台对照席位', '');
  if (publicRuns.length) {
    L.push('| 公开平台 / 模型 | 对应提示词 | 指标 |', '| --- | --- | --- |');
    for (const s of publicRuns) L.push(`| ${md(s.model.displayName)} (\`${s.model.provider}/${s.model.modelId}\`) | \`${s.prompt.id}@v${s.prompt.version}\` | 墙钟 ${fmtDuration(s.totals.wallSeconds)} · 输出 ${s.totals.outputTokens === null ? '未公布' : fmtInt(s.totals.outputTokens)} |`);
  } else {
    L.push('**公开平台同题实测：0 条已登记。** 所审计工作区的新增生成记录全部来自本地 `basalt/qwen4`；没有把任何公开平台的宣传跑分或不同提示词结果冒充同题对照。');
  }
  L.push('', '对照规则见 [PUBLIC-PLATFORM-PROTOCOL.md](PUBLIC-PLATFORM-PROTOCOL.md)：同 `prompt.id@version`、标注平台/版本/日期/使用方式、墙钟/tokens 只填平台公布或实测值（未知 null）、产物预览与人工 Rubric 同标准。', '');
  L.push('## ③ 如何追加下一轮', '', '1. 新提示词或修订：在 `experiments/prompts/` 新建文件，不改旧文件；更新 `prompt.id/version`。', '2. 新建 `experiments/runs/YYYYMMDD-NNN-<model>-<prompt-slug>/record.json`，从 `experiments/templates/record.template.json` 复制填写。', '3. 若产出了新 demo：单文件放到 `docs/demos/<runId>/index.html`；不要覆盖基线 `docs/index.html`。', '4. 在本机执行 `npm run bench:sync`：校验、重算本表与 `docs/benchmark.html`。', '5. 提交并上传；同一提示词版本的不同模型/调参会自动并排。', '');
  return L.join('\n');
}

// ---------- 在线对比面板 ----------
function buildDashboard(index) {
  const total = index.totals;
  const groups = new Map();
  for (const s of [...index.runs].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))) {
    const k = `${s.prompt.id}@v${s.prompt.version}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(s);
  }
  const repoBlob = 'https://github.com/zhaijinzhou/local-model-frontend-arena/blob/main/';
  const cards = index.runs.map((s) => {
    const rt = s.evaluation.finalArtifactRuntime;
    const o = s.evaluation.objective;
    const demo = s.artifacts.find((a) => ['online-demo', 'generated-app', 'online-demo-host-adapted'].includes(a.type));
    const demoHref = s.isBaseline ? './' : (demo?.publicPath ? demo.publicPath.replace(/^docs\//, '') : (demo?.url || null));
    const cover = s.evaluation.coverImage ? `<img class="cover" src="${html(s.evaluation.coverImage)}" alt="${html(s.title)} 实机截图" loading="lazy">` : '';
    const sw = rt.softwareFps && rt.softwareFps.length ? `${Math.min(...rt.softwareFps)}–${Math.max(...rt.softwareFps)} fps` : '—';
    const runNo = (s.runId.split('-')[1] || '').replace(/^0+/, '') || s.runId;
    const rtLabel = o.finalArtifactHasPostGenerationChanges ? '产物实测（发布阶段处理后）' : '产物实测（原始生成物独立复测）';
    const swPart = sw !== '—' ? ` &nbsp;|&nbsp; <b>${sw}</b> · WARP CPU` : '';
    const geoPart = isFiniteNum(rt.drawCalls) ? ` &nbsp;|&nbsp; <b>${fmtInt(rt.drawCalls)}</b> draws · <b>${fmtInt(rt.triangles)}</b> tris` : '';
    return `<article class="run-card">
  ${cover}
  <div class="run-body">
    <div class="run-top"><span class="pill ${s.isBaseline ? 'gold' : ''}">${s.isBaseline ? '★ BASELINE · RUN #001' : 'RUN #' + html(runNo)}</span><span class="mono dim">${html(s.runId)}</span><span class="pill ${s.status === 'completed' ? 'green' : 'amber'}">${html(s.status)}</span></div>
    <h3>${html(s.title)}</h3>
    <div class="model-line"><strong>${html(s.model.displayName)}</strong><span class="mono dim">${html(s.model.provider)}/${html(s.model.modelId)}</span></div>
    <p class="desc">${html(s.evaluation.summary)}</p>
    <div class="metrics">
      <div><span>墙钟跨度</span><b>${fmtDuration(s.totals.wallSeconds)}</b></div>
      <div><span>输出 tokens</span><b>${fmtInt(s.totals.outputTokens)}</b></div>
      <div><span>平均解码</span><b>${fmtNum(s.totals.averageDecodeTokensPerSecond, 1)} <small>tok/s</small></b></div>
      <div><span>模型回复 / 工具</span><b>${s.totals.modelMessages} <small>/</small> ${s.totals.toolCalls}</b></div>
    </div>
    <div class="chips">
      <span>reasoning <b>${html(s.inference.reasoningEffort)}${s.inference.reasoningEffortMapped ? ' → ' + html(s.inference.reasoningEffortMapped) : ''}</b></span>
      <span>harness preset <b>${html(s.inference.harnessPreset || '—')}</b></span>
      <span>maxTokens <b>${s.inference.maxTokens}</b></span>
      <span>KV <b>${html(s.inference.kvCacheType || '—')}</b></span>
      <span>服务端上下文 <b>${html(s.inference.serverMaxContext ?? '—')}</b></span>
      <span>采样参数 <b>${s.inference.samplingStatus === 'not-recorded' ? '未记录' : html(s.inference.samplingStatus)}</b></span>
    </div>
    <div class="artifact-strip"><span>${rtLabel}</span> <b>${rt.hardwareFps ?? '—'} fps</b> · 硬件 GPU${swPart}${geoPart}</div>
    <div class="links">
      ${demoHref ? `<a class="btn primary" href="${html(demoHref)}">▶ 打开生成物</a>` : ''}
      <a class="btn" href="${repoBlob}experiments/runs/${html(s.runId)}/README.md">Run 报告</a>
      <a class="btn" href="${repoBlob}${html(s.recordPath)}">record.json</a>
      <a class="btn" href="${repoBlob}${html(s.prompt.file)}">原始提示词</a>
      <a class="btn" href="${repoBlob}experiments/COMPARISON.md">Markdown 对比表</a>
    </div>
  </div>
</article>`;
  }).join('\n');

  const comparison = [...groups.entries()].map(([key, rows]) => {
    const body = rows.map((s) => {
      const o = s.evaluation.objective, rt = s.evaluation.finalArtifactRuntime;
      const yn = (v) => (v === true ? '<span class="ok">✓ 是</span>' : v === false ? '<span class="bad">✗ 否</span>' : '<span class="dim">—</span>');
      return `<tr>
<td><div class="mono">${s.isBaseline ? '★ ' : ''}${html(s.runId)}</div><div class="dim small">${html(s.createdAt.slice(0, 10))}</div></td>
<td><b>${html(s.model.displayName)}</b><div class="dim small mono">${html(s.model.provider)}/${html(s.model.modelId)}</div></td>
<td>${html(s.deployment.runtime)}<div class="dim small">${html(s.deployment.precision || '—')} · ${html(s.inference.kvCacheType || '—')}</div></td>
<td><span class="mono">${html(s.inference.reasoningEffort)}${s.inference.reasoningEffortMapped ? ' → ' + html(s.inference.reasoningEffortMapped) : ''}</span><div class="dim small">preset ${html(s.inference.harnessPreset || '—')} · maxTokens ${s.inference.maxTokens} · T/top_p ${s.inference.temperature === null ? '未记录' : html(s.inference.temperature) + ' / ' + html(s.inference.topP)}</div></td>
<td><span class="pill ${s.status === 'completed' ? 'green' : 'amber'}">${html(s.status)}</span></td>
<td class="num">${fmtDuration(s.totals.wallSeconds)}</td>
<td class="num">${fmtInt(s.totals.outputTokens)}</td>
<td class="num">${fmtNum(s.totals.averageDecodeTokensPerSecond, 1)}</td>
<td>${o.noBuildStep ? '<span class="ok">✓ 无需构建 · 原生直跑</span>' : yn(o.viteBuildPassed)}</td>
<td>${yn(o.offlineOpenVerified)}</td>
<td class="num">${rt.hardwareFps ?? '—'}<div class="dim small">WARP ${rt.softwareFps ? Math.min(...rt.softwareFps) + '–' + Math.max(...rt.softwareFps) : '—'} fps</div></td>
<td>${s.evaluation.rubricStatus === 'scored' ? '<span class="ok">已评分</span>' : '<span class="dim">待评分 · null</span>'}</td>
</tr>`;
    }).join('\n');
    return `<div class="group">
<div class="group-head"><h3><code>${html(key)}</code> <span class="dim">${html(rows[0].prompt.label)}</span></h3><span class="dim small">${rows[0].prompt.characters} 字符 · SHA-256 ${html(short(rows[0].prompt.sha256, 10, 6))}</span></div>
${rows.length < 2 ? `<div class="waiting">当前该提示词组只有 1 条${rows[0].isBaseline ? '基线' : ''}记录。再登记同一 <code>prompt.id@version</code> 的新 run（换模型、量化、reasoning、maxTokens…），会自动成为这里的第二行，无需改页面。</div>` : ''}
<div class="table-wrap"><table class="compare"><thead><tr><th>Run / 日期</th><th>模型</th><th>运行时 / 精度</th><th>推理调参</th><th>状态</th><th>墙钟</th><th>输出 tokens</th><th>平均 tok/s</th><th>构建</th><th>离线可开</th><th>产物 GPU fps</th><th>人工 Rubric</th></tr></thead><tbody>${body}</tbody></table></div>
</div>`;
  }).join('\n');

  const crossRows = [...index.runs].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)).map((s) => `<tr>
<td><div class="mono">${s.isBaseline ? '★ ' : ''}${html(s.runId)}</div><div class="dim small">${html(s.createdAt.slice(0, 10))} · ${html(s.status)}</div></td>
<td><code>${html(s.prompt.id)}@v${html(s.prompt.version)}</code><div class="dim small" style="max-width:320px;white-space:normal">${html(s.prompt.label)}</div></td>
<td><b>${html(s.model.displayName)}</b><div class="dim small mono">${html(s.model.provider)}/${html(s.model.modelId)} · ${html(s.deployment.runtime)} · preset ${html(s.inference.harnessPreset || '—')} · ${html(s.inference.reasoningEffort)}</div></td>
<td class="num">${fmtDuration(s.totals.wallSeconds)}</td>
<td class="num">${fmtInt(s.totals.outputTokens)}</td>
<td class="num">${fmtNum(s.totals.averageDecodeTokensPerSecond, 1)}</td>
<td class="num">${s.totals.modelMessages} <span class="dim">/</span> ${s.totals.toolCalls}</td>
<td>${s.evaluation.rubricStatus === 'scored' ? '<span class="ok">已评分</span>' : '<span class="dim">待评分 · null</span>'}</td>
</tr>`).join('\n');
  const crossTable = `<div class="table-wrap"><table class="compare"><thead><tr><th>Run / 状态</th><th>提示词版本与任务</th><th>模型 / 运行时</th><th>墙钟</th><th>输出 tokens</th><th>平均 tok/s</th><th>模型回复 / 工具调用</th><th>人工 Rubric</th></tr></thead><tbody>${crossRows}</tbody></table></div>`;
  const publicRuns = index.runs.filter((s) => s.deployment.scope && s.deployment.scope !== 'local-machine');
  const publicSection = publicRuns.length
    ? `<div class="table-wrap"><table class="compare"><thead><tr><th>公开平台 / 模型</th><th>对应本地提示词</th><th>平台公布或实测耗时</th><th>平台公布或实测用量</th><th>产物预览</th><th>Rubric / 备注</th></tr></thead><tbody>${publicRuns.map((s) => `<tr><td><b>${html(s.model.displayName)}</b><div class="dim small mono">${html(s.model.provider)}/${html(s.model.modelId)}</div></td><td><code>${html(s.prompt.id)}@v${html(s.prompt.version)}</code></td><td>${fmtDuration(s.totals.wallSeconds)}</td><td>${fmtInt(s.totals.outputTokens)}</td><td><code>${html(s.runId)}</code></td><td>${s.evaluation.rubricStatus === 'scored' ? '已评分' : '待评分 · null'}</td></tr>`).join('')}</tbody></table></div>`
    : `<div class="waiting"><b>公开平台同题实测：0 条已登记。</b> 目前检查到的工作区生成记录全部来自本地 <code>basalt/qwen4</code>；没有把任何公开平台的宣传跑分或不同提示词的结果冒充同题对照。席位、字段与公平比较规则已就绪，录入后会自动出现在此表。</div>`;

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="generator" content="scripts/experiments.mjs · npm run bench:sync">
<title>本地模型前端极限评测场 · Local Model Frontend Arena</title>
<style>
:root{--bg:#0d0b09;--panel:#17130f;--panel2:#1e1812;--line:#3a2e21;--gold:#f2b45a;--gold2:#ffd591;--text:#efe6d3;--dim:#a6977f;--green:#7ed99a;--amber:#ffb45e;--red:#ff7b72;--blue:#7cc4ff;--mono:ui-monospace,"Cascadia Code",Consolas,"Courier New",monospace}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:radial-gradient(1200px 520px at 10% -10%,#3a2110 0%,transparent 60%),radial-gradient(900px 480px at 100% 0,#172033 0%,transparent 55%),var(--bg);color:var(--text);font-family:"Segoe UI","Microsoft YaHei","PingFang SC",system-ui,sans-serif;line-height:1.65;font-size:15px}
a{color:var(--gold2);text-decoration:none}a:hover{text-decoration:underline}.wrap{max-width:1240px;margin:0 auto;padding:0 26px}.mono,code{font-family:var(--mono)}code{background:#0b0907;border:1px solid var(--line);border-radius:6px;padding:2px 7px;color:var(--gold2);font-size:.92em}.dim{color:var(--dim)}.small{font-size:12px}.ok{color:var(--green)}.bad{color:var(--red)}
header.hero{padding:28px 0 30px;border-bottom:1px solid var(--line);background:linear-gradient(180deg,rgba(13,11,9,.15),rgba(13,11,9,.72))}
nav.top{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;font-size:13px;margin-bottom:38px}nav.top .links{display:flex;gap:18px;flex-wrap:wrap}.kicker{font:600 12px/1.4 var(--mono);letter-spacing:.24em;color:var(--gold);margin-bottom:12px}h1{font-family:Georgia,"Noto Serif SC","Songti SC",serif;font-size:clamp(34px,5vw,62px);line-height:1.15;margin:0 0 14px;background:linear-gradient(100deg,#fff3d6,#f2b45a 55%,#d9822b);-webkit-background-clip:text;background-clip:text;color:transparent;letter-spacing:.02em}.lead{max-width:880px;color:#d8c9ae;font-size:16.5px;margin:0 0 26px}
.stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}.stat{background:rgba(23,19,15,.86);border:1px solid var(--line);border-radius:13px;padding:14px 16px;box-shadow:0 10px 30px rgba(0,0,0,.22)}.stat .v{font:700 25px/1.25 var(--mono);color:var(--gold2);display:block}.stat .k{font-size:12px;color:var(--dim);letter-spacing:.04em}.stat small{font-size:12px;color:var(--dim);font-weight:400}
main{padding:34px 0 46px}section{margin-bottom:44px}.sec-head{display:flex;align-items:baseline;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:15px}h2{font-family:Georgia,"Noto Serif SC",serif;font-size:26px;margin:0;color:#fff0d5}h3{margin:0;font-size:18px}
.run-card{display:grid;grid-template-columns:minmax(240px,38%) 1fr;background:linear-gradient(160deg,var(--panel2),var(--panel));border:1px solid var(--line);border-radius:17px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.3)}
.cover{width:100%;height:100%;min-height:300px;object-fit:cover;display:block;border-right:1px solid var(--line)}.run-body{padding:21px 24px 22px;min-width:0}.run-top{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin-bottom:11px}.pill{display:inline-flex;align-items:center;border:1px solid var(--line);border-radius:999px;padding:2px 10px;font:600 11px/1.6 var(--mono);letter-spacing:.05em;color:var(--dim)}.pill.gold{color:#221405;background:linear-gradient(180deg,#ffd591,#e6a042);border-color:#ffd591}.pill.green{color:var(--green);border-color:rgba(126,217,154,.35);background:rgba(126,217,154,.08)}.pill.amber{color:var(--amber);border-color:rgba(255,180,94,.35);background:rgba(255,180,94,.08)}
.run-card h3{font-size:23px;color:#fff3dd;margin-bottom:5px}.model-line{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;color:var(--gold2)}.desc{color:#cdbfa7;margin:10px 0 16px;font-size:14px}.metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:14px}.metrics div{background:#100d0a;border:1px solid #2c231a;border-radius:9px;padding:9px 11px;min-width:0}.metrics span{display:block;color:var(--dim);font-size:11px}.metrics b{display:block;color:var(--gold2);font:700 16px/1.45 var(--mono);word-break:break-word}.metrics small{font-weight:400;color:var(--dim);font-size:11px}
.chips{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:13px}.chips span{font-size:11.5px;color:var(--dim);border:1px dashed #3a3025;border-radius:7px;padding:3px 8px;background:rgba(0,0,0,.16)}.chips b{color:#d7c6a7;font-family:var(--mono);font-weight:600}.artifact-strip{font-size:12.3px;color:var(--dim);background:rgba(126,217,154,.055);border:1px solid rgba(126,217,154,.18);border-radius:9px;padding:8px 11px;margin-bottom:15px}.artifact-strip b{color:#b6f0c7;font-family:var(--mono)}.links{display:flex;flex-wrap:wrap;gap:8px}.btn{display:inline-block;border:1px solid var(--line);border-radius:8px;padding:6px 12px;font-size:12.5px;color:#e6d5b5;background:#120f0c;transition:.15s}.btn:hover{text-decoration:none;border-color:var(--gold);color:#fff}.btn.primary{background:linear-gradient(180deg,#8a5a20,#6e4517);border-color:#d99b4a;color:#fff2d8}
.group{margin-bottom:24px}.group-head{display:flex;justify-content:space-between;align-items:baseline;gap:14px;flex-wrap:wrap;margin-bottom:10px}.waiting{border:1px dashed #4d3b27;border-radius:11px;padding:10px 14px;color:#cbb996;background:rgba(242,180,90,.045);font-size:13px;margin-bottom:12px}
.table-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:13px;background:rgba(23,19,15,.8)}table{border-collapse:collapse;width:100%;min-width:1080px}th,td{text-align:left;vertical-align:top;padding:11px 13px;border-bottom:1px solid #2a2119;font-size:13px}th{font:600 11.5px/1.5 var(--mono);letter-spacing:.04em;color:var(--dim);text-transform:uppercase;background:#120f0c;white-space:nowrap}tbody tr:last-child td{border-bottom:0}tbody tr:hover{background:rgba(242,180,90,.035)}td.num{text-align:right;font-family:var(--mono);white-space:nowrap;color:#ffe2ac}th:nth-last-child(-n+4),td:nth-last-child(-n+4){white-space:nowrap}
.dimensions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:11px}.dim-card{border:1px solid var(--line);border-radius:12px;padding:13px 15px;background:rgba(23,19,15,.7)}.dim-card h4{margin:0 0 4px;font-size:14px;color:var(--gold2)}.dim-card p{margin:0;color:var(--dim);font-size:12.5px}
footer{border-top:1px solid var(--line);padding:22px 0 34px;color:var(--dim);font-size:12px}footer .wrap{display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap}
@media(max-width:900px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.run-card{grid-template-columns:1fr}.cover{min-height:0;max-height:300px;border-right:0;border-bottom:1px solid var(--line)}.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.dimensions{grid-template-columns:1fr}.wrap{padding:0 16px}}
</style>
</head>
<body>
<header class="hero"><div class="wrap">
<nav class="top"><div class="links"><a href="./">← Run #001 铁匠街在线体验</a><a href="${repoBlob}README.md">评测总览 README</a><a href="${repoBlob}experiments/COMPARISON.md">Markdown 对比台账</a></div><a href="${repoBlob}experiments/README.md">实验规范 &amp; 新增指南 ↗</a></nav>
<div class="kicker">LOCAL MODEL FRONTEND ARENA · 真实生成 · 极限压力测试</div>
<h1>本地模型前端极限评测场</h1>
<p class="lead">对本地模型的前端 / 实时 3D 生成能力做极限测试：同一台 RTX 5070 Ti 上的本地千问4 35B，换提示词、换框架、换推理档位与预设，逐轮保存原文提示词、耗时、tokens、调试过程与可玩预览；并为公开平台同题对照保留统一席位。</p>
<div class="stats">
<div class="stat"><span class="v">${total.runs}</span><span class="k">已登记 Run</span></div>
<div class="stat"><span class="v">${total.models}</span><span class="k">被测模型</span></div>
<div class="stat"><span class="v">${total.prompts}</span><span class="k">提示词版本</span></div>
<div class="stat"><span class="v">${fmtInt(total.outputTokens)}</span><span class="k">输出 tokens 合计 <small>含推理/工具参数</small></span></div>
<div class="stat"><span class="v">${fmtDuration(total.wallSeconds)}</span><span class="k">墙钟耗时合计</span></div>
</div>
</div></header>
<main class="wrap">
<section>
<div class="sec-head"><h2>注册的 Run</h2><span class="dim small">数据源：experiments/index.json · 由 record.json 自动生成</span></div>
${cards || '<p class="dim">还没有登记任何 run。</p>'}
</section>
<section id="cross">
<div class="sec-head"><h2>跨提示词事实并列</h2><span class="dim small">同一个本地模型的不同题 / 框架 / 预设；只展示事实，不按不同任务排名</span></div>
${crossTable}
<p class="dim small" style="margin:10px 2px 0">不同提示词的目标规模/形态不同：可漫游街区、收藏级微缩工坊、博物馆机械鲸、完整数字孪生、PBR 材质配置器……绝对耗时、tokens、fps 不可直接当作同题优劣；同一 <code>prompt.id@version</code> 的严格对照见下一节（当前已有机械鲸 max vs high 同题双记录）。</p>
</section>
<section id="public-platforms">
<div class="sec-head"><h2>公开平台对照席位</h2><span class="dim small">同题、同版本提示词、同口径证据；未收录就明确显示 0，不用宣传数字充数</span></div>
${publicSection}
<div class="dimensions" style="margin-top:12px">
<div class="dim-card"><h4>要带什么来对照</h4><p>公开平台名称 / 模型版本 / 日期、同一 <code>prompt.id@version</code> 原文哈希、首 token 与总墙钟、可用性、公开的 token/额度信息（未公布记 null）、生成物链接与截图。</p></div>
<div class="dim-card"><h4>公平性怎么保</h4><p>同题才并排；Web UI 与 API 方式分开标注；公开平台不公开推理 tokens 时不拿本地 token 数硬比成本；人工 Rubric 由同一评审标准打分。</p></div>
<div class="dim-card"><h4>当前可确认的事实</h4><p>已审计的 New Runs 全部是本地 <code>basalt/qwen4</code>；公开平台同题生成物尚未提供，故登记 0。协议见 <code>experiments/PUBLIC-PLATFORM-PROTOCOL.md</code>。</p></div>
</div>
</section>
<section id="compare">
<div class="sec-head"><h2>同提示词对比</h2><span class="dim small">只有 <code>prompt.id@version</code> 相同的轮次才并排；不同提示词只做观察，不硬比绝对分。</span></div>
${comparison}
</section>
<section>
<div class="sec-head"><h2>对比维度：预留了什么</h2><span class="dim small">未测 / 未评分字段保持 null，不编造</span></div>
<div class="dimensions">
<div class="dim-card"><h4>① 推理效率与成本感</h4><p>墙钟 / 有效尝试、输出 tokens、未缓存输入、缓存命中、decodeMs、平均 tok/s、模型回复数、工具调用数、中断次数。</p></div>
<div class="dim-card"><h4>② 交付可靠性</h4><p>status、是否完成、构建是否通过、单文件是否交付、离线能否打开、是否需要人工修复、后续改动是否单列。</p></div>
<div class="dim-card"><h4>③ 产物能力（客观）</h4><p>WebGL 是否渲染、硬件 GPU / WARP CPU fps、draw calls、三角面、截图证据、demo 链接、模型原始成绩与发布加固分栏。</p></div>
<div class="dim-card"><h4>④ 人工 Rubric（0–5）</h4><p>instructionCoverage · visualQuality · interaction · codeQuality · robustness；未评分统一 null，状态 not-yet-scored。</p></div>
<div class="dim-card"><h4>⑤ 实验可比性</h4><p>模型 / 量化 / 运行时版本、reasoningEffort、maxTokens、上下文、KV Cache、温度/top_p（未观测则明确未记录）、硬件与驱动。</p></div>
<div class="dim-card"><h4>⑥ 历史可追溯</h4><p>提示词原文 SHA-256、每轮 timeline、产物 producer 归属、Git commit/tag、Release、本机日志与权重路径。</p></div>
<div class="dim-card"><h4>⑦ 公开平台对照</h4><p>同题版本对齐；平台/版本/日期、墙钟、公布或实测用量、预览、人工评分、未知字段 null；未收集不虚填，不把宣传跑分当同题实验。</p></div>
</div>
</section>
</main>
<footer><div class="wrap"><span>生成时间 ${html(index.generatedAt)} · 由 <code>npm run bench:sync</code> 自动重建</span><span>新增一轮：复制 <code>experiments/templates/record.template.json</code> → <code>npm run bench:sync</code> → push</span></div></footer>
</body>
</html>
`;
}

// ---------- 入口 ----------
if (!['sync', 'validate'].includes(command)) {
  console.error('用法：node scripts/experiments.mjs [sync|validate]');
  process.exit(2);
}
const runs = discoverRuns();
if (warnings.length) { console.log(`⚠ ${warnings.length} 条提醒：`); for (const w of warnings) console.log('  - ' + w); }
if (errors.length) {
  console.error(`✗ 实验台账校验失败：${errors.length} 个错误`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
const index = buildIndex(runs);
if (command === 'validate') {
  console.log(`✓ 实验台账校验通过：${runs.length} 个 run，${index.totals.models} 个模型，${index.totals.prompts} 个提示词版本。`);
  for (const r of runs) console.log(`  - ${r.record.runId}: ${r.record.model.provider}/${r.record.model.modelId} · ${r.record.status} · ${fmtDuration(r.record.totals.wallSeconds)} · ${fmtInt(r.record.totals.outputTokens)} output tokens`);
  process.exit(0);
}
const indexOut = JSON.stringify(index, null, 2) + '\n';
writeFileSync(join(EXP, 'index.json'), indexOut, 'utf8');
writeFileSync(join(EXP, 'COMPARISON.md'), buildComparison(index), 'utf8');
writeFileSync(join(ROOT, 'docs', 'benchmark.html'), buildDashboard(index), 'utf8');
console.log(`✓ 已同步 ${runs.length} 个 run：`);
console.log('  - experiments/index.json');
console.log('  - experiments/COMPARISON.md');
console.log('  - docs/benchmark.html');
console.log(`  模型 ${index.totals.models} 个 · 提示词版本 ${index.totals.prompts} 个 · 输出 tokens ${fmtInt(index.totals.outputTokens)} · 墙钟合计 ${fmtDuration(index.totals.wallSeconds)}`);
