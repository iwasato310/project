// 表示メッセージの種類を定義
type StatusType = 'loading' | 'success' | 'error' | 'empty'

// 親コンポーネントから受け取るProps
type StatusMessageProps = {
  type: StatusType
  message: string
}

// 共通メッセージ表示コンポーネント
function StatusMessage({
  type,
  message,
}: StatusMessageProps) {

  // エラーの場合はalert、それ以外はstatus
  const role = type === 'error' ? 'alert' : 'status'

  return (
    <p
      className={`status-message status-${type}`}
      role={role}
    >
      {message}
    </p>
  )
}

export default StatusMessage