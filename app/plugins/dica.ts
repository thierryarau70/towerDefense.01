import { vDica } from '~/utils/dica'

export default defineNuxtPlugin((app) => { app.vueApp.directive('dica', vDica) })
