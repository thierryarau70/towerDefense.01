export interface MapDef {
  id: string
  name: string
  desc: string
  seed: number
  riverOffset: number
  riverKind: 'agua' | 'gelo' | 'lava'
  forest: number
  weather: ('limpo' | 'chuva' | 'neve' | 'neblina' | 'cinzas')[]
  enemyHp: number
  reward: number
  palette: {
    grassA: string; grassB: string; dirt: string; rock: string; rockTop: string; sand: string; water: string
    leafA: string; leafB: string; leafC: string; trunk: string; sky: string; fog: string; sun: string
  }
}
export const MAPS: Record<string, MapDef> = {
  esmeralda: {
    id: 'esmeralda', name: 'Vale Esmeralda', desc: 'Florestas densas, um rio e duas pontes. O lar que restou do reino.', seed: 7341, riverOffset: -42, riverKind: 'agua', forest: 1,
    weather: ['limpo', 'limpo', 'chuva', 'neblina'], enemyHp: 1, reward: 1,
    palette: { grassA: '#5c7f38', grassB: '#40602c', dirt: '#8a6a43', rock: '#7b7a72', rockTop: '#9a998f', sand: '#a8935f', water: '#2f7f93', leafA: '#3f6f34', leafB: '#5a8a3a', leafC: '#8a9a3c', trunk: '#5c4128', sky: '#a9c4cf', fog: '#a9bcae', sun: '#ffe2b0' },
  },
  gelida: {
    id: 'gelida', name: 'Fronteira Gélida', desc: 'Neve alta e rio congelado. Inimigos 25% mais resistentes, 30% mais legado.', seed: 1187, riverOffset: 44, riverKind: 'gelo', forest: 0.8,
    weather: ['neve', 'neve', 'limpo', 'neblina'], enemyHp: 1.25, reward: 1.3,
    palette: { grassA: '#d3dde0', grassB: '#b3c4c9', dirt: '#8b7f70', rock: '#6f7d88', rockTop: '#e6eef0', sand: '#b8c6cb', water: '#7fc0d6', leafA: '#3d6259', leafB: '#dfe9ea', leafC: '#5b8177', trunk: '#4b3a2c', sky: '#c3d3de', fog: '#c6d3da', sun: '#ffeede' },
  },
  cinzas: {
    id: 'cinzas', name: 'Terras Cinzentas', desc: 'O rio virou lava. Inimigos 60% mais resistentes, 70% mais legado.', seed: 9043, riverOffset: -38, riverKind: 'lava', forest: 0.55,
    weather: ['cinzas', 'cinzas', 'neblina', 'limpo'], enemyHp: 1.6, reward: 1.7,
    palette: { grassA: '#5b5449', grassB: '#46413b', dirt: '#6d5038', rock: '#3f3b3b', rockTop: '#5d5654', sand: '#5a4a40', water: '#ff6a1f', leafA: '#5a4a35', leafB: '#7a4a2a', leafC: '#3f3a34', trunk: '#2f2620', sky: '#8d7468', fog: '#7d685e', sun: '#ffb98a' },
  },
}
export const MAP_IDS = Object.keys(MAPS)
