import { genericKind } from "./generic.js";
import { myfansKind } from "./myfans.js";

// 別調査（例: 地域別アフィリエイトの accounts / posts / tags / growth）を足すとき:
// 1. data/manifest.json に dataset を追加し、kind を新しい ID にする
// 2. docs/js/kinds/<kind>.js に tabs 配列を書く
// 3. 下の kinds にそのモジュールを追加する
// 未登録の kind は件数と項目名だけの画面に落ちる。
const kinds = [myfansKind];

export function resolveKind(dataset) {
  return kinds.find((kind) => kind.id === dataset?.kind) || genericKind;
}
