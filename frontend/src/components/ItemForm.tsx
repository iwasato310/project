import { useState } from 'react'
import type { FormEvent } from 'react'

// 親コンポーネントから受け取る関数
type ItemFormProps = {
  // 非同期処理の完了を待てるようにする
  onRegister: (name: string) => Promise<void>
}

function ItemForm({ onRegister }: ItemFormProps) {
  // 入力中のアイテム名
  const [name, setName] = useState('')

  // 登録処理中かどうか
  const [isSubmitting, setIsSubmitting] = useState(false)

  // 登録エラーメッセージ
  const [error, setError] = useState<string | null>(null)

  // フォーム送信時の処理
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // ブラウザ標準のフォーム送信を停止
    event.preventDefault()

    // 入力値を整える
    const trimmedName = name.trim()

    // 空文字または登録中なら処理しない
    if (!trimmedName || isSubmitting) {
      return
    }

    // 登録開始
    setIsSubmitting(true)
    setError(null)

    try {
      // 親の登録処理が完了するまで待つ
      await onRegister(trimmedName)

      // 登録成功時だけ入力欄をクリア
      setName('')
    } catch (err) {
      // 登録に失敗した場合
      console.error('登録エラー:', err)

      // 入力欄はクリアしない
      setError('登録に失敗しました。もう一度お試しください。')
    } finally {
      // 成功・失敗にかかわらず登録中状態を解除
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="item-name">
        アイテム名
      </label>

      <input
        id="item-name"
        type="text"
        value={name}
        onChange={(event) => {
          setName(event.target.value)
          setError(null)
        }}
        placeholder="例：banana"
        disabled={isSubmitting}
      />

      <button
        type="submit"
        disabled={isSubmitting || !name.trim()}
      >
        {isSubmitting ? '登録中...' : '登録'}
      </button>

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

export default ItemForm