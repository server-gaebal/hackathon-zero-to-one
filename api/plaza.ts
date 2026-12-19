import { createServer } from 'node:http'
import { attachPlaza } from '../server/plaza.js'

// Vercel serves this Node HTTP server and owns the listening port.
const server = createServer((_request, response) => {
  response.writeHead(426, { Upgrade: 'websocket' })
  response.end()
})
attachPlaza(server)
export default server
