import type { Item } from '../types/item'

// 親コンポーネントから受け取るデータ
type ItemTableProps = {
  // 表示するアイテム一覧
  items: Item[]

  // 編集ボタンを押したときに呼び出す関数
  onEdit: (item: Item) => void
}

// アイテム一覧を表示するコンポーネント
function ItemTable({ items, onEdit }: ItemTableProps) {
  return (
    <table className="item-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>名前</th>
          <th>状態</th>
          <th>登録日時</th>
          <th>操作</th>
        </tr>
      </thead>

      <tbody>
        {items.map((item) => (
          <tr key={item.id}>
            <td>{item.id}</td>
            <td>{item.name}</td>
            <td>{item.status}</td>
            <td>{item.createdAt}</td>

            <td>
              <button
                type="button"
                onClick={() => onEdit(item)}
              >
                編集
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default ItemTable