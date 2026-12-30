import { render } from 'preact';
import { App } from './ui/app';
import './ui/theme.css';

render(<App />, document.getElementById('app')!);

// PWA 离线缓存(开发模式不注册,免得热更新被缓存干扰)
if ('serviceWorker' in navigator && !import.meta.env.DEV) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(new URL('sw.js', document.baseURI), { scope: './' })
      .catch(() => {});
  });
}
