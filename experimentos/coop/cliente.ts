/** O lado de quem joga: guarda o último estado recebido e devolve posições suavizadas. Não simula nada. */
import { decode, unpack, type Down, type Ent, type Role, type Up } from './protocolo'

export class Client {
  role: Role | null = null
  token = ''
  units = new Map<number, Ent>()
  private before = new Map<number, Ent>()
  works = new Map<number, Extract<Down, { t: 'obras' }>['lista'][number]>()
  panel: Extract<Down, { t: 'painel' }> | null = null
  vote: Extract<Down, { t: 'voto' }> | null = null
  decided: Extract<Down, { t: 'decidido' }>[] = []
  partner = false
  end: Extract<Down, { t: 'fim' }> | null = null
  frame = 0
  denied = ''
  snapshot: Extract<Down, { t: 'bemvindo' }> | null = null
  private n = 0
  constructor(private readonly send: (m: Up) => void) {}
  enter(nome: string, papel?: Role) { this.send({ t: 'entrar', nome, papel, ...(this.token ? { ficha: this.token } : {}) }) }
  move(o: Partial<Omit<Extract<Up, { t: 'mover' }>, 't' | 'n'>> = {}) { this.send({ t: 'mover', n: ++this.n, mx: 0, mz: 0, mira: null, ataque: false, auto: false, escudo: false, ...o }) }
  vota(opcao: string) { if (this.vote) this.send({ t: 'votar', id: this.vote.id, opcao }) }
  receive(m: Down | ArrayBuffer) {
    if (m instanceof ArrayBuffer) {
      this.before = new Map(this.units)
      this.frame = decode(m, this.units)
      return
    }
    switch (m.t) {
      case 'bemvindo':
        Object.assign(this, { role: m.papel, token: m.ficha, snapshot: m, frame: m.quadro, vote: null })
        this.units.clear(); this.before.clear(); this.works.clear()
        break
      case 'negado': this.denied = m.motivo; break
      case 'painel': this.panel = m; break
      case 'obras': for (const b of m.lista) this.works.set(b[0], b); for (const id of m.fora) this.works.delete(id); break
      case 'voto': this.vote = m; break
      case 'decidido': this.vote = null; this.decided.push(m); break
      case 'parceiro': this.partner = m.ligado; break
      case 'fim': this.end = m; break
    }
  }
  /** Posição entre os dois últimos quadros, `k` de 0 a 1. */
  at(id: number, k: number) {
    const b = this.units.get(id)
    if (!b) return null
    const a = this.before.get(id) ?? b
    return unpack({ ...b, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k })
  }
}
