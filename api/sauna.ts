import { createServer } from 'node:http'
import { attachSauna } from '../server/sauna.js'

const server = createServer((_req, res) => {
  res.writeHead(426, { Upgrade: 'websocket' })
  res.end()
})
attachSauna(server)
export default server
