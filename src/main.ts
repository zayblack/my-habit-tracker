import { createApp } from 'vue';
import { createPinia } from 'pinia';
import router from './router';
import App from './App.vue';
import { usePwaStore } from './stores/pwa';
import { initDayCutoff } from './composables/useDayCutoff';

// Apply the saved day rollover hour before any store hydrates or computes "today"
initDayCutoff();

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
app.use(router);

// Register PWA listeners before mount so `beforeinstallprompt` isn't missed
usePwaStore(pinia).init();

app.mount('#app');