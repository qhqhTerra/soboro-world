/**
 * 掲載データ（1項目1ファイルのMarkdown）を、汎用キットの data/ の形に変換する。正本は書き換えない。
 * 読むだけの場所：soboro-world/掲載データ（現行設定DB、設定変遷DB、Wiki記事と画像の写し）。書き出す場所：キットの隣の「変換したデータ」。
 * 言葉と決まりは「設定/変換の設定.mjs」にある。使い方：node 変換.mjs（後ろに「節を見る」と付けると、設定変遷DBの資料のどの節につないだかも出す）
 */
import fs from 'node:fs';
import path from 'node:path';
import { COPY, HERE, OUT, readDocument, yaml } from './資料を読む.mjs';
import { convertConfig as config } from './設定/変換の設定.mjs';
import { linkSections, readSections } from './節を探す.mjs';

const { namespace, regions: REGIONS, types: TYPES, beta: betaConfig } = config;
const dump = (v) => yaml.dump(v, { lineWidth: -1 });
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []).map(String);
const warnings = [];

const readAll = (dir) =>
  fs.readdirSync(path.join(COPY, dir)).filter((f) => f.endsWith('.md')).sort().map((f) => readDocument(path.join(COPY, dir, f)));
const items = readAll('items');
const beta = readAll('beta').map((d) => {
  const [, number, title] = d.file.match(betaConfig.filePattern);
  return { ...d, id: d.meta.doc_id, number, name: title.replace(/_/g, ' '), sections: readSections(d.body) };
});

// ---- Wiki記事。書き間違いがあれば、書き出す前に止まる ----
const articles = fs.existsSync(path.join(COPY, '記事')) ? readAll('記事') : [];
const problems = [];
const usedIds = new Set([...items.map((d) => `${namespace.id}-${d.meta.id}`), ...beta.map((d) => d.id)]);
const usedNames = new Set();
for (const { file, meta } of articles) {
  for (const key of ['id', 'name', 'type', 'region']) if (!meta[key]) problems.push(`${file}：${key} がない`);
  if (meta.id && !/^[a-z0-9-]+$/.test(meta.id)) problems.push(`${file}：id「${meta.id}」は英小文字、数字、ハイフンだけにする`);
  if (usedIds.has(meta.id)) problems.push(`${file}：id「${meta.id}」が、ほかのページと重なっている`);
  if (usedNames.has(meta.name)) problems.push(`${file}：name「${meta.name}」が、ほかの記事と重なっている`);
  if (meta.region && !REGIONS[meta.region]) problems.push(`${file}：地域「${meta.region}」が「変換の設定」にない`);
  if (meta.type && !TYPES[meta.type]) problems.push(`${file}：種別「${meta.type}」が「変換の設定」にない`);
  const history = Array.isArray(meta.edit_history) ? meta.edit_history : [];
  if (history.length === 0 || history.some((h) => !h?.date || !h?.editor)) problems.push(`${file}：edit_history に、date と editor のある記録がない`);
  usedIds.add(meta.id);
  usedNames.add(meta.name);
}
if (problems.length > 0) {
  console.error(`記事に問題があるので、変換せずに止めた：\n${problems.map((p) => `- ${p}`).join('\n')}`);
  process.exit(1);
}

// ---- 名前か別名 → 現行設定DBの項目（項目名が先、別名が後） ----
const fullName = (name) => `${namespace.name}:${name}`;
const itemByName = new Map(items.map((d) => [d.meta.name, d.meta.name]));
for (const { meta } of items) {
  for (const a of [...list(meta.aliases), ...list(meta.historical_names)]) if (!itemByName.has(a)) itemByName.set(a, meta.name);
}
/** [[A]] と [[A|B]]（表の中では [[A\|B]]）を、[[データベース:項目名|表示]] にする。項目がなければ赤リンクのまま残す。 */
const linkItems = (body) =>
  body.replace(/\[\[([^\]|\\]+?)(?:\\?\|([^\]]+?))?\]\]/g, (full, target, label) => {
    const hit = itemByName.get(target.trim());
    if (!hit) return label ? `[[${target}|${label}]]` : full;
    return `[[${fullName(hit)}|${(label ?? target).trim()}]]`;
  });

// ---- 設定変遷DBの資料への案内 ----
const linked = []; // つないだ節
const unlinked = []; // 節が見つからず、資料の先頭へのリンクだけになった案内
const findBeta = (key) => beta.find((b) => [b.name, b.number].includes(key) || b.name === `${key}${betaConfig.mentionSuffix}`);
/** 案内の文の中の節もつなぐ。資料の名前の後の「（S01）」「の」は飛ばし、「：」か括弧の閉じか次のリンクまでを見る。 */
const linkBetaMentions = (body, file) =>
  betaConfig.mentions.reduce((text, pattern) => {
    const withTail = new RegExp(`${pattern.source}((?:（(?:S\\d+[a-z]?|SOBORO_\\w+)）)?の?)((?:(?!\\[\\[)[^：）|\\n]){0,80})`, pattern.flags);
    return text.replace(withTail, (full, key, joint, tail) => {
      const mention = full.slice(0, full.length - joint.length - tail.length);
      const doc = findBeta(key);
      if (!doc) warnings.push(`${file}：案内「${mention}」の資料が見つからない`);
      if (!doc) return full;
      return `[[${doc.id}|${mention.replace(/`/g, '').trim()}]]${joint}${linkSections(tail, doc, linked)}`;
    });
  }, body);

/** derived_from（例：soboro-04-oihhi-kajiya [531]）を、読める名前と、該当する節へのリンクの箇条書きにする。 */
function sourceLine(raw, file) {
  const [id, ...rest] = raw.split(' ');
  const where = rest.length > 0 ? `：${rest.join(' ')}` : '';
  const doc = beta.find((b) => b.id === id);
  if (doc) {
    const before = linked.length;
    const sections = linkSections(where, doc, linked);
    if (where && linked.length === before) unlinked.push(`${file}：${raw}`);
    return `- [[${doc.id}|${betaConfig.label}「${doc.name}」]]${sections}`;
  }
  if (!config.otherSources[id]) warnings.push(`${file}：derived_from「${raw}」の資料が分からない`);
  return `- ${config.otherSources[id] ?? id}${where}`;
}

// ---- 書き出し ----
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const save = (name, value) => fs.writeFileSync(path.join(OUT, name), typeof value === 'string' ? value : dump(value));
function saveEntity(id, meta, body, kind = 'factsheet') {
  fs.mkdirSync(path.join(OUT, 'entities', id), { recursive: true });
  save(path.join('entities', id, 'meta.yaml'), { id, ...meta });
  // factsheet は「データベースの項目」、article は人が書いたWiki記事
  save(path.join('entities', id, 'body.md'), `---\nbody_kind: ${kind}\n---\n${body}\n`);
}

for (const { file, meta: m, body } of items) {
  if (!REGIONS[m.region] || !TYPES[m.type]) throw new Error(`${file}：地域「${m.region}」か種別「${m.type}」の対応がない`);
  const former = list(m.historical_names);
  const aliases = list(m.aliases).filter((a) => a !== m.name && !former.includes(a));
  const sources = list(m.derived_from).map((s) => sourceLine(s, file));
  const article = articles.find((a) => a.meta.name === m.name || a.meta.id === m.id); // 同じ対象の記事は、名前か id が同じ
  // ほかの時代の名前は aliases にも入れる。記事に [[ほかの時代の名前]] と書いたときにも、赤リンクの横に項目へのリンクを出すため
  saveEntity(`${namespace.id}-${m.id}`, {
    namespace: namespace.id,
    name: m.name,
    ...(m.sort_key ? { sort_key: String(m.sort_key) } : {}), // 並べ替えの読み。書いてあれば渡すだけで、ここでは作らない
    ...(aliases.length + former.length > 0 ? { aliases: [...aliases, ...former] } : {}),
    ...(m.former_ids ? { former_ids: list(m.former_ids).map((id) => `${namespace.id}-${id}`) } : {}), // 前のid。古いURLから今のページへ送る
    type: m.type,
    region: m.region,
    ...(m.start_year || m.end_year ? { era: `${m.start_year ?? ''}〜${m.end_year ?? ''}` } : {}),
    ...(former.length > 0 ? { extra_infobox: { [config.historicalNamesLabel]: former } } : {}),
    categories: [REGIONS[m.region], TYPES[m.type]],
    link_mode: 'explicit_only',
    ...(config.itemLicense ? { license: config.itemLicense } : {}),
    ...(m.type === config.ideaType ? { labels: ['idea'] } : {}),
    edit_history: [{
      date: String(m.updated),
      editor: String(m.updated_by ?? config.defaultEditor),
      ...(m.recorded_by ? { recorded_by: String(m.recorded_by) } : {}),
      summary: String(m.update_note ?? config.defaultUpdateNote),
    }],
  }, [
    ...(article ? [`> ${config.articleLead}：[[${article.meta.name}]]`] : []),
    linkBetaMentions(linkItems(body), file),
    ...(sources.length > 0 ? [`## ${config.sourcesHeading}`, sources.join('\n')] : []),
  ].join('\n\n'));
}
for (const b of beta) {
  saveEntity(b.id, {
    name: b.name, ...(b.meta.sort_key ? { sort_key: String(b.meta.sort_key) } : {}), type: `${betaConfig.label}の資料`, categories: ['beta'], link_mode: 'explicit_only', labels: ['beta'],
    ...(betaConfig.license ? { license: betaConfig.license } : {}),
  }, `> ${betaConfig.notice}\n\n${linkItems(b.body)}`);
}

// 記事。ここで扱わない欄（edit_history、license、extra_infobox など）は、書かれたとおりにキットへ渡す
// 画像の場所を、キットの書き方に直す。``` や ` で囲んだところは、書いたとおりに見せるので触らない
const toKitImage = (text) => text.split(/(```[\s\S]*?```|`[^`\n]+`)/)
  .map((part, i) => (i % 2 ? part : part.replace(/(\]\(<?|src=")画像\//g, '$1/media/'))).join('');
for (const { file, meta, body } of articles) {
  const { id, historical_names: former, start_year: start, end_year: end, image, ...rest } = meta;
  const aliases = [...new Set([...list(meta.aliases), ...list(former)])];
  saveEntity(id, {
    ...rest,
    ...(aliases.length > 0 ? { aliases } : {}),
    ...(start || end ? { era: `${start ?? ''}〜${end ?? ''}` } : {}),
    ...(image ? { infobox_images: [{ ...image, file: `/media/${image.file}` }] } : {}),
    categories: [REGIONS[meta.region], TYPES[meta.type]],
    link_mode: 'explicit_only',
  }, toKitImage(linkBetaMentions(body, file)), 'article');
}
// 画像と、その投稿者や出典を書いた一覧
const imageDir = path.join(COPY, '記事', '画像');
const imageFiles = fs.existsSync(imageDir)
  ? fs.readdirSync(imageDir, { recursive: true }).map(String).filter((f) => path.basename(f) !== 'desktop.ini' && fs.statSync(path.join(imageDir, f)).isFile()) : [];
for (const f of imageFiles) {
  const to = path.join(OUT, ...(f === config.imageInfoFile ? ['media.yaml'] : ['media', f]));
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(path.join(imageDir, f), to);
}
// ヘルプと案内ページ。サイトの一部なので、正本からは取り込まず、「設定」の中のフォルダから直接読む
const saveSitePages = ({ folder, namespace: { id: ns } }) => {
  const dir = path.join(HERE, '設定', folder);
  const pages = fs.readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md').map((f) => readDocument(path.join(dir, f)))
    .sort((a, b) => a.meta.order - b.meta.order);
  for (const { meta: { id, order, ...rest }, body } of pages) {
    saveEntity(`${ns}-${id}`, { ...rest, namespace: ns, link_mode: 'explicit_only' }, toKitImage(body), 'article');
  }
  return pages;
};
const helpPages = saveSitePages(config.help);
saveSitePages(config.project);
// 関連する記事をまとめた枠（Navbox）。キットの書き方のまま渡し、ヘルプの枠を足す
const navboxFile = path.join(COPY, '記事', config.navboxFile);
const navboxes = fs.existsSync(navboxFile) ? yaml.load(fs.readFileSync(navboxFile, 'utf8'))?.navboxes ?? [] : [];
const helpLinks = helpPages.map(({ meta }) => `[[${config.help.namespace.name}:${meta.name}|${meta.name}]]`).join(' ・ ');
save('navboxes.yaml', { navboxes: [...navboxes, { title: config.help.navboxTitle, groups: [{ links: helpLinks }] }] });

const tree = (title, id, map) => [`- ${title} [id: ${id}]`, ...Object.entries(map).map(([name, cid]) => `  - ${name} [id: ${cid}]`)];
save('categories.md', ['# Category Tree', '', '- 素幌世界 [id: world_root]',
  ...[...tree('地域', 'regions', REGIONS), ...tree('種別', 'types', TYPES), `- ${betaConfig.label}の資料 [id: beta]`].map((l) => `  ${l}`), ''].join('\n'));
save('namespaces.yaml', { namespaces: [namespace, config.help.namespace, config.project.namespace] });
save('labels.yaml', {
  page: { caption: '', values: {
    idea: { text: config.ideaType, tone: 'warning', autolink: false, export: 'separate' },
    beta: { text: betaConfig.label, tone: 'notice', autolink: false, export: 'separate' },
  } },
  section: { unreviewed: { match: ['未精査'], text: '未精査', tone: 'notice', autolink: false, export: 'separate' } },
});
save('vocabularies.yaml', { region: Object.keys(REGIONS) }); // メインページと絞り込みの、地域の順番
save('infobox.yaml', { default: [{ key: 'region', label: '地域' }, { key: 'era', label: '年代' }] });
save('messages.yaml', {
  ...config.messages,
  ...(articles.length === 0 ? { 'home.articles.heading': { tone: 'hidden' } } : {}), // 記事がない間は、メインページの欄を出さない
});
for (const f of ['licenses.yaml', 'authors.yaml']) fs.copyFileSync(path.join(HERE, '設定', f), path.join(OUT, f));
const cat = (map) => Object.entries(map).map(([label, id]) => ({ label, path: `/categories/${id}` }));
save('navigation.yaml', { sidebar: [
  { title: '案内', items: [
    { label: 'メインページ', path: '/' },
    { label: config.messages['database.title'], path: '/db/' },
    { label: `${betaConfig.label}の資料`, path: '/categories/beta' },
    { label: config.messages['media.title'], path: '/media/' },
    ...helpPages.map(({ meta }) => ({ label: meta.name, path: `/wiki/${config.help.namespace.id}-${meta.id}` })),
  ] },
  { title: '地域', items: cat(REGIONS) },
  { title: '種別', items: cat(TYPES) },
], footer: { red_link: `${config.help.namespace.id}:${config.helpWriting}` } });
console.log(`記事 ${articles.length}、項目 ${items.length}、${betaConfig.label}の資料 ${beta.length} を変換した`);
console.log(`${betaConfig.label}の資料の節へのリンク ${linked.length}、節が分からず資料の先頭につないだ案内 ${unlinked.length}`);
if (process.argv.includes('節を見る')) for (const l of [...linked.map((x) => `${x.word} → ${x.heading}`), ...unlinked.map((x) => `先頭のまま：${x}`)]) console.log(l);
for (const w of warnings) console.log(`[注意] ${w}`);
