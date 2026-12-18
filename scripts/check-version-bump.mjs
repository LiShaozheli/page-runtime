#!/usr/bin/env node
/**
 * pre-commit 校验：暂存区里的 package.json 版本必须与 HEAD 不同。
 * 由 .githooks/pre-commit 调用；任何提交（包括文档修正）都至少升一个 patch。
 */
import { execFileSync } from 'node:child_process';

function readVersion(ref) {
  try {
    const raw = execFileSync('git', ['show', ref], { encoding: 'utf8' });
    return JSON.parse(raw).version;
  } catch {
    return null;
  }
}

const previous = readVersion('HEAD:package.json');
const staged = readVersion(':package.json');

if (!previous) {
  // 首次提交没有 HEAD，不拦截。
  process.exit(0);
}
if (!staged) {
  console.error('提交被拦截：暂存区缺少 package.json，无法校验版本号。');
  process.exit(1);
}
if (previous === staged) {
  console.error(
    `提交被拦截：版本号仍是 ${staged}。请先运行 npm run version:patch（或 version:minor / version:major），并把 package.json / package-lock.json 一起暂存。`,
  );
  process.exit(1);
}
console.log(`版本检查通过：${previous} -> ${staged}`);
