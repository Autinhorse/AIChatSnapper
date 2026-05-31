import { createApp } from 'vue'
import App from './App.vue'
import './style.css'
import { i18n, applyLocaleSetting } from '@/shared/i18n'
import { loadSettings } from '@/shared/settings'

const app = createApp(App)
app.use(i18n)
// 先按设置应用语言（'auto' → 系统语言）+ dir，再挂载，避免文案/方向闪烁。
loadSettings()
  .then((s) => applyLocaleSetting(s.locale))
  .finally(() => app.mount('#app'))
