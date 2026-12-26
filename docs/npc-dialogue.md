# X-AUNA 양머리 대사집

양머리의 안내와 선택지, 오류 안내를 이 문서에서 관리합니다. 손님의 실제 채팅이나 상담 기록은 담지 않습니다.

1. 화면에서 본 문구를 검색해 표의 **대사** 칸만 고칩니다. 왼쪽 ID와 중괄호 안의 이름은 유지합니다.
2. 줄을 바꾸려면 `\n`을 씁니다. 문장 앞뒤의 `␠`는 다른 문장과 이어지는 공백입니다. HTML과 세로선은 사용할 수 없습니다.
3. 프로젝트에서 `npm run npc:sync`를 실행하면 [게임용 대사](../public/sauna/npc-lines.js)가 갱신됩니다. 두 파일을 함께 커밋합니다. 개발 서버 시작과 빌드 때도 자동으로 반영됩니다.
4. `npm run npc:check`로 빠진 ID, 변수, 빈 문구를 확인합니다. 배포 전 해당 경로에서 긴 이름과 모바일 줄바꿈을 확인합니다.

## 장면 찾기

- [첫 방문과 카운터](#첫-방문과-카운터)에서 이름 확인 → 이용법 → 키 수령 → 오행 확인 또는 대청 입장 순으로 진행합니다. 재방문은 이름 확인을 건너뜁니다.
- [손목키와 사주](#손목키와-사주)에서 기본 풀이를 보고 연애 풀이, 인연 찾기, 대청 입장 중 하나를 고릅니다.
- [미래의 X](#미래의-x)에서 인연 등록과 소개, 대화 관리를 진행합니다.
- [재회와 짝사랑](#재회와-짝사랑)에서 서로 맡긴 기억을 확인합니다. 상대방 반응을 확정하거나 추가 연락을 강요하지 않습니다.
- [상담과 조언](#상담과-조언)은 별도 상담 분기입니다. 실제 노출은 진입 경로에 따라 달라집니다.

계산 결과는 [사주](../public/sauna/saju.js)와 [상세 근거](../public/sauna/saju-notes.js), AI 본문은 [서버 프롬프트](../server/love-prompts.ts)에서 관리합니다. 양식의 HTML, 조건에 따라 조합하는 일부 문장과 이동 규칙은 각 장면의 연결 파일에 있습니다. 새 분기를 만들 때는 해당 파일의 npc 호출과 아래 표에 고유 ID를 함께 추가합니다.

## 첫 방문과 카운터

### [intro.welcome](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.welcome.1 | 대화 건너뛰기 |
| intro.welcome.2 | {name}님, 다시 오셨네요! {number}번 키 여기 있어요. |
| intro.welcome.3 | 어서 와요! 여기는 마음이 쉬어 가는 X-AUNA 싸우나예요.{placeGreeting} |
| intro.welcome.4 | 저는 카운터를 지키는 양머리예요. 처음 뵙는 분 같은데… |
| intro.welcome.5 | 뭐라고 불러 드릴까요? |
| intro.welcome.6 | 반가워요, {name}님! 싸우나 이용법을 알려 드릴까요? |
| intro.welcome.7 | 네, 알려 주세요 |
| intro.welcome.8 | 둘러보면서 익힐게요 |
| intro.welcome.9 | 자, {number}번 사물함 키예요. 받아 주세요! |
| intro.welcome.10 | 어울리는 인연을 찾으려면 먼저 내 오행을 봐야 해요. 두 분의 오행과 취향을 함께 보거든요. 지금은 그냥 쉬러 가셔도 돼요. |

### [intro.askName](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.askName.1 | 이렇게 불러 주세요 |
| intro.askName.2 | 어떻게 부를지 한 글자라도 적어 주세요. |
| intro.askName.3 | {name}님! 이렇게 부르면 될까요? |
| intro.askName.4 | 네, 맞아요 |
| intro.askName.5 | 다시 적을래요 |
| intro.askName.6 | 그럼 다시, 뭐라고 불러 드릴까요? |

### [intro.explain](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.explain.1 | 왼쪽 아래 동그라미를 밀면 걸어요. 화면을 밀면 주위가 보여요. |
| intro.explain.2 | WASD나 방향키로 걸어요. 마우스로 화면을 끌면 주위가 보여요. |
| intro.explain.3 | 로비에는 방이 여덟 개 있어요. 재회, 짝사랑, 행운처럼 방마다 주제가 달라요. |
| intro.explain.4 | 방문 앞에 서면 입장 버튼이 떠요. 누르고 들어가서 자리에 앉아 쉬면 돼요. |
| intro.explain.5 | 방문 앞에 서서 E 키를 누르면 들어가요. 자리에 앉아 쉬면 돼요. |
| intro.explain.6 | 오래 쉬면 온기가 쌓여요. 온기로 옷과 장식을 살 수 있어요! |

### [intro.handKey](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.handKey.1 | 키 받기 |

### [intro.offer](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.offer.1 | 무료로 오행 보기 |

### [intro.chatAtDesk](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.chatAtDesk.1 | 그러고 보니 이름을 못 여쭤봤네요. 뭐라고 불러 드릴까요? |
| intro.chatAtDesk.2 | {name}님, 무엇을 도와드릴까요? |
| intro.chatAtDesk.3 | 잠시만요, 확인해 볼게요. |
| intro.chatAtDesk.4 | 무료로 오행 보기 |
| intro.chatAtDesk.5 | 이용법 듣기 |
| intro.chatAtDesk.6 | 이름 바꾸기 |
| intro.chatAtDesk.7 | 다음에 올게요 |
| intro.chatAtDesk.8 | 이제 뭐라고 불러 드릴까요? |
| intro.chatAtDesk.9 | {name}님, 더 도와드릴 게 있을까요? |

## 손목키와 사주

### [fortune.chart](../public/sauna/fortune.js)

| ID | 대사 |
| --- | --- |
| fortune.chart.1 | 인연을 찾으려면 먼저 오행을 확인해야 해요. 양력 생일을 알려 주세요. |
| fortune.chart.2 | 오행을 보려면 양력 생일을 알려 주세요. |
| fortune.chart.3 | 실제 생일을 여덟 자리로 적어 주세요. |

### [fortune.elements](../public/sauna/fortune.js)

| ID | 대사 |
| --- | --- |
| fortune.elements.1 | ␠사주 무료 1회는 나중에 써도 돼요. |

### [fortune.matchHint](../public/sauna/fortune.js)

| ID | 대사 |
| --- | --- |
| fortune.matchHint.1 | ␠기운을 채워 줄 인연을 취향까지 살펴 찾아드려요. |

### [fortune.display](../public/sauna/fortune.js)

| ID | 대사 |
| --- | --- |
| fortune.display.1 | 기기 저장 공간을 확인해 주세요. 이번 결과를 저장하지 못했어요. |

### [fortune.openReading](../public/sauna/fortune.js)

| ID | 대사 |
| --- | --- |
| fortune.openReading.1 | 새 풀이는 유료예요. 아직 결제를 준비 중이에요. 지난 결과는 무료로 다시 볼 수 있어요. |
| fortune.openReading.2 | \n가격 미정 · 결제 테스트예요. 실제 청구는 없어요. |
| fortune.openReading.3 | 결제에 실패했어요. 횟수와 기록은 그대로예요. |

### [fortune.interpretation](../public/sauna/fortune.js)

| ID | 대사 |
| --- | --- |
| fortune.interpretation.1 | 따뜻한 안부를 먼저 건네 봐요. |
| fortune.interpretation.2 | 답장을 기다리며 내 시간을 보내 보세요. |
| fortune.interpretation.3 | 가벼운 산책을 함께 제안해 봐요. |
| fortune.interpretation.4 | 좋아하는 노래를 한 곡 나눠 보세요. |
| fortune.interpretation.5 | 고마웠던 순간을 구체적으로 전해 봐요. |
| fortune.interpretation.6 | 다툴 때 지키고 싶었던 마음부터 떠올려 봐요.␠ |
| fortune.interpretation.7 | 상대가 거절했다면 그 뜻을 존중해 주세요.␠ |
| fortune.interpretation.8 | 공통 관심사로 가볍게 말을 걸어 봐요.␠ |
| fortune.interpretation.9 | 답을 재촉하지 말고 내 마음만 짧게 전해 봐요.␠ |
| fortune.interpretation.10 | 지출 전에 정말 필요한 것인지 하루만 기다려 보세요. |
| fortune.interpretation.11 | 가장 집중했던 순간의 장소와 사람을 적어 보고 그 환경을 다시 만들어 봐요. |
| fortune.interpretation.12 | 짧은 집중과 휴식을 번갈아 보고 더 편한 주기를 기록해 봐요. |
| fortune.interpretation.13 | ␠당신에게 드리는 제안이에요.␠ |

### [fortune.hall](../public/sauna/fortune.js)

| ID | 대사 |
| --- | --- |
| fortune.hall.1 | 대청 바로 입장 |

### [fortune.findMatch](../public/sauna/fortune.js)

| ID | 대사 |
| --- | --- |
| fortune.findMatch.1 | 내 오행과 어울리는 인연 찾기 |

### [fortune.loveOption](../public/sauna/fortune.js)

| ID | 대사 |
| --- | --- |
| fortune.loveOption.1 | 연애 풀이 더 보기 · 무료 |

### [fortune.loveReadings](../public/sauna/fortune.js)

| ID | 대사 |
| --- | --- |
| fortune.loveReadings.1 | 이 계정에서 주제별로 가장 최근에 받은 풀이를 다시 볼 수 있어요. |
| fortune.loveReadings.2 | 일간과 계절, 오행으로 AI가 풀어드려요. 재미로 읽어 보세요. 풀이는 로그인한 계정에 저장돼요. |
| fortune.loveReadings.3 | 돌아가기 |
| fortune.loveReadings.4 | 계정을 다시 확인해 주세요. 새 풀이를 보려면 생일을 다시 입력해 주세요. |
| fortune.loveReadings.5 | 기본 연애운을 들려드릴게요.\n |
| fortune.loveReadings.6 | 또 어떤 마음이 궁금하세요? |

### [insight.showInsight](../public/sauna/insight.js)

| ID | 대사 |
| --- | --- |
| insight.showInsight.1 | 잠시만요, 확인하고 있어요. |
| insight.showInsight.2 | 계정을 확인하고 있어요. |
| insight.showInsight.3 | Google로 로그인하면 같은 연애 풀이를 언제든 다시 볼 수 있어요. |
| insight.showInsight.4 | 돌아가기 |
| insight.showInsight.5 | 로그인을 기다리고 있어요. |
| insight.showInsight.6 | 저장한 풀이를 찾고 있어요. |
| insight.showInsight.7 | 잠시만요, 두근거리는 마음을 살펴보고 있어요. |
| insight.showInsight.8 | 저장한 풀이를 열지 못했어요. 잠시 후 다시 시도해 주세요. |

### [fortune.nextStep](../public/sauna/fortune.js)

| ID | 대사 |
| --- | --- |
| fortune.nextStep.1 | 이제 어디로 갈까요? |

### [fortune.library](../public/sauna/fortune.js)

| ID | 대사 |
| --- | --- |
| fortune.library.1 | 손목키 · 재미로 보는 사주예요. 지난 결과는 언제든 무료예요. |
| fortune.library.2 | 계정에 저장한 연애 풀이와 이 기기에서 본 기본 풀이예요. |
| fortune.library.3 | 같은 두 사람의 결과는 무료예요. |
| fortune.library.4 | 언제든 무료예요. |
| fortune.library.5 | 기존 결과는 무료, 새 풀이만 횟수를 사용해요. |
| fortune.library.6 | 상대방의 양력 생일을 알려 주세요. |
| fortune.library.7 | 생일을 확인해 주세요. |

## 미래의 X

### [future.future](../public/sauna/future.js)

| ID | 대사 |
| --- | --- |
| future.future.1 | 잠시만요, 확인하고 있어요. |
| future.future.2 | 미래의 X는 내 오행을 먼저 확인한 뒤 인연을 소개해 드려요. |
| future.future.3 | 등록했어요. 손목키에서 미래의 X를 열면 소개를 확인할 수 있어요. |
| future.future.4 | 소개를 쉬고 있어요. |
| future.future.5 | 소개할 인연이 있어요. |
| future.future.6 | 아직 조건이 맞는 인연이 없어요. |
| future.future.7 | 소개와 대화 기록을 모두 지울까요? |
| future.future.8 | 처음 등록한 출생연도를 확인해 주세요. |
| future.future.9 | 소개를 처리하지 못했어요. 로그인과 연결 상태를 확인하고 다시 시도해 주세요. |

### [future.edit](../public/sauna/future.js)

| ID | 대사 |
| --- | --- |
| future.edit.1 | 새로운 인연 소개는 만 19세부터 이용할 수 있어요. |
| future.edit.2 | 1 / 4　나의 연애 방식은? |
| future.edit.3 | 2 / 4　어떤 사람과 잘 맞을까요? |
| future.edit.4 | 선택해 주세요 |
| future.edit.5 | 각 항목에서 한 가지씩 골라 주세요. |
| future.edit.6 | 3 / 4　취미와 편한 나이 차이를 알려 주세요. |
| future.edit.7 | 선택해 주세요 |
| future.edit.8 | 성별을 선택해 주세요. |
| future.edit.9 | 연하·동갑·연상 중 하나 이상 선택해 주세요. |
| future.edit.10 | 4 / 4　이렇게 소개해도 될까요? |
| future.edit.11 | 만 19세 이상이며 저장과 상호 추천에 동의해요. |
| future.edit.12 | 동의 후 등록할 수 있어요. |

### [future.person](../public/sauna/future.js)

| ID | 대사 |
| --- | --- |
| future.person.1 | 두 일간이 짝을 이루는 ‘합’으로 풀이돼요. |
| future.person.2 | 두 일간은 서로의 성장을 돕는 상생 관계로 봐요. |
| future.person.3 | 두 사람의 일간이 같은 오행에 속해요. |
| future.person.4 | 두 일간은 서로 다른 방향으로 움직이는 상극으로 봐요. 각자의 속도를 존중해 보세요. |
| future.person.5 | ␠기운을 상대가 보완해요.␠ |
| future.person.6 | 서로의 취향을 물어보세요. |
| future.person.7 | 대화하고 싶어요 |
| future.person.8 | 지금은 기본 추천 이유를 보여드릴게요.\n |
| future.person.9 | 가볍게 인사를 건네 보세요. |
| future.person.10 | 대화는 100개까지 가능해요. |
| future.person.11 | 메시지를 입력해 주세요. |

## 재회와 짝사랑

### [intro.ages](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.ages.1 | 나보다 많아요 |
| intro.ages.2 | 동갑이에요 |
| intro.ages.3 | 나보다 적어요 |

### [intro.memories](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.memories.1 | 두 사람 이름을 적어 주세요. 그 사람도 똑같이 적어야 이어져요. |
| intro.memories.2 | 두 사람의 이름을 모두 적어 주세요. |
| intro.memories.3 | 둘이 처음 만난 곳은 어디였어요? |
| intro.memories.4 | 그때 나는 학생이었어요, 직장인이었어요? |
| intro.memories.5 | 그 사람은요? |
| intro.memories.6 | 그 사람 나이는요? |
| intro.memories.7 | 몇 년 몇 월에 사귀기 시작했어요? |
| intro.memories.8 | 이번 달까지의 연월을 여섯 자리로 적어 주세요. 예: 202304 |
| intro.memories.9 | 얼마나 사귀었어요? 두 달 정도는 서로 달라도 괜찮아요. |
| intro.memories.10 | 함께한 기간을 숫자로 적어 주세요. |

### [intro.keepMemory](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.keepMemory.1 | 잠시만요, 확인해 볼게요. |
| intro.keepMemory.2 | 이미 맡긴 추억이 있어요. 왼쪽 위 손목키를 누르면 볼 수 있어요. |
| intro.keepMemory.3 | 지금은 추억을 맡는 기간이 아니에요. 나중에 로비에서 저에게 다시 말을 걸어 주세요. |
| intro.keepMemory.4 | 이렇게 맡아 둘까요? |
| intro.keepMemory.5 | 네, 맞아요 |
| intro.keepMemory.6 | 처음부터 다시 적을래요 |
| intro.keepMemory.7 | 마지막이에요! 아래를 읽고 괜찮으면 맡겨 주세요. |
| intro.keepMemory.8 | 두 항목을 확인해 주세요. |
| intro.keepMemory.9 | 추억을 담고 있어요. |
| intro.keepMemory.10 | 이미 맡긴 추억이 있어요. 새로 적은 건 저장하지 않았어요. |
| intro.keepMemory.11 | 잘 맡아 둘게요! 그 사람에게 연락이 가지는 않아요. |
| intro.keepMemory.12 | 어, 똑같은 추억을 맡긴 사람이 있어요! 왼쪽 위 손목키를 눌러 보세요. |
| intro.keepMemory.13 | 똑같은 추억을 맡긴 사람이 오면, 손목키의 마음 보관함에서 알 수 있어요. |
| intro.keepMemory.14 | 맡기지 못했어요. 잠시 후 다시 시도해 주세요. |

### [crushMemory.askPlace](../public/sauna/crushMemory.js)

| ID | 대사 |
| --- | --- |
| crushMemory.askPlace.1 | 그곳 이름을 적어 주세요. 그 사람도 똑같이 적어야 이어져요. |
| crushMemory.askPlace.2 | 이름은 60자까지 적을 수 있어요. |
| crushMemory.askPlace.3 | 그곳의 이름을 적어 주세요. |

### [crushMemory.ageProblem](../public/sauna/crushMemory.js)

| ID | 대사 |
| --- | --- |
| crushMemory.ageProblem.1 | 썸은 두 사람 모두 만 14세 이상일 때 맡을 수 있어요. |
| crushMemory.ageProblem.2 | 한 사람이라도 만 19세 미만이면 태어난 해가 두 살 차이까지일 때만 맡을 수 있어요. |

### [crushMemory.askBirths](../public/sauna/crushMemory.js)

| ID | 대사 |
| --- | --- |
| crushMemory.askBirths.1 | 썸은 두 사람의 생년월일이 모두 있어야 맡을 수 있어요. 그 사람은 반대로 적어야 이어져요. |
| crushMemory.askBirths.2 | 그 사람 생일을 몰라요 |

### [crushMemory.keepCrush](../public/sauna/crushMemory.js)

| ID | 대사 |
| --- | --- |
| crushMemory.keepCrush.1 | 잠시만요, 확인해 볼게요. |
| crushMemory.keepCrush.2 | 이미 맡긴 썸이 있어요. 한 번에 한 사람만 맡길 수 있어요. 손목키의 마음 보관함에서 볼 수 있어요. |
| crushMemory.keepCrush.3 | 지금은 썸을 맡는 기간이 아니에요. 나중에 로비에서 저에게 다시 말을 걸어 주세요. |
| crushMemory.keepCrush.4 | 그 사람도 같은 곳에서 나를 적어야 이어져요. 그 전에는 그 사람에게 아무것도 알리지 않아요. |
| crushMemory.keepCrush.5 | 지난번 상대가 먼저 끝냈고 떠올린 사람도 아니었다면, 마음 보관함에서 먼저 차단해 주세요. 그래야 다른 사람과 이어질 수 있어요. |
| crushMemory.keepCrush.6 | 괜찮아요. 엉뚱한 사람과 이어지지 않게 두 생일이 모두 있을 때만 맡아요. 알게 되면 다시 찾아와 주세요. |
| crushMemory.keepCrush.7 | 어디에서 만나는 사람인가요? |
| crushMemory.keepCrush.8 | 이렇게 맡아 둘까요? |
| crushMemory.keepCrush.9 | 네, 맞아요 |
| crushMemory.keepCrush.10 | 마지막이에요! 아래를 읽고 괜찮으면 맡겨 주세요. |
| crushMemory.keepCrush.11 | 두 항목을 확인해 주세요. |
| crushMemory.keepCrush.12 | 마음을 담고 있어요. |
| crushMemory.keepCrush.13 | 이미 맡긴 썸이 있어요. 새로 적은 건 저장하지 않았어요. |
| crushMemory.keepCrush.14 | 잘 맡아 둘게요! 그 사람에게 연락이 가지는 않아요. |
| crushMemory.keepCrush.15 | 어, 같은 곳에서 서로를 적은 사람이 있어요! 손목키의 마음 보관함을 열어 보세요. |
| crushMemory.keepCrush.16 | 맞는 사람이 나오면 손목키의 마음 보관함에서 알 수 있어요. |
| crushMemory.keepCrush.17 | 맡기지 못했어요. 잠시 후 다시 시도해 주세요. |

## 상담과 조언

### [intro.feelings](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.feelings.1 | 아직 그 사람이 그리워요 |
| intro.feelings.2 | 다시 연락하고 싶어요 |
| intro.feelings.3 | 그 사람 마음이 궁금해요 |
| intro.feelings.4 | 이제 잊고 싶어요 |
| intro.feelings.5 | 잘 모르겠어요 |

### [intro.hear](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.hear.1 | 그랬군요. 보고 싶은 마음은 참는다고 작아지지 않더라고요. |
| intro.hear.2 | 휴대폰을 들었다 놨다, 몇 번이나 했겠어요. |
| intro.hear.3 | 그 사람도 가끔 내 생각을 할까, 그게 제일 궁금하죠. |
| intro.hear.4 | 그 말을 꺼내기까지 많이 힘들었죠. 잘 왔어요. |
| intro.hear.5 | 이름 붙이기 어려운 마음도 있어요. 그대로 둬도 괜찮아요. |

### [intro.dateReader](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.dateReader.1 | 여덟 자리로 적어 주세요. 예: 19980314 |

### [intro.askFeeling](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.askFeeling.1 | {name}님, 요즘 어떤 마음이에요? |

### [intro.fortune](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.fortune.1 | 제가 사주를 조금 볼 줄 알아요. 태어난 날을 알려 줄래요? |
| intro.fortune.2 | 이 기기에서 풀이할 때만 써요. 이어서 썸을 맡기면 미리 채워 드리고, 동의하기 전에는 보내지 않아요. |
| intro.fortune.3 | 태어난 시간도 알아요? 몰라도 괜찮아요. |
| intro.fortune.4 | 몰라요 |
| intro.fortune.5 | 시간을 고르거나 ‘몰라요’를 눌러 주세요. |
| intro.fortune.6 | 그 사람 생일도 함께 볼까요? |
| intro.fortune.7 | 상대의 동의가 있을 때만 적어 주세요. |
| intro.fortune.8 | 비워 두고 내 사주만 볼게요 |
| intro.fortune.9 | 음… 잠깐만요. {name}님이 태어난 날을 떠올려 볼게요. |
| intro.fortune.10 | 아, 보여요. {name}님은 ‘{me_title}’ 같은 사람이에요. |
| intro.fortune.11 | 그 사람은 ‘{them_title}’ 같은 사람이네요. {told_theirSeason} |
| intro.fortune.12 | {name}님, 오늘은 이 말만 가져가요. {told_keepsake} |

### [intro.counsel](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.counsel.1 | 연락은 어떻게 할까요? |
| intro.counsel.2 | 언제가 좋은 날일까요? |
| intro.counsel.3 | 우리 잘될 확률은요? |
| intro.counsel.4 | 연락하지 말랬어요 |
| intro.counsel.5 | 더 궁금한 게 있어요? 하나 골라 보세요. |
| intro.counsel.6 | 이제 괜찮아요 |
| intro.counsel.7 | 말해 줘서 고마워요. 그 말은 그대로 지켜 주는 게 좋아요. |
| intro.counsel.8 | 연락하지 않는 것도 그 사람을 아끼는 방법이에요. 못다 한 말은 여기에 내려놓고 가요. |
| intro.counsel.9 | {name}님 탓만은 아니에요. 오늘은 따뜻하게 쉬면서 나부터 챙겨요. |
| intro.counsel.10 | 한 번만 보내고, 답이 없으면 거기서 멈춰요. 그 사람에게도 시간이 필요하니까요. |
| intro.counsel.11 | {when}이 좋아 보여요. {whose} 기운과 가장 닮은 날이거든요. |
| intro.counsel.12 | 재미로 고른 날이에요. 마음이 편한 날이 제일 좋은 날이고요. |
| intro.counsel.13 | 두근두근… {chance}%! |
| intro.counsel.14 | 두 사람의 사주로 만든 재미용 숫자예요. 그 사람의 마음이나 진짜 가능성은 저도 몰라요. |
| intro.counsel.15 | 또 궁금한 게 있어요? |

### [intro.readFortune](../public/sauna/intro.js)

| ID | 대사 |
| --- | --- |
| intro.readFortune.1 | 잠시만요, 확인해 볼게요. |
| intro.readFortune.2 | 그 사람을 향한 마음을 저한테 맡겨 둘 수 있어요. 그 사람도 맡기면 둘이 대화할 수 있게 이어 드려요. 이것도 무료예요. |
| intro.readFortune.3 | 나만 맡기면 아무 일도 안 생겨요. 그 사람도 몰라요. 맡겨 볼래요? |

### [advice.tips](../public/sauna/advice.js)

| ID | 대사 |
| --- | --- |
| advice.tips.1 | 그 사람은 재촉하지 않는 말에 마음을 열어요. ‘답은 천천히 줘도 돼’를 꼭 붙여 봐요. |
| advice.tips.2 | 그 사람에게는 빙 돌리지 말고 밝고 짧게요. ‘문득 생각나서 연락했어’면 충분해요. |
| advice.tips.3 | 그 사람에게는 깊은 얘기보다 안부가 먼저예요. ‘요즘 밥은 잘 챙겨 먹어?’처럼요. |
| advice.tips.4 | 그 사람에게는 또렷한 말이 편해요. 하고 싶은 말을 한 가지만 골라 적어 봐요. |
| advice.tips.5 | 그 사람에게는 함께 아는 기억 하나를 건네 봐요. ‘그 노래 들으니까 생각났어’처럼요. |

### [advice.contactTip](../public/sauna/advice.js)

| ID | 대사 |
| --- | --- |
| advice.contactTip.1 | 누구에게나 편한 건 짧은 안부 한 줄이에요. 대답하기 쉬운 말 하나면 충분해요. |
