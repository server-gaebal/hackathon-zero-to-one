export type DemoEntry = {
  id: string
  title: string
  detail: string
  createdAt: string
}

export type NewDemoEntry = Pick<DemoEntry, 'title' | 'detail'>

export interface DemoEntryRepository {
  list(): Promise<DemoEntry[]>
  create(input: NewDemoEntry): Promise<DemoEntry>
}
