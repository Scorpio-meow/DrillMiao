import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const server = Bun.serve({
    port: Number(process.env.PORT),
    hostname: '127.0.0.1',
    async fetch(request) {
        const path = decodeURIComponent(new URL(request.url).pathname);
        const file = Bun.file(join(root, normalize(path.endsWith('/') ? `${path}index.html` : path)));
        return (await file.exists()) ? new Response(file) : new Response('找不到檔案', { status: 404 });
    }
});
console.log(`測試網站：${server.url}`);
