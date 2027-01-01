/** Teclas que o jogador pode trocar. As setas sempre andam, e 1 a 7 sempre dão ordens. */
export const KEYS = {
  frente: ['Andar para cima', 'KeyW'], tras: ['Andar para baixo', 'KeyS'], esquerda: ['Andar para a esquerda', 'KeyA'], direita: ['Andar para a direita', 'KeyD'],
  esquiva: ['Esquivar', 'Space'], bloqueio: ['Bloquear com o escudo', 'ShiftLeft'],
  q: ['Habilidade 1', 'KeyQ'], e: ['Habilidade 2', 'KeyE'], c: ['Habilidade 3', 'KeyC'], r: ['Suprema, ou girar a construção', 'KeyR'],
  interagir: ['Interagir', 'KeyF'], construir: ['Construir', 'KeyB'], inventario: ['Inventário', 'KeyI'], tropas: ['Exército', 'KeyT'], wave: ['Chamar a próxima wave', 'KeyN'],
  ordens: ['Menu de ordens (segure)', 'Backquote'], esquadrao: ['Trocar de esquadrão', 'Tab'], mapa: ['Mapa do vale', 'KeyM'], castelo: ['Olhar o castelo', 'KeyH'],
  auto: ['Ataque automático', 'KeyV'], velocidade: ['Velocidade do jogo', 'KeyG'], pausa: ['Pausar', 'KeyP'], giraEsq: ['Girar a câmera para a esquerda', 'KeyZ'], giraDir: ['Girar a câmera para a direita', 'KeyX'],
} as const
export type KeyId = keyof typeof KEYS
export type Binds = Partial<Record<KeyId, string>>
export const KEY_IDS = Object.keys(KEYS) as KeyId[]
/** Teclas que não podem ser usadas: ordens, menu e navegador. */
export const RESERVED = /^(Escape|Digit\d|Arrow\w+|F\d+|Meta\w+|Control\w+|Alt\w+|ContextMenu|CapsLock)$/

export const bindOf = (b: Binds, id: KeyId): string => b[id] ?? KEYS[id][1]
/** Troca a tecla; quem já usava a nova fica com a antiga, para nada ficar sem tecla. */
export function rebind(b: Binds, id: KeyId, code: string): Binds {
  if (RESERVED.test(code)) return b
  const old = bindOf(b, id)
  const other = KEY_IDS.find(k => k !== id && bindOf(b, k) === code)
  const n: Binds = { ...b, [id]: code }
  if (other) n[other] = old
  for (const k of KEY_IDS) if (n[k] === KEYS[k][1]) delete n[k]
  return n
}
const NAMES: Record<string, string> = { Space: 'Espaço', ShiftLeft: 'Shift', ShiftRight: 'Shift dir.', Backquote: 'ao lado do 1', Enter: 'Enter', Backspace: 'Apagar', Comma: ',', Period: '.', Slash: '/', Semicolon: 'Ç', Quote: '~', BracketLeft: '´', BracketRight: '[', Minus: '-', Equal: '=', Backslash: ']', IntlBackslash: '\\', IntlRo: '/' }
export const keyName = (code: string) => NAMES[code] ?? code.replace(/^Key|^Numpad/, '')

/** Partes da tela de toque que podem mudar de lugar. Valores em fração da tela. */
export const PADS = { joystick: 'Analógico', acoes: 'Ataque e habilidades', tropas: 'Exército e ordens', construir: 'Construir' } as const
export type PadId = keyof typeof PADS
/** `_r`: posição usada com o aparelho em pé */
export type PadPos = Partial<Record<PadId | `${PadId}_r`, [x: number, y: number]>>

/** Cores de quem luta. Cada paleta separa aliado, inimigo e perigo por tom e por brilho. */
export const PALETTES = {
  normal: { name: 'Padrão', ally: '#5cb8ff', foe: '#f23d33', elite: '#f2c75c', hero: '#6beb6b', danger: null },
  verde: { name: 'Vermelho e verde', ally: '#3f8dff', foe: '#ffa21a', elite: '#fff07a', hero: '#ffffff', danger: '#ffd400' },
  azul: { name: 'Azul e amarelo', ally: '#35d6c3', foe: '#ff4060', elite: '#ffb6c4', hero: '#ffffff', danger: '#ff3df0' },
} as const
export type PaletteId = keyof typeof PALETTES
