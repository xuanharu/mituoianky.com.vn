/* =====================================================================
 * An Ký – Máy chủ quản trị cục bộ (chạy bằng "Quan-tri.bat")
 * ---------------------------------------------------------------------
 * - Phục vụ website tại http://localhost:5050 và mở admin.html.
 * - "Xuất bản" ghi js/posts-data.js + ảnh vào thư mục này rồi
 *   git commit + git push bằng tài khoản Git đã đăng nhập trên máy.
 *   => Không cần mã truy cập (token), không cần cài đặt gì thêm.
 * Không phụ thuộc thư viện ngoài – chỉ cần Node.js và Git.
 * ===================================================================== */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile, exec } = require('child_process');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 5050;
const ORIGIN = 'http://localhost:' + PORT;
const DATA_PATH = 'js/posts-data.js';
const DATA_HEADER = '/* File này được tạo tự động bởi trang quản trị (admin.html). Không cần sửa tay. */\n';
const IMG_RE = /^img\/posts\/[a-z0-9-]+\.jpg$/;
const PAGE_RE = /^bai-viet\/[a-z0-9-]+\.html$/;
const MIME = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
    '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.xml': 'application/xml',
    '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf'
};

function git(args) {
    return new Promise((resolve, reject) => {
        execFile('git', args, { cwd: ROOT, maxBuffer: 1 << 24 }, (err, stdout, stderr) => {
            if (err) reject(new Error((stderr || stdout || err.message).trim()));
            else resolve(stdout.trim());
        });
    });
}

let busy = false;
async function publish(body) {
    const { images = [], pages = [], message } = body;
    const data = String(body.data || '').replace(/\r\n/g, '\n');
    if (!data.startsWith(DATA_HEADER)) throw new Error('Dữ liệu bài viết không hợp lệ.');
    for (const im of images) if (!IMG_RE.test(im.path || '')) throw new Error('Tên ảnh không hợp lệ: ' + im.path);
    for (const pg of pages) if (!PAGE_RE.test(pg.path || '')) throw new Error('Tên trang chia sẻ không hợp lệ: ' + pg.path);

    const files = [DATA_PATH];
    fs.mkdirSync(path.join(ROOT, 'img/posts'), { recursive: true });
    for (const im of images) {
        fs.writeFileSync(path.join(ROOT, im.path), Buffer.from(im.b64, 'base64'));
        files.push(im.path);
    }
    fs.mkdirSync(path.join(ROOT, 'bai-viet'), { recursive: true });
    for (const pg of pages) {
        fs.writeFileSync(path.join(ROOT, pg.path), String(pg.html), 'utf8');
        files.push(pg.path);
    }
    fs.writeFileSync(path.join(ROOT, DATA_PATH), data, 'utf8');

    await git(['add', '--', ...files]);
    const staged = await git(['diff', '--cached', '--name-only']);
    if (staged) await git(['commit', '-m', String(message || 'Cập nhật bài viết từ trang quản trị').slice(0, 200), '--', ...files]);
    try {
        await git(['pull', '--rebase', '--autostash']);
    } catch (e) {
        await git(['rebase', '--abort']).catch(() => {});
        throw new Error('Không đồng bộ được với GitHub (có thay đổi trùng ở nơi khác): ' + e.message);
    }
    await git(['push']);
}

function send(res, code, obj) {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(obj));
}

const server = http.createServer((req, res) => {
    const url = new URL(req.url, ORIGIN);

    if (url.pathname === '/api/publish' && req.method === 'POST') {
        // Chỉ chấp nhận yêu cầu từ chính trang quản trị (chặn trang web lạ gọi vào localhost)
        if (req.headers.origin !== ORIGIN) return send(res, 403, { error: 'Không được phép.' });
        if (busy) return send(res, 409, { error: 'Đang xuất bản, vui lòng đợi.' });
        let raw = '';
        req.setEncoding('utf8');
        req.on('data', (c) => { raw += c; });
        req.on('end', async () => {
            busy = true;
            try {
                await publish(JSON.parse(raw));
                send(res, 200, { ok: true });
            } catch (e) {
                send(res, 500, { error: e.message });
            } finally {
                busy = false;
            }
        });
        return;
    }

    if (url.pathname === '/api/ping') return send(res, 200, { ok: true });

    // Static files
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT + path.sep) || /[\\/]\.git([\\/]|$)/.test(file)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, buf) => {
        if (err) { res.writeHead(404); return res.end('Not found'); }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        res.end(buf);
    });
});

(async () => {
    try {
        console.log('Đang lấy bài viết mới nhất từ GitHub…');
        await git(['pull', '--rebase', '--autostash']);
    } catch (e) {
        console.warn('Không tải được bản mới nhất (vẫn tiếp tục):', e.message);
    }
    server.listen(PORT, '127.0.0.1', () => {
        const target = ORIGIN + '/admin.html';
        console.log('\nTrang quản trị: ' + target + '\nGiữ cửa sổ này mở trong khi soạn bài. Đóng cửa sổ để tắt.\n');
        if (!process.env.NO_OPEN) exec((process.platform === 'win32' ? 'start "" ' : 'open ') + '"' + target + '"');
    });
})();
