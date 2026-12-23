/**
 * 全局捕获 PWA 安装事件。
 * beforeinstallprompt 往往在首页加载时就触发，比「我的」页挂载更早，
 * 所以必须在 main.js 里提前监听并保存，页面里只读取保存好的事件。
 */
let deferredPrompt = null;
const listeners = new Set();

function isStandaloneDisplay() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    window.navigator.standalone === true
  );
}

let standalone = isStandaloneDisplay();

window.addEventListener('beforeinstallprompt', (e) => {
  // 阻止浏览器自带的小提示，改由站内按钮在用户点击时触发
  e.preventDefault();
  deferredPrompt = e;
  listeners.forEach((fn) => fn(true));
});

window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  standalone = true;
  listeners.forEach((fn) => fn(false));
});

export function getInstallPrompt() {
  return deferredPrompt;
}

export function canInstall() {
  return Boolean(deferredPrompt);
}

export function isStandaloneApp() {
  return standalone;
}

export function onInstallStateChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function promptInstall() {
  if (!deferredPrompt) return { outcome: 'unavailable' };
  const promptEvent = deferredPrompt;
  promptEvent.prompt();
  let outcome = 'dismissed';
  try {
    const choice = await promptEvent.userChoice;
    outcome = choice?.outcome || 'dismissed';
  } catch {
    /* 用户取消也算正常 */
  }
  deferredPrompt = null;
  listeners.forEach((fn) => fn(false));
  return { outcome };
}
