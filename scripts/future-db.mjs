// Run the full migration set against the same isolated Supabase fixture as the schema suite.
import { openDatabase } from '../tests/supabase/xauna-db.ts'

export async function futureDb() {
  const test = await openDatabase()
  const accounts = new Map()
  async function account(id) {
    if (!/^[0-9a-f-]{36}$/.test(id)) throw Error('invalid local account')
    if (!accounts.has(id)) accounts.set(id, test.person())
    return accounts.get(id)
  }
  async function call(id, cmd, payload = {}) {
    const user = await account(id)
    return user.call('xauna_future_x($1,$2::jsonb)', [cmd, JSON.stringify(payload)])
  }
  return { db: test.db, call }
}
