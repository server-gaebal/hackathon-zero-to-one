// Canvas coordinates on the 620 × 420 playfield. Leave the center open for completed layers.
export const courses = [
  { name: '둥근 산책길', points: [[90,240],[180,120],[320,100],[475,125],[540,245],[460,340],[300,365],[160,340]] },
  { name: '지그재그 언덕', points: [[70,325],[135,115],[205,225],[265,65],[365,155],[465,65],[535,205],[460,340]] },
  { name: '나비 고개', points: [[185,95],[70,175],[105,335],[225,255],[385,165],[505,85],[550,300],[425,355]] },
] as const
export const perStage = courses[0].points.length
export function seconds(ms: number) {
  return (ms / 1000).toFixed(2) + '초'
}
