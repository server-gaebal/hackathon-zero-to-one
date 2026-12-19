import goorm from './thumbnails/goorm.png'
import inflearn from './thumbnails/inflearn.png'
import yapp from './thumbnails/yapp.png'
import zerocho from './thumbnails/zerocho.jpg'

export type PublicPlaza = 'common' | 'camp' | 'snow'
type Ad = {
  name: string
  caption: string
  description: string
  url: `https://${string}`
  color: string
}
type ThumbnailAd = Ad & { thumbnail: string }
type PosterAd = Ad & {
  poster?: string
  icon: 'spark' | 'cloud' | 'code' | 'book'
}
export type Promotion = ThumbnailAd | PosterAd

// Each location has a left and a right sign. Omit a side to leave the space empty.
type Sides<T> = Partial<Record<'left' | 'right', T>>
export type Placements = {
  common: Sides<ThumbnailAd[]>
  camp: Sides<PosterAd>
  snow: Sides<PosterAd>
}
export const placements: Placements = {
  common: {
    left: [
      {
        name: '인프런',
        caption: 'Inflearn',
        description: '인프런에서 프로그래밍과 AI 강의를 찾아보세요.',
        url: 'https://www.inflearn.com/',
        color: '#087955',
        thumbnail: inflearn,
      },
      {
        name: 'YAPP',
        caption: 'IT 연합 동아리',
        description: '기획자, 디자이너, 개발자가 함께 만든 서비스를 만나 보세요.',
        url: 'https://www.yapp.co.kr/',
        color: '#b93e24',
        thumbnail: yapp,
      },
    ],
    right: [
      {
        name: '구름',
        caption: 'goorm',
        description: '구름의 AI 교육 과정과 기업을 위한 개발자 역량 평가 서비스를 만나 보세요.',
        url: 'https://goorm.co/',
        color: '#2356b6',
        thumbnail: goorm,
      },
      {
        name: '제로초TV',
        caption: 'ZeroCho TV',
        description: '제로초TV에서 자바스크립트와 Node.js 강의 영상을 시청하세요.',
        url: 'https://www.youtube.com/channel/UCp-vBtwvBmDiGqjvLjChaJw',
        color: '#bd2835',
        thumbnail: zerocho,
      },
    ],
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
