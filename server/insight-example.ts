import { elements, hobbies, leadingElements, seasons, stems, type Inputs, type enabledReadings } from './love-prompts.js'

const scenes = {
  style: [
    '친구들과 웃고 넘긴 농담도 좋아하는 사람이 한 말이라면 집에 가는 길에 한 번 더 떠오를 수 있어요.',
    '오늘 재밌는 걸 발견했을 때 가장 먼저 누구에게 보여 주고 싶었는지 떠올려 보세요.',
  ],
  affection: [
    '카페에서 좋아하는 사람의 커피 취향을 기억해 뒀다가 먼저 주문을 도와주고 싶을 때가 있어요.',
    '그냥 친절한 줄 알 수도 있으니 저번에 맛있게 마시던 모습이 생각났다고 살짝 덧붙여 보세요.',
  ],
  comfort: [
    '데이트 중 대화가 잠시 끊겨도 옆에서 느긋하게 차를 마실 수 있을 때 마음이 놓일 수 있어요.',
    '다음엔 각자 좋아하는 자리를 골라 보고 말없이 쉬어도 좋은지 가볍게 물어보세요.',
  ],
  tempo: [
    '약속을 정하고 답장을 기다릴 때 휴대폰에 자꾸 손이 간다면 잠깐 숨을 골라도 좋아요.',
    '아직 답이 없다는 것만 기억하고 다음 대화에서 나는 저녁에 천천히 얘기하는 게 편하다고 말해 보세요.',
  ],
  pattern: [
    '주말마다 데이트 장소를 먼저 고르다 보면 어느새 혼자서만 애쓰는 기분이 들 수 있어요.',
    '배려가 의무처럼 느껴지기 전에 이번에는 서로 한 곳씩 골라 보자고 제안해 보세요.',
  ],
}

const relations = {
  합: '두 분의 일간이 짝을 이룬다는 건 한 사람이 꺼낸 이야기에 다른 사람이 한마디를 보태는 모습과 닮았어요.',
  상생: '두 분의 일간은 한 사람이 작은 용기를 내면 다른 사람이 힘을 보태 주는 모습에 빗댈 수 있어요.',
  '같은 오행': '두 분의 일간에 같은 기운이 있어 익숙한 장면에서 비슷한 기분을 느끼는지 살펴보면 좋아요.',
  상극: '두 분의 일간이 서로 다른 방향을 향해서 대화를 이어 가는 속도부터 천천히 맞춰 볼 수 있어요.',
}

export function exampleInsight(facts: Inputs, topic: typeof enabledReadings[number] | 'match') {
  if (facts.kind === 'match') {
    const balance = facts.element === null ? '' : ' 내게 적은 ' + elements[facts.element] + ' 기운을 상대가 보태 주기도 해요.'
    const shared = facts.common.map((i) => hobbies[i]).join('·')
    const question = shared
      ? '첫 인사를 나누고 두 분이 함께 좋아하는 ' + shared + ' 이야기부터 시작해 봐요. 처음 그 취미에 푹 빠지게 된 계기가 궁금한데 들려주실래요?'
      : '첫 대화에서 같은 취미를 찾으려 애쓰지 말고 따뜻한 차를 마시며 오늘 하루를 한 장면씩 나눠 봐요. 오늘은 언제 가장 마음이 편했어요?'
    return relations[facts.relation] + balance + ' ' + question
  }
  if (topic === 'match') throw Error('Topic mismatch')
  const [scene, action] = scenes[topic]
  const [stem, image] = stems[facts.stem].split(' ')
  const leaders = leadingElements(facts.counts)
  const quality = ['새로운 걸 시도하는', '설렘을 표현하는', '곁을 지키는', '기준을 세우는', '마음을 헤아리는']
  const feeling = leaders.length > 1
    ? leaders.join('·') + ' 기운이 나란히 가장 많아요.'
    : leaders[0] + ' 기운이 가장 많아서 ' + quality[elements.indexOf(leaders[0])] + ' 모습도 떠올라요.'
  return scene + ' ' + seasons[facts.season] + ' ' + image + ' 같은 일간 ' + stem + '에 오행을 더해 보면 ' + feeling + ' ' + action
}
