import ItemEditForm from './components/ItemEditForm'

import ItemForm from './components/ItemForm'
import { useEffect, useState } from 'react'

import { getItems, createItem, updateItem, deleteItem } from './api/items'
import ItemTable from './components/ItemTable'
import type { Item } from './types/item'

import './App.css'

function App() {
  // アイテム一覧を保持する
  const [items, setItems] = useState<Item[]>([])

  // 読み込み状態
  const [loading, setLoading] = useState(true)

  // エラー状態
  const [error, setError] = useState<string | null>(null)

  // 編集対象のアイテム
  const [editingItem, setEditingItem] = useState<Item | null>(null)

  // 削除処理中かどうか
  const [isDeleting, setIsDeleting] = useState(false)

  // 削除エラーのメッセージ
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // 削除成功メッセージ
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null)

  // 画面表示後にアイテム一覧を取得
  useEffect(() => {
    let ignore = false

    async function loadItems() {
      try {
        // API処理を別ファイルの関数に任せる
        const data = await getItems()

        if (!ignore) {
          setItems(data)
        }
      } catch (err) {
        if (!ignore) {
          console.error('API取得エラー:', err)
          setError('アイテム一覧を取得できませんでした')
        }
      } finally {
        if (!ignore) {
          setLoading(false)
        }
      }
    }

    void loadItems()

    return () => {
      ignore = true
    }
  }, [])

  // アイテム登録処理
  async function handleRegister(name: string): Promise<void> {
    // FastAPIに新規アイテムを登録
    const newItem = await createItem(name)

    // 登録に成功した場合だけ一覧を更新
    setItems((prevItems) => [...prevItems, newItem])

    // 一覧取得エラーが残っていた場合は解消
    setError(null)

    console.log('登録成功:', newItem)
  }

  // 編集ボタンが押されたときの処理
  function handleEdit(item: Item) {
    // 選択したアイテムをStateに保存
    setEditingItem(item)

    // 動作確認用
    console.log('編集対象:', item)
  }

  // 編集後の保存ボタンが押されたとき
  // 編集内容をFastAPIへ保存
  async function handleSave(
    id: number,
    name: string
  ): Promise<void> {

    // ① FastAPIのPUT APIを呼び出す
    const updatedItem = await updateItem(id, name)

    // ② Reactの一覧を更新する
    setItems((prevItems) =>
      prevItems.map((item) =>
        item.id === id ? updatedItem : item
      )
    )

    // ③ 編集フォームを閉じる
    setEditingItem(null)

    // ④ 確認用ログ
    console.log('更新成功:', updatedItem)
  }

  // 編集をキャンセルする
  function handleCancelEdit() {
    setEditingItem(null)
  }

  // 削除ボタンが押されたときの処理
  // アイテム削除処理
  async function handleDelete(item: Item): Promise<void> {
    // 削除中は新しい操作を受け付けない
    if (isDeleting) {
      return
    }

    // 削除前に確認
    const confirmed = window.confirm(
      `アイテム「${item.name}」（ID: ${item.id}）を削除しますか？`
    )

    if (!confirmed) {
      return
    }

    // 削除開始
    setIsDeleting(true)

    // 前回のメッセージをクリア
    setDeleteError(null)
    setDeleteSuccess(null)

    try {
      // FastAPIのDELETEを呼び出す
      await deleteItem(item.id)

      // 削除成功後に一覧から取り除く
      setItems((prevItems) =>
        prevItems.filter(
          (currentItem) => currentItem.id !== item.id
        )
      )

      // 削除したアイテムが編集中なら閉じる
      setEditingItem((current) =>
        current?.id === item.id ? null : current
      )

      // 成功メッセージ
      setDeleteSuccess(
        `アイテム「${item.name}」を削除しました。`
      )

      console.log('削除成功:', item.id)

    } catch (err) {
      // 削除に失敗した場合
      console.error('削除エラー:', err)

      setDeleteError(
        `アイテム「${item.name}」の削除に失敗しました。`
      )

    } finally {
      // 成功・失敗に関係なく削除中を解除
      setIsDeleting(false)
    }
  }

  return (
    <main className="app-container">
    <h1>アイテム管理システム</h1>

    <section className="item-section">
      <h2>アイテム登録</h2>
      <ItemForm onRegister={handleRegister} />
    </section>

    <section className="item-section">
      <h2>アイテム一覧（FastAPI）</h2>

      {/* 一覧の読み込み状態 */}
      {loading && <p>読み込み中...</p>}

      {error && <p className="error-message" role="alert">{error}</p>}

      {/* 削除処理中 */}
      {isDeleting && <p>削除中...</p>}

      {/* 削除成功時 */}
      {deleteSuccess && (
        <p className="success-message" role="status">
          {deleteSuccess}
        </p>
      )}

      {/* 削除失敗時 */}
      {deleteError && (
        <p className="error-message" role="alert">
          {deleteError}
        </p>
      )}

      {/* アイテム一覧 */}
      {!loading && !error && (
        <ItemTable
          items={items}
          onEdit={handleEdit}
          onDelete={handleDelete}
          isDeleting={isDeleting}
        />
      )}

      {/* 編集フォーム */}
      {editingItem && (
        <ItemEditForm
          key={editingItem.id}
          item={editingItem}
          onSave={handleSave}
          onCancel={handleCancelEdit}
        />
      )}
    </section>
  </main>
  )
}

export default App