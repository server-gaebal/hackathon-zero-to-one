const themes = {
  비견: '둘 사이에서도 내 기준을 지킬 때',
  겁재: '친구처럼 서로에게 자극을 줄 때',
  식신: '좋아하는 사람의 일상을 챙길 때',
  상관: '내 생각을 솔직하게 들려줄 때',
  편재: '함께 새로운 경험을 만들어 갈 때',
  정재: '작은 약속을 꾸준히 지킬 때',
  편관: '어려운 순간에 먼저 나서서 도울 때',
  정관: '서로의 경계를 존중할 때',
  편인: '말로 다 못한 마음을 헤아릴 때',
  정인: '편안하게 이야기를 들어 줄 때',
}

export function readingNotes({ month, pillars, relations, hourKnown }) {
  const { branch, season, entry, mainStem, element, god } = month
  return [
    '월령 · ' + entry + '부터 시작하는 ' + season + '의 ' + branch + '월이에요.\n' +
      '월지의 중심 기운인 ' + mainStem + element + ', 일간을 기준으로 ' + god + '에 해당해요. ' +
      themes[god] + ' 마음이 더 가까워졌던 적이 있나요?',
    '십성 · 나를 나타내는 일간과 맺는 관계예요.\n' +
      pillars.map(p => p.position + '  ' + (p.stemGod || '나(일간)') + ' / ' + p.branchGod).join('\n') +
      '\n천간 / 지지 본기 순서예요.' + (hourKnown ? '' : ' 출생 시간 미상으로 시주는 제외했어요.'),
    '지장간 · 지지 속에 담긴 기운이에요.\n' +
      pillars.map(p => p.position + '  ' + p.hidden.map(h => h.stem + '(' + h.god + ')').join(' · ')).join('\n') +
      '\n여기부터 본기까지 순서대로 적었어요. 중기가 없는 곳은 두 개만 보여요. 오행 개수에는 따로 더하지 않아요.',
    '합충 · 기둥 사이의 어울림과 긴장이에요.\n' +
      (relations.length ? relations.map(r => r.positions.join('·') + '  ' + r.letters + ' ' + r.kind).join('\n') +
        '\n합과 충만으로 관계의 좋고 나쁨을 정할 수는 없어요.' : '입력한 기둥에서는 해당하는 합이나 충이 없어요.'),
  ]
}

// Replays may come from edited local storage. Only render text.
export function notesCard(notes) {
  const box = document.createElement('details')
  box.className = 'sajuNotes'
  const summary = document.createElement('summary')
  summary.textContent = '월령 · 십성 · 지장간 · 합충 살펴보기'
  box.append(summary)
  for (const text of notes) {
    const line = document.createElement('p')
    line.textContent = text
    box.append(line)
  }
  return box.outerHTML
}
