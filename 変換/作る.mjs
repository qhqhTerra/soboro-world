/**
 * 掲載データを変換し、wiki-kit/soboro-engine（キットを直すPCのフォルダ）でサイトを作る。
 *   node 作る.mjs                    サイトを作る
 *   node 作る.mjs 見る               最後に作ったサイトを見る
 *   node 作る.mjs 編集しながら見る   記事、画像、正本、キットを保存するたびに作り直し、画面も更新する。止めるときは Ctrl+C
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const kit = path.join(here, '..', '..', 'wiki-kit', 'soboro-engine');
Object.assign(process.env, {
  ASTRO_TELEMETRY_DISABLED: '1',
  WBK_DATA_DIR: path.join(here, '変換したデータ'), // 汎用キットに初めからある、データと設定を外から読む仕組み
  WBK_SITE_CONFIG: path.join(here, '設定', 'site.config.mjs'),
});
const run = (args, cwd) => spawnSync(process.execPath, args, { cwd, stdio: 'inherit' }).status === 0;
const astro = path.join(kit, 'node_modules', 'astro', 'astro.js');
const convert = () => run([path.join(here, '変換.mjs')], here) && run([path.join('scripts', 'compile-db.mjs')], kit);

const mode = process.argv[2];
if (!mode) {
  process.exitCode = convert() && run([astro, 'build'], kit) ? 0 : 1;
} else if (mode === '見る') {
  process.exitCode = run([astro, 'preview', '--port', '4330'], kit) ? 0 : 1;
} else if (mode === '編集しながら見る') {
  await watch();
} else {
  console.error('使い方：node 作る.mjs、node 作る.mjs 見る、node 作る.mjs 編集しながら見る');
  process.exitCode = 1;
}

async function watch() {
  const { sources } = await import('./設定/正本の場所.mjs');
  // キットの src（画面の部品と色）は、Astroが自分で見張る
  const data = path.join(here, '..', '掲載データ');
  const watched = [sources.items, sources.beta, path.join(data, '記事'), path.join(data, '画像'), path.join(here, '設定'), path.join(kit, 'scripts')];
  for (const name of ['記事', '画像']) fs.mkdirSync(path.join(data, name), { recursive: true });
  /** 見張るファイルの、更新時刻と大きさの一覧。Googleドライブでも確実なように、毎秒くらべる */
  const snapshot = () => [
    ...watched.flatMap((dir) => fs.readdirSync(dir, { recursive: true }).map((f) => path.join(dir, String(f)))),
    ...['取り込み.mjs', '変換.mjs', '資料を読む.mjs'].map((f) => path.join(here, f)),
  ].map((f) => {
    const s = fs.statSync(f);
    return s.isFile() ? `${f} ${s.mtimeMs} ${s.size}` : '';
  }).join('\n');
  const update = () => run([path.join(here, '取り込み.mjs'), '書き込む'], here) && convert();

  let built = snapshot();
  if (!update()) {
    process.exitCode = 1;
    return;
  }
  process.chdir(kit);
  const { dev } = await import(pathToFileURL(createRequire(path.join(kit, 'package.json')).resolve('astro')));
  const server = await dev({ root: kit, server: { port: 4331 }, devToolbar: { enabled: false } });
  const url = `http://localhost:${server.address.port}/soboro-world/`;
  console.log(`\n${url} を開く。保存すると、数秒で画面が変わる。止めるときは Ctrl+C`);

  let last = built;
  setInterval(() => {
    let now;
    try {
      now = snapshot();
    } catch {
      return; // 保存の途中や、ドライブにつながらないとき。次の回にくらべ直す
    }
    const settled = now === last; // 保存が続いている間は待つ
    last = now;
    if (!settled || now === built) return;
    built = now;
    const time = new Date().toLocaleTimeString('ja-JP');
    console.log(update() ? `[${time}] 作り直した。${url}` : `[${time}] 作り直せなかった。画面は前のまま。上の説明の場所を直して保存すると、もう一度作る`);
  }, 1000);
}
