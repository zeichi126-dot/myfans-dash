# 観測台

X（Twitter）上で MyFans へ誘導している宣伝投稿を、パスワードをかけた静的ページで見るためのダッシュボードです。GitHub Pages では `docs/` を公開します。画面の文言は日本語です。

リポジトリは公開です。観測データの平文も、パスワードも、生成した `docs/data.enc` もコミットしません。

## 画面

ハッシュで切り替えます。データセットが1つのときは `#overview` のようにタブ名だけです。

- `#overview` 概要 — 件数、形式ごとの表示数の中央値、要点
- `#posts` 投稿一覧 — 全件。日時・表示・表示/h・伸び・いいね・RT で並べ替え。アカウント、本文、クリエイター、B垢で検索
- `#format` 形式別
- `#bacc` B垢 — 投稿者と別の宣伝アカウント
- `#links` 短縮リンク — サービス別とクリエイター別、展開結果
- `#likebomb` いいね爆 / RT爆 — 3類型、反復してRTしたアカウント
- `#deleted` 消えた投稿 — 親が消えてリプだけ残ったもの
- `#patterns` 形式パターン — メディア、本文の長さ、ハッシュタグ、リプのタイミング、定型句

バンドルはトップレベルが `datasets` です。別の調査を足すときは、タブの見た目を作り替えずに kind を追加します。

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

ファイル名を変える、または別データセットを足すときは `data/manifest.json` を置きます。例は `scripts/manifest.example.json` です。無いときは上記の MyFans 宣伝データとして読みます。

## 暗号化する

パスワードは環境変数だけに渡します。コマンドの履歴に残したくない場合は、シェルの秘密入力を使ってください。

```bash
SITE_PASSWORD='あなたのパスワード' node scripts/encrypt.mjs
```

`scripts/encrypt.mjs` は依存パッケージを使いません。`data/` の JSON を1つのオブジェクトにまとめ、PBKDF2-SHA256（310,000 回、ランダムな salt）で鍵を作り、AES-256-GCM（ランダムな IV）で暗号化します。出力は `docs/data.enc` で、中身は salt / iv / ciphertext を base64 にした JSON です。認証タグは ciphertext の末尾に付いています。

`docs/data.enc` も gitignore しています。パスワードを知っている人が、公開する直前に自分の環境で生成してください。生成したファイルをリポジトリに入れる場合は、gitignore を外すか `git add -f docs/data.enc` をその人が判断します。

## ローカルで開く

ES modules と `fetch` を使うので、`file://` では開きません。

```bash
python3 -m http.server -d docs 4173
```

ブラウザで `http://127.0.0.1:4173/` を開き、上と同じパスワードを入力します。違うパスワードではエラーになり、セッションには残りません。合っていれば、そのタブを閉じるまで `sessionStorage` に復号結果を残します。サイドバーの「ロック」で消えます。

## GitHub Pages

リポジトリの Settings → Pages で、ブランチ `main` の `/docs` を指定します。`docs/.nojekyll` を置いてあるので、Jekyll は通りません。

公開時点で `docs/data.enc` が無いと、ページはパスワード画面のあと「暗号化ファイルがありません」と出ます。復号は閲覧者のブラウザ内だけです。サーバにパスワードは送りません。

## 画面やデータセットを足す

投稿一覧のような画面を MyFans のデータに足すとき:

1. `docs/js/tabs/` に `{ id, label, render(el, ctx), count? }` を書く
2. `docs/js/kinds/myfans.js` の `tabs` 配列に加える

`id` がハッシュのタブ名になります。`ctx.dataset` が今のデータセット、`ctx.href` / `ctx.go` がタブ移動です。

別の調査（地域別アフィリエイトのアカウント、投稿、タグ、伸び、など）を足すとき:

1. JSON を `data/` に置き、`data/manifest.json` の `datasets` にエントリを足す。`kind` は新しい ID にする
2. `docs/js/kinds/<kind>.js` に、その kind 用の `tabs` を書く
3. `docs/js/kinds/index.js` の `kinds` に登録する

未登録の kind でも、件数と項目名だけの画面は出ます。中身の値は出しません。
