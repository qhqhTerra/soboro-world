/** front matter 付きMarkdownを読む。取り込みと変換の両方で使う。 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const KIT = path.join(HERE, '..', '..', 'wiki-kit', 'soboro-engine');
/** 掲載データの置き場。記事 と 画像 は直接直す正本、items と beta は真DBとβ版の写し */
export const COPY = path.join(HERE, '..', '掲載データ');
export const yaml = createRequire(path.join(KIT, 'package.json'))('js-yaml');

export function readDocument(filePath) {
  const text = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`front matter がない：${filePath}`);
  let meta;
  try {
    meta = yaml.load(m[1], { schema: yaml.CORE_SCHEMA }); // CORE_SCHEMA は日付を文字列のまま読む
  } catch (err) {
    throw new Error(`front matter が読めない：${filePath}\n${err.message}`);
  }
  return { file: path.basename(filePath), text, meta: meta ?? {}, body: m[2].replace(/^\s*# .+\n/, '').trim() };
}
