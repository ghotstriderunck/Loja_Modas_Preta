const LOW_STOCK_THRESHOLD = 2;
const supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);

let products = [];
let sales = [];

const productForm = document.getElementById('productForm');
const saleForm = document.getElementById('saleForm');
const inventorySearch = document.getElementById('inventorySearch');
const inventoryBody = document.getElementById('inventoryBody');
const salesBody = document.getElementById('salesBody');
const saleProduct = document.getElementById('saleProduct');
const saleButton = document.getElementById('saleButton');
const loginPanel = document.getElementById('loginPanel');
const passwordRecoveryPanel = document.getElementById('passwordRecoveryPanel');
const adminApp = document.getElementById('adminApp');
const loginForm = document.getElementById('loginForm');
const loginButton = document.getElementById('loginButton');
const forgotPasswordButton = document.getElementById('forgotPasswordButton');
const passwordRecoveryForm = document.getElementById('passwordRecoveryForm');
const savePasswordButton = document.getElementById('savePasswordButton');
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function normalize(value) {
    return String(value || '').trim().toLocaleLowerCase('pt-BR');
}

function addCell(row, value) {
    const cell = document.createElement('td');
    cell.textContent = value;
    row.appendChild(cell);
    return cell;
}

function showFeedback(elementId, message, type) {
    const feedback = document.getElementById(elementId);
    feedback.textContent = message;
    feedback.className = `feedback${type ? ` feedback-${type}` : ''}`;
}

function setAuthenticated(user) {
    loginPanel.hidden = Boolean(user);
    adminApp.hidden = !user;
    document.getElementById('adminIdentity').textContent = user ? `Conectado como ${user.email}` : '';
    if (!user) {
        products = [];
        sales = [];
        inventoryBody.textContent = '';
        salesBody.textContent = '';
    }
}

function renderSummary() {
    document.getElementById('productCount').textContent = products.length;
    document.getElementById('stockCount').textContent = products.reduce((sum, product) => sum + product.stock, 0);
    document.getElementById('lowStockCount').textContent =
        products.filter(product => product.stock <= LOW_STOCK_THRESHOLD).length;
    document.getElementById('salesTotal').textContent =
        money.format(sales.reduce((sum, sale) => sum + Number(sale.total), 0));
}

function renderInventory() {
    inventoryBody.textContent = '';
    const query = normalize(inventorySearch.value);
    const visibleProducts = products.filter(product =>
        normalize([product.name, product.category, product.size, product.color].join(' ')).includes(query)
    );

    if (visibleProducts.length === 0) {
        const row = document.createElement('tr');
        const cell = addCell(row, products.length ? 'Nenhuma peça encontrada.' : 'Seu estoque ainda está vazio.');
        cell.colSpan = 9;
        cell.className = 'empty-state';
        inventoryBody.appendChild(row);
        return;
    }

    visibleProducts.forEach(product => {
        const row = document.createElement('tr');
        addCell(row, product.name);
        addCell(row, product.category || 'Sem categoria');
        addCell(row, product.size);
        addCell(row, product.color || '—');
        addCell(row, String(product.stock));
        addCell(row, money.format(Number(product.price)));

        const statusCell = addCell(row, '');
        const status = document.createElement('span');
        status.className = product.stock === 0 ? 'badge badge-out' :
            product.stock <= LOW_STOCK_THRESHOLD ? 'badge badge-low' : 'badge badge-ok';
        status.textContent = product.stock === 0 ? 'Sem estoque' :
            product.stock <= LOW_STOCK_THRESHOLD ? 'Estoque baixo' : 'Disponível';
        statusCell.appendChild(status);

        const imageCell = addCell(row, product.image_url || product.image_url_2 ? 'Com foto' : 'Sem foto');
        imageCell.className = 'image-status';
        const actionCell = addCell(row, '');
        const editButton = document.createElement('button');
        editButton.type = 'button';
        editButton.className = 'button button-secondary table-action';
        editButton.textContent = 'Editar';
        editButton.addEventListener('click', () => beginEdit(product));
        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.className = 'button button-delete';
        deleteButton.textContent = 'Excluir';
        deleteButton.setAttribute('aria-label', `Excluir ${product.name}, tamanho ${product.size}`);
        deleteButton.addEventListener('click', () => deleteProduct(product));
        actionCell.append(editButton, deleteButton);
        inventoryBody.appendChild(row);
    });
}

function renderSaleOptions() {
    saleProduct.textContent = '';
    const availableProducts = products.filter(product => product.stock > 0);
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = availableProducts.length
        ? 'Selecione uma peça'
        : 'Nenhuma peça disponível em estoque';
    saleProduct.appendChild(placeholder);

    availableProducts.forEach(product => {
        const option = document.createElement('option');
        option.value = product.id;
        option.textContent = `${product.name} • ${product.size} • ${product.color || '—'} — ${product.stock} un. — ${money.format(Number(product.price))}`;
        saleProduct.appendChild(option);
    });
    saleButton.disabled = availableProducts.length === 0;
}

function renderSales() {
    salesBody.textContent = '';
    if (sales.length === 0) {
        const row = document.createElement('tr');
        const cell = addCell(row, 'Nenhuma venda registrada ainda.');
        cell.colSpan = 6;
        cell.className = 'empty-state';
        salesBody.appendChild(row);
        return;
    }

    sales.slice(0, 20).forEach(sale => {
        const row = document.createElement('tr');
        addCell(row, new Date(sale.created_at).toLocaleString('pt-BR'));
        addCell(row, `${sale.name} • ${sale.size} • ${sale.color || '—'}`);
        addCell(row, String(sale.quantity));
        addCell(row, sale.customer || '—');
        addCell(row, money.format(Number(sale.total)));
        const actionCell = addCell(row, '');
        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.className = 'button button-delete';
        deleteButton.textContent = 'Excluir';
        deleteButton.addEventListener('click', () => deleteSale(sale));
        actionCell.appendChild(deleteButton);
        salesBody.appendChild(row);
    });
}

function render() {
    renderSummary();
    renderInventory();
    renderSaleOptions();
    renderSales();
}

async function loadData() {
    const [productsResult, salesResult] = await Promise.all([
        supabaseClient.from('products').select('*').order('created_at', { ascending: false }),
        supabaseClient.from('sales').select('*').order('created_at', { ascending: false })
    ]);

    if (productsResult.error || salesResult.error) {
        const error = productsResult.error || salesResult.error;
        throw error;
    }

    products = productsResult.data;
    sales = salesResult.data;
    render();
}

async function isStoreAdmin() {
    const { data, error } = await supabaseClient.rpc('is_store_admin');
    if (error) throw error;
    return data === true;
}

function validateProduct(product) {
    if (!product.name || product.name.length > 80 || product.category.length > 50 ||
        product.size.length > 20 || product.color.length > 40 || product.description.length > 1000 ||
        !Number.isInteger(product.stock) || product.stock < 0 ||
        !Number.isFinite(product.price) || product.price <= 0 ||
        [product.image_url, product.image_url_2].some(url =>
            url && (url.length > 2048 || !/^https?:\/\/\S+$/i.test(url)))) {
        throw new Error('Confira os campos: nome, tamanho, preço, quantidade ou endereço da foto inválido.');
    }
}

function beginEdit(product) {
    document.getElementById('productId').value = product.id;
    document.getElementById('productName').value = product.name;
    document.getElementById('productCategory').value = product.category || '';
    document.getElementById('productSize').value = product.size;
    document.getElementById('productColor').value = product.color || '';
    document.getElementById('productDescription').value = product.description || '';
    document.getElementById('productImageUrl').value = product.image_url || '';
    document.getElementById('productImageFile').value = '';
    document.getElementById('productImageUrl2').value = product.image_url_2 || '';
    document.getElementById('productImageFile2').value = '';
    document.getElementById('productStock').value = product.stock;
    document.getElementById('productPrice').value = product.price;
    document.getElementById('productSubmitButton').textContent = 'Salvar alterações';
    document.getElementById('cancelEditButton').hidden = false;
    productForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function resetProductForm() {
    productForm.reset();
    document.getElementById('productId').value = '';
    document.getElementById('productStock').value = '1';
    document.getElementById('productSubmitButton').textContent = 'Adicionar produto';
    document.getElementById('cancelEditButton').hidden = true;
}

function validateImageFile(file) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
        throw new Error('A foto deve ser JPG, PNG ou WebP e ter no máximo 5 MB.');
    }
}

async function resolveImageUrl(fileId, urlId) {
    const file = document.getElementById(fileId).files[0];
    if (!file) return document.getElementById(urlId).value.trim();

    const extension = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1];
    const path = `${crypto.randomUUID()}.${extension}`;
    const { error } = await supabaseClient.storage.from('product-images').upload(path, file, {
        contentType: file.type,
        cacheControl: '3600',
        upsert: false
    });
    if (error) throw error;
    return supabaseClient.storage.from('product-images').getPublicUrl(path).data.publicUrl;
}

async function deleteProduct(product) {
    if (!confirm(`Excluir ${product.name} • tamanho ${product.size}? As vendas anteriores serão mantidas no histórico.`)) {
        return;
    }
    try {
        const { error } = await supabaseClient.from('products').delete().eq('id', product.id);
        if (error) throw error;
        await loadData();
        showFeedback('productFeedback', `${product.name} • ${product.size} foi excluído(a).`, 'success');
    } catch (error) {
        showFeedback('productFeedback', `Não foi possível excluir o produto: ${error.message}`, 'error');
    }
}

async function deleteSale(sale) {
    if (!confirm(`Excluir a venda de ${sale.quantity} unidade(s) de ${sale.name}? O estoque será atualizado.`)) return;
    try {
        const { error } = await supabaseClient.rpc('delete_sale', { p_sale_id: sale.id });
        if (error) throw error;
        await loadData();
        showFeedback('salesFeedback', 'Venda excluída e estoque atualizado.', 'success');
    } catch (error) {
        showFeedback('salesFeedback', `Não foi possível excluir a venda: ${error.message}`, 'error');
    }
}

function escapeCsv(value) {
    return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function exportSales() {
    if (sales.length === 0) {
        showFeedback('salesFeedback', 'Ainda não há vendas para incluir no extrato.', 'error');
        return;
    }

    const totalQuantity = sales.reduce((sum, sale) => sum + sale.quantity, 0);
    const totalSales = sales.reduce((sum, sale) => sum + Number(sale.total), 0);
    const rows = [
        ['Data', 'Peça', 'Tamanho', 'Cor', 'Quantidade', 'Preço unitário', 'Cliente', 'Total'],
        ...sales.map(sale => [
            new Date(sale.created_at).toLocaleString('pt-BR'), sale.name, sale.size, sale.color || '',
            sale.quantity, Number(sale.unit_price).toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
            sale.customer || '', Number(sale.total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
        ]),
        ['TOTAL', '', '', '', totalQuantity, '', '', totalSales.toLocaleString('pt-BR', { minimumFractionDigits: 2 })]
    ];

    const csv = `\uFEFF${rows.map(row => row.map(escapeCsv).join(';')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `extrato-vendas-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showFeedback('salesFeedback', 'Extrato completo baixado em CSV.', 'success');
}

loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    loginButton.disabled = true;
    showFeedback('loginFeedback', 'Verificando acesso...', '');
    try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email: document.getElementById('loginEmail').value.trim(),
            password: document.getElementById('loginPassword').value
        });
        if (error) {
            showFeedback('loginFeedback', 'Não foi possível entrar. Confira o e-mail e a senha.', 'error');
            return;
        }
        if (!await isStoreAdmin()) {
            await supabaseClient.auth.signOut();
            setAuthenticated(null);
            showFeedback('loginFeedback', 'Esta conta não tem permissão para administrar a loja.', 'error');
            return;
        }
        setAuthenticated(data.user);
        loginForm.reset();
        showFeedback('loginFeedback', '', '');
        await loadData();
    } catch (loadError) {
        setAuthenticated(null);
        showFeedback('loginFeedback', `Não foi possível validar ou carregar o painel: ${loadError.message}`, 'error');
        await supabaseClient.auth.signOut();
    } finally {
        loginButton.disabled = false;
    }
});

forgotPasswordButton.addEventListener('click', async () => {
    const emailInput = document.getElementById('loginEmail');
    if (!emailInput.reportValidity()) return;

    forgotPasswordButton.disabled = true;
    showFeedback('loginFeedback', 'Enviando link de recuperação...', '');
    try {
        const { error } = await supabaseClient.auth.resetPasswordForEmail(emailInput.value.trim(), {
            redirectTo: `${window.location.origin}${window.location.pathname}`
        });
        if (error) throw error;
        showFeedback('loginFeedback', 'Se esse e-mail estiver cadastrado, você receberá um link para criar outra senha.', 'success');
    } catch (error) {
        showFeedback('loginFeedback', `Não foi possível enviar o link de recuperação: ${error.message}`, 'error');
    } finally {
        forgotPasswordButton.disabled = false;
    }
});

passwordRecoveryForm.addEventListener('submit', async event => {
    event.preventDefault();
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    if (newPassword !== confirmPassword) {
        showFeedback('passwordRecoveryFeedback', 'As senhas não conferem.', 'error');
        return;
    }

    savePasswordButton.disabled = true;
    showFeedback('passwordRecoveryFeedback', 'Salvando nova senha...', '');
    try {
        const { error } = await supabaseClient.auth.updateUser({ password: newPassword });
        if (error) throw error;
        const { error: signOutError } = await supabaseClient.auth.signOut();
        if (signOutError) {
            showFeedback('passwordRecoveryFeedback', `Senha alterada, mas não foi possível encerrar a sessão: ${signOutError.message}`, 'error');
            return;
        }
        passwordRecoveryForm.reset();
        passwordRecoveryPanel.hidden = true;
        loginPanel.hidden = false;
        showFeedback('loginFeedback', 'Senha alterada. Entre com sua nova senha.', 'success');
    } catch (error) {
        showFeedback('passwordRecoveryFeedback', `Não foi possível alterar a senha: ${error.message}`, 'error');
    } finally {
        savePasswordButton.disabled = false;
    }
});

document.getElementById('logoutButton').addEventListener('click', async () => {
    try {
        const { error } = await supabaseClient.auth.signOut();
        if (error) throw error;
        setAuthenticated(null);
        showFeedback('loginFeedback', 'Você saiu da administração.', 'success');
    } catch (error) {
        showFeedback('productFeedback', `Não foi possível sair: ${error.message}`, 'error');
    }
});

supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
        loginPanel.hidden = true;
        adminApp.hidden = true;
        passwordRecoveryPanel.hidden = false;
        return;
    }
    if (!session) {
        setAuthenticated(null);
        return;
    }
    window.setTimeout(async () => {
        try {
            if (await isStoreAdmin()) {
                setAuthenticated(session.user);
                await loadData();
            } else {
                await supabaseClient.auth.signOut();
                setAuthenticated(null);
                showFeedback('loginFeedback', 'Esta conta não tem permissão para administrar a loja.', 'error');
            }
        } catch (error) {
            setAuthenticated(null);
            showFeedback('loginFeedback', `Não foi possível validar o acesso: ${error.message}`, 'error');
        }
    }, 0);
});

const authErrorCode = new URLSearchParams(window.location.hash.slice(1)).get('error_code');
if (authErrorCode === 'otp_expired') {
    showFeedback('loginFeedback', 'Esse link de recuperação expirou ou já foi usado. Solicite um novo link.', 'error');
}

productForm.addEventListener('submit', async event => {
    event.preventDefault();
    const submitButton = document.getElementById('productSubmitButton');
    submitButton.disabled = true;
    try {
        const product = {
            name: document.getElementById('productName').value.trim(),
            category: document.getElementById('productCategory').value.trim(),
            size: document.getElementById('productSize').value.trim(),
            color: document.getElementById('productColor').value.trim(),
            description: document.getElementById('productDescription').value.trim(),
            image_url: document.getElementById('productImageUrl').value.trim(),
            image_url_2: document.getElementById('productImageUrl2').value.trim(),
            stock: Number(document.getElementById('productStock').value),
            price: Number(document.getElementById('productPrice').value)
        };
        validateProduct(product);
        validateImageFile(document.getElementById('productImageFile').files[0]);
        validateImageFile(document.getElementById('productImageFile2').files[0]);
        product.image_url = await resolveImageUrl('productImageFile', 'productImageUrl');
        product.image_url_2 = await resolveImageUrl('productImageFile2', 'productImageUrl2');
        const productId = document.getElementById('productId').value;
        const query = productId
            ? supabaseClient.from('products').update(product).eq('id', productId)
            : supabaseClient.from('products').insert(product);
        const { error } = await query;
        if (error) throw error;

        await loadData();
        resetProductForm();
        showFeedback('productFeedback', productId ? 'Produto atualizado com sucesso.' : 'Produto cadastrado com sucesso.', 'success');
    } catch (error) {
        showFeedback('productFeedback', `Não foi possível salvar o produto: ${error.message}`, 'error');
    } finally {
        submitButton.disabled = false;
    }
});

saleForm.addEventListener('submit', async event => {
    event.preventDefault();
    const quantity = Number(document.getElementById('saleQuantity').value);
    const customer = document.getElementById('saleCustomer').value.trim();
    if (!saleProduct.value || !Number.isInteger(quantity) || quantity <= 0 || customer.length > 80) {
        showFeedback('saleFeedback', 'Selecione uma peça e informe dados válidos.', 'error');
        return;
    }

    saleButton.disabled = true;
    try {
        const { error } = await supabaseClient.rpc('record_sale', {
            p_product_id: saleProduct.value,
            p_quantity: quantity,
            p_customer: customer || null
        });
        if (error) throw error;
        await loadData();
        saleForm.reset();
        document.getElementById('saleQuantity').value = '1';
        showFeedback('saleFeedback', 'Venda registrada com sucesso.', 'success');
    } catch (error) {
        showFeedback('saleFeedback', `Não foi possível registrar a venda: ${error.message}`, 'error');
        saleButton.disabled = false;
    }
});

document.getElementById('cancelEditButton').addEventListener('click', resetProductForm);
inventorySearch.addEventListener('input', renderInventory);
document.getElementById('exportSalesButton').addEventListener('click', exportSales);

if (!window.SUPABASE_URL || window.SUPABASE_URL.includes('YOUR_PROJECT_ID') ||
    !window.SUPABASE_ANON_KEY || window.SUPABASE_ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY')) {
    showFeedback('loginFeedback', 'Configure as credenciais públicas no arquivo supabase-config.js.', 'error');
    loginButton.disabled = true;
}
