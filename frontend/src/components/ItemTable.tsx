import type { Item } from '../types/item'

// 親から受け取るProps
type ItemTableProps = {
  items: Item[]
  onEdit: (item: Item) => void
  onDelete: (item: Item) => void

  // 今回追加：削除中かどうか
  isDeleting: boolean
}

function ItemTable({
  items,
  onEdit,
  onDelete,
  isDeleting,
}: ItemTableProps) {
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
                disabled={isDeleting}
              >
                編集
              </button>

              <button
                type="button"
                onClick={() => onDelete(item)}
                disabled={isDeleting}
                className="delete-button"
              >
                削除
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default ItemTable