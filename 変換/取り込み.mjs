/**
 * 正本（現行設定DBと設定変遷DB）→ 掲載データ の取り込み。正本は書き換えない。
 *   node 取り込み.mjs            正本との違いを見るだけ
 *   node 取り込み.mjs 書き込む   掲載データを正本に合わせる
 * 掲載データは正本の写しなので、直接は直さない。正本を直してから、もう一度取り込む。
 * どのファイルを取り込むかは「設定/変換の設定.mjs」、正本の場所は「設定/正本の場所.mjs」にある。
 */
import fs from 'node:fs';
import path from 'node:path';
import { COPY, readDocument } from './資料を読む.mjs';
import { convertConfig as config } from './設定/変換の設定.mjs';
import { sources } from './設定/正本の場所.mjs';

const mode = process.argv[2];
if (mode && mode !== '書き込む') {
  console.error('使い方：node 取り込み.mjs（見るだけ）、node 取り込み.mjs 書き込む');
  process.exit(1);
}

const problems = [];
function readSource(label, files, idKey, required) {
  if (files.length === 0) problems.push(`${label}：取り込むファイルがない。正本の場所を確かめる`);
  const docs = [];
  const seen = new Map();
  for (const f of files) {
    let doc;
    try {
      doc = readDocument(f);
    } catch (err) {
      problems.push(err.message);
      continue;
    }
    docs.push(doc);
    const id = doc.meta[idKey];
    for (const key of required) if (!doc.meta[key]) problems.push(`${doc.file}：${key} がない`);
    if (id && !/^[a-z0-9-]+$/.test(id)) problems.push(`${doc.file}：${idKey}「${id}」は英小文字、数字、ハイフンだけにする`);
    for (const key of [`${idKey}「${id}」`, `ファイル名「${doc.file}」`]) {
      if (seen.has(key)) problems.push(`${f}：${key}が ${seen.get(key)} と重なっている`);
      seen.set(key, f);
    }
  }
  return docs;
}

const items = readSource('現行設定DB', fs.readdirSync(sources.items)
  .filter((f) => f.endsWith('.md') && !config.notItem.test(f))
  .map((f) => path.join(sources.items, f)), 'id', ['id', 'name', 'type', 'region', 'updated']);
for (const { file, meta } of items) {
  if (meta.region && !config.regions[meta.region]) problems.push(`${file}：地域「${meta.region}」が「変換の設定」にない`);
  if (meta.type && !config.types[meta.type]) problems.push(`${file}：種別「${meta.type}」が「変換の設定」にない`);
}
const beta = readSource('設定変遷DB', fs.readdirSync(sources.beta, { recursive: true }).map(String)
  .filter((f) => config.beta.filePattern.test(path.basename(f)))
  .map((f) => path.join(sources.beta, f)), 'doc_id', ['doc_id']);

// 正本に問題があれば、掲載データに触る前に止まる
if (problems.length > 0) {
  console.error(`正本に問題があるので、取り込まずに止めた：\n${problems.map((p) => `- ${p}`).join('\n')}`);
  process.exit(1);
}

let total = 0;
for (const [name, docs] of [['items', items], ['beta', beta]]) {
  const dir = path.join(COPY, name);
  fs.mkdirSync(dir, { recursive: true });
  const before = new Map(fs.readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));
  const now = new Set(docs.map((d) => d.file));
  const added = docs.filter((d) => !before.has(d.file));
  const changed = docs.filter((d) => before.has(d.file) && before.get(d.file) !== d.text);
  const removed = [...before.keys()].filter((f) => !now.has(f));
  total += added.length + changed.length + removed.length;
  console.log(`${name}：${docs.length}ファイル（追加 ${added.length}、変更 ${changed.length}、削除 ${removed.length}）`);
  for (const d of added) console.log(`  追加 ${d.file}`);
  for (const d of changed) console.log(`  変更 ${d.file}`);
  for (const f of removed) console.log(`  削除 ${f}`);
  if (mode === '書き込む') {
    for (const d of [...added, ...changed]) fs.writeFileSync(path.join(dir, d.file), d.text);
    for (const f of removed) fs.rmSync(path.join(dir, f));
  }
}
if (mode === '書き込む') console.log('掲載データを正本に合わせた。');
else if (total > 0) console.log('見ただけで、まだ書き込んでいない。反映するときは node 取り込み.mjs 書き込む');
