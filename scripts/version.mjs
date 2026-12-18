#!/usr/bin/env node
/**
 * 版本号升级脚本（唯一修改入口）。
 *
 * 用法：
 *   npm run version:patch            // 0.3.1 -> 0.3.2
 *   npm run version:minor            // 0.3.1 -> 0.4.0
 *   npm run version:major            // 0.3.1 -> 1.0.0
 *   node scripts/version.mjs 1.2.3   // 指定版本
 *
 * 只改两处存储：package.json 与 package-lock.json 根条目的 version。
 * 源码、Demo、编辑器通过构建占位符 __APP_VERSION__ 自动读取，无需逐个修改。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkgPath = path.join(root, 'package.json');
const lockPath = path.join(root, 'package-lock.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const oldVersion = pkg.version;
const mode = process.argv[2] || 'patch';
const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(oldVersion);
if (!match) {
  console.error(`当前 package.json 版本不是 x.y.z 格式：${oldVersion}`);
  process.exit(1);
}

let nextVersion;
if (['patch', 'minor', 'major'].includes(mode)) {
  const [major, minor, patch] = match.slice(1).map(Number);
  nextVersion =
    mode === 'major'
      ? `${major + 1}.0.0`
      : mode === 'minor'
        ? `${major}.${minor + 1}.0`
        : `${major}.${minor}.${patch + 1}`;
} else if (/^\d+\.\d+\.\d+$/.test(mode)) {
  nextVersion = mode;
} else {
  console.error(`未知版本参数：${mode}（可用 patch / minor / major / x.y.z）`);
  process.exit(1);
}

if (nextVersion === oldVersion) {
  console.error(`版本号未变化：${oldVersion}`);
  process.exit(1);
}

pkg.version = nextVersion;
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');

if (fs.existsSync(lockPath)) {
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  lock.version = nextVersion;
  if (lock.packages && lock.packages['']) {
    lock.packages[''].version = nextVersion;
  }
  fs.writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`, 'utf8');
}

console.log(`版本号已更新：${oldVersion} -> ${nextVersion}（package.json / package-lock.json）`);
