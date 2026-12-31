/**
 * Wiki記事に [[ ]] のリンクを付けるときの、前の候補出しと、後の検査。何も書き換えない。
 * 付けるかどうかは、文脈を読んだ人かAIが決める。基準と手順は「掲載データ/記事と画像の書き方.md」の「リンク」にある。
 *   node 記事のリンク.mjs 候補 [記事の名前…]          リンクにできそうな名前を挙げる。名前を省くと全部の記事
 *   node 記事のリンク.mjs 検査 [記事の名前…]          リンクのほかに文章が変わっていないかを、前に取り込んだ写し（掲載データ）と比べる
 *   node 記事のリンク.mjs 検査 記事の名前 元=原稿.md   写しがまだない新しい記事を、リンクを付ける前の原稿と比べる
 * 検査は、文章が変わっていれば終了コード1で終わる。ほかは、人かAIが見て決めるための知らせ。
 */
import fs from 'node:fs';
import path from 'node:path';
import { ARTICLES, COPY, ITEMS, readDocument } from './資料を読む.mjs';
import { convertConfig as config } from './設定/変換の設定.mjs';

const [mode, ...rest] = process.argv.slice(2);
const original = rest.find((a) => a.startsWith('元='))?.slice(2);
const wanted = rest.filter((a) => !a.startsWith('元=')).map((a) => a.replace(/\.md$/, ''));
const stop = (message) => { console.error(message); process.exit(1); };
if (!['候補', '検査'].includes(mode)) stop('使い方：node 記事のリンク.mjs 候補 [記事の名前…]、node 記事のリンク.mjs 検査 [記事の名前…] [元=原稿.md]');
if (original && wanted.length !== 1) stop('元= を使うときは、記事の名前を1つだけ書く');

const list = (v) => (Array.isArray(v) ? v : v ? [v] : []).map(String);
const readAll = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.md') && !config.notItem.test(f)).sort().map((f) => readDocument(path.join(dir, f)));
const articles = readAll(ARTICLES);
const items = readAll(ITEMS);
const targets = wanted.length === 0 ? articles : wanted.map((w) => articles.find((a) => a.meta.name === w || a.file === `${w}.md`) ?? stop(`記事「${w}」がない：${ARTICLES}`));

// ---- 名前 → 行き先。キットと同じく、記事の名前、記事の別名、現行設定DBの順に探す ----
const LINK = /\[\[([^\]|\\]+?)(?:\\?\|([^\]]+?))?\]\]/g;
const known = new Map();
const learn = (docs, place) => {
  for (const { meta } of docs) if (!known.has(meta.name)) known.set(meta.name, { name: meta.name, place, how: '' });
  for (const { meta } of docs) {
    for (const [how, names] of [[config.historicalNamesLabel, list(meta.historical_names)], ['別名', list(meta.aliases)]]) {
      for (const n of names) if (!known.has(n)) known.set(n, { name: meta.name, place, how });
    }
  }
};
learn(articles, '記事');
learn(items, '現行設定DBだけ');
const prefix = `${config.namespace.name}:`;
const find = (target) => known.get(target.startsWith(prefix) ? target.slice(prefix.length) : target);
/** [[記事#見出し]] の、記事の名前だけを取り出す。[[#見出し]] は同じページの中なので空になる */
const pageName = (target) => target.split('#')[0].trim();
/** 行き先の説明。別名とほかの時代の名前は、時代や対象が違うことがあるので、どのページに着くかを書く */
const describe = (hit) => (hit ? `${hit.place}${hit.how ? `、「${hit.name}」の${hit.how}` : ''}` : '記事も項目もない');

// ほかの記事の赤リンク。まだないページの名前を、記事どうしでそろえるために候補に入れる
const wantedPages = new Map();
for (const a of articles) {
  for (const t of [...a.body.matchAll(LINK)].map((x) => pageName(x[1]))) if (t && !find(t) && !t.includes(':')) wantedPages.set(t, [...new Set([...(wantedPages.get(t) ?? []), a.meta.name])]);
}

// ---- 本文を、地の文とそれ以外に分ける ----
/** 1行ずつに分け、地の文かどうかを付ける。見出し、表、「関連項目」のような箇条書きは地の文に数えない。コードと画像は空白にする */
function linesOf(body) {
  const blank = (s) => s.replace(/[^\n]/g, ' ');
  return body.replace(/```[\s\S]*?```|`[^`\n]+`|!\[[^\]]*\]\([^)]*\)|<[^>]+>|https?:\/\/[\w./?=&%#~:+-]+/g, blank).split('\n')
    .map((text, i) => ({ text, line: i + 1, prose: !/^\s*(#|\||[-*] |\d+\. )/.test(text), heading: /^\s*#/.test(text) }));
}
const linksIn = (doc) => linesOf(doc.body).flatMap((l) => [...l.text.matchAll(LINK)].map((m) => ({ target: pageName(m[1]), line: l.line, at: m.index, prose: l.prose }))).filter((l) => l.target);
const pageOf = (target) => find(target)?.name ?? target; // 別名で書いても、同じページなら同じものと数える

// ---- 候補 ----
/** カタカナやひらがなの語の途中に当たったか（「東タナサフサ」の「東タ」、「蔑ろにする」の「ろに」）。漢字の切れ目は分からないので、候補に残す */
function insideWord(text, at, name) {
  const [prev, next] = [text[at - 1] ?? '', text[at + name.length] ?? ''];
  if (/^[ぁ-ん]+$/.test(name)) return /[ぁ-ん]/.test(prev + next);
  const kana = /[ァ-ヴー]/;
  return (kana.test(name[0]) && kana.test(prev)) || (kana.test(name.at(-1)) && kana.test(next));
}
function showCandidates(doc) {
  const self = doc.meta.name;
  const names = [...new Set([...known.keys(), ...wantedPages.keys()])].filter((n) => [...n].length > 1).sort((a, b) => b.length - a.length);
  const found = new Map();
  for (const { text, line, prose, heading } of linesOf(doc.body)) {
    if (heading) continue;
    const plain = text.replace(LINK, (s) => ' '.repeat(s.length)); // もうリンクになっている所は飛ばす
    for (let i = 0; i < plain.length; i++) {
      const name = names.find((n) => plain.startsWith(n, i) && !insideWord(plain, i, n)); // 長い名前を先に当てる
      if (!name) continue;
      if (pageOf(name) === self) { i += name.length - 1; continue; } // この記事自身の名前
      const seen = found.get(name) ?? { count: 0, first: null };
      seen.count++;
      if (!seen.first || (prose && !seen.first.prose)) seen.first = { line, at: i, prose, around: text.slice(Math.max(0, i - 12), i + name.length + 12).trim() };
      found.set(name, seen);
      i += name.length - 1;
    }
  }
  const links = linksIn(doc).filter((l) => l.prose);
  const before = (a, b) => a.line < b.line || (a.line === b.line && a.at < b.at);
  const rows = [...found].filter(([name, { first }]) => first.prose && !links.some((l) => pageOf(l.target) === pageOf(name) && before(l, first)))
    .sort((a, b) => a[1].first.line - b[1].first.line || a[1].first.at - b[1].first.at);
  console.log(`\n# ${self}：候補 ${rows.length}`);
  for (const [name, { count, first }] of rows) {
    const later = links.some((l) => pageOf(l.target) === pageOf(name)) ? '、もっと後ろにリンクがある' : '';
    const from = wantedPages.has(name) ? `、「${wantedPages.get(name).join('」「')}」に赤リンクがある` : '';
    console.log(`- ${name}（本文${first.line}行目、${count}か所。${describe(known.get(name))}${from}${later}）：…${first.around}…`);
  }
}

// ---- 検査 ----
const withoutLinks = (body) => body.replace(LINK, (_, target, label) => label ?? target);
/** 1文字だけ違うか、記号や空白だけが違う名前。数字だけの違い（第一次と第二次など）は別のものとして扱う */
function looksLike(a, b) {
  const tidy = (s) => s.normalize('NFKC').replace(/[・＝=\s\-‐ー－]/g, '');
  const [x, y] = [[...tidy(a)], [...tidy(b)]];
  if (x.join('') === y.join('')) return true;
  if (Math.min(x.length, y.length) < 4 || Math.abs(x.length - y.length) > 1) return false;
  let s = 0;
  while (s < x.length && s < y.length && x[s] === y[s]) s++;
  let e = 0;
  while (e < x.length - s && e < y.length - s && x[x.length - 1 - e] === y[y.length - 1 - e]) e++;
  const [dx, dy] = [x.slice(s, x.length - e), y.slice(s, y.length - e)];
  if (/^[\d一二三四五六七八九十]*$/.test([...dx, ...dy].join(''))) return false;
  return Math.max(dx.length, dy.length) === 1 || (dx.length === 2 && dy.length === 2 && dx[0] === dy[1] && dx[1] === dy[0]); // 2つ目は、隣どうしの入れ替わり
}
function check(doc) {
  console.log(`\n# ${doc.meta.name}`);
  const beforeFile = original ?? path.join(COPY, '記事', doc.file);
  let changed = false;
  if (!fs.existsSync(beforeFile)) console.log(`- 比べる元がない。リンクを付ける前の原稿を 元= で渡す`);
  else {
    const raw = fs.readFileSync(beforeFile, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    const old = withoutLinks(raw.startsWith('---\n') ? readDocument(beforeFile).body : raw.trim()).split('\n');
    const now = withoutLinks(doc.body).split('\n');
    const gone = old.filter((l) => l.trim() && !now.includes(l));
    const fresh = now.filter((l) => l.trim() && !old.includes(l));
    changed = old.filter((l) => l.trim()).join('\n') !== now.filter((l) => l.trim()).join('\n');
    console.log(changed ? '- 【違う】リンクのほかに、文章が変わっている' : '- 文章は、リンクのほかは同じ');
    for (const l of gone) console.log(`    前：${l}`);
    for (const l of fresh) console.log(`    今：${l}`);
  }
  const links = linksIn(doc);
  const byTarget = new Map();
  for (const l of links) byTarget.set(l.target, [...(byTarget.get(l.target) ?? []), l]);
  for (const target of byTarget.keys()) {
    const hit = find(target);
    if (target.includes(':') && !target.startsWith(prefix)) continue; // ヘルプなど、ほかの名前空間
    if (hit && !hit.how) continue;
    const near = hit ? [] : [...new Set([...known.keys(), ...wantedPages.keys()])].filter((n) => n !== target && looksLike(n, target));
    console.log(`- ${hit ? '別名でつながる' : '赤リンク'}：${target}（${describe(hit)}）${near.length > 0 ? `【似た名前がある：${near.join('、')}】` : ''}`);
  }
  const pages = new Map();
  for (const l of links.filter((x) => x.prose)) pages.set(pageOf(l.target), [...(pages.get(pageOf(l.target)) ?? []), l.line]);
  for (const [page, lines] of pages) if (lines.length > 1) console.log(`- 本文で2回以上リンクしている：${page}（本文${lines.join('、')}行目）`);
  return changed;
}

if (mode === '候補') {
  console.log(`記事 ${articles.length}、項目 ${items.length}、まだないページ ${wantedPages.size} の名前と照らした。どれも候補なので、文脈を読んで決める。候補にない固有名詞は、本文から拾う。`);
  targets.forEach(showCandidates);
} else if (targets.map(check).some(Boolean)) process.exitCode = 1;
