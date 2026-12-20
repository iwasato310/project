import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Item } from '../types/item'

// 親コンポーネントから受け取るデータと関数
type ItemEditFormProps = {
  item: Item
  onSave: (id: number, name: string) => Promise<void>
  onCancel: () => void
}

function ItemEditForm({
  item,
  onSave,
  onCancel,
}: ItemEditFormProps) {

  // 編集中のアイテム名を保持
  const [name, setName] = useState(item.name)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 保存ボタンが押されたときの処理
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedName = name.trim()

    if (!trimmedName || isSaving) {
      return
    }

    // 保存開始
    setIsSaving(true)
    setError(null)

    try {
      // FastAPIの更新処理が完了するまで待つ
      await onSave(item.id, trimmedName)

    } catch (err) {
      // 更新に失敗した場合
      console.error('更新エラー:', err)
      setError('アイテムの更新に失敗しました')

    } finally {
      // 保存中状態を解除
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="edit-form">
      <h3>アイテム編集</h3>

      <p>編集対象 ID：{item.id}</p>

      <label htmlFor="edit-item-name">
        編集後のアイテム名
      </label>

      <input
        id="edit-item-name"
        type="text"
        value={name}
        onChange={(event) => {
          setName(event.target.value)
          setError(null)
        }}
        disabled={isSaving}
      />

      <div className="edit-buttons">
        <button
          type="submit"
          disabled={isSaving || !name.trim()}
        >
          {isSaving ? '保存中...' : '保存'}
        </button>

        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
        >
          キャンセル
        </button>
      </div>

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

export default ItemEditForm