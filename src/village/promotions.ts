export type PublicPlaza = 'common' | 'camp' | 'snow'
export type Promotion = {
  name: string
  caption: string
  description: string
  url: `https://${string}`
  color: string
  poster?: string
  icon: 'spark' | 'cloud' | 'code' | 'book'
}

// Each location has a left and a right sign. Omit a side to leave the space empty.
export type Placements = Record<PublicPlaza, Partial<Record<'left' | 'right', Promotion>>>
export const placements: Placements = {
  common: {
    left: {
      name: 'YAPP',
      caption: 'IT 연합 동아리',
      description: '기획자, 디자이너, 개발자가 함께 만든 서비스를 만나 보세요.',
      url: 'https://www.yapp.co.kr/',
      color: '#b93e24',
      icon: 'spark',
      poster: 'ad-yapp',
    },
    right: {
      name: 'goorm',
      caption: '구름',
      description: '구름에서 코드를 직접 실행하며 AI와 소프트웨어 개발을 배워 보세요.',
      url: 'https://www.goorm.io/',
      color: '#2356b6',
      icon: 'cloud',
      poster: 'ad-goorm',
    },
  },
  camp: {
    right: {
      name: '조현영',
      caption: 'ZeroCho',
      description: '제로초의 블로그에서 자바스크립트 강의와 개발 이야기를 만나 보세요.',
      url: 'https://www.zerocho.com/',
      color: '#653e94',
      icon: 'code',
      poster: 'ad-zerocho',
    },
  },
  snow: {
    left: {
      name: '이동욱',
      caption: '향로',
      description: '향로의 개발 블로그 ‘기억보단 기록을’에서 개발 경험과 시행착오를 읽어 보세요.',
      url: 'https://jojoldu.tistory.com/',
      color: '#116659',
      icon: 'book',
      poster: 'ad-hyangro',
    },
  },
}

// Optional per-plaza intake form. Leave unset until the operator supplies a destination.
export const inquiries: Partial<Record<PublicPlaza, `https://${string}`>> = {}
