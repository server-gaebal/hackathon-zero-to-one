import { readFile } from 'node:fs/promises'
import { embedPlace } from '../../server/place-model.mjs'

const { regions, brands } = JSON.parse(await readFile('public/catalogs/places.json', 'utf8'))
// Keep the station aliases in one row per region. COEX is a building, not the station.
const stations = new Map([
  ['서울 서울역', 'Seoul Station'], ['부산 부산역', 'Busan Station'],
  ['대전 대전역', 'Daejeon Station'], ['강원 강릉역', 'Gangneung Station'],
])
for (const row of regions) {
  if (stations.has(row[0])) row.push(stations.get(row[0]))
  if (row.includes('코엑스')) row.splice(row.indexOf('코엑스'), 1)
}
const buildings = [
  ['그린팩토리', '네이버 그린팩토리', 'NAVER Green Factory', '그린 팩토리'],
  ['네이버 1784', 'NAVER 1784'],
  ['서울숲', '서울숲공원', 'Seoul Forest'],
  ['남산서울타워', 'N서울타워', '남산타워'],
  ['코엑스', 'COEX', '삼성동 코엑스'],
  ['롯데월드타워', '잠실 롯데월드타워', 'Lotte World Tower'],
  ['수원화성', '수원 화성'],
  ['인천국제공항', '인천공항'],
  ['광주 유스퀘어', '광주종합버스터미널'],
  ['해운대해수욕장', '해운대 해수욕장'],
  ['부산 광안리해수욕장', '광안리해수욕장'],
  ['제주국제공항', '제주공항'],
]
const literal = s => "'" + s.replaceAll("'", "''") + "'"
let rows = []
function flush() {
  if (!rows.length) return
  console.log('insert into memory_private.place_vectors(kind,label,alias,embedding) values ' +
    rows.join(',') + ' on conflict (kind,label,alias) do update set embedding = excluded.embedding;')
  rows = []
}
for (const [kind, groups] of Object.entries({ region: regions, brand: brands, building: buildings })) {
  for (const group of groups) {
    for (const alias of new Set(group)) {
      const embedding = await embedPlace(alias)
      const values = [kind, group[0], alias, JSON.stringify(embedding.map(v => Number(v.toFixed(7))))]
      rows.push('(' + values.map(literal).join(',') + ')')
      if (rows.length === 40) flush()
    }
  }
}
flush()
