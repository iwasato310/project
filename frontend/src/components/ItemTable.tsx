import type { Item } from '../types/item'

// type Item = {
//   id: number
//   name: string
//   status: string
//   createdAt: string
// }

type ItemTableProps = {
  items: Item[]
}

function ItemTable({ items }: ItemTableProps) {
  return (
    <table className="item-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>名前</th>
          <th>状態</th>
          <th>登録日時</th>
        </tr>
      </thead>

      <tbody>
        {items.map((item) => (
          <tr key={item.id}>
            <td>{item.id}</td>
            <td>{item.name}</td>
            <td>{item.status}</td>
            <td>{item.createdAt}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default ItemTable