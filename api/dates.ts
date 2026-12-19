import { createServer } from 'node:http'
import { attachDates } from '../server/dates.js'
import { clientIp, perMinute } from '../server/request-limits.js'

const retryHttp = perMinute(120)

// Vercel serves this Node HTTP server and owns the listening port.
const server = createServer((request, response) => {
  const wait = retryHttp(clientIp(request))
  if (wait) {
    response.writeHead(429, { 'Retry-After': wait }).end()
    return
  }
  response.writeHead(426, { Upgrade: 'websocket' })
  response.end()
})
attachDates(server)
export default server
