// FastAPIから返されるデータ形式
export type ItemApi = {
  id: number
  name: string
  status: string
  created_at: string
}

// Reactの画面で使用するデータ形式
export type Item = {
  id: number
  name: string
  status: string
  createdAt: string
}