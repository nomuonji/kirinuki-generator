# 切り抜き制作への横断メソッド移植（2026-12-13）
参照: https://github.com/nomuonji/animation-factory/blob/main/docs/video-cross-format-method.md 。Ganbaru / ドパ英語の本人評価に基づく知見。切り抜き独自の市場効果は未検証。
- **音声だけでも理解**：既存候補抽出・独立審査の1回のリクエスト内で、タイトルや字幕に依存する前提不足を落とす。原音の発言・必要な前提・結末を保持。原話者の声をTTSで置換しない。字幕を事実と混同しない。
- **既存 primary の pekora-dense-v1**：本物の会話を主役に、意味の転換と明示された感情にのみアクセント。従来の全画面映像を保持し、確認済みクロップ区間内だけイージング。短い・不確実な区間では全体表示。発話者識別は推定しない。タイトルの中心と字幕の左右余白を調整。既存他チャンネルのレイアウトは変更しない。
- **BGM/SE**：既存の自動運用では原音を維持。既存音楽の有無・権利確認なしに重ねない。追加音は元の発言を隠さない。実際の人間編集者の紹介・許諾・公式取得元・SHAを保持する。素材単体再配布不可、Content ID登録不可。
## 任意のBGM試作（公開・在庫登録なし）
自作/許諾済み素材かつ原音に競合する音楽がないことを確認。実際の証拠を含む review.json を作成（sourceUseAuthorized/sourceMusicChecked/noConflictingMusic/termsChecked の4つの true と evidence 文）。`python -m packages.review_audio <既存ReferenceEdit props> amacha-otenbahime --review review.json`。公式ページのリンク・MP3・SHA・尺を照合し、apps/remotion/review-audio-props.json にのみ出す。apps/remotion で `npx remotion render src/index.tsx ReferenceEdit review-audio.mp4 --props=review-audio-props.json`。字幕時間は発話の代理として追加BGMだけを滑らかに下げる。sourceVolume不変。手動確認が必要。自動投稿、既存在庫、スケジュール、権利契約は変更しない。既存の音源を勝手に再配布しない。曲別の全YouTube使用率は未測定。

## 自動化専用の意味分類と型（semantic-edit-v1）
本人指摘：Kirinukiはエージェントの個別試写編集ではなくスクリプト内のLLMだけで意味処理する。型を先に実装し、LLMは一括で pattern、順序のある beat role、既存字幕のindexと完全一致quote、明示的根拠フラグだけ返す。`configs/semantic_edit_patterns.json` が型の正本（8種、neutral含む）、`packages/semantic_edit_patterns.py` が検証・決定論的コンパイラ。未定義・順序不正・根拠不足・JSON失敗は通常字幕・全景・原音へ縮退。色・タイムライン・演出・ズーム対象はコードで確定、LLMに座標や素材パスを渡さない。顔のズームは意味的な焦点とローカル検出の両方がある区間のみ、元の全景を保持。追加のLLM呼び出しは不要。型・根拠・カタログSHA・時刻をprops監査へ残す。元発言の意味は字幕による近似で、独立した音声認識や人間検収ではない。現時点は既存primary Pekora packで有効、他レーンは既存レイアウトのまま。型追加はカタログ＋コンパイラ＋負例検査の単位で行い、他レーンの実制作は個別に接続・検収する。原音を自動で置換・追加BGM・公開しない。型の市場効果は未検証。
