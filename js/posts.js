/* =====================================================================
 * BÀI VIẾT – An Ký
 * ---------------------------------------------------------------------
 * Dữ liệu bài viết nằm trong js/posts-data.js và được quản lý
 * bằng trang quản trị (admin.html). File này chỉ chứa các hàm hiển thị.
 * ===================================================================== */

const POST_CATEGORIES = {
    'thong-bao': { label: 'Thông báo', icon: 'fa-bullhorn' },
    'su-kien': { label: 'Sự kiện', icon: 'fa-calendar-alt' },
    'cong-thuc': { label: 'Công thức', icon: 'fa-utensils' }
};

const SITE_URL = 'https://mituoianky.com.vn/';
const SHARE_DIR = 'bai-viet';
const DEFAULT_SHARE_IMAGE = 'img/banner_5.jpg';

const ALL_POSTS = Array.isArray(window.POSTS) ? window.POSTS : [];

/* ------------------------- Sanitizing ------------------------- */

const INLINE_TAGS = { B: 'strong', STRONG: 'strong', I: 'em', EM: 'em', U: 'u', A: 'a', BR: 'br' };

/** Keeps only safe inline formatting (bold, italic, underline, links, line breaks). */
function sanitizeInline(html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = html || '';
    const clean = function (node) {
        let out = '';
        node.childNodes.forEach(function (child) {
            if (child.nodeType === 3) {
                out += escapeHtml(child.textContent);
            } else if (child.nodeType === 1) {
                const tag = INLINE_TAGS[child.tagName];
                if (child.tagName === 'SCRIPT' || child.tagName === 'STYLE') return;
                if (tag === 'br') {
                    out += '<br>';
                } else if (tag === 'a') {
                    const href = child.getAttribute('href') || '';
                    if (/^(https?:|mailto:|tel:|\/|[\w-]+\.html|#)/i.test(href)) {
                        const ext = /^https?:/i.test(href) ? ' target="_blank" rel="noopener"' : '';
                        out += '<a href="' + escapeAttr(href) + '"' + ext + '>' + clean(child) + '</a>';
                    } else {
                        out += clean(child);
                    }
                } else if (tag) {
                    out += '<' + tag + '>' + clean(child) + '</' + tag + '>';
                } else {
                    // Unknown element: keep its text/children, drop the tag.
                    out += clean(child);
                    if (/^(DIV|P|LI)$/.test(child.tagName) && child.nextSibling) out += '<br>';
                }
            }
        });
        return out;
    };
    return clean(tpl.content);
}

function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(s) {
    return escapeHtml(s).replace(/"/g, '&quot;');
}

/** Only allow relative paths, http(s) and data:image URLs as image sources. */
function safeSrc(src) {
    src = String(src || '').trim();
    if (/^(https?:\/\/|data:image\/|[\w\-./ %]+$)/i.test(src) && !/^javascript:/i.test(src)) return escapeAttr(src);
    return '';
}

/* ------------------------- Helpers ------------------------- */

function getSortedPosts(includeDrafts) {
    return ALL_POSTS.filter(function (p) {
        return includeDrafts || p.status !== 'draft';
    }).sort(function (a, b) {
        return new Date(b.date) - new Date(a.date);
    });
}

function getPostById(id) {
    return getSortedPosts().find(function (p) { return p.id === id; });
}

function formatPostDate(dateStr) {
    const parts = String(dateStr || '').split('-');
    return parts.length === 3 ? parts[2] + '/' + parts[1] + '/' + parts[0] : '';
}

function postUrl(post) {
    return 'post.html?id=' + encodeURIComponent(post.id);
}

/** Address to share: a small static page with the post's own title and picture (see renderSharePage). */
function sharePath(post) {
    return SHARE_DIR + '/' + encodeURIComponent(post.id) + '.html';
}

function categoryLabel(category) {
    return POST_CATEGORIES[category] ? POST_CATEGORIES[category].label : category;
}

/** Excerpt: the admin's short description, or the start of the first paragraph. */
function postExcerpt(post) {
    if (post.excerpt) return post.excerpt;
    const p = (post.blocks || []).find(function (b) { return b.type === 'p' && b.html; });
    if (!p) return '';
    const tmp = document.createElement('div');
    tmp.innerHTML = sanitizeInline(p.html);
    const text = tmp.textContent.trim();
    return text.length > 160 ? text.slice(0, 157) + '…' : text;
}

/* ------------------------- Block rendering ------------------------- */

let galleryCounter = 0;

function renderBlock(block) {
    switch (block.type) {
        case 'h1': return '<h2 class="pb-h1">' + sanitizeInline(block.html) + '</h2>';
        case 'h2': return '<h3 class="pb-h2">' + sanitizeInline(block.html) + '</h3>';
        case 'h3': return '<h4 class="pb-h3">' + sanitizeInline(block.html) + '</h4>';
        case 'p': return '<p>' + sanitizeInline(block.html) + '</p>';
        case 'quote': return '<blockquote class="pb-quote">' + sanitizeInline(block.html) + '</blockquote>';
        case 'divider': return '<hr class="pb-divider">';
        case 'list': {
            const tag = block.ordered ? 'ol' : 'ul';
            const items = (block.items || []).filter(function (i) { return String(i).trim(); });
            return '<' + tag + '>' + items.map(function (i) { return '<li>' + sanitizeInline(i) + '</li>'; }).join('') + '</' + tag + '>';
        }
        case 'image': {
            const src = safeSrc(block.src);
            if (!src) return '';
            return '<figure class="pb-figure"><img src="' + src + '" alt="' + escapeAttr(block.caption || '') + '" loading="lazy">' +
                (block.caption ? '<figcaption>' + escapeHtml(block.caption) + '</figcaption>' : '') + '</figure>';
        }
        case 'gallery': {
            const images = (block.images || []).filter(function (img) { return safeSrc(img.src); });
            if (!images.length) return '';
            const id = 'pbGallery' + (++galleryCounter);
            const interval = Math.max(1500, Number(block.interval) || 3500);
            return `
                <div id="${id}" class="carousel slide pb-gallery" data-bs-ride="carousel" data-bs-interval="${interval}">
                    <div class="carousel-indicators">
                        ${images.map(function (_, i) {
                            return `<button type="button" data-bs-target="#${id}" data-bs-slide-to="${i}"${i === 0 ? ' class="active" aria-current="true"' : ''} aria-label="Ảnh ${i + 1}"></button>`;
                        }).join('')}
                    </div>
                    <div class="carousel-inner">
                        ${images.map(function (img, i) {
                            return `<div class="carousel-item${i === 0 ? ' active' : ''}">
                                <img src="${safeSrc(img.src)}" alt="${escapeAttr(img.caption || '')}" loading="lazy">
                                ${img.caption ? '<div class="pb-gallery-caption">' + escapeHtml(img.caption) + '</div>' : ''}
                            </div>`;
                        }).join('')}
                    </div>
                    ${images.length > 1 ? `
                    <button class="carousel-control-prev" type="button" data-bs-target="#${id}" data-bs-slide="prev"><span class="carousel-control-prev-icon"></span></button>
                    <button class="carousel-control-next" type="button" data-bs-target="#${id}" data-bs-slide="next"><span class="carousel-control-next-icon"></span></button>` : ''}
                </div>`;
        }
        default: return '';
    }
}

function renderBlocks(blocks) {
    return (blocks || []).map(renderBlock).join('\n');
}

/** Starts auto-scrolling of galleries that were inserted after page load. */
function startGalleries(root) {
    if (!window.bootstrap || !bootstrap.Carousel) return;
    (root || document).querySelectorAll('.pb-gallery').forEach(function (el) {
        if (bootstrap.Carousel.getInstance(el)) return;
        new bootstrap.Carousel(el, { interval: Number(el.dataset.bsInterval), ride: 'carousel' }).cycle();
    });
}

/* ------------------------- Copy as plain text ------------------------- */

function htmlToText(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = sanitizeInline(html).replace(/<br>/g, '\n');
    return tmp.textContent.replace(/\u00a0/g, ' ').trim();
}

/** Whole post as plain text (title, summary, content, link) – ready to paste on Facebook. */
function postToText(post) {
    const parts = [post.title, post.excerpt];
    (post.blocks || []).forEach(function (block) {
        if (block.type === 'list') {
            parts.push((block.items || []).map(htmlToText).filter(Boolean).map(function (item, i) {
                return (block.ordered ? (i + 1) + '. ' : '• ') + item;
            }).join('\n'));
        } else if (block.html) {
            parts.push(htmlToText(block.html));
        }
    });
    parts.push('Xem thêm: ' + SITE_URL + sharePath(post));
    return parts.map(function (t) { return String(t || '').trim(); }).filter(Boolean).join('\n\n');
}

/** Copies text; falls back to execCommand where the Clipboard API is unavailable or blocked. */
async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch (e) {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.cssText = 'position:fixed;top:0;opacity:0';
        document.body.appendChild(area);
        area.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (err) { /* ignore */ }
        area.remove();
        return ok;
    }
}

/* ------------------------- Share pages ------------------------- */

/**
 * Static page for Facebook, Zalo… – they do not run JavaScript, so the title and
 * picture must be in the HTML. Visitors are sent straight on to post.html.
 * Written to bai-viet/<id>.html by the admin page when publishing.
 */
function renderSharePage(post) {
    const title = escapeAttr(String(post.title || '').trim());
    const desc = escapeAttr(postExcerpt(post).trim());
    const url = escapeAttr(SITE_URL + sharePath(post));
    const image = escapeAttr(new URL(post.image || DEFAULT_SHARE_IMAGE, SITE_URL).href);
    const target = '../' + postUrl(post);
    return `<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <title>${title} | Mì tươi An Ký</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="${desc}">
    <meta property="og:type" content="article">
    <meta property="og:site_name" content="Mì tươi An Ký">
    <meta property="og:locale" content="vi_VN">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${desc}">
    <meta property="og:image" content="${image}">
    <meta name="twitter:card" content="summary_large_image">
    <script>location.replace('${target.replace(/'/g, '%27')}');</script>
</head>
<body>
    <a href="${escapeAttr(target)}">${title}</a>
</body>
</html>
`;
}

/* ------------------------- List / sidebar ------------------------- */

function renderPostCard(post, colClass) {
    return `
        <div class="${typeof colClass === 'string' ? colClass : 'col-md-6'} post-col" data-category="${escapeAttr(post.category)}">
            <a href="${postUrl(post)}" class="post-card">
                <div class="post-card-img">
                    <img src="${safeSrc(post.image)}" alt="${escapeAttr(post.title)}" loading="lazy">
                    <span class="post-tag post-tag-${escapeAttr(post.category)}">${escapeHtml(categoryLabel(post.category))}</span>
                </div>
                <div class="post-card-body">
                    <div class="post-date"><i class="far fa-calendar-alt me-2"></i>${formatPostDate(post.date)}</div>
                    <h4 class="post-card-title">${escapeHtml(post.title)}</h4>
                    <p class="post-card-excerpt">${escapeHtml(postExcerpt(post))}</p>
                    <span class="post-readmore">Đọc tiếp <i class="fa fa-arrow-right ms-1"></i></span>
                </div>
            </a>
        </div>`;
}

function renderFeatured(containerId, excludeId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const featured = getSortedPosts().filter(function (p) {
        return p.featured && p.id !== excludeId;
    });
    container.innerHTML = featured.map(function (post) {
        return `
            <a href="${postUrl(post)}" class="featured-item">
                <img src="${safeSrc(post.image)}" alt="${escapeAttr(post.title)}" loading="lazy">
                <div>
                    <span class="post-tag-sm post-tag-${escapeAttr(post.category)}">${escapeHtml(categoryLabel(post.category))}</span>
                    <h6 class="featured-title">${escapeHtml(post.title)}</h6>
                    <small class="text-muted"><i class="far fa-calendar-alt me-1"></i>${formatPostDate(post.date)}</small>
                </div>
            </a>`;
    }).join('') || '<p class="text-muted mb-0">Chưa có bài viết nổi bật.</p>';
}

/** Home page: the newest featured posts as cards; hides the section if there are none. */
function renderFeaturedCards(containerId, limit) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const featured = getSortedPosts().filter(function (p) { return p.featured; }).slice(0, limit);
    container.innerHTML = featured.map(function (p) { return renderPostCard(p, 'col-lg-4 col-md-6'); }).join('');
    if (!featured.length) document.getElementById(containerId + 'Section').classList.add('d-none');
}

function renderCategoryLinks(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const posts = getSortedPosts();
    container.innerHTML = Object.keys(POST_CATEGORIES).map(function (key) {
        const count = posts.filter(function (p) { return p.category === key; }).length;
        return `
            <a href="posts.html?topic=${key}" class="category-link">
                <span><i class="fa ${POST_CATEGORIES[key].icon} text-primary me-2"></i>${POST_CATEGORIES[key].label}</span>
                <span class="category-count">${count}</span>
            </a>`;
    }).join('');
}

/** Full article markup – used by post.html and by the admin preview. */
function renderArticle(post) {
    return `
        <a href="posts.html?topic=${escapeAttr(post.category)}" class="post-tag post-tag-static post-tag-${escapeAttr(post.category)}">${escapeHtml(categoryLabel(post.category))}</a>
        <h1 class="post-article-title">${escapeHtml(post.title)}</h1>
        <div class="post-meta">
            <span><i class="far fa-calendar-alt text-primary me-2"></i>${formatPostDate(post.date)}</span>
            <span><i class="far fa-user text-primary me-2"></i>An Ký</span>
        </div>
        ${post.image ? `<img class="post-article-img" src="${safeSrc(post.image)}" alt="${escapeAttr(post.title)}">` : ''}
        ${post.excerpt ? `<p class="post-lead">${escapeHtml(post.excerpt)}</p>` : ''}
        <div class="post-content">${renderBlocks(post.blocks)}</div>`;
}
