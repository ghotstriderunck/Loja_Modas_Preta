const catalogGrid = document.getElementById('catalogGrid');
const catalogSearch = document.getElementById('catalogSearch');
const catalogFeedback = document.getElementById('catalogFeedback');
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
        const key = JSON.stringify([
            product.name, product.category, product.description, product.image_url
        ].map(value => String(value || '').toLocaleLowerCase('pt-BR')));
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(product);
    });

    groups.forEach(variants => {
        const product = variants[0];
        const card = document.createElement('article');
        card.className = 'product-card';

        const imageUrl = safeImageUrl(product.image_url || '');
        if (imageUrl) {
            const image = document.createElement('img');
            image.className = 'product-image';
            image.src = imageUrl;
            image.alt = product.name;
            image.loading = 'lazy';
            image.addEventListener('error', () => image.remove(), { once: true });
            card.appendChild(image);
        } else {
            const placeholder = document.createElement('div');
            placeholder.className = 'product-image product-image-placeholder';
            placeholder.textContent = 'Foto indisponível';
            card.appendChild(placeholder);
        }

        const details = document.createElement('div');
        details.className = 'product-details';
        const category = document.createElement('p');
        category.className = 'eyebrow';
        category.textContent = product.category || 'Modas Preta';
        const name = document.createElement('h3');
        name.textContent = product.name;
        const description = document.createElement('p');
        description.className = 'product-description';
        description.textContent = product.description || '';
        const prices = [...new Set(variants.map(variant => Number(variant.price)))];
        const price = document.createElement('strong');
        price.className = 'product-price';
        price.textContent = prices.length === 1
            ? money.format(prices[0])
            : `A partir de ${money.format(Math.min(...prices))}`;
        const sizesHeading = document.createElement('p');
        sizesHeading.className = 'product-variant';
        sizesHeading.textContent = 'Tamanhos disponíveis';
        const sizes = document.createElement('ul');
        sizes.className = 'size-list';
        variants.forEach(variant => {
            const size = document.createElement('li');
            size.textContent = `${variant.size}${variant.color ? ` · ${variant.color}` : ''} — ${variant.stock} un. · ${money.format(Number(variant.price))}`;
            sizes.appendChild(size);
        });
        const order = document.createElement('a');
        order.className = 'button button-primary product-order';
        order.textContent = 'Pedir pelo WhatsApp';
        order.setAttribute('aria-label', `Pedir ${product.name} pelo WhatsApp`);
        const options = variants.map(variant =>
            `- Tamanho: ${variant.size}${variant.color ? `, cor: ${variant.color}` : ''}`
        ).join('\n');
        const message = `Olá! Tenho interesse em pedir ${product.name}.\n\nOpções disponíveis:\n${options}`;
        order.href = `https://wa.me/5521987596525?text=${encodeURIComponent(message)}`;
        order.target = '_blank';
        order.rel = 'noopener noreferrer';
        details.append(category, name, description, price, sizesHeading, sizes, order);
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
        .select('id, name, category, description, size, color, stock, price, image_url')
        .gt('stock', 0)
        .order('created_at', { ascending: false });

    if (error) {
        showCatalogMessage('Não foi possível carregar o catálogo. Tente novamente mais tarde.', 'error');
        console.error('Falha ao carregar o catálogo:', error.message);
        return;
    }

    products = data;
    renderCatalog();
}

catalogSearch.addEventListener('input', renderCatalog);
loadCatalog().catch(error => {
    showCatalogMessage('Não foi possível carregar o catálogo. Tente novamente mais tarde.', 'error');
    console.error('Falha ao inicializar o catálogo:', error);
});
