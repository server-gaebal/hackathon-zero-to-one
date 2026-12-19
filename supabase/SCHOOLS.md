# 학교명 검색 · 빨간 편지 Q3

학생을 선택한 경우 본인과 상대의 학교 입력란에서 각각 사용한다. 이메일 인증 전에도 조회할 수 있다. 검색 대상은 공개된 학교 목록뿐이며 편지와 사용자 테이블은 읽지 않는다. API는 검색어를 별도 테이블에 기록하지 않는다.

## 연결

[TypeScript 함수](../src/features/schools/search-schools.ts)를 호출한다. 입력이 바뀌면 기존 선택을 지우고, 한글 조합 완료 후 200ms 정도 기다렸다가 두 글자 이상일 때 요청한다. 입력란마다 독립적인 AbortController를 사용해 이전 요청을 취소하고 가장 최근 응답만 표시한다.

```ts
const options = await searchSchools(client, '한성대', { level: '대학', area: '서울' })
// 사용자가 고른 행만 해당 사람의 occupation에 넣는다.
const selected = options[selectedIndex]
if (selected) answers.self.occupation = selected.occupation
```

상대 입력에는 같은 방식으로 `answers.partner.occupation`에 넣는다. 원시 RPC는 다음과 같다.

```sql
select * from public.search_schools('한성대');
select * from public.search_schools('가람초', school_level => '초등학교', area => '고양');
```

| 반환 열 | 용도 |
| --- | --- |
| name | 표시할 공식 학교명 |
| level | 초등학교, 중학교, 고등학교, 대학, 전문대학, 대학원 |
| region | 시도·시군구. 세종은 시도만 사용 |
| match_name | 봉인용 occupation.name. 동명 학교는 지역·학교급을 붙여 구분 |

예를 들어 한성대와 한성대학교 검색 결과에서 같은 항목을 고르면 모두 `{"type":"student","name":"한성대학교"}`로 봉인한다. 고양시와 진주시의 가람초등학교는 서로 다른 값이 된다. 두 이름을 임의로 잘라 보내지 않는다. 학번·학과·상세 주소를 추가로 입력받지 않는다.

- 정식 명칭 일치 → 약칭 일치 → 앞부분 일치 → 부분 일치 순이다. 공백, 괄호, 일부 구두점과 영문 대소문자를 정리한다. 한성여고, 한양대 ERICA처럼 규칙으로 만든 약칭을 지원한다. 모든 별칭·옛 교명·초성·오타가 지원되는 것은 아니다.
- RPC 기본 8건, 최대 20건. `area`는 지역 일부, `school_level`은 위 분류 중 한 값으로 제한한다. 앱에서는 결과가 많을 때 지역과 학교급으로 좁힐 수 있다.
- 결과가 없으면 직접 입력을 제공한다. 네트워크 오류는 재시도와 직접 입력을 함께 제공한다. 임의 입력이나 이전 버전에서 봉인한 약칭을 소급 변환하지 않으므로 표기가 다를 때는 학교 점수를 받지 못할 수 있다.
- 조회용 테이블은 `memory_private.school_directory`에 있다. `match_name`이 기본 키이며 검색용 세 열은 DB에서 생성한다. 클라이언트는 읽기 전용 RPC만 이용한다.

## 데이터 출처와 갱신

| 공공데이터포털 원본 | 기준일 | 포함 행 |
| --- | --- | ---: |
| 한국교육시설안전원 [전국초중등학교위치표준데이터](https://www.data.go.kr/data/15021148/standard.do) | 2026-10-01 | 초 6,286 · 중 3,316 · 고 2,402 |
| 한국대학교육협의회 [전국대학및전문대학정보표준데이터](https://www.data.go.kr/data/15107736/standard.do) | 2026-03-18 | 대학 262 · 전문대학 180 · 대학원 1,553 |

공공데이터를 가공한 13,999개 검색 항목이다. 캠퍼스와 대학원 등이 구분된 원본 행 기준이다. 상세 주소·위경도·전화번호는 제외했다. 명칭과 행정구역은 원본 기준 시점에 따라 현재와 다를 수 있다.

[스키마](migrations/20261219050000_school_search.sql) 다음 [데이터](migrations/20261219060000_school_data.sql)를 적용한다. 별도 API 키는 필요 없다. 기존 시즌 중에는 동명 학교 구성이나 교명이 바뀌면 비교값이 달라질 수 있으므로 목록을 고정한다.

다음 시즌에는 저장소 루트에서 Python 3와 curl로 **새 경로**에 생성한다. 예시 타임스탬프는 실제 새 버전으로 바꾼다.

```sh
python3 scripts/schools.py supabase/migrations/20270101000000_school_data.sql
psql "$LOCAL_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f supabase/checks/schools.sql
```

두 명령 사이에 새 마이그레이션의 행 수와 중복, 교명 변경을 검토하고 테스트 DB에 적용한다. 데이터 파일은 조회 목록만 트랜잭션으로 교체한다. 포털의 다운로드 형식이 바뀌면 생성 스크립트도 확인한다.
