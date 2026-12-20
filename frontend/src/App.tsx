import StatusMessage from './components/StatusMessage'

import ItemEditForm from './components/ItemEditForm'

import ItemForm from './components/ItemForm'
import { useEffect, useState } from 'react'

import { getItems, createItem, updateItem, deleteItem } from './api/items'
import ItemTable from './components/ItemTable'
import type { Item } from './types/item'

import './App.css'

// DELETE処理の状態を表す型
type DeleteState =
  | { status: 'idle' }
  | { status: 'deleting' }
  | { status: 'success'; message: string }
  | { status: 'error'; message: string }

function App() {
  // アイテム一覧を保持する
  const [items, setItems] = useState<Item[]>([])

  // 読み込み状態
  const [loading, setLoading] = useState(true)

  // エラー状態
  const [error, setError] = useState<string | null>(null)

  // 編集対象のアイテム
  const [editingItem, setEditingItem] = useState<Item | null>(null)

  // DELETE処理の状態を管理
  const [deleteState, setDeleteState] = useState<DeleteState>({
    status: 'idle',
  })

  // 一覧取得を再実行するためのカウンター
  const [retryCount, setRetryCount] = useState(0)

  // 画面表示時、または再試行時にアイテム一覧を取得
  useEffect(() => {
    // 古い通信結果を無視するためのフラグ
    let ignore = false

    async function loadItems() {
      try {
        // FastAPIからアイテム一覧を取得
        const data = await getItems()

        if (!ignore) {
          // 取得結果をReactのStateに保存
          setItems(data)

          // 取得成功時はエラーをクリア
          setError(null)
        }
      } catch (err) {
        if (!ignore) {
          console.error('API取得エラー:', err)

          setError('アイテム一覧を取得できませんでした')
        }
      } finally {
        if (!ignore) {
          // 成功・失敗に関係なく読み込み終了
          setLoading(false)
        }
      }
    }

    // 非同期の取得処理を開始
    void loadItems()

    // Effectが終了した場合、古い通信結果を無視する
    return () => {
      ignore = true
    }
  }, [retryCount])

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
    if (deleteState.status === 'deleting') {
      return
    }

    // 利用者へ削除確認
    const confirmed = window.confirm(
      `アイテム「${item.name}」（ID: ${item.id}）を削除しますか？`
    )

    if (!confirmed) {
      return
    }

    // ① 削除開始
    setDeleteState({
      status: 'deleting',
    })

    try {
      // ② FastAPIのDELETE APIを実行
      await deleteItem(item.id)

      // ③ 削除したアイテムを一覧から除外
      setItems((prevItems) =>
        prevItems.filter(
          (currentItem) => currentItem.id !== item.id
        )
      )

      // ④ 削除したアイテムを編集中ならフォームを閉じる
      setEditingItem((current) =>
        current?.id === item.id ? null : current
      )

      // ⑤ 削除成功の状態に変更
      setDeleteState({
        status: 'success',
        message: `アイテム「${item.name}」を削除しました。`,
      })

      console.log('削除成功:', item.id)

    } catch (err) {
      // ⑥ 削除失敗の状態に変更
      console.error('削除エラー:', err)

      setDeleteState({
        status: 'error',
        message: `アイテム「${item.name}」の削除に失敗しました。`,
      })
    }
  }

  // アイテム一覧の再取得を要求する
  function handleRetry() {
    // 読み込み中の表示に切り替える
    setLoading(true)

    // 前回の取得エラーを消す
    setError(null)

    // カウンターを増やしてuseEffectを再実行
    setRetryCount((prev) => prev + 1)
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

      {/* 一覧の読み込み中 */}
      {loading && (
        <StatusMessage
          type="loading"
          message="アイテム一覧を読み込み中..."
        />
      )}

      {/* 一覧の取得エラー */}
      {error && (
        <>
          <StatusMessage
            type="error"
            message={error}
          />

          {/* 再試行ボタン */}
          <button
            type="button"
            onClick={handleRetry}
            disabled={loading}
          >
            再試行
          </button>
        </>
      )}

      {/* 削除処理中 */}
      {deleteState.status === 'deleting' && (
        <StatusMessage
          type="loading"
          message="アイテムを削除中..."
        />
      )}

      {/* 削除成功 */}
      {deleteState.status === 'success' && (
        <StatusMessage
          type="success"
          message={deleteState.message}
        />
      )}

      {/* 削除失敗 */}
      {deleteState.status === 'error' && (
        <StatusMessage
          type="error"
          message={deleteState.message}
        />
      )}

      {/* データが0件の場合 */}
      {!loading && !error && items.length === 0 && (
        <StatusMessage
          type="empty"
          message="アイテムが登録されていません。"
        />
      )}

      {/* アイテム一覧を表示 */}
      {!loading && !error && items.length > 0 && (
        <ItemTable
          items={items}
          onEdit={handleEdit}
          onDelete={handleDelete}
          isDeleting={deleteState.status === 'deleting'}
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