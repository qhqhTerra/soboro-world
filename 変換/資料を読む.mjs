/** front matter 付きMarkdownを読む。取り込みと変換の両方で使う。 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
/** このPCでの場所を書いたファイル。GitHubには上げていないので、ないこともある */
const placeFile = path.join(HERE, '設定', '正本の場所.mjs');
const place = fs.existsSync(placeFile) ? await import(pathToFileURL(placeFile).href) : {};
/** キットの場所。上のファイルに書いていなければ、soboro-world の隣の wiki-kit/soboro-engine */
export const KIT = place.kit ?? path.join(HERE, '..', '..', 'wiki-kit', 'soboro-engine');
/** 変換の結果を書き出す場所。作るたびに全部書き直すので、正本のフォルダには置かず、キットの隣に置く */
export const OUT = path.join(KIT, '..', '変換したデータ');
/** 掲載データの置き場。items、beta、記事 は、現行設定DB、設定変遷DB、Wiki記事の写し */
export const COPY = path.join(HERE, '..', '掲載データ');
/** 記事を書く場所と項目の場所。正本があれば正本、GitHubから写しを取った人のところでは掲載データ */
export const ARTICLES = place.sources?.articles ?? path.join(COPY, '記事');
export const ITEMS = place.sources?.items ?? path.join(COPY, 'items');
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
