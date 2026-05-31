import { createApp } from 'vue'
import App from './App.vue'
import '../popup/style.css' // 复用 Tailwind 入口
import { i18n, applyLocaleSetting } from '@/shared/i18n'
import { loadSettings } from '@/shared/settings'

const app = createApp(App)
app.use(i18n)
loadSettings()
  .then((s) => applyLocaleSetting(s.locale))
  .finally(() => app.mount('#app'))
