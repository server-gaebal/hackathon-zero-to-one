"""Generate the static search files from a checked-in school snapshot and a KEIS ZIP."""
import csv
from job_labels import LABELS
import io
import json
from pathlib import Path
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'public/catalogs'

# These broad groups are product choices, not official KECO categories.
GROUPS = {
    '사무·경영': ('0113 0122 0212 022 026 027 028 029', '회사원 직장인 사무직 인사 총무 기획자 기획팀 경리 회계팀 비서 HR 사무보조'),
    'IT·개발': ('0137 13 84', '개발자 프로그래머 프론트엔드 백엔드 풀스택 앱개발 웹개발 소프트웨어 코딩 데이터사이언티스트 AI 서버개발자 SW 엔지니어 PM PO'),
    '디자인·문화·미디어': ('0136 41 42', '디자이너 UI UX UIUX 그래픽 영상편집 PD 작가 유튜버 크리에이터 모델 사진작가 기자 트레이너 예술가 방송인'),
    '교육·연구': ('0131 0132 11 12 21', '선생님 교사 교수 학원강사 연구원 연구직 과외 교직원 교육자'),
    '의료·복지': ('0134 0135 23 30 55', '의사 간호사 의료인 약사 병원 복지사 상담사 치과의사 간병인'),
    '영업·판매·마케팅': ('0123 0151 024 0262 61', '영업직 마케터 광고 홍보 매장관리 쇼핑몰 MD 판매직 공인중개사'),
    '서비스·요식업': ('014 0291 0292 51 52 53 54 56 871', '카페 음식점 식당 요리사 셰프 바리스타 미용사 헤어디자이너 제빵사 서비스직 호텔리어 뷰티 고객센터'),
    '공공·행정·군인': ('0112 0121 0133 0211 025 24 25', '공무원 공기업 공공기관 경찰 소방관 군인 군대 군복무 군무원 공익 사회복무요원'),
    '금융·법률': ('0124 023 03 22', '은행원 은행 금융권 보험 증권 회계사 세무사 변호사 법무사'),
    '기술·생산·건설': ('016 14 15 70 81 82 83 85 86 87 88', '엔지니어 건축가 제조업 생산직 기술직 현장직 건설업 정비사 공장 반도체 기계 전기'),
    '운송·물류': ('0152 0282 0283 0284 62', '기사 택배 배달 라이더 승무원 조종사 운전기사 물류센터'),
    '농림·어업': ('90', '농부 농사 어부 농업 축산업 임업'),
    '자영업·사업': ('', '사업가 창업 대표 사장 자영업자 개인사업자 소상공인'),
    '프리랜서': ('', '프리랜스 자유계약직'),
    '아르바이트': ('', '알바 파트타임'),
    '취업 준비': ('', '취준생 취준 공시생 취업준비생 구직중'),
    '전업주부': ('', '주부 가사 육아'),
    '쉬는 중': ('', '무직 백수 휴직 휴식 퇴직 이직준비'),
    '기타': ('', '기타직업'),
}


def jobs(source):
    with ZipFile(source) as archive:
        for item in archive.namelist():
            reader = csv.DictReader(io.StringIO(archive.read(item).decode('cp949')))
            if '직업내비게이션직업명' in (reader.fieldnames or []):
                rows = list(reader)
                break
        else:
            raise ValueError('Missing KEIS jobs CSV')
    if len(rows) != 492:
        raise ValueError('Review changed source before regenerating categories')
    labels = {}
    for entry in LABELS.strip().splitlines():
        numbers, name, *synonyms = entry.split()
        for number in numbers.split(','):
            if number in labels:
                raise ValueError(number)
            labels[number] = name, synonyms
    entries = {name: [name, name, [] if prefixes else words.split()]
               for name, (prefixes, words) in GROUPS.items()}
    codes = {prefix: group for group, (prefixes, _) in GROUPS.items() for prefix in prefixes.split()}
    for row in rows:
        code = row['고용직업분류코드'].strip()
        group = next((codes[code[:n]] for n in (4, 3, 2) if code[:n] in codes), None)
        if group is None:
            raise ValueError(f'Unmapped KECO code {code}')
        original = row['직업내비게이션직업명'].strip()
        name, synonyms = labels.get(row['연번'], (original, []))
        _, previous, words = entries.setdefault(name, [name, group, []])
        if group != previous:
            raise ValueError((name, previous, group))
        for word in [original, *synonyms]:
            if word != name and word not in words:
                words.append(word)
    for name, group, terms in [('교사','교육·연구',['선생님']), ('디자이너','디자인·문화·미디어',[]),
                               ('군인','공공·행정·군인',['군복무','군대']), ('배달기사','운송·물류',['라이더']),
                               ('생산직','기술·생산·건설',['공장직원'])]:
        entries.setdefault(name, [name, group, terms])
    return list(entries.values())


def write(name, rows):
    text = ',\n'.join(json.dumps(row, ensure_ascii=False, separators=(',', ':')) for row in rows)
    (TARGET / name).write_text('[\n' + text + '\n]\n', encoding='utf-8')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit('Usage: python3 scripts/catalogs.py SCHOOL_DATA.sql KEIS.zip')
    directory = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8').split('$schools$')[1])
    groups = jobs(sys.argv[2])
    TARGET.mkdir(parents=True, exist_ok=True)
    # Empty fourth entry means the official name itself is the matching value.
    write('schools.json', [[n, level, area, value if n != value else '']
                           for n, level, area, value in directory])
    write('jobs.json', groups)
