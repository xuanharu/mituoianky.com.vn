/* =====================================================================
 * BÀI VIẾT – An Ký
 * ---------------------------------------------------------------------
 * HƯỚNG DẪN THÊM BÀI VIẾT MỚI (dành cho quản trị viên):
 *   1. Copy một khối { ... } trong mảng POSTS bên dưới.
 *   2. Đổi các trường:
 *        id        : mã bài viết, viết thường, không dấu, nối bằng "-" (duy nhất)
 *        title     : tiêu đề
 *        category  : "thong-bao" | "su-kien" | "cong-thuc"
 *        date      : ngày đăng, định dạng "YYYY-MM-DD"
 *        image     : đường dẫn ảnh (ví dụ "img/noodle_4.png")
 *        excerpt   : mô tả ngắn hiển thị trên thẻ bài viết
 *        featured  : true nếu muốn hiển thị ở cột "Nổi bật"
 *        content   : nội dung bài viết (HTML: <p>, <h3>, <ul>, <ol>, <img>...)
 *   3. Lưu file. Bài viết tự sắp xếp từ mới nhất đến cũ nhất.
 * ===================================================================== */

const POST_CATEGORIES = {
    'thong-bao': { label: 'Thông báo', icon: 'fa-bullhorn' },
    'su-kien': { label: 'Sự kiện', icon: 'fa-calendar-alt' },
    'cong-thuc': { label: 'Công thức', icon: 'fa-utensils' }
};

const POSTS = [
    {
        id: 'uu-dai-thang-12-mi-vat',
        title: 'Ưu đãi tháng 12: Đặt 50 vắt mì tặng thêm 5 vắt',
        category: 'thong-bao',
        date: '2026-12-02',
        image: 'img/product_noodle_0.jpg',
        excerpt: 'Từ 01/12 đến 31/12, khách sỉ đặt từ 50 vắt mì sợi nhỏ hoặc sợi lớn sẽ được tặng thêm 5 vắt cùng loại.',
        featured: true,
        content: `
            <p>Để tri ân quý khách hàng, chủ quán và đại lý đã đồng hành cùng An Ký trong năm qua, chúng tôi triển khai chương trình ưu đãi đặc biệt trong suốt tháng 12.</p>
            <h3>Nội dung ưu đãi</h3>
            <ul>
                <li>Đặt từ <strong>50 vắt</strong> mì vắt sợi nhỏ hoặc sợi lớn: tặng thêm <strong>5 vắt</strong> cùng loại.</li>
                <li>Đặt từ <strong>100 vắt</strong>: tặng thêm <strong>12 vắt</strong> và miễn phí giao hàng nội thành TP.HCM.</li>
                <li>Áp dụng cho cả đơn đặt qua Zalo và điện thoại.</li>
            </ul>
            <h3>Giá tham khảo</h3>
            <p>Mì vắt sợi nhỏ và sợi lớn: <strong>25 – 35.000đ / 10 vắt</strong> tùy số lượng. Sợi mì dai mềm, giòn nhẹ, thơm mùi trứng, không chất bảo quản.</p>
            <h3>Thời gian áp dụng</h3>
            <p>Từ ngày 01/12/2026 đến hết ngày 31/12/2026, hoặc đến khi hết số lượng ưu đãi trong ngày.</p>
            <p>Liên hệ ngay <strong>0399 288 577</strong> để giữ suất giao sớm nhất!</p>
        `
    },
    {
        id: 'cach-lam-sui-cao-nuoc-tom-thit',
        title: 'Cách làm sủi cảo nước tôm thịt chuẩn vị tại nhà',
        category: 'cong-thuc',
        date: '2026-11-28',
        image: 'img/dumpling_5.png',
        excerpt: 'Chỉ với lá sủi cảo An Ký, tôm tươi và thịt heo xay, bạn đã có ngay tô sủi cảo nước nóng hổi cho cả nhà.',
        featured: true,
        content: `
            <p>Sủi cảo nước là món ăn quen thuộc, dễ làm mà lại rất được lòng cả người lớn lẫn trẻ nhỏ. Bí quyết nằm ở lớp vỏ mỏng mịn, dai dẻo – đúng như lá sủi cảo An Ký.</p>
            <h3>Nguyên liệu (khoảng 30 viên)</h3>
            <ul>
                <li>300g lá sủi cảo An Ký (cỡ 8cm)</li>
                <li>200g tôm tươi, bóc vỏ, băm nhỏ</li>
                <li>200g thịt heo xay (nạc dăm)</li>
                <li>3 cây nấm mèo, 1 củ hành tím, hành lá</li>
                <li>Gia vị: nước mắm, tiêu, dầu mè, hạt nêm</li>
                <li>1 lít nước dùng xương, cải ngọt</li>
            </ul>
            <h3>Cách làm</h3>
            <ol>
                <li>Trộn đều tôm, thịt, nấm mèo, hành tím băm với 1 muỗng nước mắm, ½ muỗng tiêu, 1 muỗng dầu mè. Ướp 15 phút.</li>
                <li>Đặt 1 muỗng nhân vào giữa lá, chấm chút nước quanh mép rồi gấp đôi, ép chặt và xếp nếp.</li>
                <li>Đun sôi nước dùng, nêm vừa ăn. Thả sủi cảo vào, nấu đến khi viên nổi lên thêm 2 phút.</li>
                <li>Cho cải ngọt vào chần sơ, múc ra tô, rắc hành lá, tiêu và hành phi.</li>
            </ol>
            <p><strong>Mẹo nhỏ:</strong> Lá sủi cảo An Ký có 3 kích cỡ 7, 8 và 10cm. Cỡ 8cm là vừa nhất cho sủi cảo nước, cỡ 10cm phù hợp làm há cảo chiên.</p>
        `
    },
    {
        id: 'ra-mat-la-sui-cao-3-kich-co',
        title: 'Ra mắt lá sủi cảo 3 kích cỡ 7 – 8 – 10cm',
        category: 'su-kien',
        date: '2026-11-20',
        image: 'img/banner_5.jpg',
        excerpt: 'An Ký chính thức cung cấp lá sủi cảo với 3 kích cỡ, đáp ứng mọi nhu cầu từ quán mì, nhà hàng dimsum đến gia đình.',
        featured: true,
        content: `
            <p>Sau thời gian lắng nghe góp ý từ các chủ quán, An Ký chính thức ra mắt dòng lá sủi cảo với <strong>3 kích cỡ cạnh 7cm, 8cm và 10cm</strong>.</p>
            <h3>Chọn kích cỡ phù hợp</h3>
            <ul>
                <li><strong>7cm:</strong> hoành thánh nhỏ, ăn kèm mì vắt.</li>
                <li><strong>8cm:</strong> sủi cảo nước, sủi cảo hấp.</li>
                <li><strong>10cm:</strong> há cảo chiên, xíu mại, các món dimsum lớn.</li>
            </ul>
            <p>Lá bánh được cán mỏng đều, mềm mịn nhưng kết cấu chắc chắn, không bị rách khi gói và giữ được độ dai sau khi nấu.</p>
            <p>Giá bán: <strong>40 – 50.000đ / kg</strong>, nhận đơn sỉ và lẻ. Liên hệ để nhận mẫu thử cho quán của bạn.</p>
        `
    },
    {
        id: 'mi-xao-gion-thap-cam',
        title: 'Mì xào giòn thập cẩm từ mì vắt sợi nhỏ',
        category: 'cong-thuc',
        date: '2026-11-12',
        image: 'img/noodle_4.png',
        excerpt: 'Sợi mì nhỏ chiên vàng giòn rụm, rưới sốt hải sản và rau củ sánh mịn – món ngon đãi khách cực kỳ đơn giản.',
        featured: false,
        content: `
            <p>Mì vắt sợi nhỏ An Ký có độ dai giòn tự nhiên và thơm mùi trứng, khi chiên lên sẽ vàng đều và giòn lâu hơn.</p>
            <h3>Nguyên liệu (2 phần)</h3>
            <ul>
                <li>4 vắt mì sợi nhỏ An Ký</li>
                <li>150g tôm, 100g mực, 100g thịt heo thái mỏng</li>
                <li>Cải thìa, cà rốt, súp lơ, nấm</li>
                <li>Dầu hào, nước tương, bột năng</li>
            </ul>
            <h3>Cách làm</h3>
            <ol>
                <li>Trụng mì qua nước sôi 100°C khoảng 48 giây, xả nước lạnh và để thật ráo.</li>
                <li>Dàn mì thành bánh tròn, chiên ngập dầu đến khi vàng giòn hai mặt.</li>
                <li>Xào tôm, mực, thịt với tỏi, thêm rau củ, nêm dầu hào và nước tương.</li>
                <li>Hòa bột năng với nước, cho vào chảo để sốt sánh lại, rưới lên mì giòn.</li>
            </ol>
        `
    },
    {
        id: 'mot-ngay-tai-xuong-mi-an-ky',
        title: 'Một ngày tại xưởng mì An Ký',
        category: 'su-kien',
        date: '2026-11-07',
        image: 'img/banner_4.jpg',
        excerpt: 'Ghé thăm xưởng sản xuất để thấy mỗi vắt mì được làm mới mỗi ngày, chia vắt thủ công và đóng gói cẩn thận ra sao.',
        featured: false,
        content: `
            <p>Mỗi sáng sớm, xưởng mì An Ký tại Bình Phú đã bắt đầu hoạt động để kịp giao những mẻ mì tươi nhất đến các quán ăn trong ngày.</p>
            <h3>Quy trình làm mì</h3>
            <ol>
                <li><strong>Chọn nguyên liệu:</strong> bột mì thượng hạng, trứng tươi, nước sạch – không chất bảo quản, không hàn the.</li>
                <li><strong>Nhào và cán bột:</strong> bột được nhào kỹ, cán nhiều lần để sợi mì đạt độ dai giòn.</li>
                <li><strong>Cắt sợi và chia vắt:</strong> đội ngũ thợ lành nghề chia từng vắt đều tay.</li>
                <li><strong>Đóng gói:</strong> mì được đóng túi có ghi rõ ngày sản xuất và hướng dẫn bảo quản.</li>
            </ol>
            <p>Đó là lý do mì An Ký luôn giữ được hương thơm trứng tự nhiên và độ dai đặc trưng mà khách hàng tin dùng.</p>
        `
    },
    {
        id: 'phan-biet-mi-soi-nho-va-soi-lon',
        title: 'Mì sợi nhỏ hay sợi lớn? Chọn đúng loại cho từng món',
        category: 'cong-thuc',
        date: '2026-10-30',
        image: 'img/noodle_3.png',
        excerpt: 'Mỗi loại sợi mì hợp với một kiểu món ăn khác nhau. Cùng An Ký tìm hiểu để tô mì của bạn ngon trọn vị.',
        featured: false,
        content: `
            <p>An Ký hiện cung cấp hai loại mì vắt chính, cùng mức giá <strong>25 – 35.000đ / 10 vắt</strong>.</p>
            <h3>Mì vắt sợi nhỏ</h3>
            <p>Sợi mảnh, dai mềm, giòn nhẹ. Phù hợp cho <strong>mì hoành thánh, mì xá xíu, mì xào giòn</strong> và các món mì nước kiểu Hoa.</p>
            <h3>Mì vắt sợi lớn</h3>
            <p>Sợi bản to, mềm, vàng và thơm mùi trứng. Phù hợp cho <strong>mì xào mềm, mì trộn, mì bò kho</strong> và các món cần sợi “ăn” sốt.</p>
            <h3>Cách dùng và bảo quản</h3>
            <ul>
                <li>Luộc trong nước sôi 100°C khoảng 48 giây.</li>
                <li>Bảo quản bên ngoài 2 ngày kể từ ngày sản xuất, ngăn mát 4 ngày, lâu hơn thì cấp đông.</li>
            </ul>
        `
    },
    {
        id: 'xiu-mai-hap-la-hoanh-thanh',
        title: 'Xíu mại hấp kiểu dimsum với lá hoành thánh',
        category: 'cong-thuc',
        date: '2026-10-22',
        image: 'img/dumpling_6.png',
        excerpt: 'Món dimsum quen thuộc của nhà hàng Hoa nay có thể làm tại nhà với lá hoành thánh An Ký cỡ 10cm.',
        featured: false,
        content: `
            <p>Xíu mại hấp có lớp vỏ vàng óng ôm lấy phần nhân tôm thịt mọng nước – món dimsum mà ai cũng mê.</p>
            <h3>Nguyên liệu (20 viên)</h3>
            <ul>
                <li>20 lá hoành thánh An Ký cỡ 10cm</li>
                <li>250g thịt heo xay, 150g tôm băm</li>
                <li>Nấm đông cô, củ năng, cà rốt bào sợi</li>
                <li>Dầu hào, dầu mè, tiêu, đường</li>
            </ul>
            <h3>Cách làm</h3>
            <ol>
                <li>Trộn đều thịt, tôm, nấm, củ năng với gia vị, quết đến khi nhân dẻo.</li>
                <li>Đặt nhân lên giữa lá, vun mép lá lên quanh nhân, để hở phần trên, ấn nhẹ cho chặt.</li>
                <li>Rắc cà rốt bào lên mặt, hấp lửa lớn 10–12 phút.</li>
            </ol>
            <p>Dùng nóng với tương ớt hoặc xì dầu.</p>
        `
    },
    {
        id: 'bang-gia-si-cho-nha-hang',
        title: 'Bảng giá sỉ cho nhà hàng, quán ăn và đại lý',
        category: 'thong-bao',
        date: '2026-10-15',
        image: 'img/product_dumpling_4.jpg',
        excerpt: 'Cập nhật bảng giá sỉ mì vắt và lá sủi cảo dành cho khách hàng kinh doanh, kèm chính sách giao hàng.',
        featured: false,
        content: `
            <p>An Ký xin gửi đến quý khách hàng kinh doanh bảng giá tham khảo mới nhất:</p>
            <ul>
                <li><strong>Mì vắt sợi nhỏ:</strong> 25 – 35.000đ / 10 vắt</li>
                <li><strong>Mì vắt sợi lớn:</strong> 25 – 35.000đ / 10 vắt</li>
                <li><strong>Lá sủi cảo / hoành thánh:</strong> 40 – 50.000đ / kg</li>
            </ul>
            <p>Giá có thể thay đổi theo số lượng đặt hàng. Nhận sỉ các tỉnh thành lân cận TP.HCM, giao hàng chuyên nghiệp, đóng gói đảm bảo.</p>
            <p>Đặt hàng nhanh qua Zalo hoặc gọi <strong>0399 288 577</strong>.</p>
        `
    }
];

/* ------------------------- Helper functions ------------------------- */

function getSortedPosts() {
    return POSTS.slice().sort(function (a, b) {
        return new Date(b.date) - new Date(a.date);
    });
}

function getPostById(id) {
    return POSTS.find(function (p) { return p.id === id; });
}

function formatPostDate(dateStr) {
    const parts = dateStr.split('-');
    return parts[2] + '/' + parts[1] + '/' + parts[0];
}

function postUrl(post) {
    return 'post.html?id=' + encodeURIComponent(post.id);
}

function categoryLabel(category) {
    return POST_CATEGORIES[category] ? POST_CATEGORIES[category].label : category;
}

function renderPostCard(post) {
    return `
        <div class="col-md-6 post-col" data-category="${post.category}">
            <a href="${postUrl(post)}" class="post-card">
                <div class="post-card-img">
                    <img src="${post.image}" alt="${post.title}" loading="lazy">
                    <span class="post-tag post-tag-${post.category}">${categoryLabel(post.category)}</span>
                </div>
                <div class="post-card-body">
                    <div class="post-date"><i class="far fa-calendar-alt me-2"></i>${formatPostDate(post.date)}</div>
                    <h4 class="post-card-title">${post.title}</h4>
                    <p class="post-card-excerpt">${post.excerpt}</p>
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
                <img src="${post.image}" alt="${post.title}" loading="lazy">
                <div>
                    <span class="post-tag-sm post-tag-${post.category}">${categoryLabel(post.category)}</span>
                    <h6 class="featured-title">${post.title}</h6>
                    <small class="text-muted"><i class="far fa-calendar-alt me-1"></i>${formatPostDate(post.date)}</small>
                </div>
            </a>`;
    }).join('') || '<p class="text-muted mb-0">Chưa có bài viết nổi bật.</p>';
}

function renderCategoryLinks(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = Object.keys(POST_CATEGORIES).map(function (key) {
        const count = POSTS.filter(function (p) { return p.category === key; }).length;
        return `
            <a href="posts.html?topic=${key}" class="category-link">
                <span><i class="fa ${POST_CATEGORIES[key].icon} text-primary me-2"></i>${POST_CATEGORIES[key].label}</span>
                <span class="category-count">${count}</span>
            </a>`;
    }).join('');
}
