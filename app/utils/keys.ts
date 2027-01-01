import { bindOf, keyName, type KeyId } from '~/game/data/controls'

/** Nome da tecla que está valendo para uma ação. */
export const tecla = (id: KeyId) => keyName(bindOf(useAccountStore().settings.keys, id))
