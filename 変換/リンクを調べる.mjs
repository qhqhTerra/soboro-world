/**
 * 最後に「node 作る.mjs」で作ったサイトの、リンク切れと、変換されずに残った記号を調べる。何も書き換えない。
 *   node リンクを調べる.mjs              問題があれば一覧を出し、終了コード1で終わる
 *   node リンクを調べる.mjs フォルダ     別の場所にあるサイトを調べる
 * 記事のない [[ ]] の赤リンクは、Wikiの仕様なので問題に数えない。
 */
import fs from 'node:fs';
import path from 'node:path';
import { KIT } from './資料を読む.mjs';
import { siteConfig } from './設定/site.config.mjs';

const dist = path.resolve(process.argv[2] ?? path.join(KIT, 'dist'));
const base = siteConfig.basePath;
const files = fs.existsSync(dist) ? fs.readdirSync(dist, { recursive: true }).map((f) => path.join(dist, String(f))).filter((f) => f.endsWith('.html')) : [];
const pages = new Map(files.map((f) => [f, fs.readFileSync(f, 'utf8')]));
if (![...pages.values()].some((h) => h.includes(`href="${base}/`))) {
  console.error(`素幌世界のサイトがない：${dist}\n先に node 作る.mjs を実行する`);
  process.exit(1);
}

const plain = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'");
const ids = new Map([...pages].map(([f, h]) => [f, new Set([...h.matchAll(/\sid="([^"]*)"/g)].map((m) => plain(m[1])))]));
const isFile = (f) => fs.existsSync(f) && fs.statSync(f).isFile();
const problems = new Map(); // 問題 → 見つかったページ
const add = (problem, page) => problems.set(problem, [...(problems.get(problem) ?? []), path.relative(dist, page)]);

let links = 0;
for (const [page, html] of pages) {
  const smaller = [...html.matchAll(/\ssrcset="([^"]*)"/g)].flatMap((m) => m[1].split(', ').map((s) => s.split(' ')[0])); // 画像の縮小版
  for (const raw of [...[...html.matchAll(/\s(?:href|src)="([^"]*)"/g)].map((m) => m[1]), ...smaller]) {
    const url = plain(raw);
    if (/^(https?:|mailto:|data:|\/\/)/.test(url)) continue;
    links++;
    const [address, fragment] = url.split('#');
    const file = address.split('?')[0];
    let target = page;
    if (file) {
      if (file !== base && !file.startsWith(`${base}/`)) {
        add(`${url}：${base} の外を指している`, page);
        continue;
      }
      const to = path.join(dist, decodeURIComponent(file.slice(base.length)));
      target = [to, path.join(to, 'index.html'), `${to.replace(/[\\/]$/, '')}.html`].find(isFile);
      if (!target) {
        add(`${url}：行き先がない`, page);
        continue;
      }
    }
    if (fragment && ids.has(target) && !ids.get(target).has(decodeURIComponent(fragment))) add(`${url}：行き先のページに、その見出しがない`, page);
  }
  const text = html.replace(/<(script|style|code|pre)\b[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  for (const m of text.matchAll(/.{0,20}(?:\[\[|\[\^|\*\*|undefined).{0,20}/g)) add(`記号が残っている：${m[0]}`, page);
}

console.log(`HTML ${pages.size}、サイト内のリンクと画像 ${links}、問題 ${problems.size}種`);
for (const [problem, where] of problems) console.log(`- ${problem}\n    ${where.slice(0, 3).join('、')}${where.length > 3 ? ` ほか${where.length - 3}` : ''}`);
process.exitCode = problems.size > 0 ? 1 : 0;
