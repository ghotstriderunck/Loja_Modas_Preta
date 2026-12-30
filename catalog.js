const catalogGrid = document.getElementById('catalogGrid');
const catalogSearch = document.getElementById('catalogSearch');
const catalogFeedback = document.getElementById('catalogFeedback');
const productLinkFeedback = document.getElementById('productLinkFeedback');
const productDialog = document.getElementById('productDialog');
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

let products = [];

function showCatalogMessage(message, type) {
    catalogFeedback.textContent = message;
    catalogFeedback.className = `feedback${type ? ` feedback-${type}` : ''}`;
}

function safeImageUrl(value) {
    try {
        const url = new URL(value);
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
    } catch {
        return '';
    }
}

function productKey(product) {
    return JSON.stringify([
        product.name, product.category, product.description, product.image_url
    ].map(value => String(value || '').toLocaleLowerCase('pt-BR')));
}

function createProductImage(product, value = product.image_url) {
    const placeholder = document.createElement('div');
    placeholder.className = 'product-image product-image-placeholder';
    placeholder.textContent = 'Foto indisponível';
    const imageUrl = safeImageUrl(value || '');
    if (!imageUrl) return placeholder;

    const image = document.createElement('img');
    image.className = 'product-image';
    image.src = imageUrl;
    image.alt = product.name;
    image.loading = 'lazy';
    image.addEventListener('error', () => image.replaceWith(placeholder), { once: true });
    return image;
}

function productPrice(variants) {
    const prices = [...new Set(variants.map(variant => Number(variant.price)))];
    return prices.length === 1
        ? money.format(prices[0])
        : `A partir de ${money.format(Math.min(...prices))}`;
}

function fillSizes(list, variants) {
    list.textContent = '';
    variants.forEach(variant => {
        const size = document.createElement('li');
        size.textContent = `${variant.size}${variant.color ? ` · ${variant.color}` : ''} — ${variant.stock} un. · ${money.format(Number(variant.price))}`;
        list.appendChild(size);
    });
}

function productVariants(product) {
    return products.filter(candidate => productKey(candidate) === productKey(product));
}

function productImages(product) {
    const variants = productVariants(product).slice().sort((a, b) => a.id.localeCompare(b.id));
    const first = safeImageUrl(product.image_url || '');
    const second = variants.map(variant => safeImageUrl(variant.image_url_2 || ''))
        .find(url => url && url !== first);
    return [first, second].filter(Boolean);
}

function productLink(product) {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    const ids = productVariants(product).map(variant => variant.id).sort();
    ids.forEach(id => url.searchParams.append('peca', id));
    return url.href;
}

function setOrderLink(link, product) {
    const message = `Olá! Tenho interesse na peça ${product.name}\n${productLink(product)}`;
    link.href = `https://wa.me/5521987596525?text=${encodeURIComponent(message)}`;
    link.setAttribute('aria-label', `Pedir ${product.name} pelo WhatsApp`);
}

function openProductDialog(product, imageUrl = product.image_url) {
    const variants = productVariants(product);
    document.getElementById('productDialogImage').replaceChildren(createProductImage(product, imageUrl));
    document.getElementById('productDialogCategory').textContent = product.category || 'Modas Preta';
    document.getElementById('productDialogName').textContent = product.name;
    document.getElementById('productDialogDescription').textContent = product.description || '';
    document.getElementById('productDialogPrice').textContent = productPrice(variants);
    fillSizes(document.getElementById('productDialogSizes'), variants);
    setOrderLink(document.getElementById('productDialogOrder'), product);
    productDialog.showModal();
}

function openLinkedProduct() {
    const ids = new URL(window.location.href).searchParams.getAll('peca');
    if (!ids.length) return;

    const uuidPattern = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
    let message = '';
    if (ids.some(id => !uuidPattern.test(id))) {
        message = 'O link da peça é inválido. Consulte as peças do catálogo.';
    } else {
        const linkedIds = new Set(ids.map(id => id.toLowerCase()));
        const matches = products.filter(product => linkedIds.has(product.id.toLowerCase()));
        if (!matches.length) {
            message = 'As variações deste link não estão disponíveis ou foram removidas. Consulte as peças do catálogo.';
        } else if (new Set(matches.map(productKey)).size > 1) {
            message = 'As variações deste link não pertencem mais à mesma peça. Consulte as peças do catálogo.';
        } else {
            openProductDialog(matches[0]);
            return;
        }
    }

    productLinkFeedback.textContent = message;
    productLinkFeedback.hidden = false;
}

function renderCatalog() {
    catalogGrid.textContent = '';
    const query = catalogSearch.value.trim().toLocaleLowerCase('pt-BR');
    const visibleProducts = products.filter(product =>
        [product.name, product.category, product.description, product.size, product.color]
            .join(' ')
            .toLocaleLowerCase('pt-BR')
            .includes(query)
    );

    if (visibleProducts.length === 0) {
        showCatalogMessage(products.length
            ? 'Nenhuma peça encontrada para essa busca.'
            : 'Ainda não há peças disponíveis. Volte em breve!', '');
        return;
    }

    showCatalogMessage('', '');
    const groups = new Map();
    visibleProducts.forEach(product => {
        const key = productKey(product);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(product);
    });

    groups.forEach(variants => {
        const product = variants[0];
        const card = document.createElement('article');
        card.className = 'product-card';
        const images = productImages(product);
        let imageIndex = 0;
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'product-open';
        open.setAttribute('aria-label', `Ver detalhes de ${product.name}`);
        open.setAttribute('aria-haspopup', 'dialog');
        open.addEventListener('click', () => openProductDialog(product, images[imageIndex]));
        card.appendChild(open);
        const gallery = document.createElement('div');
        gallery.className = 'product-gallery';
        const imageContainer = document.createElement('div');
        imageContainer.appendChild(createProductImage(product, images[0]));
        gallery.appendChild(imageContainer);
        if (images.length > 1) {
            const status = document.createElement('span');
            status.className = 'visually-hidden';
            status.setAttribute('aria-live', 'polite');
            const showImage = index => {
                imageIndex = (index + images.length) % images.length;
                imageContainer.replaceChildren(createProductImage(product, images[imageIndex]));
                status.textContent = `Foto ${imageIndex + 1} de ${images.length} de ${product.name}`;
            };
            const createArrow = (label, direction, className) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = `product-gallery-arrow ${className}`;
                button.setAttribute('aria-label', `${label} de ${product.name}`);
                button.textContent = direction < 0 ? '‹' : '›';
                button.addEventListener('click', () => showImage(imageIndex + direction));
                return button;
            };
            gallery.append(
                createArrow('Foto anterior', -1, 'product-gallery-previous'),
                createArrow('Próxima foto', 1, 'product-gallery-next'),
                status
            );
        }
        card.appendChild(gallery);

        const details = document.createElement('div');
        details.className = 'product-details';
        const category = document.createElement('p');
        category.className = 'eyebrow';
        category.textContent = product.category || 'Modas Preta';
        const name = document.createElement('h3');
        name.textContent = product.name;
        const hint = document.createElement('p');
        hint.className = 'product-open-hint';
        hint.textContent = 'Ver detalhes';
        const order = document.createElement('a');
        order.className = 'button button-primary product-order';
        order.textContent = 'Pedir pelo WhatsApp';
        setOrderLink(order, product);
        order.target = '_blank';
        order.rel = 'noopener noreferrer';
        details.append(category, name, hint, order);
        card.appendChild(details);
        catalogGrid.appendChild(card);
    });
}

async function loadCatalog() {
    if (!window.SUPABASE_URL || window.SUPABASE_URL.includes('YOUR_PROJECT_ID') ||
        !window.SUPABASE_ANON_KEY || window.SUPABASE_ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY')) {
        showCatalogMessage('O catálogo ainda não foi configurado. Consulte o arquivo README.md.', 'error');
        return;
    }

    const client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
    const { data, error } = await client
        .from('products')
        .select('id, name, category, description, size, color, stock, price, image_url, image_url_2')
        .gt('stock', 0)
        .order('created_at', { ascending: false });

    if (error) {
        showCatalogMessage('Não foi possível carregar o catálogo. Tente novamente mais tarde.', 'error');
        console.error('Falha ao carregar o catálogo:', error.message);
        return;
    }

    products = data;
    renderCatalog();
    openLinkedProduct();
}

catalogSearch.addEventListener('input', renderCatalog);
document.getElementById('productDialogClose').addEventListener('click', () => productDialog.close());
loadCatalog().catch(error => {
    showCatalogMessage('Não foi possível carregar o catálogo. Tente novamente mais tarde.', 'error');
    console.error('Falha ao inicializar o catálogo:', error);
});
