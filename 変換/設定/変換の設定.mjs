/** 現行設定DBと設定変遷DBを汎用キットの形に変換するときの、素幌世界だけの言葉と決まり。 */
export const convertConfig = {
  notItem: /^(README|要確認_|提案メモ_)/, // 現行設定DBとWiki記事のフォルダ直下の .md のうち、載せないもの

  // 現行設定DBの項目の名前の頭に付ける語（97k §9.14、§9.15）。idはURLの頭にも付く。
  // mark は、記事がないときの赤リンクに添える印。書かなければ name が印になる
  namespace: { id: 'db', name: 'データベース', mark: 'DB', fallback: true },

  // 使い方と書き方のページ。「設定/ヘルプ」に書く。記事の一覧、検索、AI向けの出力には入らない
  help: { namespace: { id: 'help', name: 'ヘルプ', content: false }, folder: 'ヘルプ', navboxTitle: 'このWikiのヘルプ' },
  helpWriting: '記事の書き方と見本', // いちばん下の案内ページの赤リンクを押すと開くヘルプ

  // 著作権などの案内ページ。「設定/案内ページ」に書く。名前空間の名前は、キットがサイト名（素幌世界）にする
  project: { namespace: { id: 'project', content: false }, folder: '案内ページ' },

  // 「更新者」と「どう更新したか」に出す文。【仮】ユーザーが決めた名前ではない。
  // 項目ごとに変えるときは、現行設定DBのMarkdownの front matter に次の項目を書く（どれも省略できる）
  //   updated_by: 更新した人　　recorded_by: 代わりに反映した人　　update_note: どう更新したか
  defaultEditor: '素幌世界データベース',
  defaultUpdateNote: 'AIによる要約',

  itemLicense: '', // 現行設定DBの項目に付けるライセンス。licenses.yaml に書いた名前。空なら default のものが出る

  // historical_names を出す行の見出し。「現代」の時期が動いても、国でないものでも通るように、「昔」や「国号」とは書かない
  historicalNamesLabel: 'ほかの時代の名前',

  // 一覧をたどるためのカテゴリ。汎用キットのカテゴリのidは英数字なので、対応を決めておく
  regions: {
    リゲニア州: 'region_rigenia', タナサフサ州: 'region_tanasafusa', オーイッヒ州: 'region_oihhi',
    カジヤ: 'region_kajiya', 南洋州: 'region_nanyo', 南北アヤリナ州: 'region_ayarina', 世界: 'region_world',
  },
  types: {
    国家: 'type_country', 歴史上の国家: 'type_former_country', 出来事: 'type_event', 宗教: 'type_religion',
    地域: 'type_region', 同盟: 'type_alliance', 民族: 'type_people', 人物: 'type_person', 思想: 'type_thought', 地理: 'type_geography',
    アイディア: 'type_idea',
  },
  ideaType: 'アイディア',

  // データベースのページの題名の下に出す、切り替えのタブの名前。Wiki記事のページには出さない
  tabs: { item: '現行設定DB', beta: '設定変遷DB', article: 'Wiki記事' },

  articleLead: 'この項目のWiki記事', // 同じ名前の記事があるとき、現行設定DBの項目の上に出す
  navboxFile: 'Navbox.yaml', // 03_Wiki記事 の直下で、関連する記事をまとめた枠を書くファイル
  imageInfoFile: '画像の情報.yaml', // 03_Wiki記事/画像 の中で、投稿者や出典を書くファイル

  beta: {
    label: '設定変遷DB',
    license: '', // 設定変遷DBの資料に付けるライセンス。書き方は itemLicense と同じ
    // 載せるファイル。90番台は載せない。1つ目の括弧が番号、2つ目が題名
    filePattern: /^SOBORO_(0[0-4]a?|S\d+[a-z]?)_(.+)\.md$/,
    itemSuffix: ' 設定変遷', // 国ごとのファイルの題名の終わり。番号だけの案内（SOBORO_01 など）は、これの付かない大州の資料を指す
    notice: 'これは設定変遷DBの資料（仮の要約と記録）です。古い設定や案も含みます。今の設定は、各項目のページを見てください。',
    // 本文の中で資料を案内するときの書き方。括弧の中が題名か番号
    mentions: [
      /設定変遷DB「([^」]+)」/g,
      /設定変遷DB ?`?SOBORO_([0-9A-Za-z]+)(?:_[^\s`「\]]+)?`?/g,
      /(?<!設定変遷DB「)シナリオ集成「([^」]+)」/g,
      /『([^』]+ シナリオ集成)』/g,
    ],
    mentionSuffix: ' シナリオ集成', // 題名のこの部分は、案内では省かれることがある
  },

  // derived_from に出てくる、このサイトにはない資料の呼び名
  otherSources: {
    'seesaa-wiki': 'Seesaa Wiki',
  },
  sourcesHeading: 'もとにした資料',

  // 画面の文言。書かなかったものは、汎用キットの既定の文言になる。【仮】Claudeの案で、ユーザーが決めた文ではない。
  // 使えるキーの一覧：wiki-kit/soboro-engine/guides/LABELS_AND_MESSAGES_CARD.md
  messages: {
    'header.notice.test': { text: 'テスト公開中', tone: 'notice' },
    'home.intro': '素幌世界の設定を、国や出来事ごとにまとめています。左の「地域」と「種別」からもたどれます。',
    'home.articles.heading': 'Wiki記事', // 記事が1つもない間は出ない
    'home.database.heading': 'データベースのページ',
    'home.guide.heading': 'AI向けのデータ',
    'body_kind.article': 'Wiki記事',
    'body_kind.factsheet': 'データベース',
    'body_kind.factsheet_long': 'データベースのページ', // 各ページの題名の下に出る
    'database.title': '項目を探す',
    'database.nav_label': '項目を探す',
    'database.subtitle': '名前、別名、種別、地域で絞り込めます。',
    'database.search_placeholder': '名前や別名で検索',
    'database.fields.name': '名前',
    'database.fields.body_kind': 'ページの種類',
    'database.fields.attributes': { tone: 'hidden' }, // 現行設定DBの項目に、政体や首都の欄がないので、列ごと出さない
    'database.fields.page_label': { tone: 'hidden' }, // キットの「ラベル」の機能を使っていないので、列ごと出さない
    'database.sort.name': '名前の順',
    'database.sort.type': '種別の順',
    'database.sort.article_priority': '{article}を先に',
    'database.reset_button': '条件を消す',
    'categories.title': '地域と種別の一覧',
    'categories.nav_label': '地域と種別',
    'categories.subtitle': '地域や種別から、ページを探せます。',
    'categories.tree_heading': { tone: 'hidden' },
    'categories.id_label': { tone: 'hidden' }, // region_rigenia のような、作る人向けの番号
    'categories.report_note': { tone: 'hidden' },
    'categories.member_count': '{count}件',
    'category.members_heading': '「{name}」のページ',
    'category.no_children': { tone: 'hidden' },
    'media.title': '画像の一覧',
    'media.nav_label': '画像の一覧',
    'media.subtitle': '記事で使っている画像です。画像をクリックすると、大きく見られます。',
    'media.columns.preview': '画像',
    'media.columns.file': { tone: 'hidden' }, // ファイルの置き場。作る人向け
    'media.columns.history': { tone: 'hidden' },
    'footer.notice': { tone: 'hidden' }, // キットの「AI要約」の機能の説明。使っていないので出さない
    'article.banner.factsheet': { text: 'データベースのページです。Wiki記事ではありません。', tone: 'muted' },
    'article.infobox.id_label': { tone: 'hidden' },
    'article.infobox.aliases_label': '別名・略称など', // 内包する地域など、別名とは言い切れない名前も入っている
    'article.primary_author_label': '作者', // 記事の題名の下
    'article.provenance.heading': '更新の記録とデータ',
    'article.edit_history.summary': '更新の記録を表示',
    'article.edit_history.default_role': '更新者',
    'llms.articles.heading': 'Wiki記事（優先して参照）',
    'llms.database.heading': 'データベースのページ',
    'llms.priority_note': '優先して参照する順番：①Wiki記事、②データベースのページ、③設定変遷DBの資料（古い設定や案を含む）。',
  },
};
