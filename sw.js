// 엽쌤스쿨 영상제작기 서비스 워커: 앱 설치(홈 화면에 추가)와 완전 오프라인 열기를 돕는다.
// 우리 사이트 파일은 새 버전을 먼저 받아 오고, 오프라인일 때는 캐시된 앱 전체를 사용한다.
// 프로젝트 데이터(브라우저 저장소 · IndexedDB)는 건드리지 않는다.
const CACHE_VERSION = 'making-film-v4.0';
// 같은 주소(gmlduqzhd123-lab.github.io)의 다른 앱들과 저장소를 함께 쓰므로, 이 앱의 이전 캐시만 지운다.
const CACHE_PREFIX = 'making-film-v';
const APP_SHELL = [
    './',
    './index.html',
    './manifest.webmanifest',
    './ys-install.js',
    './ys-qr.js',
    './qr.svg',
    './assets/icons/logo.svg',
    './assets/icons/icon-192.png',
    './assets/icons/icon-512.png',
    './assets/icons/icon-maskable-512.png',
    './assets/icons/apple-touch-icon.png',
    './css/variables.css',
    './css/layout.css',
    './css/components.css',
    './css/editor.css',
    './css/responsive.css',
    './css/accessibility.css',
    './css/prd.css',
    './css/intro.css',
    './data/catalog.js',
    './js/modules/utils.js',
    './js/modules/icons.js',
    './js/modules/mediaStorage.js',
    './js/store/projectStore.js',
    './js/modules/qrGenerator.js',
    './js/modules/soundBank.js',
    './js/modules/storyboardGenerator.js',
    './js/modules/imageManager.js',
    './js/modules/prdImporter.js',
    './js/modules/qualityChecker.js',
    './js/modules/promptGenerator.js',
    './js/modules/subtitleGenerator.js',
    './js/modules/zipWriter.js',
    './js/modules/voiceRecorder.js',
    './js/modules/videoExporter.js',
    './js/ui/player.js',
    './js/modules/exportManager.js',
    './js/ui/prdImport.js',
    './js/ui/editor.js',
    './js/app.js'
];

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_VERSION).then(cache => cache.addAll(APP_SHELL)).catch(() => {}));
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_VERSION).map(key => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

// 우리 사이트 파일만: 새 버전을 먼저 받아 오고, 인터넷이 없으면 저장해 둔 것을 보여준다
self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;
    if (new URL(request.url).origin !== self.location.origin) return;
    event.respondWith(
        fetch(request)
            .then(response => {
                if (response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_VERSION).then(cache => cache.put(request, copy));
                }
                return response;
            })
            .catch(() => caches.match(request, { ignoreSearch: true })
                .then(cached => cached || (request.mode === 'navigate' ? caches.match('./index.html') : undefined))
                .then(res => res || Response.error()))
    );
});
