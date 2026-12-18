import { useEffect, useState } from 'react'

import { getItems } from './api/items'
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

  return (
    <main className="app-container">
      <h1>アイテム管理システム</h1>

      <section className="item-section">
        <h2>アイテム一覧（FastAPI）</h2>

        {loading && <p>読み込み中...</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && (
          <ItemTable items={items} />
        )}
      </section>
    </main>
  )
}

export default App