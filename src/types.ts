export interface Form {
  /** 形态主键，取自 KanMusu 文件名，如 006 / 006a */
  id: string
  /** 图鉴号，如 006 */
  no: string
  /** 中文名（wiki 页面显示名） */
  name: string
  /** 一级类别，如 正规空母(CV)；BC 已并入 BB */
  category: string
  /** wiki 上的原始类别（如 巡洋战舰(BC)），改名次时便于回溯 */
  rawCategory: string
  /** 二级系别，如 日系 */
  series: string
  /** 三级型号，如 赤城型 */
  class: string
  /** wiki 原船页（卡片分组键） */
  wikiPage: string
  /** 原始 banner 文件名 */
  banner: string | null
  /** 160x40 头像相对路径，缺失为 null */
  img: string | null
}

export interface Card {
  card: string
  forms: Form[]
}

export interface ClassNode {
  name: string
  series: string
}

export interface CategoryNode {
  name: string
  code: string
  anchor: string
  classes: ClassNode[]
}

export interface KCData {
  source: { page: string; nav: string; generatedAt: string }
  stats: { categories: number; classes: number; forms: number; cards: number }
  categories: CategoryNode[]
  cards: Card[]
}

export interface FilterState {
  text: string
  category: string
  series: string
  cls: string
}

export type ViewMode = 'cards' | 'tree'

/** 一张卡 + 命中的形态下标 */
export interface CardHit {
  card: Card
  hits: number[]
}
