import { createApp } from './vendor/vue.esm-browser.prod.js';
import { App } from './ui/app.js';
import { start } from './ui/store.js';

createApp(App).mount('#app');
start();
navigator.serviceWorker?.register('./sw.js').catch(console.error);
