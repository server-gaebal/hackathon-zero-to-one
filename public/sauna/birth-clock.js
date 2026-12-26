// Representative city longitudes in degrees east, rounded from @orrery/core/cities 0.6.0.
// Only the computed chart, not the city, goes to matching.
/*
MIT License

Copyright (c) 2026 Jang-Ho Hwang

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
export const regions = [
  ['seoul', '서울', 126.98], ['busan', '부산', 129.08], ['daegu', '대구', 128.60],
  ['incheon', '인천', 126.71], ['gwangju', '광주', 126.85], ['daejeon', '대전', 127.38],
  ['ulsan', '울산', 129.31], ['sejong', '세종', 127.26], ['gyeonggi', '경기 · 수원', 127.03],
  ['gangwon', '강원 · 춘천', 127.73], ['chungbuk', '충북 · 청주', 127.49],
  ['chungnam', '충남 · 천안', 127.11], ['jeonbuk', '전북 · 전주', 127.15],
  ['jeonnam', '전남 · 목포', 126.39], ['gyeongbuk', '경북 · 안동', 128.73],
  ['gyeongnam', '경남 · 창원', 128.68], ['jeju', '제주 · 제주시', 126.53],
]

// IANA tzdb 2026f, Asia/Seoul. First local HH:mm using the new UTC offset
// (minutes). Repeated and skipped readings use the pre-transition offset,
// matching the default korea-legal policy. 1908's first full minute is 00:03.
const changes = [
  [190804010003, 510], [191201010030, 540],
  [194806010100, 600], [194809130000, 540],
  [194904030100, 600], [194909110000, 540],
  [195004010100, 600], [195009100000, 540],
  [195105060100, 600], [195109090000, 540],
  [195403210000, 510],
  [195505050100, 570], [195509090000, 510],
  [195605200100, 570], [195609300000, 510],
  [195705050100, 570], [195709220000, 510],
  [195805040100, 570], [195809210000, 510],
  [195905030100, 570], [195909200000, 510],
  [196005010100, 570], [196009180000, 510],
  [196108100030, 540],
  [198705100300, 600], [198710110300, 540],
  [198805080300, 600], [198810090300, 540],
]

export function birthClock({ year, month, date }, time, region) {
  const [hour, minute] = time ? time.split(':').map(Number) : [12, 0]
  const wall = hour * 60 + minute
  const city = time && regions.find(([id]) => id === region)
  if (!city) return { kst: wall, solar: wall - 30 }
  const key = year * 1e8 + month * 1e6 + date * 1e4 + hour * 100 + minute
  const offset = changes.findLast(([start]) => key >= start)?.[1] ?? 30472 / 60
  // Keep the date carry. Term comparisons use the instant in KST, while
  // local mean solar time determines the day and two-hour period.
  const solar = wall - Math.round(offset - city[2] * 4)
  const label = new Date(solar * 60000).toISOString().slice(11, 16)
  const when = solar < 0 ? '전날 ' : solar >= 1440 ? '다음 날 ' : ''
  return { kst: wall + 540 - offset, solar, label: city[1] + ' 기준 · 보정 ' + when + label }
}
