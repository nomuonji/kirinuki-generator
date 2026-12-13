# Kirinuki Generator

AIが動画の面白い部分を自動で分析・カットし、縦型のショート動画を生成するツールです。

---

## 全自動実行 (推奨)

YouTube動画IDを指定するだけで、ダウンロードから最終的なレンダリングまで、すべてを自動で行います。

```bash
# <YouTubeのビデオID> を置き換えて実行
python run_all.py <YouTubeのビデオID>
```
字幕を焼き付けたい場合は、`--subs` を付けて実行します。

```bash
python run_all.py <YouTubeのビデオID> --subs
```

リアクション付きでレンダリングしたい場合は `--reaction` を付けて実行します。

```bash
python run_all.py <YouTubeのビデオID> --reaction
```


- AIの分析精度を上げるため、事前に `configs/video_concept.md` に動画のコンセプトを記述しておくことを強く推奨します。
- 処理が完了すると、`rendered` に完成した動画が出力されます。
- Remotion の props JSON は `apps/remotion/public/props` に保存され、レンダリング結果と共に成果物となります。各ファイルにはオーバーレイ文言とハッシュタグ情報が含まれます。
- 途中で作られた作業ファイルは、次回の実行時に自動でクリーンアップされます。

---

## エージェント向け: 外部素材と音の確認（任意）

効果音・BGM・画像を足したいときは **Openverse**（キー不要で CC / パブリックドメインの画像・音声を横断検索。商用可・改変可のフィルタ必須）、仕上がった動画の音量・音の位置・聞き取りを確かめたいときは **earshot**（エージェントが聴けない音を測定・比較するツール。GitHub からタグ固定で導入。`pip install earshot` は別物）が使える。どちらも必須ではない。切り抜き元の動画音声の権利は別問題で、これらで解決しない。手順と注意は [asset-sources.md](https://github.com/nomuonji/animation-factory/blob/main/docs/asset-sources.md)。

## セットアップ (Setup)

1.  **必要ツールの準備**
    -   Python (3.10+)
    -   FFmpeg (`ffmpeg`コマンドが実行できるようにパスを通してください)

2.  **ライブラリのインストール**
    -   以下のコマンドを実行して、必要なライブラリをすべてインストールします。
    ```bash
    pip install -r requirements.txt
    ```

3.  **環境変数の設定**
    -   `.env.example` をコピーして `.env` ファイルを作成します。
        ```bash
        cp .env.example .env
        ```
    -   `.env` ファイルを開き、以下のAPIキーを設定します。
        -   `OPENCODE_GO_API_KEY`: OpenCode Go のAPIキー（モデルは `deepseek-v4.1-flash`）です。
        -   `RAPIDAPI_KEY`: YouTube動画の文字起こし機能を使う場合のみ必要です。

---

## 手動実行 (ステップごと)

各工程を個別に実行したい場合は、以下の手順に従ってください。

### Step 1: 準備 (動画のダウンロードと文字起こし)

はじめに、切り抜き元になる動画ファイルと、その文字起こしデータを準備します。

-   **YouTube動画を使う場合 (推奨):**

    1.  **動画のダウンロード:**
        -   `download_video.py` を使って、YouTube動画をダウンロードします。
        -   `<YouTubeのビデオID>` の部分を対象の動画のものに置き換えて実行してください。
        ```bash
        # 動画を tmp/video.mp4 としてダウンロード
        python download_video.py <YouTubeのビデオID>
        ```

    2.  **文字起こし:**
        -   次に、ダウンロードした動画の文字起こしを `transcribe_rapidapi.py` で行います。
        ```bash
        python transcribe_rapidapi.py <YouTubeのビデオID>
        ```

-   **ローカルの動画ファイルを使う場合:**

    1.  **ファイルの配置:**
        -   お手持ちの動画ファイル (例: `my_video.mp4`) を `tmp` フォルダに `video.mp4` としてコピーします。
    2.  **文字起こし:**
        -   ローカル文字起こし用の `transcribe.py` は削除されました（依存関係が未インストールで動作しませんでした）。
            `tmp/transcript.json` を手動で用意するか、元動画の YouTube ID がわかる場合は
            上記の `transcribe_rapidapi.py` を使ってください。

完了後、`tmp`フォルダに`video.mp4`（動画ファイル）と`transcript.json`（文字起こしデータ）が準備できている状態になります。

### Step 2: クリップ生成 (AIによる分析とカット)

文字起こしデータを元に、AIが動画を分析し、クリップを生成します。

-   **コマンド:**
    -   出力先 (`--out`) には、Remotionとの連携のため `apps/remotion/public/out_clips` を指定することを推奨します。
    ```powershell
    python -m apps.cli.generate_clips `
      --transcript tmp/transcript.json `
      --video tmp/video.mp4 `
      --out apps/remotion/public/out_clips
    ```

-   **💡 AIの精度を上げるには (動画コンセプトの指定):**
    -   `configs/video_concept.md` に動画のコンセプトやテーマを記述します。
    -   実行時に `--concept-file` でそのファイルを指定すると、AIが文脈をより深く理解し、生成精度が向上します。
    ```powershell
    python -m apps.cli.generate_clips `
      --transcript tmp/transcript.json `
      --video tmp/video.mp4 `
      --out apps/remotion/public/out_clips `
      --concept-file configs/video_concept.md
    ```


### Step 2.5: リアクションタイムラインの生成 (任意)

-   リアクション付きの吹き出しを一括で作成する場合は `apps/cli/generate_reactions.py` を実行します。Gemini へのリクエストは 1 回で全クリップ分を返すようにしています。

    ```powershell
    python -m apps.cli.generate_reactions `
      --transcript tmp/transcript.json `
      --clip-candidates apps/remotion/public/out_clips/clip_candidates.json `
      --output-dir apps/remotion/public/out_clips `
      --character-name "Kirinuki Friend" `
      --max-reactions 6
    ```

-   `OPENCODE_GO_API_KEY` を `.env` に書いておけばOpenCode Go経由で自動生成されます。生成された `clip_XXX_reactions.json` は `render_clips.py` が props に取り込みます。
-   特定のクリップだけを調整したいときは `--start-sec` `--end-sec` `--output` を付けて単体モードで実行してください。
-   `run_all.py --reaction` も同じ一括モードを使うので、追加の操作は不要です。

### Step 3: レンダリング (縦型動画の作成)

生成されたクリップを、上下にテキストが入った最終的な縦型動画に仕上げます。このプロセスは2つのステップで構成されます。

**1. レンダリングの準備**

-   まず、AIが生成したクリップをRemotionで扱えるように、動画の最適化と設定ファイルの生成を行います。
-   `generate_clips.py`を実行する際に`--render`オプションを付けると、この準備ステップまでが自動的に実行されます。

    ```powershell
    # クリップ生成からレンダリング準備までを一括で実行
    python -m apps.cli.generate_clips `
      --transcript tmp/transcript.json `
      --video tmp/video.mp4 `
      --out apps/remotion/public/out_clips `
      --render 
    ```
-   もしクリップ生成と準備を分けて行う場合は、以下のコマンドを実行します。
    ```powershell
    python -m apps.cli.render_clips --input-dir apps/remotion/public/out_clips
    ```

**2. 最終レンダリングの実行**

-   準備が完了したら、Remotionのスクリプトを実行して、最終的な `.mp4` ファイルを生成します。
-   以下のコマンドを**プロジェクトのルートディレクトリで**実行してください。

    ```powershell
    cd apps/remotion
    ./render_all.ps1
    ```
-   完了後、`rendered` フォルダに完成した動画が保存されます。

---

## オプション機能: 字幕生成

`generate_clips.py` に以下のオプションを付けると、字幕付きでクリップを作成できます。

-   `--subs`: 字幕を動画に焼き付けた状態で書き出します（ハードサブ）。
-   `--soft-subs`: 字幕ファイル（`.srt` または `.ass`）を出力し、動画本体には焼き付けません（ソフトサブ）。
-   `--subs-format`: 生成する字幕ファイルの形式。ハードサブでも内部的にこの形式が使用されます。

**例: ハードサブを付けてクリップを生成**
```powershell
python -m apps.cli.generate_clips `
  --transcript tmp/transcript.json `
  --video tmp/video.mp4 `
  --out out_clips `
  --subs --subs-format ass
```

**例: ソフトサブのみ出力する**
```powershell
python -m apps.cli.generate_clips `
  --transcript tmp/transcript.json `
  --video tmp/video.mp4 `
  --out out_clips `
  --soft-subs --subs-format srt
```

---

## Google Driveへの自動アップロード設定 (OAuth 2.0)

このプロジェクトは、生成された動画を自動でGoogle Driveにアップロードする機能を持ちます。GitHub Actionsでこの機能を利用するには、以下の手順でOAuth 2.0認証を設定する必要があります。

### 1. Google Cloud Consoleでの認証情報の発行

1.  [Google Cloud Console](https://console.cloud.google.com/)にアクセスし、プロジェクトを選択または新規作成します。
2.  ナビゲーションメニューから「APIとサービス」>「有効なAPIとサービス」を選択し、「+ APIとサービスの有効化」をクリックして、**Google Drive API** を検索して有効にします。
3.  「APIとサービス」>「認証情報」に移動します。
4.  「+ 認証情報を作成」をクリックし、「OAuthクライアントID」を選択します。
5.  アプリケーションの種類で「**デスクトップアプリ**」を選択し、任意の名前を付けて「作成」をクリックします。
6.  作成が完了すると、クライアントIDとクライアントシークレットが表示されます。「JSONをダウンロード」をクリックし、`client_secret.json` という名前でファイルを保存します。このファイルをプロジェクトのルートディレクトリに配置してください。

### 2. リフレッシュトークンの取得

次に、ローカル環境で認証を行い、アップロードに必要なリフレッシュトークンを取得します。

1.  プロジェクトのルートディレクトリで、以下のコマンドを実行します。
    ```bash
    python authenticate_gdrive.py
    ```
2.  コマンドを実行すると、ターミナルに認証用のURLが表示されます。そのURLをブラウザで開き、Googleアカウントでログインしてアクセスを許可してください。
3.  認証が成功すると、ブラウザがリダイレクトされ、ローカルサーバーがトークンを受け取ります。
4.  ターミナルに「Authentication successful.」と表示されると、プロジェクトのルートディレクトリに `gdrive_token.json` というファイルが生成されます。このファイルにはリフレッシュトークンが含まれています。

**重要:** `client_secret.json` と `gdrive_token.json` は、リポジトリにコミットしないように注意してください。`.gitignore` に追加することを推奨します。

### 3. GitHub ActionsのSecrets設定

最後に、取得した認証情報をGitHubリポジトリのSecretsに設定します。

1.  GitHubリポジトリの「Settings」>「Secrets and variables」>「Actions」に移動します。
2.  以下の2つのリポジトリシークレットを新規作成します。

    -   **`GDRIVE_CLIENT_SECRET_JSON`**:
        -   `client_secret.json` ファイルの中身全体をコピーして、このシークレットの値として貼り付けます。

    -   **`GDRIVE_REFRESH_TOKEN`**:
        -   `gdrive_token.json` ファイルを開き、`refresh_token` の値（例: `"1//..."`）のみをコピーして、このシークレットの値として貼り付けます。

これで、GitHub Actionsが実行されるたびに、設定した認証情報を使ってGoogle Driveへのアップロードが自動で行われるようになります。


---

## 自動運用の現在の構成

GitHub Actions の自動運用は、単純な「最新動画を毎回処理」ではなく、**投稿用クリップの在庫補充**として動きます。

デフォルトでは 1 チャンネルあたり 2 本/日の投稿を想定し、7 日分（14 本）を目標在庫、3 日分（6 本）を補充ラインにします。Scheduled Actions は 1 日 4 回在庫と候補動画だけを軽量チェックし、在庫が十分なら Remotion / ffmpeg 等の重いセットアップを行わず終了します。

ターゲット動画は直近候補を次の要素で順位付けします。

- 再生速度（views/hour）の直近チャンネル内 percentile: 45%
- エンゲージメント: 20%
- 鮮度: 25%
- 切り抜きに適した動画尺: 10%

在庫不足分だけを生成し、1 ソースあたり最大 8 クリップを基本とします。Gemini がそれ以上提案した場合は、冒頭から順に切るのではなく confidence の高い候補から採用します。

運用パラメータ、retry、在庫モデル、selection score の詳細は [docs/operations.md](docs/operations.md) を参照してください。

---



## 自動運用ポリシー

GitHub Actions の定期実行は、毎回フルパイプラインを回すのではなく、最初に軽量な在庫・候補判定だけを行います。

- 投稿想定: 1日2本
- 目標ストック: 7日分 = 14本
- 補充ライン: 3日分 = 6本
- 1つの元動画から作る上限: 6本
- 1回のActionsで処理する元動画: 最大2本
- 通常の候補探索: 直近30本 / 21日 / 元動画180分以内
- 在庫が危険域で候補がない場合のみ: 最大100本 / 90日 / 360分まで探索を拡張
- 公開直後30分は評価を待ち、再生速度・エンゲージメント・鮮度・尺から候補を順位付け
- 強い新着動画は在庫が十分でも最大2本だけ先行確保できる
- 在庫数は Google Drive に実在する `_clip_*.mp4` を基準にし、投稿API未接続の間は古い順に1日2本消費したものとして実効在庫を推定
- 同じストックフォルダは GitHub Actions `concurrency` で直列化し、二重生成を防止
- primary / tertiary は6時間ごとに軽量plan、現在休眠中の secondary は1日1回だけ新規投稿を確認
- SaveTube を第一取得経路とし、失敗した時だけ yt-dlp / PO-token fallback をオンデマンドで準備
- transcript等の一時失敗は再試行対象、尺不足や明確な地域制限は再試行しない

主な調整値は環境変数で変更できます。

`CLIP_POSTS_PER_DAY`, `CLIP_STOCK_TARGET_DAYS`, `CLIP_STOCK_REORDER_DAYS`,
`MAX_VIDEOS_PER_RUN`, `CLIPS_PER_SOURCE_CAP`, `MAX_SEARCH_VIDEOS`,
`MAX_SOURCE_AGE_DAYS`, `FALLBACK_MAX_SEARCH_VIDEOS`,
`FALLBACK_MAX_SOURCE_AGE_DAYS`, `MAX_SOURCE_DURATION_MINUTES`,
`FALLBACK_MAX_SOURCE_DURATION_MINUTES`, `MIN_SELECTION_SCORE`。

## RapidAPI字幕キーの取り扱い

字幕取得用の `RAPIDAPI_KEY` は**このリポジトリのGitHub Actions Repository Secret**で管理します。The Annotated Worldへキーを複製しないでください。字幕の手動診断（新たなASRなし）、Secretの適用範囲、PR実行の禁止、料金・クォータ確認、ローテーション手順は [RapidAPIキー管理ガイド](docs/rapidapi-key-management.md) を参照してください。

## YouTube ダウンロードの現在の構成

GitHub Actions では、まず SaveTube CDN から完成した media bytes を取得します。ダウンロード後は `ffprobe` で video / audio の両 stream を検証します。

SaveTube が失敗した場合だけ、yt-dlp nightly + Deno/EJS + PO Token Provider へフォールバックします。PO Token Provider は通常runでは起動せず、この fallback が必要になった時だけ lazy start します。

RapidAPI の direct GoogleVideo URL と Playwright は GitHub-hosted runner では同じ datacenter-IP 制約を受けることを実測済みのため、通常の Actions では使用しません。必要なローカル環境だけ `ENABLE_LEGACY_DOWNLOAD_FALLBACKS=1` で有効化できます。



yt-dlp fallback では Deno/EJS と bgutil PO Token Provider を使用し、必要な場合だけ `YT_COOKIES_TXT` を試します。GitHub-hosted runner の実IPに対する geo block / bot challenge は別エラーとして分類し、無意味な長時間retryを避けます。

### GitHub-hosted runner で `Sign in to confirm you're not a bot` が出る場合

GitHub-hosted runner のデータセンター IP は YouTube から認証を要求されることがあります。この場合、Repository Settings → Secrets and variables → Actions の `YT_COOKIES_TXT` を、新しく export した Netscape 形式の YouTube cookies で更新してください。

静的に有効期限が残っていても、YouTube がブラウザ側で cookie を rotate すると利用できません。更新後は Actions の **Authenticated YouTube Download Probe** を手動実行すると、フルパイプラインを回さずダウンロードだけを確認できます。

yt-dlp の cookie export 手順:
https://github.com/yt-dlp/yt-dlp/wiki/Extractors#exporting-youtube-cookies

### 終了コード

- `0`: ダウンロード成功
- `3`: runner の国/IPによる地域制限
- `4`: YouTube が有効な認証を要求している（cookie失効、bot判定など）
- その他: extractor / network / fallback の通常エラー

## 長編・ショートの制作知見を切り抜きへ転用
[切り抜き編集の共通メソッド](docs/cross-format-editing.md) を参照。原音単独での理解、既存 primary の安全なズームと字幕、公式素材による任意のBGM試作を統合。既存の自動投稿・在庫運用は変更しない。
