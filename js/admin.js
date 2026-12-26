/* =====================================================================
 * An Ký – Trang quản trị bài viết (admin.html)
 * ---------------------------------------------------------------------
 * - Bài viết được soạn theo dạng khối (giống Google Sites).
 * - Mọi thay đổi được lưu tạm trong trình duyệt (localStorage).
 * - "Xuất bản" ghi js/posts-data.js và ảnh mới (img/posts/) lên GitHub
 *   bằng GitHub Contents API; GitHub Pages sẽ tự cập nhật website.
 * ===================================================================== */
(function () {
    'use strict';

    const LS_WORK = 'anky_admin_work_v1';
    const LS_GH = 'anky_admin_github_v1';
    const DATA_PATH = 'js/posts-data.js';
    const IMG_DIR = 'img/posts';
    const DATA_HEADER = '/* File này được tạo tự động bởi trang quản trị (admin.html). Không cần sửa tay. */\n';
    const DEFAULT_GH = { owner: 'xuanharu', repo: 'mituoianky.com.vn', branch: 'master', token: '' };
    const MAX_IMG = 1600;
    /* Mở qua "Quan-tri.bat" (localhost) => xuất bản bằng Git trên máy, không cần token */
    const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

    /* Block kinds shown in the "Chèn" panel and the + / slash menus */
    const KINDS = [
        { kind: 'h1', label: 'Tiêu đề 1', desc: 'Tiêu đề lớn', icon: 'H1', make: () => ({ type: 'h1', html: '' }) },
        { kind: 'h2', label: 'Tiêu đề 2', desc: 'Tiêu đề mục', icon: 'H2', make: () => ({ type: 'h2', html: '' }) },
        { kind: 'h3', label: 'Tiêu đề 3', desc: 'Tiêu đề nhỏ', icon: 'H3', make: () => ({ type: 'h3', html: '' }) },
        { kind: 'p', label: 'Đoạn văn', desc: 'Văn bản thường', icon: '<i class="fa fa-paragraph"></i>', make: () => ({ type: 'p', html: '' }) },
        { kind: 'list-ul', label: 'Danh sách', desc: 'Gạch đầu dòng', icon: '<i class="fa fa-list-ul"></i>', make: () => ({ type: 'list', ordered: false, items: [''] }) },
        { kind: 'list-ol', label: 'Danh sách số', desc: 'Các bước 1, 2, 3', icon: '<i class="fa fa-list-ol"></i>', make: () => ({ type: 'list', ordered: true, items: [''] }) },
        { kind: 'quote', label: 'Trích dẫn', desc: 'Mẹo, lưu ý nổi bật', icon: '<i class="fa fa-quote-right"></i>', make: () => ({ type: 'quote', html: '' }) },
        { kind: 'image', label: 'Ảnh', desc: 'Một ảnh kèm chú thích', icon: '<i class="fa fa-image"></i>', make: () => ({ type: 'image', src: '', caption: '' }) },
        { kind: 'gallery', label: 'Thư viện ảnh', desc: 'Nhiều ảnh tự chuyển', icon: '<i class="fa fa-images"></i>', make: () => ({ type: 'gallery', interval: 3500, images: [] }) },
        { kind: 'divider', label: 'Đường kẻ', desc: 'Ngăn cách nội dung', icon: '<i class="fa fa-minus"></i>', make: () => ({ type: 'divider' }) }
    ];
    const TEXT_TYPES = ['h1', 'h2', 'h3', 'p', 'quote'];
    const TYPE_LABEL = { h1: 'Tiêu đề 1', h2: 'Tiêu đề 2', h3: 'Tiêu đề 3', p: 'Đoạn văn', quote: 'Trích dẫn', list: 'Danh sách', image: 'Ảnh', gallery: 'Thư viện ảnh', divider: 'Đường kẻ' };
    const PLACEHOLDER = { h1: 'Tiêu đề 1', h2: 'Tiêu đề 2', h3: 'Tiêu đề 3', p: 'Nhập nội dung, hoặc gõ / để chọn loại khối', quote: 'Nhập lời trích dẫn hoặc mẹo nhỏ…' };

    /* ----------------------------- State ----------------------------- */
    let gh = loadGh();
    let posts = [];          // working copy (what the admin edits)
    let base = [];           // last published copy (to know what changed)
    let remoteSha = null;    // sha of js/posts-data.js the working copy is based on
    let remoteMissing = false; // js/posts-data.js is not on GitHub yet
    let current = null;      // post being edited
    let focusedIdx = -1;     // focused block index
    let dragState = null;    // current drag operation
    let pickTarget = null;   // what the file picker is for
    let menuState = null;    // open block menu
    let savedRange = null;   // selection saved while the link popup is open
    let previewOn = false;
    const autoSlug = new WeakSet(); // posts whose slug follows the title
    const imgCache = {};     // uploaded path -> data URL (until GitHub Pages redeploys)

    const $ = (id) => document.getElementById(id);
    const blockList = $('blockList');
    const canvas = $('canvas');

    /* ----------------------------- Utils ----------------------------- */
    const clone = (o) => JSON.parse(JSON.stringify(o));

    function today() {
        const d = new Date();
        return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    }

    function plain(s) {
        return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
    }

    function slugify(s) {
        return plain(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'bai-viet';
    }

    function uniqueSlug(slug, self) {
        let s = slug, n = 2;
        while (posts.some((p) => p !== self && p.id === s)) s = slug + '-' + (n++);
        return s;
    }

    function displaySrc(src) {
        return imgCache[src] || src || '';
    }

    function toast(msg, type) {
        const el = document.createElement('div');
        el.className = 'adm-toast' + (type === 'error' ? ' error' : '');
        el.textContent = msg;
        $('toastWrap').appendChild(el);
        setTimeout(() => el.remove(), type === 'error' ? 6000 : 3000);
    }

    function utf8ToB64(str) {
        const bytes = new TextEncoder().encode(str);
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        return btoa(bin);
    }

    function b64ToUtf8(b64) {
        const bin = atob(String(b64).replace(/\s/g, ''));
        return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    }

    function forEachImage(post, fn) {
        post.image = fn(post.image);
        (post.blocks || []).forEach((b) => {
            if (b.type === 'image') b.src = fn(b.src);
            if (b.type === 'gallery') (b.images || []).forEach((im) => { im.src = fn(im.src); });
        });
    }

    function isEmptyBlock(b) {
        if (TEXT_TYPES.includes(b.type)) return !String(b.html || '').replace(/<br>/g, '').trim();
        if (b.type === 'list') return !(b.items || []).some((i) => String(i).replace(/<br>/g, '').trim());
        if (b.type === 'image') return !b.src;
        if (b.type === 'gallery') return !(b.images || []).length;
        return false;
    }

    function firstImage(post) {
        for (const b of post.blocks || []) {
            if (b.type === 'image' && b.src) return b.src;
            if (b.type === 'gallery' && b.images && b.images[0]) return b.images[0].src;
        }
        return '';
    }

    /* ------------------------- Data file I/O ------------------------- */
    function serialize(list) {
        const out = clone(list).map((p) => {
            p.blocks = (p.blocks || []).filter((b) => !isEmptyBlock(b)).map((b) => {
                if (b.type === 'list') b.items = b.items.filter((i) => String(i).replace(/<br>/g, '').trim());
                return b;
            });
            return p;
        });
        return DATA_HEADER + 'window.POSTS = ' + JSON.stringify(out, null, 2) + ';\n';
    }

    function parseDataFile(text) {
        const start = text.indexOf('['), end = text.lastIndexOf(']');
        if (start < 0 || end < start) throw new Error('File dữ liệu không hợp lệ');
        return JSON.parse(text.slice(start, end + 1));
    }

    /* ---------------------------- Storage ---------------------------- */
    function loadGh() {
        let saved = {};
        try { saved = JSON.parse(localStorage.getItem(LS_GH) || '{}'); } catch (e) { /* ignore */ }
        if (saved.repo === 'mituoianky.com.vn-') saved.repo = 'mituoianky.com.vn'; // repository was renamed
        return Object.assign({}, DEFAULT_GH, saved);
    }

    function ghReady() {
        return LOCAL || !!(gh.owner && gh.repo && gh.branch && gh.token);
    }

    function isDirty() {
        return JSON.stringify(posts) !== JSON.stringify(base);
    }

    let saveTimer = null;
    function saveWork(now) {
        clearTimeout(saveTimer);
        const doSave = () => {
            try {
                if (isDirty()) localStorage.setItem(LS_WORK, JSON.stringify({ posts, base, sha: remoteSha, at: Date.now() }));
                else localStorage.removeItem(LS_WORK);
                setSaveState('saved');
            } catch (e) {
                setSaveState('error');
            }
        };
        if (now) doSave(); else saveTimer = setTimeout(doSave, 400);
    }

    function setSaveState(state) {
        const el = $('saveState');
        if (state === 'saving') el.innerHTML = '<i class="fa fa-circle-notch fa-spin" style="color:#999"></i>Đang lưu…';
        else if (state === 'error') el.innerHTML = '<i class="fa fa-exclamation-triangle" style="color:#b71c1c"></i>Ảnh quá lớn để lưu tạm – hãy xuất bản sớm';
        else el.innerHTML = '<i class="fa fa-check-circle"></i>Đã lưu trên máy này';
    }

    function changed() {
        setSaveState('saving');
        saveWork();
        updatePending();
    }

    /* ----------------------------- GitHub ----------------------------- */
    async function ghApi(path, opts) {
        opts = opts || {};
        const res = await fetch('https://api.github.com/repos/' + encodeURIComponent(gh.owner) + '/' + encodeURIComponent(gh.repo) + (path ? '/' + path : ''), {
            method: opts.method || 'GET',
            headers: Object.assign({
                'Accept': opts.raw ? 'application/vnd.github.raw' : 'application/vnd.github+json',
                'Authorization': 'Bearer ' + gh.token
            }, opts.body ? { 'Content-Type': 'application/json' } : {}),
            body: opts.body ? JSON.stringify(opts.body) : undefined,
            cache: 'no-store'
        });
        if (!res.ok) {
            let msg = '';
            try { msg = (await res.json()).message; } catch (e) { /* ignore */ }
            const err = new Error(ghErrorText(res.status, msg));
            err.status = res.status;
            throw err;
        }
        return opts.raw ? res.text() : res.json();
    }

    function ghErrorText(status, msg) {
        if (status === 401) return 'Mã truy cập không đúng hoặc đã hết hạn.';
        if (status === 403) return 'Mã truy cập không có quyền ghi (cần quyền Contents: Read and write).';
        if (status === 404) return 'Không tìm thấy kho, nhánh hoặc file – kiểm tra lại cài đặt.';
        if (status === 409) return 'Dữ liệu vừa bị thay đổi ở nơi khác. Hãy tải lại trang.';
        if (status === 422) return 'GitHub từ chối dữ liệu: ' + msg;
        return 'Lỗi GitHub (' + status + ') ' + (msg || '');
    }

    async function fetchRemote() {
        let meta;
        try {
            meta = await ghApi('contents/' + DATA_PATH + '?ref=' + encodeURIComponent(gh.branch));
        } catch (e) {
            if (e.status !== 404) throw e;
            await diagnose(); // throws a precise message if the repo/branch is the problem
            return { posts: null, sha: null }; // file not on GitHub yet
        }
        const text = meta.content ? b64ToUtf8(meta.content)
            : await ghApi('contents/' + DATA_PATH + '?ref=' + encodeURIComponent(gh.branch), { raw: true });
        return { posts: parseDataFile(text), sha: meta.sha };
    }

    /** Finds out exactly what is wrong: token, repository or branch. */
    async function diagnose() {
        try {
            await ghApi('');
        } catch (e) {
            if (e.status === 404) throw Object.assign(new Error('Không tìm thấy kho "' + gh.owner + '/' + gh.repo + '". Kiểm tra lại tên kho, hoặc mã truy cập chưa được cấp quyền cho kho này (Repository access → Only select repositories).'), { status: 404 });
            throw e;
        }
        try {
            await ghApi('branches/' + encodeURIComponent(gh.branch));
        } catch (e) {
            if (e.status === 404) throw Object.assign(new Error('Kho có tồn tại nhưng không có nhánh "' + gh.branch + '".'), { status: 404 });
            throw e;
        }
    }

    /** Share pages (bai-viet/<id>.html) of all published posts. */
    function sharePages(list) {
        return list.filter((p) => p.status !== 'draft').map((p) => ({ path: sharePath(p), html: renderSharePage(p) }));
    }

    async function gitBlobSha(text) {
        if (!(window.crypto && crypto.subtle)) return null;
        const body = new TextEncoder().encode(text);
        const head = new TextEncoder().encode('blob ' + body.length + '\0');
        const all = new Uint8Array(head.length + body.length);
        all.set(head);
        all.set(body, head.length);
        const hash = await crypto.subtle.digest('SHA-1', all);
        return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
    }

    /** Uploads only the share pages that are new or different from those on GitHub. */
    async function publishSharePages(list) {
        let existing = [];
        try {
            existing = await ghApi('contents/' + SHARE_DIR + '?ref=' + encodeURIComponent(gh.branch));
        } catch (e) {
            if (e.status !== 404) throw e;
        }
        const shas = new Map(existing.map((f) => [f.path, f.sha]));
        for (const page of sharePages(list)) {
            const sha = shas.get(page.path);
            if (sha && sha === await gitBlobSha(page.html)) continue;
            await putFile(page.path, utf8ToB64(page.html), 'Cập nhật trang chia sẻ: ' + page.path, sha);
        }
    }

    async function putFile(path, b64, message, sha) {
        const body = { message: message, content: b64, branch: gh.branch };
        if (sha) body.sha = sha;
        return ghApi('contents/' + path.split('/').map(encodeURIComponent).join('/'), { method: 'PUT', body: body });
    }

    function updateConn() {
        const el = $('connStatus');
        el.classList.toggle('ok', ghReady());
        el.querySelector('span').textContent = LOCAL ? 'Sẵn sàng xuất bản' : ghReady() ? 'Đã kết nối GitHub' : 'Chưa kết nối xuất bản';
    }

    /* ---------------------------- Publish ---------------------------- */
    const progressModal = new bootstrap.Modal($('progressModal'));

    function progress(text, done, isError) {
        $('progressText').innerHTML = text;
        $('progressSpin').classList.toggle('d-none', !!done);
        $('progressClose').classList.toggle('d-none', !done);
        if (isError) $('progressText').classList.add('text-danger'); else $('progressText').classList.remove('text-danger');
        progressModal.show();
    }

    /** Local mode: send everything to admin-server.js, which writes the files and runs git commit + push. */
    async function publishLocal() {
        const mapping = new Map();
        const images = [];
        const stamp = Date.now().toString(36);
        posts.forEach((p) => forEachImage(clone(p), (src) => {
            if (String(src || '').startsWith('data:image/') && !mapping.has(src)) {
                const path = IMG_DIR + '/' + p.id.slice(0, 50) + '-' + stamp + '-' + (images.length + 1) + '.jpg';
                mapping.set(src, path);
                images.push({ path: path, b64: src.split(',')[1] });
            }
            return src;
        }));
        const out = clone(posts);
        out.forEach((p) => forEachImage(p, (src) => mapping.get(src) || src));
        try {
            progress('Đang xuất bản' + (images.length ? ' (' + images.length + ' ảnh)' : '') + '…');
            const res = await fetch('/api/publish', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ data: serialize(out), images: images, pages: sharePages(out), message: 'Cập nhật bài viết từ trang quản trị' })
            });
            const r = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(r.error || ('Lỗi máy chủ (' + res.status + ')'));
            mapping.forEach((path, dataUrl) => { imgCache[path] = dataUrl; });
            posts.forEach((p) => forEachImage(p, (src) => mapping.get(src) || src));
            remoteMissing = false;
            base = clone(posts);
            saveWork(true);
            updatePending();
            renderList();
            if (current) { renderCover(); renderBlocks(); }
            progress('<i class="fa fa-check-circle text-success fa-2x mb-2 d-block"></i><strong>Đã xuất bản!</strong><br><small class="text-muted">Website sẽ cập nhật sau khoảng 1–2 phút.</small>', true);
        } catch (err) {
            const msg = err instanceof TypeError ? 'Không liên lạc được với máy chủ quản trị. Hãy mở lại bằng file "Quan-tri.bat".' : err.message;
            progress('<i class="fa fa-times-circle fa-2x mb-2 d-block"></i>Xuất bản thất bại.<br><small>' + escapeHtml(msg) + '</small>', true, true);
        }
    }

    async function publish() {
        if (LOCAL) {
            if (!isDirty()) { toast('Không có thay đổi nào cần xuất bản.'); return; }
            return publishLocal();
        }
        if (!ghReady()) {
            openSettings('Kết nối GitHub để xuất bản trực tiếp. Nếu chưa có mã truy cập, bạn có thể bấm "Tải file dữ liệu" ở trang danh sách.');
            return;
        }
        if (!isDirty() && !remoteMissing) {
            toast('Không có thay đổi nào cần xuất bản.');
            return;
        }
        const uploaded = new Map();
        const applyUploaded = () => {
            if (uploaded.size) posts.forEach((p) => forEachImage(p, (src) => uploaded.get(src) || src));
        };
        try {
            progress('Đang kiểm tra dữ liệu trên website…');
            let meta = { sha: null };
            try {
                meta = await ghApi('contents/' + DATA_PATH + '?ref=' + encodeURIComponent(gh.branch));
            } catch (e) {
                if (e.status !== 404) throw e;
                await diagnose();
            }
            if (remoteSha && meta.sha && meta.sha !== remoteSha) {
                progressModal.hide();
                if (!confirm('Bài viết trên website đã được cập nhật từ một máy khác kể từ khi bạn mở trang này.\n\nXuất bản sẽ GHI ĐÈ các thay đổi đó. Tiếp tục?')) return;
                progress('Đang xuất bản…');
            }

            // 1. Upload new images (data URLs) to img/posts/
            const pending = new Map();
            posts.forEach((p) => forEachImage(clone(p), (src) => {
                if (String(src || '').startsWith('data:image/') && !pending.has(src)) pending.set(src, p.id);
                return src;
            }));
            let n = 0;
            const stamp = Date.now().toString(36);
            for (const [dataUrl, postId] of pending) {
                n++;
                progress('Đang tải ảnh lên ' + n + '/' + pending.size + '…');
                const path = IMG_DIR + '/' + postId.slice(0, 50) + '-' + stamp + '-' + n + '.jpg';
                await putFile(path, dataUrl.split(',')[1], 'Thêm ảnh cho bài viết: ' + postId);
                uploaded.set(dataUrl, path);
                imgCache[path] = dataUrl;
            }
            applyUploaded();

            // 2. Write the share pages (title + picture for Facebook, Zalo…)
            progress('Đang tạo trang chia sẻ…');
            await publishSharePages(posts);

            // 3. Write the posts data file
            progress('Đang lưu bài viết…');
            const res = await putFile(DATA_PATH, utf8ToB64(serialize(posts)), 'Cập nhật bài viết từ trang quản trị', meta.sha);
            remoteSha = res.content.sha;
            remoteMissing = false;
            base = clone(posts);
            saveWork(true);
            updatePending();
            renderList();
            if (current) { renderCover(); renderBlocks(); }
            progress('<i class="fa fa-check-circle text-success fa-2x mb-2 d-block"></i><strong>Đã xuất bản!</strong><br><small class="text-muted">Website sẽ cập nhật sau khoảng 1–2 phút.</small>', true);
        } catch (err) {
            applyUploaded();
            if (current) { renderCover(); renderBlocks(); }
            saveWork(true);
            progress('<i class="fa fa-times-circle fa-2x mb-2 d-block"></i>Xuất bản thất bại.<br><small>' + escapeHtml(err.message) + '</small>', true, true);
        }
    }

    function downloadData() {
        const blob = new Blob([serialize(posts)], { type: 'text/javascript' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'posts-data.js';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        toast('Đã tải file. Chép file vào thư mục js/ của website để cập nhật.');
    }

    /* ---------------------------- Settings ---------------------------- */
    const settingsModal = new bootstrap.Modal($('settingsModal'));

    function openSettings(note) {
        $('ghOwner').value = gh.owner;
        $('ghRepo').value = gh.repo;
        $('ghBranch').value = gh.branch;
        $('ghToken').value = gh.token;
        $('ghTestResult').innerHTML = note ? '<span class="text-muted">' + escapeHtml(note) + '</span>' : '';
        settingsModal.show();
    }

    function readSettingsForm() {
        return {
            owner: $('ghOwner').value.trim(),
            repo: $('ghRepo').value.trim(),
            branch: $('ghBranch').value.trim() || 'master',
            token: $('ghToken').value.trim()
        };
    }

    $('btnSettings').addEventListener('click', () => openSettings());
    $('connStatus').addEventListener('click', () => { if (!LOCAL) openSettings(); });
    $('ghTest').addEventListener('click', async () => {
        const prev = gh;
        gh = readSettingsForm();
        $('ghTestResult').innerHTML = '<span class="text-muted"><i class="fa fa-circle-notch fa-spin me-1"></i>Đang kiểm tra…</span>';
        try {
            const r = await fetchRemote();
            $('ghTestResult').innerHTML = r.posts
                ? '<span class="text-success"><i class="fa fa-check-circle me-1"></i>Kết nối thành công – tìm thấy ' + r.posts.length + ' bài viết.</span>'
                : '<span class="text-success"><i class="fa fa-check-circle me-1"></i>Kết nối thành công. Kho chưa có file bài viết – lần xuất bản đầu tiên sẽ tự tạo.</span>';
        } catch (e) {
            $('ghTestResult').innerHTML = '<span class="text-danger"><i class="fa fa-times-circle me-1"></i>' + escapeHtml(e.message) + '</span>';
        }
        gh = prev;
    });
    $('ghSave').addEventListener('click', async () => {
        gh = readSettingsForm();
        localStorage.setItem(LS_GH, JSON.stringify(gh));
        updateConn();
        settingsModal.hide();
        if (ghReady()) await syncRemote(true);
    });
    $('ghDisconnect').addEventListener('click', () => {
        gh = Object.assign({}, gh, { token: '' });
        localStorage.setItem(LS_GH, JSON.stringify(gh));
        updateConn();
        settingsModal.hide();
        toast('Đã xóa mã truy cập khỏi máy này.');
    });

    /** Loads the latest posts from GitHub (keeps local unpublished changes). */
    async function syncRemote(showToast) {
        try {
            const r = await fetchRemote();
            remoteMissing = !r.posts;
            if (!r.posts) {
                remoteSha = null;
                if (showToast) toast('Đã kết nối. Kho chưa có file bài viết – hãy bấm Xuất bản để tạo.');
                updatePending();
                return;
            }
            if (isDirty()) {
                if (remoteSha && r.sha !== remoteSha) toast('Lưu ý: website đã có cập nhật mới từ nơi khác.', 'error');
                if (!remoteSha) remoteSha = r.sha;
            } else {
                posts = r.posts;
                base = clone(r.posts);
                remoteSha = r.sha;
                if (current) current = posts.find((p) => p.id === current.id) || null;
                renderList();
                if (current) openEditor(current.id); else if (location.hash.startsWith('#/edit/')) route();
            }
            if (showToast) toast('Đã kết nối và tải bài viết mới nhất.');
        } catch (e) {
            toast(e.message, 'error');
        }
    }

    /* ============================== LIST ============================== */
    const catSelect = $('filterCategory');
    Object.keys(POST_CATEGORIES).forEach((k) => {
        catSelect.insertAdjacentHTML('beforeend', '<option value="' + k + '">' + POST_CATEGORIES[k].label + '</option>');
    });
    ['searchInput', 'filterCategory', 'filterStatus'].forEach((id) => $(id).addEventListener('input', renderList));

    function postState(p) {
        const b = base.find((x) => x.id === p.id);
        if (!b) return 'new';
        return JSON.stringify(b) === JSON.stringify(p) ? 'same' : 'changed';
    }

    function renderList() {
        const q = plain($('searchInput').value.trim());
        const cat = catSelect.value;
        const st = $('filterStatus').value;
        const list = posts.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)))
            .filter((p) => (!q || plain(p.title).includes(q)) && (!cat || p.category === cat) && (!st || (p.status || 'published') === st));

        const pub = posts.filter((p) => p.status !== 'draft').length;
        $('listSummary').textContent = posts.length + ' bài viết · ' + pub + ' đang hiển thị · ' + (posts.length - pub) + ' bản nháp';

        $('postTable').innerHTML = list.length ? list.map((p) => {
            const state = postState(p);
            const thumb = displaySrc(p.image || firstImage(p));
            const status = p.status === 'draft'
                ? '<span class="adm-badge adm-badge-draft">Bản nháp</span>'
                : '<span class="adm-badge adm-badge-published">Hiển thị</span>';
            const changedBadge = state === 'same' ? '' : '<span class="adm-badge adm-badge-changed">' + (state === 'new' ? 'Mới' : 'Đã sửa') + '</span>';
            return `
                <div class="adm-row" data-id="${escapeAttr(p.id)}">
                    ${thumb ? `<img class="adm-row-thumb" data-act="edit" src="${safeSrc(thumb)}" alt="">` : '<div class="adm-row-thumb" data-act="edit"></div>'}
                    <div>
                        <div class="adm-row-title" data-act="edit">${escapeHtml(p.title || '(Chưa có tiêu đề)')}</div>
                        <div class="adm-row-sub">${formatPostDate(p.date)} · ${escapeHtml(p.id)}</div>
                    </div>
                    <div class="adm-row-cat"><span class="post-tag-sm post-tag-${escapeAttr(p.category)}">${escapeHtml(categoryLabel(p.category))}</span></div>
                    <div class="adm-row-status">${status}${changedBadge}</div>
                    <button type="button" class="adm-star${p.featured ? ' on' : ''}" data-act="star" title="${p.featured ? 'Bỏ khỏi Nổi bật' : 'Đưa vào Nổi bật'}"><i class="fa fa-star"></i></button>
                    <div class="adm-row-actions">
                        <button type="button" class="adm-icon-btn" data-act="edit" title="Sửa"><i class="fa fa-pen"></i></button>
                        <button type="button" class="adm-icon-btn" data-act="dup" title="Nhân bản"><i class="far fa-copy"></i></button>
                        <a class="adm-icon-btn" href="post.html?id=${encodeURIComponent(p.id)}" target="_blank" title="Xem trên website"><i class="fa fa-external-link-alt"></i></a>
                        <button type="button" class="adm-icon-btn danger" data-act="del" title="Xóa"><i class="far fa-trash-alt"></i></button>
                    </div>
                </div>`;
        }).join('') : '<div class="adm-empty"><i class="far fa-newspaper fa-3x mb-3 d-block"></i>Không có bài viết nào.</div>';
        updatePending();
    }

    function updatePending() {
        const ids = new Set(posts.map((p) => p.id));
        const changedCount = posts.filter((p) => postState(p) !== 'same').length + base.filter((b) => !ids.has(b.id)).length;
        $('pendingBar').classList.toggle('d-none', changedCount === 0 && !remoteMissing);
        $('pendingText').textContent = changedCount
            ? 'Có ' + changedCount + ' bài viết thay đổi chưa xuất bản lên website.'
            : 'Kho GitHub chưa có file bài viết – bấm "Xuất bản lên website" để tạo lần đầu.';
    }

    $('postTable').addEventListener('click', (e) => {
        const act = e.target.closest('[data-act]');
        const row = e.target.closest('.adm-row');
        if (!act || !row) return;
        const post = posts.find((p) => p.id === row.dataset.id);
        if (!post) return;
        switch (act.dataset.act) {
            case 'edit':
                location.hash = '#/edit/' + encodeURIComponent(post.id);
                break;
            case 'star':
                post.featured = !post.featured;
                changed();
                renderList();
                break;
            case 'dup': {
                const copy = clone(post);
                copy.title = post.title + ' (bản sao)';
                copy.id = uniqueSlug(slugify(copy.title));
                copy.status = 'draft';
                copy.featured = false;
                copy.date = today();
                posts.push(copy);
                changed();
                renderList();
                toast('Đã tạo bản sao (bản nháp).');
                break;
            }
            case 'del':
                if (!confirm('Xóa bài viết "' + (post.title || post.id) + '"?\n\nBài sẽ bị gỡ khỏi website khi bạn xuất bản. Trước khi xuất bản, bạn vẫn có thể bấm "Bỏ thay đổi" để lấy lại.')) return;
                posts.splice(posts.indexOf(post), 1);
                changed();
                renderList();
                break;
        }
    });

    $('btnNewPost').addEventListener('click', () => {
        const post = {
            id: uniqueSlug('bai-viet-moi'),
            title: '',
            category: 'thong-bao',
            date: today(),
            image: '',
            excerpt: '',
            featured: false,
            status: 'draft',
            blocks: [{ type: 'p', html: '' }]
        };
        autoSlug.add(post);
        posts.push(post);
        location.hash = '#/edit/' + encodeURIComponent(post.id);
        setTimeout(() => $('titleInput').focus(), 50);
    });

    $('btnPublishAll').addEventListener('click', publish);
    $('btnDownload').addEventListener('click', downloadData);
    $('btnDiscard').addEventListener('click', () => {
        if (!confirm('Bỏ tất cả thay đổi chưa xuất bản và quay về nội dung đang có trên website?')) return;
        posts = clone(base);
        saveWork(true);
        renderList();
        toast('Đã bỏ các thay đổi.');
    });

    /* ============================= ROUTING ============================= */
    function route() {
        const m = location.hash.match(/^#\/edit\/(.+)$/);
        if (m) {
            const id = decodeURIComponent(m[1]);
            if (posts.some((p) => p.id === id)) { openEditor(id); return; }
        }
        closeEditor();
    }
    window.addEventListener('hashchange', route);

    function closeEditor() {
        // Drop brand-new posts the admin never wrote anything in
        if (current && !current.title.trim() && current.blocks.every(isEmptyBlock) && !current.image && postState(current) === 'new') {
            posts.splice(posts.indexOf(current), 1);
            saveWork(true);
        }
        current = null;
        focusedIdx = -1;
        closeMenu();
        $('viewEditor').classList.add('d-none');
        $('viewList').classList.remove('d-none');
        renderList();
    }

    /* ============================= EDITOR ============================= */
    function openEditor(id) {
        current = posts.find((p) => p.id === id);
        if (!current) return closeEditor();
        current.blocks = current.blocks || [];
        focusedIdx = -1;
        $('viewList').classList.add('d-none');
        $('viewEditor').classList.remove('d-none');
        setPreview(false);
        $('titleInput').value = current.title;
        autoGrow($('titleInput'));
        renderCover();
        renderMeta();
        renderBlocks();
        setSaveState('saved');
        window.scrollTo(0, 0);
    }

    $('btnBack').addEventListener('click', () => { location.hash = ''; });

    function autoGrow(t) {
        t.style.height = 'auto';
        t.style.height = t.scrollHeight + 'px';
    }

    /* ---------- Title & meta ---------- */
    $('titleInput').addEventListener('input', (e) => {
        autoGrow(e.target);
        current.title = e.target.value.replace(/\n/g, ' ');
        if (autoSlug.has(current)) setSlug(slugify(current.title));
        changed();
    });
    $('titleInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            focusBlock(0, 'start');
        }
    });

    function setSlug(slug) {
        const old = current.id;
        current.id = uniqueSlug(slug, current);
        $('metaSlug').value = current.id;
        if (old !== current.id) history.replaceState(null, '', '#/edit/' + encodeURIComponent(current.id));
        updateSlugHint();
    }

    function updateSlugHint() {
        const published = base.some((b) => b.id === current.id) || !base.length;
        $('slugHint').textContent = autoSlug.has(current) ? 'Tự tạo theo tiêu đề.' : (published ? '' : 'Lưu ý: đổi đường dẫn sẽ làm liên kết cũ không còn hoạt động.');
    }

    function renderMeta() {
        $('metaStatus').value = current.status === 'draft' ? 'draft' : 'published';
        $('metaDate').value = current.date || today();
        $('metaFeatured').checked = !!current.featured;
        $('metaExcerpt').value = current.excerpt || '';
        $('metaSlug').value = current.id;
        $('metaCategory').innerHTML = Object.keys(POST_CATEGORIES).map((k) =>
            `<button type="button" data-cat="${k}" class="${current.category === k ? 'active' : ''}"><i class="fa ${POST_CATEGORIES[k].icon} me-1"></i>${POST_CATEGORIES[k].label}</button>`).join('');
        updateSlugHint();
    }

    $('metaStatus').addEventListener('change', (e) => { current.status = e.target.value; changed(); });
    $('metaDate').addEventListener('change', (e) => { current.date = e.target.value || today(); changed(); });
    $('metaFeatured').addEventListener('change', (e) => { current.featured = e.target.checked; changed(); });
    $('metaExcerpt').addEventListener('input', (e) => { current.excerpt = e.target.value.trim(); changed(); });
    $('metaSlug').addEventListener('change', (e) => {
        autoSlug.delete(current);
        setSlug(slugify(e.target.value));
        changed();
    });
    $('metaCategory').addEventListener('click', (e) => {
        const b = e.target.closest('[data-cat]');
        if (!b) return;
        current.category = b.dataset.cat;
        renderMeta();
        changed();
    });

    document.querySelectorAll('.adm-tab').forEach((tab) => tab.addEventListener('click', () => {
        document.querySelectorAll('.adm-tab').forEach((t) => t.classList.toggle('active', t === tab));
        $('tabInsert').classList.toggle('d-none', tab.dataset.tab !== 'insert');
        $('tabMeta').classList.toggle('d-none', tab.dataset.tab !== 'meta');
    }));

    /* ---------- Cover image ---------- */
    function renderCover() {
        const box = $('coverBox');
        box.innerHTML = current.image
            ? `<img src="${safeSrc(displaySrc(current.image))}" alt="">
               <span class="adm-cover-label">Ảnh bìa</span>
               <div class="adm-cover-actions">
                   <button type="button" class="adm-btn adm-btn-ghost adm-btn-sm" data-act="cover-pick"><i class="fa fa-sync-alt"></i>Đổi ảnh</button>
                   <button type="button" class="adm-btn adm-btn-ghost adm-btn-sm" data-act="cover-remove"><i class="far fa-trash-alt"></i></button>
               </div>`
            : '<div class="adm-cover-empty" data-act="cover-pick"><i class="fa fa-image"></i>Thêm ảnh bìa – hiển thị trên thẻ bài viết và đầu bài</div>';
    }

    $('coverBox').addEventListener('click', (e) => {
        const act = e.target.closest('[data-act]');
        if (!act) return;
        if (act.dataset.act === 'cover-pick') pickFiles({ kind: 'cover' }, false);
        if (act.dataset.act === 'cover-remove') { current.image = ''; renderCover(); changed(); }
    });

    /* ---------- Blocks ---------- */
    function blockBody(b) {
        const ph = escapeAttr(PLACEHOLDER[b.type] || '');
        switch (b.type) {
            case 'h1': return `<h2 class="pb-h1" contenteditable="true" data-placeholder="${ph}">${sanitizeInline(b.html)}</h2>`;
            case 'h2': return `<h3 class="pb-h2" contenteditable="true" data-placeholder="${ph}">${sanitizeInline(b.html)}</h3>`;
            case 'h3': return `<h4 class="pb-h3" contenteditable="true" data-placeholder="${ph}">${sanitizeInline(b.html)}</h4>`;
            case 'p': return `<p contenteditable="true" data-placeholder="${ph}">${sanitizeInline(b.html)}</p>`;
            case 'quote': return `<blockquote class="pb-quote" contenteditable="true" data-placeholder="${ph}">${sanitizeInline(b.html)}</blockquote>`;
            case 'list': {
                const tag = b.ordered ? 'ol' : 'ul';
                const items = (b.items && b.items.length ? b.items : ['']);
                return `<${tag} contenteditable="true">${items.map((i) => '<li>' + (sanitizeInline(i) || '<br>') + '</li>').join('')}</${tag}>`;
            }
            case 'divider': return '<div class="blk-divider"><hr class="pb-divider" style="margin:0"></div>';
            case 'image':
                if (!b.src) return dropZone('image', 'Bấm để chọn ảnh', 'hoặc kéo thả ảnh từ máy tính vào đây');
                return `
                    <div class="blk-img-wrap">
                        <img src="${safeSrc(displaySrc(b.src))}" alt="">
                        <div class="blk-img-tools">
                            <button type="button" class="adm-btn adm-btn-ghost adm-btn-sm" data-act="cover-from" title="Dùng ảnh này làm ảnh bìa"><i class="fa fa-crop-alt"></i>Làm ảnh bìa</button>
                            <button type="button" class="adm-btn adm-btn-ghost adm-btn-sm" data-act="pick"><i class="fa fa-sync-alt"></i>Đổi ảnh</button>
                        </div>
                    </div>
                    <input type="text" class="blk-caption" data-field="caption" placeholder="Thêm chú thích cho ảnh (không bắt buộc)" value="${escapeAttr(b.caption || '')}">`;
            case 'gallery': {
                const imgs = b.images || [];
                return `
                    <div class="blk-gallery-head">
                        <span class="title"><i class="fa fa-images text-primary me-1"></i>Thư viện ảnh · ${imgs.length} ảnh</span>
                        <span class="d-flex align-items-center gap-2 flex-wrap">
                            <label class="mb-0">Tự chuyển sau <input type="number" min="1.5" max="20" step="0.5" data-field="interval" value="${(Number(b.interval) || 3500) / 1000}"> giây</label>
                            ${imgs.length ? '<button type="button" class="adm-btn adm-btn-ghost adm-btn-sm" data-act="gpreview"><i class="fa fa-play"></i>Xem trình chiếu</button>' : ''}
                        </span>
                    </div>
                    <div class="blk-gallery-grid">
                        ${imgs.map((im, gi) => `
                            <div class="g-item" draggable="true" data-gi="${gi}" title="Kéo để đổi thứ tự">
                                <span class="g-num">${gi + 1}</span>
                                <img src="${safeSrc(displaySrc(im.src))}" alt="">
                                <button type="button" class="g-remove" data-act="gremove" title="Xóa ảnh"><i class="fa fa-times"></i></button>
                                <input type="text" data-field="gcaption" data-gi="${gi}" placeholder="Chú thích…" value="${escapeAttr(im.caption || '')}">
                            </div>`).join('')}
                        <button type="button" class="g-add" data-act="gadd"><i class="fa fa-plus fa-lg"></i>${imgs.length ? 'Thêm ảnh' : 'Chọn nhiều ảnh<br><small>hoặc kéo thả vào đây</small>'}</button>
                    </div>
                    <div class="blk-gallery-preview"></div>`;
            }
        }
        return '';
    }

    function dropZone(kind, title, sub) {
        return `
            <div class="blk-drop" data-act="pick" data-zone="${kind}">
                <i class="fa fa-cloud-upload-alt"></i>
                <div><strong>${title}</strong> ${sub}</div>
                <div class="blk-drop-url">
                    <input type="text" class="adm-input" data-url-input placeholder="…hoặc dán đường dẫn ảnh, ví dụ img/noodle_4.png">
                    <button type="button" class="adm-btn adm-btn-ghost adm-btn-sm" data-act="url">Dùng</button>
                </div>
            </div>`;
    }

    function renderBlocks() {
        blockList.innerHTML = current.blocks.map((b, i) => `
            <div class="blk${i === focusedIdx ? ' focused' : ''}" data-idx="${i}">
                <div class="blk-gutter">
                    <button type="button" class="blk-btn" data-act="add" title="Thêm khối bên dưới"><i class="fa fa-plus"></i></button>
                    <span class="blk-btn blk-handle" title="Kéo để di chuyển"><i class="fa fa-grip-vertical"></i></span>
                </div>
                <div class="blk-actions">
                    <span class="blk-type-label">${TYPE_LABEL[b.type] || b.type}</span>
                    <button type="button" class="blk-btn" data-act="up" title="Lên trên"><i class="fa fa-arrow-up"></i></button>
                    <button type="button" class="blk-btn" data-act="down" title="Xuống dưới"><i class="fa fa-arrow-down"></i></button>
                    <button type="button" class="blk-btn" data-act="dup" title="Nhân bản"><i class="far fa-copy"></i></button>
                    <button type="button" class="blk-btn danger" data-act="del" title="Xóa khối"><i class="far fa-trash-alt"></i></button>
                </div>
                <div class="blk-body post-content">${blockBody(b)}</div>
            </div>`).join('');
        updateFormatBar();
    }

    function rerenderBlock(idx) {
        const el = blockList.children[idx];
        if (el) el.querySelector('.blk-body').innerHTML = blockBody(current.blocks[idx]);
    }

    function insertBlock(at, block, opts) {
        opts = opts || {};
        current.blocks.splice(at, 0, block);
        focusedIdx = at;
        renderBlocks();
        changed();
        if (TEXT_TYPES.includes(block.type) || block.type === 'list') focusBlock(at, 'start');
        else blockList.children[at].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        if (opts.pick && block.type === 'image') pickFiles({ kind: 'image', block: block }, false);
        if (opts.pick && block.type === 'gallery') pickFiles({ kind: 'gallery', block: block }, true);
    }

    function removeBlock(idx) {
        current.blocks.splice(idx, 1);
        if (!current.blocks.length) current.blocks.push({ type: 'p', html: '' });
        focusedIdx = Math.min(idx, current.blocks.length - 1);
        renderBlocks();
        changed();
    }

    function moveBlock(from, to) {
        if (to > from) to--;
        if (to === from || to < 0 || to >= current.blocks.length) return;
        const [b] = current.blocks.splice(from, 1);
        current.blocks.splice(to, 0, b);
        focusedIdx = to;
        renderBlocks();
        changed();
    }

    function focusBlock(idx, where) {
        const el = blockList.children[idx];
        if (!el) return;
        const ed = el.querySelector('[contenteditable]');
        if (!ed) {
            setFocused(idx);
            el.scrollIntoView({ block: 'nearest' });
            return;
        }
        ed.focus();
        const target = ed.tagName === 'UL' || ed.tagName === 'OL'
            ? (where === 'start' ? ed.firstElementChild : ed.lastElementChild) || ed
            : ed;
        placeCaret(target, where === 'start');
    }

    function placeCaret(el, atStart) {
        const r = document.createRange();
        r.selectNodeContents(el);
        r.collapse(!!atStart);
        const s = getSelection();
        s.removeAllRanges();
        s.addRange(r);
    }

    function setCaretAt(el, offset) {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let node, left = offset;
        while ((node = walker.nextNode())) {
            if (left <= node.length) {
                const r = document.createRange();
                r.setStart(node, left);
                r.collapse(true);
                const s = getSelection();
                s.removeAllRanges();
                s.addRange(r);
                return;
            }
            left -= node.length;
        }
        placeCaret(el, false);
    }

    function caretAtStart(el) {
        const s = getSelection();
        if (!s.rangeCount || !s.isCollapsed) return false;
        const r = s.getRangeAt(0);
        const pre = document.createRange();
        pre.selectNodeContents(el);
        pre.setEnd(r.startContainer, r.startOffset);
        return pre.toString().length === 0;
    }

    function setFocused(idx) {
        if (focusedIdx === idx) return;
        focusedIdx = idx;
        [...blockList.children].forEach((el, i) => el.classList.toggle('focused', i === idx));
        updateFormatBar();
    }

    function syncFromDom(idx) {
        const b = current.blocks[idx];
        const ed = blockList.children[idx] && blockList.children[idx].querySelector('[contenteditable]');
        if (!b || !ed) return;
        if (b.type === 'list') {
            b.items = [...ed.querySelectorAll('li')].map((li) => sanitizeInline(li.innerHTML).replace(/^<br>$/, ''));
        } else {
            if (ed.innerHTML === '<br>') ed.innerHTML = '';
            b.html = sanitizeInline(ed.innerHTML).replace(/(<br>)+$/, '');
        }
        changed();
    }

    /* ----- Block list events ----- */
    blockList.addEventListener('focusin', (e) => {
        const blk = e.target.closest('.blk');
        if (blk) setFocused(Number(blk.dataset.idx));
    });

    blockList.addEventListener('mousedown', (e) => {
        const blk = e.target.closest('.blk');
        if (!blk) return;
        if (e.target.closest('.blk-handle')) blk.draggable = true;
        if (!e.target.closest('[contenteditable], input')) setFocused(Number(blk.dataset.idx));
    });
    document.addEventListener('mouseup', () => {
        blockList.querySelectorAll('.blk[draggable="true"]').forEach((b) => { if (!dragState) b.draggable = false; });
    });

    blockList.addEventListener('input', (e) => {
        const blk = e.target.closest('.blk');
        if (!blk) return;
        const idx = Number(blk.dataset.idx);
        const b = current.blocks[idx];
        const field = e.target.dataset && e.target.dataset.field;

        if (field === 'caption') { b.caption = e.target.value; changed(); return; }
        if (field === 'interval') {
            const v = parseFloat(e.target.value);
            if (v >= 1.5) { b.interval = Math.round(v * 1000); changed(); }
            return;
        }
        if (field === 'gcaption') { b.images[Number(e.target.dataset.gi)].caption = e.target.value; changed(); return; }
        if (e.target.hasAttribute('data-url-input')) return;

        if (e.target.closest('[contenteditable]')) {
            const ed = e.target.closest('[contenteditable]');
            if (b.type === 'list' && !ed.querySelector('li')) ed.innerHTML = '<li><br></li>';
            syncFromDom(idx);
            // Slash command
            const text = ed.textContent;
            if (b.type === 'p' && /^\/[^\s]{0,20}$/.test(text)) openBlockMenu({ mode: 'replace', idx: idx, filter: text.slice(1) }, ed);
            else if (menuState && menuState.mode === 'replace') closeMenu();
        }
    });

    blockList.addEventListener('keydown', (e) => {
        const ed = e.target.closest('[contenteditable]');
        if (!ed) return;
        const blk = ed.closest('.blk');
        const idx = Number(blk.dataset.idx);
        const b = current.blocks[idx];

        // Slash menu keyboard navigation
        if (menuState && menuState.mode === 'replace') {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); moveMenuActive(e.key === 'ArrowDown' ? 1 : -1); return; }
            if (e.key === 'Enter') { e.preventDefault(); chooseMenuActive(); return; }
            if (e.key === 'Escape') { closeMenu(); return; }
        }

        if (TEXT_TYPES.includes(b.type)) {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                splitBlock(idx, ed);
            } else if (e.key === 'Backspace' && caretAtStart(ed)) {
                if (isEmptyBlock(b) && current.blocks.length > 1) {
                    e.preventDefault();
                    current.blocks.splice(idx, 1);
                    focusedIdx = Math.max(0, idx - 1);
                    renderBlocks();
                    changed();
                    if (idx > 0) focusBlock(idx - 1, 'end');
                } else if (b.type !== 'p') {
                    e.preventDefault();
                    b.type = 'p';
                    renderBlocks();
                    changed();
                    focusBlock(idx, 'start');
                } else if (idx > 0 && TEXT_TYPES.includes(current.blocks[idx - 1].type)) {
                    e.preventDefault();
                    const prev = current.blocks[idx - 1];
                    const tmp = document.createElement('div');
                    tmp.innerHTML = prev.html;
                    const offset = tmp.textContent.length;
                    prev.html = (prev.html || '') + (b.html || '');
                    current.blocks.splice(idx, 1);
                    focusedIdx = idx - 1;
                    renderBlocks();
                    changed();
                    const pe = blockList.children[idx - 1].querySelector('[contenteditable]');
                    pe.focus();
                    setCaretAt(pe, offset);
                }
            }
        } else if (b.type === 'list') {
            const li = getSelection().anchorNode && (getSelection().anchorNode.nodeType === 1 ? getSelection().anchorNode : getSelection().anchorNode.parentElement).closest('li');
            if (e.key === 'Enter' && !e.shiftKey && li && !li.textContent.trim() && li === ed.lastElementChild) {
                // Enter on an empty last item leaves the list
                e.preventDefault();
                li.remove();
                if (ed.querySelector('li')) {
                    syncFromDom(idx);
                    insertBlock(idx + 1, { type: 'p', html: '' });
                } else {
                    current.blocks[idx] = { type: 'p', html: '' };
                    renderBlocks();
                    changed();
                    focusBlock(idx, 'start');
                }
            } else if (e.key === 'Backspace' && li && li === ed.firstElementChild && caretAtStart(li) && !li.textContent.trim() && ed.children.length === 1) {
                e.preventDefault();
                current.blocks[idx] = { type: 'p', html: '' };
                renderBlocks();
                changed();
                focusBlock(idx, 'start');
            }
        }
    });

    function splitBlock(idx, ed) {
        const s = getSelection();
        if (!s.rangeCount) return;
        const r = s.getRangeAt(0);
        r.deleteContents();
        const after = document.createRange();
        after.selectNodeContents(ed);
        after.setStart(r.endContainer, r.endOffset);
        const tmp = document.createElement('div');
        tmp.appendChild(after.extractContents());
        const b = current.blocks[idx];
        b.html = sanitizeInline(ed.innerHTML).replace(/(<br>)+$/, '');
        const rest = sanitizeInline(tmp.innerHTML).replace(/^(<br>)+|(<br>)+$/g, '');
        insertBlock(idx + 1, { type: 'p', html: rest });
    }

    // Paste as plain text (keeps the website's styles clean); paste images as image blocks
    blockList.addEventListener('paste', async (e) => {
        const ed = e.target.closest('[contenteditable]');
        if (!ed) return;
        const files = [...(e.clipboardData.files || [])].filter((f) => f.type.startsWith('image/'));
        e.preventDefault();
        const idx = Number(ed.closest('.blk').dataset.idx);
        if (files.length) {
            await addImageFiles(files, idx + 1);
            return;
        }
        const text = e.clipboardData.getData('text/plain');
        if (text) document.execCommand('insertText', false, text);
    });

    blockList.addEventListener('click', (e) => {
        const act = e.target.closest('[data-act]');
        const blk = e.target.closest('.blk');
        if (!act || !blk) return;
        const idx = Number(blk.dataset.idx);
        const b = current.blocks[idx];
        switch (act.dataset.act) {
            case 'add': openBlockMenu({ mode: 'after', idx: idx }, act); break;
            case 'up': moveBlock(idx, idx - 1); break;
            case 'down': moveBlock(idx, idx + 2); break;
            case 'dup': insertBlock(idx + 1, clone(b)); break;
            case 'del': removeBlock(idx); break;
            case 'pick':
                if (e.target.closest('.blk-drop-url')) return;
                pickFiles({ kind: 'image', block: b }, false);
                break;
            case 'url': {
                const v = blk.querySelector('[data-url-input]').value.trim();
                if (!v || !safeSrc(v)) { toast('Đường dẫn ảnh không hợp lệ.', 'error'); return; }
                b.src = v;
                rerenderBlock(idx);
                changed();
                break;
            }
            case 'cover-from':
                current.image = b.src;
                renderCover();
                changed();
                toast('Đã đặt làm ảnh bìa.');
                break;
            case 'gadd': pickFiles({ kind: 'gallery', block: b }, true); break;
            case 'gremove': {
                const gi = Number(act.closest('.g-item').dataset.gi);
                b.images.splice(gi, 1);
                rerenderBlock(idx);
                changed();
                break;
            }
            case 'gpreview': {
                const box = blk.querySelector('.blk-gallery-preview');
                if (box.innerHTML.trim()) {
                    box.innerHTML = '';
                    act.innerHTML = '<i class="fa fa-play"></i>Xem trình chiếu';
                } else {
                    const pv = clone(b);
                    pv.images.forEach((im) => { im.src = displaySrc(im.src); });
                    box.innerHTML = renderBlock(pv);
                    startGalleries(box);
                    act.innerHTML = '<i class="fa fa-stop"></i>Ẩn trình chiếu';
                }
                break;
            }
        }
    });

    /* ----- Formatting toolbar ----- */
    const formatBar = $('formatBar');

    function focusedBlock() {
        return current && current.blocks[focusedIdx];
    }

    function updateFormatBar() {
        const b = focusedBlock();
        const isText = b && (TEXT_TYPES.includes(b.type) || b.type === 'list');
        formatBar.classList.toggle('disabled', !isText);
        if (isText) $('fmtBlockType').value = b.type === 'list' ? (b.ordered ? 'list-ol' : 'list-ul') : b.type;
    }

    formatBar.addEventListener('mousedown', (e) => {
        if (e.target.closest('.adm-fmt')) e.preventDefault(); // keep the text selection
    });

    formatBar.addEventListener('click', (e) => {
        const btn = e.target.closest('.adm-fmt');
        if (!btn) return;
        const cmd = btn.dataset.cmd;
        if (cmd === 'link') {
            const s = getSelection();
            if (!s.rangeCount || s.isCollapsed || !blockList.contains(s.anchorNode)) {
                toast('Bôi đen đoạn chữ cần gắn liên kết trước.');
                return;
            }
            savedRange = s.getRangeAt(0).cloneRange();
            const a = s.anchorNode.parentElement && s.anchorNode.parentElement.closest('a');
            $('linkInput').value = a ? a.getAttribute('href') : '';
            $('linkPop').classList.remove('d-none');
            $('linkInput').focus();
            return;
        }
        document.execCommand(cmd, false, null);
        updateActiveFormats();
    });

    function applyLink() {
        const url = $('linkInput').value.trim();
        $('linkPop').classList.add('d-none');
        if (!savedRange) return;
        const s = getSelection();
        s.removeAllRanges();
        s.addRange(savedRange);
        savedRange = null;
        if (url) document.execCommand('createLink', false, /^(https?:|mailto:|tel:|\/|#)|\.html/i.test(url) ? url : 'https://' + url);
        else document.execCommand('unlink');
    }
    $('linkApply').addEventListener('click', applyLink);
    $('linkInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); applyLink(); }
        if (e.key === 'Escape') { $('linkPop').classList.add('d-none'); savedRange = null; }
    });

    $('fmtBlockType').addEventListener('change', (e) => {
        const idx = focusedIdx;
        const b = focusedBlock();
        if (!b) return;
        const v = e.target.value;
        let next;
        if (v.startsWith('list-')) {
            const ordered = v === 'list-ol';
            next = b.type === 'list' ? Object.assign(b, { ordered: ordered })
                : { type: 'list', ordered: ordered, items: String(b.html || '').split(/<br>/).map((s) => s.trim()) };
        } else {
            next = b.type === 'list' ? { type: v, html: (b.items || []).filter(Boolean).join('<br>') } : Object.assign(b, { type: v });
        }
        current.blocks[idx] = next;
        renderBlocks();
        changed();
        focusBlock(idx, 'end');
    });

    function updateActiveFormats() {
        ['bold', 'italic', 'underline'].forEach((c) => {
            const btn = formatBar.querySelector('[data-cmd="' + c + '"]');
            let on = false;
            try { on = document.queryCommandState(c); } catch (err) { /* ignore */ }
            btn.classList.toggle('active', on);
        });
    }
    document.addEventListener('selectionchange', () => {
        if (current && blockList.contains(document.activeElement)) updateActiveFormats();
    });

    /* ----- Block menu (+ button, "Thêm khối", slash command) ----- */
    const menu = $('blockMenu');

    function openBlockMenu(state, anchor) {
        menuState = Object.assign({ active: 0, filter: '' }, state);
        renderMenu();
        const r = anchor.getBoundingClientRect();
        menu.classList.remove('d-none');
        const top = r.bottom + window.scrollY + 6;
        const maxTop = window.scrollY + window.innerHeight - menu.offsetHeight - 10;
        menu.style.top = Math.max(window.scrollY + 70, Math.min(top, maxTop)) + 'px';
        menu.style.left = Math.min(r.left + window.scrollX, window.innerWidth - 270) + 'px';
    }

    function menuKinds() {
        const f = plain(menuState.filter);
        return KINDS.filter((k) => !f || plain(k.label).replace(/\s/g, '').includes(f.replace(/\s/g, '')) || k.kind.includes(f));
    }

    function renderMenu() {
        const kinds = menuKinds();
        if (menuState.active >= kinds.length) menuState.active = 0;
        menu.innerHTML = kinds.length ? kinds.map((k, i) => `
            <button type="button" class="adm-menu-item${i === menuState.active ? ' active' : ''}" data-kind="${k.kind}">
                <span class="ic">${k.icon}</span><span>${k.label}<small>${k.desc}</small></span>
            </button>`).join('') : '<div class="p-3 small text-muted">Không có loại khối phù hợp</div>';
    }

    function moveMenuActive(d) {
        const n = menuKinds().length;
        if (!n) return;
        menuState.active = (menuState.active + d + n) % n;
        renderMenu();
    }

    function chooseMenuActive() {
        const k = menuKinds()[menuState.active];
        if (k) chooseKind(k.kind);
        else closeMenu();
    }

    function closeMenu() {
        menuState = null;
        menu.classList.add('d-none');
    }

    function chooseKind(kind) {
        const def = KINDS.find((k) => k.kind === kind);
        const st = menuState;
        closeMenu();
        if (!def || !current) return;
        const block = def.make();
        if (st && st.mode === 'replace') {
            current.blocks.splice(st.idx, 1);
            insertBlock(st.idx, block, { pick: true });
        } else if (st && st.mode === 'after') {
            insertBlock(st.idx + 1, block, { pick: true });
        } else {
            insertBlock(current.blocks.length, block, { pick: true });
        }
    }

    menu.addEventListener('mousedown', (e) => e.preventDefault());
    menu.addEventListener('click', (e) => {
        const item = e.target.closest('[data-kind]');
        if (item) chooseKind(item.dataset.kind);
    });
    document.addEventListener('mousedown', (e) => {
        if (menuState && !menu.contains(e.target) && !e.target.closest('[data-act="add"], #btnAddEnd')) closeMenu();
        if (!$('linkPop').classList.contains('d-none') && !e.target.closest('#linkPop, .adm-fmt')) $('linkPop').classList.add('d-none');
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeMenu();
    });
    $('btnAddEnd').addEventListener('click', (e) => {
        if (menuState) { closeMenu(); return; }
        openBlockMenu({ mode: 'end' }, e.currentTarget);
    });

    /* ----- Insert panel ----- */
    $('insertTiles').innerHTML = KINDS.map((k) => `
        <div class="adm-tile" draggable="true" data-kind="${k.kind}" title="${k.desc}">
            <span class="ic">${k.icon}</span>${k.label}
        </div>`).join('');

    $('insertTiles').addEventListener('click', (e) => {
        const t = e.target.closest('[data-kind]');
        if (!t || !current) return;
        const def = KINDS.find((k) => k.kind === t.dataset.kind);
        const at = focusedIdx >= 0 ? focusedIdx + 1 : current.blocks.length;
        insertBlock(at, def.make(), { pick: true });
    });

    $('insertTiles').addEventListener('dragstart', (e) => {
        const t = e.target.closest('[data-kind]');
        if (!t) return;
        dragState = { kind: 'new', type: t.dataset.kind };
        e.dataTransfer.effectAllowed = 'copy';
        e.dataTransfer.setData('text/plain', t.dataset.kind);
    });

    /* ============================ DRAG & DROP ============================ */
    const dropLine = $('dropLine');

    blockList.addEventListener('dragstart', (e) => {
        const gItem = e.target.closest && e.target.closest('.g-item');
        if (gItem) {
            dragState = { kind: 'gitem', bi: Number(gItem.closest('.blk').dataset.idx), gi: Number(gItem.dataset.gi) };
            gItem.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', 'gitem');
            return;
        }
        const blk = e.target.classList && e.target.classList.contains('blk') ? e.target : null;
        if (!blk) return;
        dragState = { kind: 'block', from: Number(blk.dataset.idx) };
        blk.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', 'block');
    });

    function dropIndex(y) {
        const kids = [...blockList.children];
        for (let i = 0; i < kids.length; i++) {
            const r = kids[i].getBoundingClientRect();
            if (y < r.top + r.height / 2) return i;
        }
        return kids.length;
    }

    function showDropLine(idx) {
        const kids = blockList.children;
        const lr = blockList.getBoundingClientRect();
        let y;
        if (!kids.length) y = lr.top;
        else if (idx < kids.length) y = kids[idx].getBoundingClientRect().top - 2;
        else y = kids[kids.length - 1].getBoundingClientRect().bottom + 2;
        dropLine.style.top = y + 'px';
        dropLine.style.left = lr.left + 'px';
        dropLine.style.width = lr.width + 'px';
        dropLine.classList.remove('d-none');
    }

    function isFileDrag(e) {
        return !dragState && e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    }

    function clearDragUi() {
        dropLine.classList.add('d-none');
        canvas.classList.remove('file-drag');
        document.querySelectorAll('.dragover, .drop-target, .dragging').forEach((el) => el.classList.remove('dragover', 'drop-target', 'dragging'));
    }

    canvas.addEventListener('dragover', (e) => {
        if (!current) return;
        const files = isFileDrag(e);
        if (!dragState && !files) return;
        document.querySelectorAll('.dragover, .drop-target').forEach((el) => el.classList.remove('dragover', 'drop-target'));

        if (dragState && dragState.kind === 'gitem') {
            const item = e.target.closest('.g-item');
            const blk = e.target.closest('.blk');
            if (item && blk && Number(blk.dataset.idx) === dragState.bi) {
                e.preventDefault();
                item.classList.add('drop-target');
            }
            return;
        }

        e.preventDefault();
        if (files) {
            const zone = e.target.closest('.blk-drop, .g-add, .adm-cover');
            if (zone) {
                zone.classList.add('dragover');
                dropLine.classList.add('d-none');
                e.dataTransfer.dropEffect = 'copy';
                return;
            }
            canvas.classList.add('file-drag');
        }
        e.dataTransfer.dropEffect = dragState && dragState.kind === 'block' ? 'move' : 'copy';
        showDropLine(dropIndex(e.clientY));
    });

    canvas.addEventListener('dragleave', (e) => {
        if (!canvas.contains(e.relatedTarget)) clearDragUi();
    });

    canvas.addEventListener('drop', async (e) => {
        if (!current) return;
        const files = isFileDrag(e) ? [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/')) : null;
        const st = dragState;
        const at = dropIndex(e.clientY);
        const zone = e.target.closest('.blk-drop, .g-add, .adm-cover');
        const blk = e.target.closest('.blk');
        if (!st && !files) return; // e.g. moving selected text – let the browser handle it
        e.preventDefault();
        clearDragUi();
        dragState = null;

        if (st && st.kind === 'gitem') {
            const item = e.target.closest('.g-item');
            if (!item || !blk || Number(blk.dataset.idx) !== st.bi) return;
            const imgs = current.blocks[st.bi].images;
            const to = Number(item.dataset.gi);
            const [moved] = imgs.splice(st.gi, 1);
            imgs.splice(to, 0, moved);
            rerenderBlock(st.bi);
            changed();
            return;
        }
        if (st && st.kind === 'block') { moveBlock(st.from, at); return; }
        if (st && st.kind === 'new') {
            const def = KINDS.find((k) => k.kind === st.type);
            insertBlock(at, def.make());
            return;
        }
        if (files) {
            if (!files.length) { toast('Chỉ hỗ trợ kéo thả file ảnh.', 'error'); return; }
            if (zone && zone.classList.contains('adm-cover')) return handleFiles({ kind: 'cover' }, files.slice(0, 1));
            if (zone && blk) {
                const b = current.blocks[Number(blk.dataset.idx)];
                return handleFiles({ kind: b.type === 'gallery' ? 'gallery' : 'image', block: b }, b.type === 'gallery' ? files : files.slice(0, 1));
            }
            addImageFiles(files, at);
        }
    });

    document.addEventListener('dragend', () => {
        clearDragUi();
        dragState = null;
        blockList.querySelectorAll('.blk[draggable="true"]').forEach((b) => { b.draggable = false; });
    });
    // Never let the browser open a dropped file in place of the admin page
    ['dragover', 'drop'].forEach((ev) => document.addEventListener(ev, (e) => {
        if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault();
    }));

    /* ============================== IMAGES ============================== */
    const fileInput = $('fileInput');

    function pickFiles(target, multiple) {
        pickTarget = target;
        fileInput.multiple = !!multiple;
        fileInput.value = '';
        fileInput.click();
    }

    fileInput.addEventListener('change', () => {
        const files = [...fileInput.files];
        if (files.length && pickTarget) handleFiles(pickTarget, files);
        pickTarget = null;
    });

    /** Resizes to max 1600px and converts to JPEG (phone photos are often 4–5 MB). */
    function readImage(file) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                const scale = Math.min(1, MAX_IMG / Math.max(img.naturalWidth, img.naturalHeight));
                const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
                const c = document.createElement('canvas');
                c.width = w;
                c.height = h;
                const ctx = c.getContext('2d');
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, w, h);
                ctx.drawImage(img, 0, 0, w, h);
                URL.revokeObjectURL(url);
                resolve(c.toDataURL('image/jpeg', 0.85));
            };
            img.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error('Không đọc được ảnh "' + file.name + '". Hãy dùng ảnh JPG hoặc PNG.'));
            };
            img.src = url;
        });
    }

    async function readImages(files) {
        const out = [];
        for (const f of files) {
            try { out.push(await readImage(f)); } catch (e) { toast(e.message, 'error'); }
        }
        return out;
    }

    async function handleFiles(target, files) {
        const urls = await readImages(files);
        if (!urls.length || !current) return;
        if (target.kind === 'cover') {
            current.image = urls[0];
            renderCover();
        } else {
            const idx = current.blocks.indexOf(target.block);
            if (idx < 0) return;
            if (target.kind === 'gallery') {
                target.block.images = (target.block.images || []).concat(urls.map((u) => ({ src: u, caption: '' })));
            } else {
                target.block.src = urls[0];
            }
            rerenderBlock(idx);
        }
        if (!current.image) { current.image = urls[0]; renderCover(); }
        changed();
    }

    /** Dropped/pasted files: one photo → image block, several → gallery block. */
    async function addImageFiles(files, at) {
        const urls = await readImages(files);
        if (!urls.length) return;
        const block = urls.length === 1
            ? { type: 'image', src: urls[0], caption: '' }
            : { type: 'gallery', interval: 3500, images: urls.map((u) => ({ src: u, caption: '' })) };
        insertBlock(at, block);
        if (!current.image) { current.image = urls[0]; renderCover(); changed(); }
    }

    /* ============================== PREVIEW ============================== */
    function setPreview(on) {
        previewOn = on;
        $('canvas').classList.toggle('d-none', on);
        formatBar.classList.toggle('d-none', on);
        $('previewBox').classList.toggle('d-none', !on);
        $('btnPreview').querySelector('span').textContent = on ? 'Tiếp tục sửa' : 'Xem trước';
        $('btnPreview').querySelector('i').className = on ? 'fa fa-pen' : 'fa fa-eye';
        if (on) {
            const p = clone(current);
            forEachImage(p, displaySrc);
            p.blocks = p.blocks.filter((b) => !isEmptyBlock(b));
            $('previewArticle').innerHTML = renderArticle(p);
            startGalleries($('previewArticle'));
            window.scrollTo(0, 0);
        }
    }
    $('btnPreview').addEventListener('click', () => setPreview(!previewOn));

    $('btnPublishPost').addEventListener('click', () => {
        if (!current.title.trim()) {
            toast('Bài viết cần có tiêu đề.', 'error');
            $('titleInput').focus();
            return;
        }
        if (!current.image) {
            const img = firstImage(current);
            if (!img) {
                toast('Hãy thêm ảnh bìa cho bài viết.', 'error');
                return;
            }
            current.image = img;
            renderCover();
        }
        if (current.status === 'draft') {
            if (confirm('Bài viết đang là "Bản nháp" nên sẽ không hiện trên website.\n\nBấm OK để chuyển sang "Hiển thị" rồi xuất bản, hoặc Cancel để xuất bản dưới dạng bản nháp.')) {
                current.status = 'published';
                renderMeta();
            }
        }
        autoSlug.delete(current);
        updateSlugHint();
        changed();
        publish();
    });

    /* =============================== INIT =============================== */
    document.execCommand('defaultParagraphSeparator', false, 'p');
    updateConn();

    (function init() {
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem(LS_WORK) || 'null'); } catch (e) { /* ignore */ }
        if (saved && Array.isArray(saved.posts)) {
            posts = saved.posts;
            base = saved.base || [];
            remoteSha = saved.sha || null;
            if (isDirty()) toast('Đã khôi phục các thay đổi chưa xuất bản trên máy này.');
        } else {
            posts = clone(ALL_POSTS);
            base = clone(ALL_POSTS);
        }
        posts.forEach((p) => { p.blocks = p.blocks || []; });
        renderList();
        route();
        if (LOCAL) {
            ['btnSettings', 'btnDownload'].forEach((id) => $(id).classList.add('d-none'));
        } else if (ghReady()) syncRemote(false);
    })();
})();
