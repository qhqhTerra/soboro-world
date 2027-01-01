/**
 * 設定変遷DBの資料への案内（例：soboro-03a-rigenia の「2.1(5)、3.6」）を、該当する節へのリンクにする。
 * 節の番号、国の番号、見出しの名前、節の中の太字の項目名の順に探す。見つからない語は、書かれたとおりに残す。
 */
const cleanHeading = (s) => s.replace(/\[\^[^\]]+\]/g, '').replace(/\*\*|`/g, '').trim();

/** 資料の ## と ### の一覧を作る。同じ見出しが2つ以上あるものは、行き先が決まらないので使わない。 */
export function readSections(body) {
  const sections = [];
  let fenced = false;
  for (const line of body.split('\n')) {
    if (/^(```|~~~)/.test(line)) fenced = !fenced;
    const heading = fenced ? null : line.match(/^#{2,3} +(.+?)\s*$/);
    if (heading) sections.push({ heading: cleanHeading(heading[1]), text: '' });
    else if (sections.length > 0) sections.at(-1).text += `${line}\n`;
  }
  return sections.filter((s) => sections.filter((o) => o.heading === s.heading).length === 1);
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isCountryCode = (key) => /^([GK]\d{1,2}|\d{3}(-\d{3})*)$/.test(key);
const codesIn = (s) => s.match(/(?<![A-Za-z0-9.])(?:[GK]\d{1,2}|\d{3})(?![A-Za-z0-9.])/g) ?? [];

function findSection(sections, word) {
  // §5-1 は5節。2.1(5) は、「2.1(5) 」で始まる見出しがあればそこ、なければ2.1節。第1〜2章 は第1章から
  const key = word.replace(/^§(\d+)-\d+$/, '$1').replace(/^§/, '').replace(/\(\d+\)$/, '').replace(/^第(\d+)〜\d+章$/, '第$1章');
  const starts = (text) => sections.find((s) => s.heading.startsWith(text));
  const inBold = () => sections.find((s) => new RegExp(`^\\s*- (?:【[^】]+】)?\\*\\*${escape(key)}`, 'm').test(s.text));
  if (/^\d+\.\d+\(\d+\)$/.test(word) && starts(`${word} `)) return starts(`${word} `);
  if (/^E\d{2}$/.test(key)) return starts(`${key}：`); // 歴史的大国の番号
  if (/^\d{1,2}$/.test(key)) return word.startsWith('§') ? starts(`${key}. `) : undefined;
  if (/^\d+\.\d+$/.test(key)) return starts(`${key} `);
  if (/^(第.+[章部]|付録[A-Z])$/.test(key)) return starts(key);
  if (isCountryCode(key)) {
    const codes = codesIn(key);
    const having = sections.filter((s) => codes.every((c) => codesIn(s.heading).includes(c)));
    return having.find((s) => codesIn(s.heading)[0] === codes[0]) ?? having[0] ?? (key.startsWith('G') ? inBold() : undefined);
  }
  if (key.length < 3 || /^[A-Z]+\d+$/.test(key)) return undefined; // 「歴史」「年表」のような短い語は、どの節にもあるので探さない
  const name = (s) => s.heading.replace(/^(\[[^\]]+\] *(\d{3}-)*|\d+(\.\d+)*\.? +)/, '');
  return sections.find((s) => name(s).startsWith(key)) ?? inBold() ?? sections.find((s) => s.heading.includes(key));
}
/** 国の番号だけでは何のことか分からないので、見出しにある国の名前で見せる。例：[531] 532-533-アスメルダ → アスメルダ */
const countryName = (heading) => heading.replace(/^\[[^\]]+\] *(?:\d{3}-)*/, '').replace(/ *(【|※|（).*$/, '');

const SEPARATOR = /([：、・（）「」\[\]\s]|(?<!第\d+)〜|の(?=[「第]))/;
const balanced = (s) => ['（）', '「」', '[]'].every(([open, close]) => s.split(open).length === s.split(close).length);

/** 案内の文の中の節を、[[資料のid#見出し|表示]] にする。found には、つないだ節の見出しを足す。 */
export function linkSections(text, doc, found = []) {
  const parts = text.split(SEPARATOR).filter((p) => p !== undefined && p !== '');
  let out = '';
  let last = null;
  for (let i = 0; i < parts.length;) {
    let hit = null;
    let end = i;
    if (!SEPARATOR.test(parts[i])) {
      for (let j = parts.length; j > i && !hit; j--) { // 「1956年・1959年の…」のような、区切りの記号を含む名前もあるので、長いほうから試す
        const word = parts.slice(i, j).join('');
        if (j - i > 1 && (SEPARATOR.test(parts[j - 1]) && !/[）」]/.test(parts[j - 1]) || !balanced(word))) continue;
        const section = findSection(doc.sections, word);
        if (section) { hit = { word, section }; end = j; }
      }
    }
    if (!hit) { out += parts[i]; i += 1; continue; }
    const { word, section } = hit;
    if (/^第.+部$/.test(word) && parts[end] === ' ') { out += word; i = end; continue; } // 「第2部 [523]」は、後ろの節だけをリンクにする
    const label = isCountryCode(word) && /^\[|（.*\d{3}/.test(section.heading) ? countryName(section.heading) : word;
    if (section === last) out += label; // 続けて同じ節を指すときは、1つ目だけをリンクにする
    else {
      const target = section.heading.replace(/[%[\]|]/g, (c) => encodeURIComponent(c));
      out += `[[${doc.id}#${target}|${label}]]`;
      found.push({ word, heading: section.heading });
    }
    last = section;
    i = end;
  }
  return out.replace(/\[(\[\[[^\]]+\]\])\]/g, '$1'); // 番号を囲んでいた [ ] を外す
}
