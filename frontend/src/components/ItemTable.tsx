import type { Item } from '../types/item'

type ItemTableProps = {
  items: Item[]
  onEdit: (item: Item) => void
  onDelete: (item: Item) => void
  isDeleting: boolean
}

function ItemTable({
  items,
  onEdit,
  onDelete,
  isDeleting,
}: ItemTableProps) {
  return (
    <table
      className="item-table"
      aria-label="アイテム一覧"
    >
      <thead>
        <tr>
          <th scope="col">ID</th>
          <th scope="col">名前</th>
          <th scope="col">状態</th>
          <th scope="col">登録日時</th>
          <th scope="col">操作</th>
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
                aria-label={`${item.name}（ID: ${item.id}）を編集`}
              >
                編集
              </button>

              <button
                type="button"
                onClick={() => onDelete(item)}
                disabled={isDeleting}
                className="delete-button"
                aria-label={`${item.name}（ID: ${item.id}）を削除`}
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