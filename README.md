# MyFans 観測ツール

X（Twitter）上で MyFans へ誘導している宣伝投稿を、パスワードをかけた静的ページで見るためのダッシュボードです。MyFans の宣伝投稿だけを扱います（地域系アフィ垢は別リポジトリ region-dash に分離しました）。GitHub Pages では `docs/` を公開します。画面の文言は日本語です。

平文の観測データ（`data/`）は gitignore しています。公開するのは暗号化した `docs/data.enc` だけです。

## 画面

1枚のページを縦に読み、上のピルを押すとそこへ移動します。今いる場所のピルが緑になります。ハッシュ（`#overview` など）でも同じ場所を開けます。幅 640px 以下では表が1行1枚のカードになります。

- `#overview` 概要 — 件数、形式ごとの表示数の中央値、要点
- `#posts` 投稿一覧 — 全件。日時・表示・表示/h・伸び・いいね・RT で並べ替え。アカウント、本文、クリエイター、B垢で検索
- `#format` 形式別
- `#mf-accounts` アカウント — MyFans 宣伝をしているアカウント
- `#bacc` B垢 — 投稿者と別の宣伝アカウント
- `#links` 短縮リンク — サービス別とクリエイター別、展開結果
- `#likebomb` いいね爆 / RT爆 — 3類型、反復してRTしたアカウント
- `#deleted` 消えた投稿 — 親が消えてリプだけ残ったもの
- `#patterns` 形式パターン — メディア、本文の長さ、ハッシュタグ、リプのタイミング、定型句
- `#groups` つながり — 拡散グループ、同一運営の疑い
- `#guide` 解説 — 数字の見方

データ側が推測と記している項目（いいね印など）には「推測」と出します。

## データを置く

平文は `data/` に置きます。このディレクトリは gitignore 済みです。

```text
data/units.json
data/units.csv          # JSON と同じ内容の控え。バンドルには入れません
data/orphans.json
data/reposted_by.json
data/shortlinks_expanded.json
data/excluded_totsu.json
```

`data/manifest.json` があればその datasets を使います。無いときは上の MyFans 宣伝だけを `datasets.myfans_x_promo` として読みます。

## 暗号化する

パスワードは環境変数だけに渡します。

```bash
SITE_PASSWORD='パスワード' node scripts/encrypt.mjs
git add -f docs/data.enc
```

PBKDF2-SHA256（310,000 回）+ AES-256-GCM です。復号は閲覧者のブラウザ内だけで、サーバにパスワードは送りません。
セッションの保存キーは `myfansdash.*` で、region-dash とは分けています。

## ローカルで開く

```bash
python3 -m http.server -d docs 4173
```

## GitHub Pages

`main` の `/docs` を配信します。
