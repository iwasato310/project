# FastAPI + PostgreSQL 学習プロジェクト 実践内容整理

## 1. 本ドキュメントの目的

本ドキュメントは、これまで実践してきた以下の技術要素を振り返り、プロジェクトの仕様・構成・処理フロー・実行方法を整理することを目的とする。

- Python
- FastAPI
- Pydantic
- PostgreSQL
- SQLAlchemy
- Repository Pattern
- Alembic
- Docker
- Docker Compose
- PostgreSQL Healthcheck
- pytest
- Ruff
- Git / GitHub
- GitHub Actions

本プロジェクトでは、最初に作成した小規模なPythonプログラムを段階的に発展させ、現在は次の構成まで実装している。

```text
FastAPI
  ↓
Pydantic
  ↓
Repository
  ↓
SQLAlchemy
  ↓
PostgreSQL

DBスキーマ変更
  ↓
Alembic

実行環境
  ↓
Docker Compose

品質確認
  ↓
Ruff / pytest / GitHub Actions
```

---

# 2. 現在のシステム概要

## 2.1 システムの目的

アイテム情報を登録・取得・更新・削除できるREST APIを構築する。

現在のアイテム情報は、次の項目を持つ。

| 項目 | 型 | 必須 | 説明 |
|---|---|---:|---|
| `id` | Integer | ○ | PostgreSQLで自動採番される識別子 |
| `name` | String | ○ | アイテム名 |
| `created_at` | DateTime | ○ | 登録日時。PostgreSQL側で自動設定 |
| `status` | String | ○ | アイテム状態。初期値は `active` |

## 2.2 使用技術

| 分類 | 技術 | 主な役割 |
|---|---|---|
| 言語 | Python 3.11 | アプリケーション実装 |
| Web API | FastAPI | REST APIの作成 |
| 入出力モデル | Pydantic | リクエスト・レスポンス検証 |
| ORM | SQLAlchemy | PythonからDBを操作 |
| DB | PostgreSQL 16 | データの永続化 |
| DB変更管理 | Alembic | DBスキーマ変更履歴の管理 |
| コンテナ | Docker | FastAPI実行環境の構築 |
| 複数コンテナ管理 | Docker Compose | FastAPIとPostgreSQLの一括管理 |
| 静的解析 | Ruff | 未使用importやコード品質の確認 |
| テスト | pytest | APIの自動テスト |
| CI | GitHub Actions | Push・Pull Request時の自動検証 |
| バージョン管理 | Git / GitHub | ソースコードとMigration履歴の管理 |

---

# 3. ファイル構成

現在の主なファイル構成は、次のとおり。

```text
project/
│
├─ main.py
├─ models.py
├─ db_models.py
├─ database.py
├─ repositories.py
│
├─ app.py
├─ test_app.py
├─ test_api.py
│
├─ requirements.txt
├─ Dockerfile
├─ docker-compose.yml
│
├─ alembic.ini
├─ alembic/
│   ├─ env.py
│   ├─ script.py.mako
│   └─ versions/
│       ├─ 6acc2b9b727e_baseline_existing_items_table.py
│       ├─ 7ccb050e23e2_add_created_at_to_items.py
│       └─ ＜Migration 3＞_add_status_to_items.py
│
├─ .gitignore
├─ .gitattributes                 # 必要に応じて追加
│
└─ .github/
    └─ workflows/
        └─ test.yml
```

> Migration 3のファイル名は、実際に生成されたRevision IDに読み替える。

---

# 4. 各ファイルの役割

## 4.1 `main.py`

FastAPIアプリケーションのエントリーポイント。

主な役割は次のとおり。

- FastAPIアプリの生成
- APIエンドポイントの定義
- リクエストの受け付け
- Pydanticによる入力検証
- Repository層の呼び出し
- HTTPステータス、404エラーなどの制御
- `response_model` によるレスポンス仕様の定義

DB操作は直接記述せず、`repositories.py` に委譲する。

### 実装しているAPI

| HTTPメソッド | パス | 概要 |
|---|---|---|
| GET | `/` | API起動確認 |
| GET | `/hello/{name}` | Path Parameter確認 |
| POST | `/echo` | JSONリクエスト確認 |
| POST | `/items` | アイテム登録 |
| GET | `/items` | アイテム一覧取得 |
| PUT | `/items/{item_id}` | アイテム更新 |
| DELETE | `/items/{item_id}` | アイテム削除 |

### API構成イメージ

```python
@app.post(
    "/items",
    response_model=ItemResponse,
)
def create_item(
    item: ItemCreate,
    db: Session = Depends(get_db),
):
    return repositories.create_item(db, item)
```

---

## 4.2 `models.py`

FastAPIで使用するPydanticモデルを定義する。

DBテーブルそのものではなく、APIの入力・出力仕様を表す。

### 主なモデル

```python
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class User(BaseModel):
    name: str


class ItemCreate(BaseModel):
    name: str


class ItemResponse(BaseModel):
    id: int
    name: str
    created_at: datetime
    status: str

    model_config = ConfigDict(from_attributes=True)
```

### モデル分離の目的

```text
ItemCreate
  └─ API利用者が送信する項目

ItemResponse
  └─ APIが利用者へ返す項目

ItemDB
  └─ PostgreSQLテーブルを表す項目
```

これにより、DB内部の項目とAPI公開項目を分離できる。

---

## 4.3 `db_models.py`

SQLAlchemyを使用してPostgreSQLのテーブル構造を定義する。

現在の概念的な定義は次のとおり。

```python
from sqlalchemy import Column, DateTime, Integer, String, func

from database import Base


class ItemDB(Base):
    __tablename__ = "items"

    id = Column(Integer, primary_key=True)

    name = Column(
        String,
        nullable=False,
        index=True,
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    status = Column(
        String,
        server_default="active",
        nullable=False,
    )
```

### 注意点

以下の名前は、SQLAlchemy・Alembic・PostgreSQLで完全に統一する。

```text
created_at
```

過去に `create_at` と `created_at` の不一致により、pytestで次のエラーが発生した。

```text
column items.create_at does not exist
```

---

## 4.4 `database.py`

SQLAlchemyとPostgreSQLの接続設定を管理する。

主な構成要素は次のとおり。

- 環境変数からDB接続情報を取得
- `DATABASE_URL` の生成
- SQLAlchemy `engine`
- `SessionLocal`
- `Base`
- FastAPI Dependency用の `get_db()`

概念的な構成は次のとおり。

```python
import os

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker


DB_HOST = os.getenv("DB_HOST", "localhost")
DB_NAME = os.getenv("DB_NAME", "appdb")
DB_USER = os.getenv("DB_USER", "appuser")
DB_PASSWORD = os.getenv("DB_PASSWORD", "apppassword")

DATABASE_URL = (
    f"postgresql+psycopg2://{DB_USER}:{DB_PASSWORD}"
    f"@{DB_HOST}:5432/{DB_NAME}"
)

engine = create_engine(DATABASE_URL)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)

Base = declarative_base()


def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()
```

### Alembic導入後の重要方針

以前は、アプリ起動時に次の処理を実行していた。

```python
Base.metadata.create_all(bind=engine)
```

しかし、Alembic導入後は、DBスキーマ管理をAlembicへ一本化する。

```text
以前:
FastAPI起動
  ↓
create_all()
  ↓
テーブル作成

現在:
alembic upgrade head
  ↓
テーブル作成・変更

FastAPI
  ↓
作成済みDBを利用
```

そのため、`main.py` から `init_db_with_retry()` の呼び出しとimportを削除した。

---

## 4.5 `repositories.py`

Repository Patternを導入し、DB操作をまとめている。

主な処理は次のとおり。

| 関数 | 処理 |
|---|---|
| `create_item()` | アイテム登録 |
| `list_items()` | アイテム一覧取得 |
| `get_item()` | ID指定で1件取得 |
| `update_item()` | アイテム更新 |
| `delete_item()` | アイテム削除 |

概念的な実装例：

```python
from sqlalchemy.orm import Session

from db_models import ItemDB
from models import ItemCreate


def create_item(
    db: Session,
    item: ItemCreate,
) -> ItemDB:
    db_item = ItemDB(name=item.name)

    db.add(db_item)
    db.commit()
    db.refresh(db_item)

    return db_item


def list_items(db: Session) -> list[ItemDB]:
    return db.query(ItemDB).order_by(ItemDB.id).all()


def get_item(
    db: Session,
    item_id: int,
) -> ItemDB | None:
    return (
        db.query(ItemDB)
        .filter(ItemDB.id == item_id)
        .first()
    )


def update_item(
    db: Session,
    item_id: int,
    item: ItemCreate,
) -> ItemDB | None:
    db_item = get_item(db, item_id)

    if db_item is None:
        return None

    db_item.name = item.name

    db.commit()
    db.refresh(db_item)

    return db_item


def delete_item(
    db: Session,
    item_id: int,
) -> ItemDB | None:
    db_item = get_item(db, item_id)

    if db_item is None:
        return None

    db.delete(db_item)
    db.commit()

    return db_item
```

### Repository層の効果

```text
main.py
  └─ HTTP、API仕様、404制御

repositories.py
  └─ DB検索・登録・更新・削除

db_models.py
  └─ DBテーブル定義

database.py
  └─ DB接続・Session管理
```

---

# 5. 関連図

## 5.1 システム全体構成


```mermaid
flowchart LR
    USER[API利用者<br/>curl / Swagger / Client] --> API[FastAPI<br/>main.py]
    API --> SCHEMA[Pydantic<br/>models.py]
    API --> REPO[Repository<br/>repositories.py]
    REPO --> ORM[SQLAlchemy ORM<br/>db_models.py]
    ORM --> DB[(PostgreSQL)]

    ALEMBIC[Alembic<br/>Migration] --> DB
    MODEL[SQLAlchemy Model Metadata] --> ALEMBIC

    TEST[pytest] --> API
    RUFF[Ruff] --> CODE[Python Source Code]

    GHA[GitHub Actions] --> COMPOSE[Docker Compose]
    COMPOSE --> API
    COMPOSE --> DB
    GHA --> ALEMBIC
    GHA --> RUFF
    GHA --> TEST
```

## 5.2 Docker Compose構成

```mermaid
flowchart TB
    HOST[Windows / GitHub Actions] --> COMPOSE[Docker Compose]

    COMPOSE --> APP[app container<br/>FastAPI / SQLAlchemy / Alembic<br/>pytest / Ruff]
    COMPOSE --> PG[db container<br/>PostgreSQL 16]

    APP -->|DB_HOST=db<br/>Port 5432| PG
    PG --> HEALTH[pg_isready<br/>Healthcheck]

    HEALTH -->|healthy| APP
```

## 5.3 POST `/items` の処理フロー

```mermaid
sequenceDiagram
    actor User as API利用者
    participant Main as main.py
    participant Pydantic as ItemCreate
    participant Repo as repositories.py
    participant ORM as SQLAlchemy ItemDB
    participant DB as PostgreSQL
    participant Response as ItemResponse

    User->>Main: POST /items {"name":"apple"}
    Main->>Pydantic: リクエスト検証
    Pydantic-->>Main: ItemCreate
    Main->>Repo: create_item(db, item)
    Repo->>ORM: ItemDB(name="apple")
    Repo->>DB: INSERT
    DB-->>Repo: id / created_at / status
    Repo-->>Main: ItemDB
    Main->>Response: ItemResponseへ変換
    Response-->>User: id, name, created_at, status
```

## 5.4 レイヤ構成

```mermaid
flowchart TD
    A[Presentation / API Layer<br/>main.py] --> B[Schema Layer<br/>models.py]
    A --> C[Repository Layer<br/>repositories.py]
    C --> D[ORM Model Layer<br/>db_models.py]
    C --> E[Database Session<br/>database.py]
    D --> F[(PostgreSQL)]
    E --> F
```

## 5.5 Alembic Migration履歴

```mermaid
flowchart LR
    M1[Migration 1<br/>itemsテーブル作成] --> M2[Migration 2<br/>created_at追加]
    M2 --> M3[Migration 3<br/>status追加]
    M3 --> HEAD[head<br/>最新DBスキーマ]
```

## 5.6 GitHub ActionsのCIフロー

```mermaid
flowchart TD
    PUSH[Push / Pull Request] --> CHECKOUT[Checkout]
    CHECKOUT --> BUILD[docker compose build]
    BUILD --> UP[docker compose up -d]
    UP --> HEALTH[PostgreSQL Healthcheck]
    HEALTH --> MIGRATE[alembic upgrade head]
    MIGRATE --> LINT[ruff check .]
    LINT --> TEST[pytest -v]
    TEST --> CURL[curl API確認]
    CURL --> RESULT{結果}
    RESULT -->|成功| SUCCESS[CI Success]
    RESULT -->|失敗| FAILURE[CI Failure]
    SUCCESS --> DOWN[docker compose down -v]
    FAILURE --> DOWN
```

---

# 6. API仕様

## 6.1 GET `/`

### 目的

FastAPIが起動していることを確認する。

### レスポンス例

```json
{
  "message": "Hello Docker FastAPI"
}
```

---

## 6.2 GET `/hello/{name}`

### 目的

Path Parameterを利用したAPI動作を確認する。

### 実行例

```cmd
curl http://localhost:8000/hello/Taro
```

### レスポンス例

```json
{
  "message": "Hello Taro"
}
```

---

## 6.3 POST `/echo`

### 目的

JSON Request Bodyの受信を確認する。

### 実行例（Windows コマンドプロンプト）

```cmd
curl -X POST http://localhost:8000/echo ^
  -H "Content-Type: application/json" ^
  -d "{\"name\":\"Taro\"}"
```

### レスポンス例

```json
{
  "message": "Hello Taro"
}
```

---

## 6.4 POST `/items`

### 目的

アイテムをPostgreSQLへ登録する。

### Request Body

```json
{
  "name": "apple"
}
```

### 実行例

```cmd
curl -X POST http://localhost:8000/items ^
  -H "Content-Type: application/json" ^
  -d "{\"name\":\"apple\"}"
```

### レスポンス例

```json
{
  "id": 20,
  "name": "apple",
  "created_at": "2026-08-01T00:30:00.000000Z",
  "status": "active"
}
```

---

## 6.5 GET `/items`

### 目的

登録済みアイテムを一覧取得する。

### 実行例

```cmd
curl http://localhost:8000/items
```

### レスポンス例

```json
[
  {
    "id": 20,
    "name": "apple",
    "created_at": "2026-08-01T00:30:00.000000Z",
    "status": "active"
  }
]
```

---

## 6.6 PUT `/items/{item_id}`

### 目的

指定したIDのアイテム名を変更する。

### 実行例

```cmd
curl -X PUT http://localhost:8000/items/20 ^
  -H "Content-Type: application/json" ^
  -d "{\"name\":\"orange\"}"
```

### レスポンス例

```json
{
  "id": 20,
  "name": "orange",
  "created_at": "2026-08-01T00:30:00.000000Z",
  "status": "active"
}
```

### 対象IDがない場合

```json
{
  "detail": "Item not found"
}
```

HTTPステータスは `404`。

---

## 6.7 DELETE `/items/{item_id}`

### 目的

指定したIDのアイテムを削除する。

### 実行例

```cmd
curl -X DELETE http://localhost:8000/items/20
```

### レスポンス例

```json
{
  "message": "Item deleted",
  "id": 20
}
```

---

# 7. Alembic

## 7.1 Alembicの役割

Alembicは、SQLAlchemy向けのDB Migrationツール。

DB構造の変更を、Pythonファイルとして記録する。

```text
ソースコードの変更履歴
  └─ Git

DBスキーマ変更履歴
  └─ Alembic Migration
```

### Alembicなしの場合

```text
開発PCでは created_at 追加済み
CIでは未追加
他メンバーのPCでも未追加
本番環境でも未追加
```

### Alembicありの場合

```text
MigrationファイルをGit管理
  ↓
各環境で alembic upgrade head
  ↓
同じDB構造を再現
```

## 7.2 これまで作成したMigration

### Migration 1

`items` テーブルの初期作成。

```text
items
├─ id
└─ name
```

### Migration 2

`created_at` 列を追加。

```text
items
├─ id
├─ name
└─ created_at
```

### Migration 3

`status` 列を追加。

```text
items
├─ id
├─ name
├─ created_at
└─ status
```

## 7.3 基本コマンド

### Migrationファイル作成

```cmd
docker compose exec app alembic revision --autogenerate -m "add status to items"
```

### 最新まで適用

```cmd
docker compose exec app alembic upgrade head
```

### 1つ前へ戻す

```cmd
docker compose exec app alembic downgrade -1
```

### 現在のRevision確認

```cmd
docker compose exec app alembic current
```

### Migration履歴確認

```cmd
docker compose exec app alembic history
```

### 現在のDBを最新適用済みとして記録

```cmd
docker compose exec app alembic stamp head
```

> `stamp` はテーブル変更を実行せず、Alembicの管理上のRevisionだけを更新する。

## 7.4 Migration運用フロー

```text
1. db_models.pyを変更
2. revision --autogenerate
3. 生成されたupgrade/downgradeを確認
4. 意図しない変更を削除・修正
5. upgrade head
6. pytest
7. Git commit
8. GitHub Actions
```

## 7.5 注意事項

`--autogenerate` の生成結果は、そのまま信用せず確認する。

過去に次の差分が意図せず生成された。

```text
TEXT → String
同じインデックスを再作成
nullable=False → nullable=True
```

Migrationには、そのRevisionで本当に行いたい変更だけを書く。

```text
Migration 1
  └─ itemsテーブル作成、nameのindex作成

Migration 2
  └─ created_at追加

Migration 3
  └─ status追加
```

---

# 8. Docker / Docker Compose

## 8.1 `Dockerfile`

FastAPIのappイメージを作成する。

概念的な内容：

```dockerfile
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .

RUN pip install -r requirements.txt

COPY . .

CMD [
  "uvicorn",
  "main:app",
  "--host",
  "0.0.0.0",
  "--port",
  "8000"
]
```

## 8.2 `docker-compose.yml`

FastAPIとPostgreSQLをまとめて起動する。

概念的な構成：

```yaml
services:
  app:
    build: .
    ports:
      - "8000:8000"
    environment:
      DB_HOST: db
      DB_NAME: appdb
      DB_USER: appuser
      DB_PASSWORD: apppassword
    depends_on:
      db:
        condition: service_healthy
    volumes:
      - .:/app

  db:
    image: postgres:16
    environment:
      POSTGRES_DB: appdb
      POSTGRES_USER: appuser
      POSTGRES_PASSWORD: apppassword
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U appuser -d appdb"]
      interval: 5s
      timeout: 5s
      retries: 10

volumes:
  postgres_data:
```

## 8.3 Healthcheckの効果

以前はCIで次のように固定時間待機していた。

```yaml
- name: Wait for API
  run: sleep 20
```

この方式には、次の問題がある。

```text
2秒で起動しても20秒待つ
25秒かかった場合は失敗する
```

現在は、PostgreSQLの `pg_isready` で準備完了を確認する。

```text
PostgreSQL起動
  ↓
pg_isready
  ↓
healthy
  ↓
app起動
```

## 8.4 主なDocker Composeコマンド

### ビルドしてバックグラウンド起動

```cmd
docker compose up -d --build
```

意味：

```text
docker compose
  └─ docker-compose.ymlを使用

up
  └─ サービス起動

-d
  └─ バックグラウンド実行

--build
  └─ 起動前にDockerイメージ再作成
```

### 再ビルドが必要な主なケース

- `Dockerfile` を変更した
- `requirements.txt` を変更した
- 新しいPythonライブラリを追加した
- 実行中コンテナが古いコードを使用している疑いがある

### 起動のみ

```cmd
docker compose up -d
```

### 状態確認

```cmd
docker compose ps
```

### ログ確認

```cmd
docker compose logs
```

### appログ確認

```cmd
docker compose logs app
```

### dbログ確認

```cmd
docker compose logs db
```

### 停止・コンテナ削除

```cmd
docker compose down
```

### 停止・コンテナ・Volume削除

```cmd
docker compose down -v
```

> `-v` を付けるとPostgreSQLのデータも削除される。学習環境の初期化には便利だが、必要なデータがある環境では注意する。

### appコンテナ内でコマンド実行

```cmd
docker compose exec app ＜コマンド＞
```

例：

```cmd
docker compose exec app pytest -v
docker compose exec app ruff check .
docker compose exec app alembic upgrade head
```

---

# 9. pytest

## 9.1 実装済みテスト

主なテストは次のとおり。

| テスト | 内容 |
|---|---|
| `test_root` | `GET /` |
| `test_hello_name` | `GET /hello/{name}` |
| `test_echo` | `POST /echo` |
| `test_create_item` | アイテム登録 |
| `test_list_items` | 一覧取得 |
| `test_delete_item` | 削除成功 |
| `test_delete_missing_item` | 存在しないIDの削除 |
| `test_update_item` | 更新成功 |
| `test_update_missing_item` | 存在しないIDの更新 |
| `test_add` | 初期のPython関数テスト |

## 9.2 実行コマンド

```cmd
docker compose exec app pytest -v
```

## 9.3 APIレスポンスの検証

APIに `created_at` と `status` を追加したため、テストも更新した。

以前：

```python
assert update_response.json() == {
    "id": item_id,
    "name": "orange",
}
```

変更後：

```python
from datetime import datetime


data = update_response.json()

assert data["id"] == item_id
assert data["name"] == "orange"
assert data["status"] == "active"

datetime.fromisoformat(
    data["created_at"].replace("Z", "+00:00")
)
```

### 学んだポイント

```text
API仕様変更
  ↓
response_model変更
  ↓
返却JSON変更
  ↓
pytestの期待値も更新
```

pytestが失敗したことにより、古いAPI仕様を期待している箇所を検出できた。

---

# 10. Ruff

## 10.1 役割

Pythonコードの静的解析を行う。

主に次の問題を検出した。

- 未使用import
- 未定義名
- コードスタイル
- 不要な記述

## 10.2 実行コマンド

```cmd
docker compose exec app ruff check .
```

## 10.3 これまでに検出した例

### 未使用import

```text
F401 imported but unused
```

例：

```python
from db_models import ItemDB
```

Repository層へ処理を移した結果、`main.py` では不要になった。

### 未定義名

```text
F821 Undefined name Item
```

`Item` を `ItemCreate` に変更した際、`repositories.py` の型注釈に古い名前が残っていた。

### Alembicの意図的import

`alembic/env.py` の次のimportは、直接参照しないが、モデルを `Base.metadata` に登録するために必要。

```python
import db_models  # noqa: F401
```

---

# 11. GitHub Actions

## 11.1 実行契機

- GitHubへPush
- Pull Request作成・更新

## 11.2 現在のCI処理

```text
1. Checkout
2. Docker Compose build
3. app / db 起動
4. PostgreSQL healthcheck
5. Alembic upgrade head
6. Ruff
7. pytest
8. curlによるAPI確認
9. docker compose down -v
```

## 11.3 `test.yml` の概念例

```yaml
name: Python Test

on:
  push:
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Build containers
        run: docker compose build

      - name: Start containers
        run: docker compose up -d

      - name: Show container status
        run: docker compose ps

      - name: Apply database migrations
        run: docker compose exec -T app alembic upgrade head

      - name: Run lint
        run: docker compose exec -T app ruff check .

      - name: Run tests
        run: docker compose exec -T app pytest -v

      - name: Validate API response
        run: |
          response=$(curl -s http://localhost:8000)
          echo "$response"
          test "$response" = '{"message":"Hello Docker FastAPI"}'

      - name: Validate dynamic API response
        run: |
          response=$(curl -s http://localhost:8000/hello/Taro)
          echo "$response"
          test "$response" = '{"message":"Hello Taro"}'

      - name: Validate POST API response
        run: |
          response=$(curl -s -X POST http://localhost:8000/echo \
            -H "Content-Type: application/json" \
            -d '{"name":"Taro"}')

          echo "$response"

          test "$response" = '{"message":"Hello Taro"}'

      - name: Stop containers
        if: always()
        run: docker compose down -v
```

### `-T` の意味

GitHub Actionsでは対話用TTYが不要なため、次のようにする。

```cmd
docker compose exec -T app pytest -v
```

---

# 12. Git操作

## 12.1 状態確認

```cmd
git status
```

## 12.2 変更をステージング

```cmd
git add .
```

## 12.3 Commit

例：

```cmd
git commit -m "add Alembic migrations and PostgreSQL healthcheck"
```

```cmd
git commit -m "fix Alembic migrations and created_at mapping"
```

```cmd
git commit -m "add item response model and validate API fields"
```

## 12.4 Push

```cmd
git push
```

## 12.5 改行コード警告

Windows環境で次の警告が出ることがある。

```text
LF will be replaced by CRLF
```

これはエラーではなく、改行コードの変換に関する警告。

- LF：Linuxで一般的
- CRLF：Windowsで一般的

必要に応じて `.gitattributes` を追加する。

```text
*.py text eol=lf
*.yml text eol=lf
*.yaml text eol=lf
```

---

# 13. 主な実行手順

## 13.1 初回または依存関係変更後

```cmd
docker compose down
docker compose up -d --build
docker compose ps
docker compose exec app alembic upgrade head
docker compose exec app ruff check .
docker compose exec app pytest -v
```

## 13.2 通常起動

```cmd
docker compose up -d
```

## 13.3 API確認

```cmd
curl http://localhost:8000
```

```cmd
curl http://localhost:8000/items
```

```cmd
curl -X POST http://localhost:8000/items ^
  -H "Content-Type: application/json" ^
  -d "{\"name\":\"apple\"}"
```

## 13.4 Swagger UI

ブラウザで次を開く。

```text
http://localhost:8000/docs
```

## 13.5 OpenAPI JSON

```text
http://localhost:8000/openapi.json
```

## 13.6 停止

```cmd
docker compose down
```

---

# 14. これまで発生した主なエラーと対処

## 14.1 WindowsローカルのPostgreSQL接続エラー

### エラー

```text
UnicodeDecodeError: 'utf-8' codec can't decode byte ...
```

### 対応

pytest、AlembicなどのPostgreSQL関連処理をappコンテナ内で実行する。

```cmd
docker compose exec app pytest -v
docker compose exec app alembic upgrade head
```

---

## 14.2 PostgreSQL起動前にappが接続

### エラー

```text
connection refused
service "app" is not running
```

### 原因

`depends_on` は起動順のみを制御し、DBの準備完了までは待たない。

### 対応

PostgreSQLへHealthcheckを追加。

```yaml
healthcheck:
  test: ["CMD-SHELL", "pg_isready -U appuser -d appdb"]
  interval: 5s
  timeout: 5s
  retries: 10
```

---

## 14.3 `created_at` のDuplicateColumn

### エラー

```text
column "create_at" of relation "items" already exists
```

### 原因

- `Base.metadata.create_all()` が先に列を作成
- その後Alembicが同じ列を追加
- `create_at` と `created_at` の名前も不一致

### 対応

- DBスキーマ管理をAlembicへ一本化
- `create_all()` の呼び出しを削除
- 列名を `created_at` に統一
- Migration履歴を整理

---

## 14.4 インデックス重複

### エラー

```text
relation "ix_items_name" already exists
```

### 原因

Migration 1とMigration 2の両方で同じインデックスを作成していた。

### 対応

インデックス作成はMigration 1だけに残す。

```text
Migration 1:
  items作成
  ix_items_name作成

Migration 2:
  created_at追加のみ
```

---

## 14.5 SQLAlchemyモデルとDB列名の不一致

### エラー

```text
column items.create_at does not exist
```

### 原因

DBは `created_at`、SQLAlchemyは `create_at` だった。

### 対応

`db_models.py`、Alembic、APIレスポンスの名前をすべて `created_at` に統一。

---

## 14.6 Ruff F401

### エラー

```text
imported but unused
```

### 対応

本当に不要なimportは削除。

Alembicのモデル読込のように必要だが直接参照しない場合：

```python
import db_models  # noqa: F401
```

---

## 14.7 pytestの期待値不一致

### エラー

APIが次を返した。

```json
{
  "id": 12,
  "name": "orange",
  "created_at": "...",
  "status": "active"
}
```

テストは次だけを期待していた。

```json
{
  "id": 12,
  "name": "orange"
}
```

### 対応

API仕様変更に合わせてpytestも更新。

---

## 14.8 起動中コンテナが古いコードを使用

### 現象

POST `/items` のレスポンスが次のままだった。

```json
{
  "id": 20,
  "name": "apple"
}
```

### 対応

```cmd
docker compose down
docker compose up -d --build
```

最新コードと依存関係でイメージ・コンテナを作り直した結果、次が返るようになった。

```json
{
  "id": 20,
  "name": "apple",
  "created_at": "...",
  "status": "active"
}
```

---

# 15. 現在までの学習ステップ

```mermaid
flowchart TD
    S1[Python関数とpytest] --> S2[Git / GitHub]
    S2 --> S3[GitHub Actions]
    S3 --> S4[Ruff]
    S4 --> S5[FastAPI]
    S5 --> S6[Docker]
    S6 --> S7[Docker Compose]
    S7 --> S8[SQLite CRUD]
    S8 --> S9[PostgreSQL]
    S9 --> S10[SQLAlchemy]
    S10 --> S11[Repository Pattern]
    S11 --> S12[Alembic]
    S12 --> S13[PostgreSQL Healthcheck]
    S13 --> S14[Pydantic入出力モデル分離]
    S14 --> S15[DB → API → pytest → CI整合]
```

---

# 16. 現在の到達点

現在、次の一連の仕組みが成立している。

```text
SQLAlchemyモデル変更
  ↓
Alembic Migration作成
  ↓
GitへCommit
  ↓
GitHub Actions
  ↓
新規PostgreSQL起動
  ↓
alembic upgrade head
  ↓
Ruff
  ↓
pytest
  ↓
curl API確認
  ↓
CI Success
```

これは、小規模ながら実務的なWeb APIバックエンドの基本構成である。

---

# 17. 次のおすすめ

今後は次の順番がおすすめ。

## 17.1 pytestのDB分離

現在は複数テストが同じPostgreSQLを利用するため、テスト間でデータが残る可能性がある。

次はpytest fixtureを使用し、各テストを独立させる。

```text
テスト開始
  ↓
DBを初期状態にする
  ↓
テスト実行
  ↓
作成データを削除
```

## 17.2 `.env` による設定管理

現在のDBユーザー・パスワードを `docker-compose.yml` に直接書いているため、環境変数ファイルへ分離する。

```text
.env
.env.example
```

## 17.3 SQLAlchemy 2.0形式への移行

現在の `db.query()` を、将来的に `select()` 形式へ変更する。

## 17.4 APIエラーレスポンスモデル

404などのエラー仕様もPydanticモデルやOpenAPI上で明確にする。

## 17.5 Service層

業務ロジックが増えた段階で、次の構成へ発展させる。

```text
main.py
  ↓
services.py
  ↓
repositories.py
  ↓
SQLAlchemy
```

## 17.6 認証・認可

JWTやユーザー管理を追加する。

## 17.7 ログ管理

標準出力だけでなく、構造化ログやリクエストIDの導入を検討する。

---

# 18. コマンド早見表

## Docker Compose

```cmd
docker compose up -d
docker compose up -d --build
docker compose ps
docker compose logs
docker compose down
docker compose down -v
```

## Alembic

```cmd
docker compose exec app alembic current
docker compose exec app alembic history
docker compose exec app alembic revision --autogenerate -m "message"
docker compose exec app alembic upgrade head
docker compose exec app alembic downgrade -1
docker compose exec app alembic stamp head
```

## 品質確認

```cmd
docker compose exec app ruff check .
docker compose exec app pytest -v
```

## API確認

```cmd
curl http://localhost:8000
curl http://localhost:8000/items
```

```cmd
curl -X POST http://localhost:8000/items ^
  -H "Content-Type: application/json" ^
  -d "{\"name\":\"apple\"}"
```

## Git

```cmd
git status
git add .
git commit -m "commit message"
git push
```

---

# 19. 用語整理

| 用語 | 意味 |
|---|---|
| FastAPI | PythonでREST APIを構築するフレームワーク |
| Pydantic | APIの入力・出力データを検証する仕組み |
| SQLAlchemy | PythonからDBを操作するORM・SQLツールキット |
| Repository | DB操作をAPI層から分離するレイヤ |
| Alembic | DBスキーマ変更履歴を管理するツール |
| Migration | DB構造を変更する手順を記述したファイル |
| PostgreSQL | 本プロジェクトで使用するRDBMS |
| Docker Image | コンテナの実行環境を作るための雛形 |
| Docker Container | Docker Imageから起動した実行環境 |
| Docker Compose | 複数コンテナをまとめて管理する仕組み |
| Healthcheck | コンテナ内サービスが利用可能か確認する仕組み |
| Ruff | Pythonの静的解析ツール |
| pytest | Pythonのテストフレームワーク |
| CI | コード変更時にビルド・解析・テストを自動実行する仕組み |
| GitHub Actions | GitHub上でCI処理を実行するサービス |
| OpenAPI | REST APIの仕様記述形式 |
| Swagger UI | OpenAPI仕様をブラウザ上で確認・実行する画面 |

---

# 20. まとめ

本プロジェクトでは、単純なPythonプログラムから開始し、段階的に次の構成へ発展させた。

```text
FastAPI
+
Pydantic
+
Repository Pattern
+
SQLAlchemy
+
PostgreSQL
+
Alembic
+
Docker Compose
+
PostgreSQL Healthcheck
+
Ruff
+
pytest
+
GitHub Actions
```

特に重要なのは、次の処理が自動化・体系化されたことである。

```text
DB定義変更
  ↓
Alembicで変更履歴作成
  ↓
API仕様へ反映
  ↓
pytestで検証
  ↓
GitHub Actionsで再検証
```

これにより、ローカル環境だけでなく、CI環境でも同じDB構造とアプリケーション動作を再現できるようになった。
