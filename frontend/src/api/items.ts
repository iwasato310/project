import type { Item, ItemApi } from '../types/item'

// APIから取得した値がItemApi型のデータか検証する
function isItemApi(value: unknown): value is ItemApi {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const item = value as Record<string, unknown>

  return (
    typeof item.id === 'number' &&
    typeof item.name === 'string' &&
    typeof item.status === 'string' &&
    typeof item.created_at === 'string'
  )
}

// FastAPIからアイテム一覧を取得する
export async function getItems(): Promise<Item[]> {
  // Vite Proxyを経由してFastAPIにアクセス
  const response = await fetch('/api/items')

  // HTTPエラーを検出
  if (!response.ok) {
    throw new Error(`HTTP error: ${response.status}`)
  }

  // JSONを取得（この時点では中身の型は不明）
  const data: unknown = await response.json()

  // 配列であり、すべての要素がItemApi形式か確認
  if (!Array.isArray(data) || !data.every(isItemApi)) {
    throw new Error('Invalid API response')
  }

  // FastAPI形式からReact形式へ変換
  const items: Item[] = data.map((item) => ({
    id: item.id,
    name: item.name,
    status: item.status,
    createdAt: item.created_at,
  }))

  return items
}

// FastAPIに新しいアイテムを登録する
export async function createItem(name: string): Promise<Item> {
  // POSTリクエストを送信
  const response = await fetch('/api/items', {
    method: 'POST',

    headers: {
      'Content-Type': 'application/json',
    },

    body: JSON.stringify({
      name: name,
    }),
  })

  // HTTPエラーを確認
  if (!response.ok) {
    throw new Error(`HTTP error: ${response.status}`)
  }

  // FastAPIから登録結果を取得
  const data: unknown = await response.json()

  // 取得結果の形式を検証
  if (!isItemApi(data)) {
    throw new Error('Invalid API response')
  }

  // React用のItemに変換して返す
  return {
    id: data.id,
    name: data.name,
    status: data.status,
    createdAt: data.created_at,
  }
}

// FastAPIでアイテム名を更新する
export async function updateItem(
  id: number,
  name: string
): Promise<Item> {

  // 更新対象のIDをURLに含めてPUT通信
  const response = await fetch(`/api/items/${id}`, {
    method: 'PUT',

    headers: {
      'Content-Type': 'application/json',
    },

    // 更新後のアイテム名をJSON形式で送信
    body: JSON.stringify({
      name: name,
    }),
  })

  // HTTPエラーを確認
  if (!response.ok) {
    throw new Error(`HTTP error: ${response.status}`)
  }

  // FastAPIから更新結果を取得
  const data: unknown = await response.json()

  // 取得結果を検証
  if (!isItemApi(data)) {
    throw new Error('Invalid API response')
  }

  // Reactで使用するItem形式に変換
  return {
    id: data.id,
    name: data.name,
    status: data.status,
    createdAt: data.created_at,
  }
}

// FastAPIにアイテムの削除を依頼する
export async function deleteItem(id: number): Promise<void> {
  // ① DELETEリクエストを送信
  const response = await fetch(`/api/items/${id}`, {
    method: 'DELETE',
  })

  // ② HTTPエラーを確認
  if (!response.ok) {
    throw new Error(`HTTP error: ${response.status}`)
  }

  // ③ 正常終了
  // DELETEではレスポンスのJSONを利用しないため、
  // response.json()は呼び出さない
}