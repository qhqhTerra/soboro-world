/** 素幌世界のサイトの名前と、使うキットの機能の選択。キットの site.config.mjs の代わりに読まれる。 */
export const siteConfig = {
  siteName: '素幌世界',
  siteSubtitle: '共同創作の設定データベース',
  logoMark: '素',
  logoAlt: '素幌世界',
  noindexTestMode: true,
  siteUrl: 'https://qhqhterra.github.io',
  basePath: '/soboro-world',
  repositoryUrl: '', // 空にすると、GitHubの変更履歴へのリンクが出ない（soboro-world はまだ空のため）
  pages: {
    database: true,
    categories: true,
    stubs: false,
    media: true,
    images: true, // 画像ごとのページ。記事の画像をクリックすると開く
    labels: false,
    openIssues: false,
    recent: false,
    rss: false,
  },
  homepage: { showStatistics: false, showSearch: true, groupBy: 'region' },
  database: { defaultSort: 'name', filters: ['type', 'region'], fullTextSearch: true }, // fullTextSearch：本文も探せるようにする
  article: { backlinkMode: 'body', showEmptyFields: false, showEmptySections: false },
};
