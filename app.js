const toast = document.getElementById('toast');
let toastTimer;
let supabaseClient = null;
let customerSupabaseClient = null;
let currentCustomerUser = null;
const CART_STORAGE_KEY = 'heySonneblomCart';

let cart = [];

try {
  const savedCart = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '[]');
  cart = Array.isArray(savedCart) ? savedCart : [];
} catch (error) {
  console.error('Could not restore shopping bag:', error);
  cart = [];
}

function saveCart() {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
}

function clearShoppingBag() {
  cart = [];
  saveCart();
  updateCartCount();
  renderShoppingBag();
}

function updateCartCount() {
  const count = document.getElementById('cart-count');
  if (count) {
    count.textContent = String(cart.length);
  }
}

function renderShoppingBag() {
  const itemsContainer = document.getElementById('cart-items');
  const subtotalElement = document.getElementById('cart-subtotal');
  const countElement = document.getElementById('cart-item-count');
  if (!itemsContainer || !subtotalElement || !countElement) return;

  if (!cart.length) {
    itemsContainer.innerHTML = '<p>Your bag is empty for now.</p>';
    subtotalElement.textContent = money(0);
    countElement.textContent = '0 items';
    return;
  }

  itemsContainer.innerHTML = cart.map((item, index) => `
    <div class="cart-item">
      <div class="cart-item-details">
        <strong>${item.name || 'Selected item'}</strong>
        <p>${item.brand || ''} · Size ${item.size || ''}</p>
        <span>${money(Number(item.price) || 0)}</span>
        <p>Quantity: ${Number(item.quantity) || 1}</p>
        <button class="cart-remove-button" type="button"
          data-remove-cart-item="${index}"
          aria-label="Remove ${item.name || 'item'} from bag"
          style="margin-top:8px;padding:7px 11px;border:1px solid #a87517;border-radius:4px;background:#fffaf0;color:#704f12;cursor:pointer;font:600 11px 'DM Sans';"
        >Remove</button>
      </div>
    </div>
  `).join('');

  const total = cart.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 1), 0
  );
  subtotalElement.textContent = money(total);

  const itemCount = cart.reduce(
    (sum, item) => sum + (Number(item.quantity) || 1), 0
  );
  countElement.textContent = `${itemCount} item${itemCount === 1 ? '' : 's'}`;
}

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}

function money(value) {
  return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR' }).format(Number(value || 0));
}

// Catalogue recovery: distinguish a script/configuration failure from a database query failure.
function shopConnectionError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function logShopIssue(stage, error) {
  // Log only the error type and message, never request headers, access tokens or keys.
  const code = String(error?.code || error?.name || 'UNKNOWN');
  const message = String(error?.message || 'Unknown error')
    .replace(/sb_(?:secret|publishable)_[A-Za-z0-9_-]+/g, '[redacted]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[redacted]')
    .slice(0, 500);
  console.error('[Hey Sonneblom] ' + JSON.stringify({ stage, code, message }));
}

function showCatalogueFailure(code) {
  const grid = document.getElementById('product-grid');
  if (!grid) return;
  grid.replaceChildren();
  const note = document.createElement('p');
  note.className = 'empty-note';
  note.setAttribute('role', 'status');
  note.textContent = 'We could not load the shop catalogue. Please refresh the page or try again shortly.';
  grid.append(note);
  const label = document.querySelector('.demo-label');
  if (label) label.textContent = 'Catalogue unavailable (' + code + ')';
}

function initSupabase() {
  if (typeof window.supabase?.createClient !== 'function') {
    throw shopConnectionError('HS-SDK', 'The Supabase browser library did not load.');
  }
  if (!window.HEY_SONNEBLOM_SUPABASE_URL || !window.HEY_SONNEBLOM_SUPABASE_KEY) {
    throw shopConnectionError('HS-CONFIG', 'The shop configuration file is missing or incomplete.');
  }
  supabaseClient = window.supabase.createClient(
    window.HEY_SONNEBLOM_SUPABASE_URL,
    window.HEY_SONNEBLOM_SUPABASE_KEY
  );
  return supabaseClient;
}

function addProductToBag(product) {
  if (!currentCustomerUser) {
    const accountButton = document.getElementById('account-open');
    accountButton?.click();

    const registerButton = document.querySelector('[data-customer-mode="register"]');
    registerButton?.click();

    showToast('Please create an account or sign in before adding items to your bag. 🌻');
    return;
  }

  const alreadyAdded = cart.some(item => item.id === product.id);

  if (alreadyAdded) {
    showToast('This item is already in your bag. 🌻');
    return;
  }

  cart.push({
    id: product.id,
    name: product.name,
    brand: product.brand || '',
    category: product.category || product.category_name || '',
    product_type: product.product_type || product.type || '',
    size: product.size || '',
    price: Number(product.price),
    product_ref: product.product_ref,
    image_url: product.product_images?.[0]?.image_url || '',
    quantity: 1
  });

  saveCart();
  updateCartCount();

  showToast(`${product.name} added to your bag.`);
}

let quickViewElement = null;

function closeQuickView() {
  if (!quickViewElement) return;
  quickViewElement.classList.remove('is-open');
  quickViewElement.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('quick-view-open');
}

function openQuickView(product) {
  if (!quickViewElement) {
    quickViewElement = document.createElement('div');
    quickViewElement.className = 'quick-view-overlay';
    quickViewElement.id = 'quick-view-overlay';
    quickViewElement.setAttribute('aria-hidden', 'true');
    quickViewElement.innerHTML = `
      <section class="quick-view-modal" role="dialog" aria-modal="true" aria-labelledby="quick-view-title">
        <button class="quick-view-close" type="button" aria-label="Close product details">&times;</button>
        <div class="quick-view-image-wrap"><img class="quick-view-image" alt=""></div>
        <div class="quick-view-content">
          <p class="quick-view-eyebrow">HEY SONNEBLOM 🌻 THRIFTING CLOTHES</p>
          <h2 id="quick-view-title"></h2>
          <p class="quick-view-price"></p>
          <dl class="quick-view-meta">
            <div><dt>Brand</dt><dd class="quick-view-brand"></dd></div>
            <div><dt>Size</dt><dd class="quick-view-size"></dd></div>
            <div><dt>Product reference</dt><dd class="quick-view-ref"></dd></div>
          </dl>
          <p class="quick-view-description"></p>
          <button class="quick-view-add add-button" type="button">Add to bag</button>
        </div>
      </section>`;
    document.body.append(quickViewElement);

    quickViewElement.addEventListener('click', event => {
      if (event.target === quickViewElement || event.target.closest('.quick-view-close')) {
        closeQuickView();
      }
    });
  }

  const image = product.product_images?.[0]?.image_url;
  const imageElement = quickViewElement.querySelector('.quick-view-image');
  const imageWrap = quickViewElement.querySelector('.quick-view-image-wrap');

  if (image) {
    imageElement.src = image;
    imageElement.alt = product.name || 'Clothing item';
    imageElement.hidden = false;
    imageWrap.classList.remove('has-no-image');
    const existingPlaceholder = imageWrap.querySelector('.quick-view-placeholder');
    if (existingPlaceholder) existingPlaceholder.hidden = true;
  } else {
    imageElement.removeAttribute('src');
    imageElement.alt = '';
    imageElement.hidden = true;
    imageWrap.classList.add('has-no-image');

    if (!imageWrap.querySelector('.quick-view-placeholder')) {
      const placeholder = document.createElement('span');
      placeholder.className = 'quick-view-placeholder';
      placeholder.textContent = 'HEY SONNEBLOM 🌻';
      imageWrap.append(placeholder);
    }

    const existingPlaceholder = imageWrap.querySelector('.quick-view-placeholder');
    if (existingPlaceholder) existingPlaceholder.hidden = false;
  }

  quickViewElement.querySelector('#quick-view-title').textContent = product.name || '';
  quickViewElement.querySelector('.quick-view-price').textContent = money(product.price);
  quickViewElement.querySelector('.quick-view-brand').textContent = product.brand || 'Not specified';
  quickViewElement.querySelector('.quick-view-size').textContent = product.size || 'Not specified';
  quickViewElement.querySelector('.quick-view-ref').textContent = product.product_ref || 'Not specified';
  quickViewElement.querySelector('.quick-view-description').textContent =
    product.description || 'A lovely preloved find. Contact us if you would like more information.';

  quickViewElement.querySelector('.quick-view-add').onclick = () => {
    addProductToBag(product);
    closeQuickView();
  };

  quickViewElement.classList.add('is-open');
  quickViewElement.setAttribute('aria-hidden', 'false');
  document.body.classList.add('quick-view-open');
  quickViewElement.querySelector('.quick-view-close').focus();
}

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeQuickView();
});

function productCard(product) {
  const image = product.product_images?.[0]?.image_url;
  const card = document.createElement('article');
  card.className = 'product-card';

  const media = document.createElement('div');
  media.className = 'product-image';

  if (image) {
    const img = document.createElement('img');
    img.src = image;
    img.alt = product.name;
    img.loading = 'lazy';
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;';
    media.append(img);
  } else {
    const placeholder = document.createElement('span');
    placeholder.className = 'product-placeholder';
    placeholder.textContent = 'HEY\\nSONNEBLOM';
    media.append(placeholder);
  }

  const tag = document.createElement('span');
  tag.className = 'condition-tag';
  tag.textContent = product.featured ? 'FEATURED FIND' : 'PRELOVED';
  media.append(tag);

  media.classList.add('quick-view-trigger');
  media.setAttribute('role', 'button');
  media.setAttribute('tabindex', '0');
  media.setAttribute('aria-label', `View details for ${product.name}`);
  media.addEventListener('click', () => openQuickView(product));

  media.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openQuickView(product);
    }
  });

  const info = document.createElement('div');
  info.className = 'product-info';

  const details = document.createElement('div');
  const name = document.createElement('h3');
  name.textContent = product.name;
  name.classList.add('quick-view-title-trigger');
  name.setAttribute('role', 'button');
  name.setAttribute('tabindex', '0');
  name.setAttribute('aria-label', `View details for ${product.name}`);
  name.addEventListener('click', () => openQuickView(product));

  name.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openQuickView(product);
    }
  });

  const meta = document.createElement('p');
  meta.textContent = [product.brand, product.size, product.product_ref].filter(Boolean).join(' · ');
  details.append(name, meta);

  const price = document.createElement('strong');
  price.textContent = money(product.price);
  info.append(details, price);

  const button = document.createElement('button');
  button.className = 'add-button';
  button.type = 'button';
  button.textContent = 'Add to bag';
  button.addEventListener('click', () => addProductToBag(product));

  card.append(media, info, button);
  return card;
}

async function loadPublicProducts() {
  const grid = document.getElementById('product-grid');
  if (!grid) return;

  grid.innerHTML = '<p class="loading-note">Loading lovely finds…</p>';

  try {
    const categorySlug = document.body.dataset.category;

    let query = supabaseClient
      .from('products')
      .select('id, product_ref, name, brand, size, price, description, status, featured, created_at, product_images(image_url, display_order)')
      .eq('status', 'available');

    if (categorySlug) {
      query = query
        .select('id, product_ref, name, brand, size, price, description, status, featured, created_at, product_images(image_url, display_order), categories!inner(name, slug)')
        .eq('categories.slug', categorySlug);
    }

    const { data, error } = await query
      .order('featured', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) throw error;

    grid.replaceChildren();

    if (!data?.length) {
      const label = document.querySelector('.demo-label');
      if (label) label.textContent = '0 available items';
      grid.innerHTML = categorySlug
        ? '<div class="category-empty"><span>🌻</span><h3>Something lovely is on its way</h3><p>There are no available items in this category just yet. Please check back soon.</p><a class="secondary-button" href="index.html#shop-categories">Browse all categories</a></div>'
        : '<p class="empty-note">No items are available just yet. Please check back soon. 🌻</p>';
      return;
    }

    data.forEach(product => {
      product.product_images?.sort((a, b) => a.display_order - b.display_order);
      grid.append(productCard(product));
    });

    const note = document.querySelector('.preview-note');
    if (note) note.textContent = categorySlug
      ? 'This collection updates automatically when new items are published in the seller dashboard. 🌻'
      : 'Fresh finds, updated as soon as they are published in the seller dashboard.';

    const label = document.querySelector('.demo-label');
    if (label) label.textContent = `${data.length} available ${data.length === 1 ? 'item' : 'items'}`;
  } catch (error) {
    logShopIssue('catalogue-query', error);
    showCatalogueFailure('HS-CATALOGUE');
  }
}
function setCustomerMessage(message, isError = false) {
  const el = document.getElementById('customer-auth-message');
  if (!el) return;
  el.textContent = message;
  el.classList.toggle('error', isError);
}

function initCustomerAccountModal() {
  const accountOverlay = document.getElementById('customer-account-overlay');
  const openAccountButton = document.getElementById('account-open');
  const closeAccountButton = document.getElementById('customer-account-close');

  if (!accountOverlay || !openAccountButton || !closeAccountButton) return;

  function openCustomerAccount() {
    accountOverlay.classList.add('is-open');
    accountOverlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    closeAccountButton.focus();
  }

  function closeCustomerAccount() {
    accountOverlay.classList.remove('is-open');
    accountOverlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    openAccountButton.focus();
  }

  openAccountButton.addEventListener('click', openCustomerAccount);
  closeAccountButton.addEventListener('click', closeCustomerAccount);

  accountOverlay.addEventListener('click', event => {
    if (event.target === accountOverlay) closeCustomerAccount();
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && accountOverlay.classList.contains('is-open')) {
      closeCustomerAccount();
    }
  });
}

function initCustomerAuth() {
  const accountSection = document.getElementById('customer-account');
  if (!accountSection) return;

  const accountOverlay = document.getElementById('customer-account-overlay');

  if (!window.supabase || !window.HEY_SONNEBLOM_CUSTOMER_SUPABASE_URL || !window.HEY_SONNEBLOM_CUSTOMER_SUPABASE_KEY) {
    setCustomerMessage('Customer account service is not configured yet. Please try again later.', true);
    return;
  }

  customerSupabaseClient = window.supabase.createClient(
    window.HEY_SONNEBLOM_CUSTOMER_SUPABASE_URL,
    window.HEY_SONNEBLOM_CUSTOMER_SUPABASE_KEY
  );

  const form = document.getElementById('customer-auth-form');
  const submit = document.getElementById('customer-auth-submit');
  const logout = document.getElementById('customer-logout');
  const nameField = document.getElementById('customer-full-name');
  const phoneField = document.getElementById('customer-phone');
 const modeSwitch = document.getElementById('customer-mode-switch');

const profileForm = document.getElementById('customer-profile-form');
const profileSave = document.getElementById('customer-profile-save');
const profileMessage = document.getElementById('customer-profile-message');

const forgotPasswordButton = document.getElementById('customer-forgot-password');
const passwordResetPanel = document.getElementById('customer-password-reset');
const passwordResetForm = document.getElementById('customer-password-reset-form');
const passwordResetSubmit = document.getElementById('customer-password-reset-submit');
const passwordResetMessage = document.getElementById('customer-password-reset-message');

let mode = 'register';

  function setMode(nextMode) {
    mode = nextMode;
    const registering = mode === 'register';

    nameField.closest('label').hidden = !registering;
    nameField.required = registering;
    phoneField.closest('label').hidden = !registering;
    form.elements.password.autocomplete = registering ? 'new-password' : 'current-password';
    submit.textContent = registering ? 'Create my account' : 'Sign in';
    if (forgotPasswordButton) forgotPasswordButton.hidden = registering;

    document.querySelectorAll('[data-customer-mode]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.customerMode === mode));
    });

    setCustomerMessage('');
  }

  document.querySelectorAll('[data-customer-mode]').forEach(button => {
    button.addEventListener('click', () => setMode(button.dataset.customerMode));
  });

  
forgotPasswordButton?.addEventListener('click', async () => {
  const email = form.elements.email.value.trim();

  if (!email) {
    setCustomerMessage('Please enter your email address first.', true);
    form.elements.email.focus();
    return;
  }

  forgotPasswordButton.disabled = true;
  setCustomerMessage('Sending your password reset email…');

  try {
    const redirectTo = 'https://sidequestcreativestudio-bit.github.io/hey-sonneblom/';

    const { error } = await customerSupabaseClient.auth.resetPasswordForEmail(
      email,
      { redirectTo }
    );

    if (error) throw error;

    setCustomerMessage(
      'If an account exists for that email address, a password reset link will be sent. Please check your inbox.'
    );
  } catch (error) {
    console.error('Password reset request error:', error);
    setCustomerMessage(error.message || 'We could not send the password reset email. Please try again.', true);
  } finally {
    forgotPasswordButton.disabled = false;
  }
});

passwordResetForm?.addEventListener('submit', async event => {
  event.preventDefault();

  const newPassword = passwordResetForm.elements.new_password.value;
  const confirmPassword = passwordResetForm.elements.confirm_password.value;

  if (newPassword !== confirmPassword) {
    passwordResetMessage.textContent = 'The passwords do not match. Please try again.';
    return;
  }

  passwordResetSubmit.disabled = true;
  passwordResetMessage.textContent = 'Updating your password…';

  try {
    const { error } = await customerSupabaseClient.auth.updateUser({
      password: newPassword
    });

    if (error) throw error;

    await customerSupabaseClient.auth.signOut();

    passwordResetForm.reset();
    passwordResetPanel.hidden = true;
    document.getElementById('customer-signed-out').hidden = false;

    setMode('login');
    setCustomerMessage('Your password has been updated. Please sign in with your new password.');
    passwordResetMessage.textContent = '';

  } catch (error) {
    console.error('Password update error:', error);
    passwordResetMessage.textContent = error.message || 'We could not update your password. Please try again.';
  } finally {
    passwordResetSubmit.disabled = false;
  }
});

  
async function loadCustomerProfile(user) {
  if (!user || !profileForm) return;

  profileMessage.textContent = 'Loading your profile…';

  const { data, error } = await customerSupabaseClient
    .from('customer_profiles')
    .select('full_name, phone, email, street_address, suburb, city, province, postal_code')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    console.error('Customer profile loading error:', error);
    profileMessage.textContent = 'We could not load your profile. Please try again.';
    return;
  }

  profileForm.elements.full_name.value =
    data?.full_name || user.user_metadata?.full_name || '';

  profileForm.elements.phone.value =
    data?.phone || user.user_metadata?.phone || '';

  profileForm.elements.street_address.value = data?.street_address || '';
  profileForm.elements.suburb.value = data?.suburb || '';
  profileForm.elements.city.value = data?.city || '';
  profileForm.elements.province.value = data?.province || '';
  profileForm.elements.postal_code.value = data?.postal_code || '';

  profileMessage.textContent = '';
}

function renderCustomerSession(session) {
  const signedIn = !!session;

  currentCustomerUser = session?.user || null;

  if (!signedIn) {
    clearShoppingBag();
    const cartOverlay = document.getElementById('cart-overlay');
    cartOverlay?.classList.remove('is-open');
    cartOverlay?.setAttribute('aria-hidden', 'true');
  }

  document.getElementById('customer-signed-out').hidden = signedIn;
  document.getElementById('customer-signed-in').hidden = !signedIn;

  if (signedIn) {
    document.getElementById('customer-account-email').textContent =
      session.user.email || '';

    form.hidden = true;
    modeSwitch.hidden = true;

    loadCustomerProfile(session.user);
  } else {
    form.hidden = false;
    modeSwitch.hidden = false;

    if (profileForm) profileForm.reset();
    if (profileMessage) profileMessage.textContent = '';
  }
}


profileForm.addEventListener('submit', async event => {
  event.preventDefault();

  if (!currentCustomerUser) {
    profileMessage.textContent = 'Please sign in before saving your profile.';
    return;
  }

  profileSave.disabled = true;
  profileMessage.textContent = 'Saving your details…';

  try {
    const payload = {
      id: currentCustomerUser.id,
      email: currentCustomerUser.email || '',
      full_name: profileForm.elements.full_name.value.trim(),
      phone: profileForm.elements.phone.value.trim(),
      street_address: profileForm.elements.street_address.value.trim(),
      suburb: profileForm.elements.suburb.value.trim(),
      city: profileForm.elements.city.value.trim(),
      province: profileForm.elements.province.value.trim(),
      postal_code: profileForm.elements.postal_code.value.trim(),
      updated_at: new Date().toISOString()
    };

    const { error } = await customerSupabaseClient
      .from('customer_profiles')
      .upsert(payload, { onConflict: 'id' });

    if (error) throw error;

    profileMessage.textContent = 'Your profile has been saved successfully! 🌻';
  } catch (error) {
    console.error('Customer profile saving error:', error);
    profileMessage.textContent =
      error.message || 'We could not save your profile. Please try again.';
  } finally {
    profileSave.disabled = false;
  }
});

  
  form.addEventListener('submit', async event => {
    event.preventDefault();
    submit.disabled = true;
    setCustomerMessage(mode === 'register' ? 'Creating your account…' : 'Signing in…');

    try {
      const email = form.elements.email.value.trim();
      const password = form.elements.password.value;

      if (mode === 'register') {
        const fullName = nameField.value.trim();
        if (!fullName) throw new Error('Please enter your name.');

        const { data, error } = await customerSupabaseClient.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName, phone: phoneField.value.trim() } }
        });

        if (error) throw error;

        setCustomerMessage(data.session
          ? 'Your account has been created and you are signed in.'
          : 'Registration received. Please check your email for the confirmation link before signing in.');
      } else {
        const { error } = await customerSupabaseClient.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setCustomerMessage('You are signed in successfully.');
      }

      const { data: { session } } = await customerSupabaseClient.auth.getSession();
      renderCustomerSession(session);
    } catch (error) {
      setCustomerMessage(error.message || 'We could not complete that request. Please try again.', true);
    } finally {
      submit.disabled = false;
    }
  });

  logout.addEventListener('click', async () => {
    logout.disabled = true;

    const { error } = await customerSupabaseClient.auth.signOut();
    logout.disabled = false;

    if (error) {
      setCustomerMessage(error.message, true);
      return;
    }

    setCustomerMessage('You have signed out.');
    const { data: { session } } = await customerSupabaseClient.auth.getSession();
    renderCustomerSession(session);
  });

  setMode('register');

  customerSupabaseClient.auth.getSession().then(({ data: { session }, error }) => {
    if (error) setCustomerMessage(error.message, true);
    else renderCustomerSession(session);
  });

  customerSupabaseClient.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    currentCustomerUser = null;
    document.getElementById('customer-signed-out').hidden = true;
    document.getElementById('customer-signed-in').hidden = true;
    passwordResetPanel.hidden = false;
    passwordResetMessage.textContent = '';
    passwordResetForm?.elements.new_password.focus();
    return;
  }

  if (event === 'SIGNED_OUT' && passwordResetPanel) {
    passwordResetPanel.hidden = true;
    document.getElementById('customer-signed-out').hidden = false;
  }

  renderCustomerSession(session);
});
}

function initShop() {
  updateCartCount();

  document.getElementById('year')?.append(String(new Date().getFullYear()));
  document.getElementById('menu-toggle')?.addEventListener('click', () => {
    document.getElementById('mobile-nav')?.classList.toggle('open');
  });

  document.getElementById('search-toggle')?.addEventListener('click', () => {
    const term = window.prompt('Search clothing by name, brand or size:');
    if (term === null) return;

    const cards = [...document.querySelectorAll('.product-card')];
    const query = term.trim().toLowerCase();
    cards.forEach(card => card.hidden = !card.textContent.toLowerCase().includes(query));
  });

  
document.getElementById('cart-open')?.addEventListener('click', () => {
  renderShoppingBag();

  const overlay = document.getElementById('cart-overlay');
  overlay?.classList.add('is-open');
  overlay?.setAttribute('aria-hidden', 'false');
});

document.getElementById('cart-items')?.addEventListener('click', (event) => {
  const removeButton = event.target.closest('[data-remove-cart-item]');
  if (!removeButton) return;

  const itemIndex = Number(removeButton.dataset.removeCartItem);
  if (!Number.isInteger(itemIndex) || itemIndex < 0 || itemIndex >= cart.length) return;

  cart.splice(itemIndex, 1);
  saveCart();
  updateCartCount();
  renderShoppingBag();
});


// Phase 6.2: Shopping Bag Close Controls
const cartOverlay = document.getElementById('cart-overlay');

function closeShoppingBag() {
  cartOverlay?.classList.remove('is-open');
  cartOverlay?.setAttribute('aria-hidden', 'true');
}

document.getElementById('cart-close')?.addEventListener('click', closeShoppingBag);

document.getElementById('cart-continue-shopping')?.addEventListener('click', closeShoppingBag);

// Phase 7, Step 1: open and prefill the checkout details interface.
const checkoutOverlay = document.getElementById('checkout-overlay');
const checkoutForm = document.getElementById('checkout-details-form');
const checkoutFulfilment = document.getElementById('checkout-fulfilment');
const checkoutDestinationGroup = document.getElementById('checkout-destination-group');
const checkoutDestinationLabel = document.getElementById('checkout-destination-label');
const checkoutDetailsStep = document.getElementById('checkout-details-step');
const checkoutSummaryStep = document.getElementById('checkout-summary-step');


// PUDO parcel guidance and live tariff lookup. No database writes are performed.
let activeCourierRates = [];
let courierHandlingBuffer = null;

const pudoService = document.getElementById('pudo-service');
const pudoParcelSize = document.getElementById('pudo-parcel-size');
const pudoParcelOptions = document.getElementById('pudo-parcel-options');
const pudoSizeGuidance = document.getElementById('pudo-size-guidance');
const pudoParcelDimensions = document.getElementById('pudo-parcel-dimensions');
const paxiParcelOptions = document.getElementById('paxi-parcel-options');
const paxiService = document.getElementById('paxi-service');
const paxiParcelSize = document.getElementById('paxi-parcel-size');
const paxiSizeGuidance = document.getElementById('paxi-size-guidance');

const PUDO_SIZE_DETAILS = {
  XS: { dimensions: '170 × 80 × 600 mm', description: 'Extra Small: a very slim parcel, a little bigger than a tissue box.' },
  S: { dimensions: '410 × 80 × 600 mm', description: 'Small: a good choice for around five tops.' },
  M: { dimensions: '410 × 190 × 600 mm', description: 'Medium: better for shoes or larger clothing orders.' },
  L: { dimensions: '', description: 'Large: for bulkier orders that need more room.' },
  XL: { dimensions: '', description: 'Extra Large: for the largest orders.' }
};

function getPudoRecommendation() {
  const count = cart.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
  const containsShoes = cart.some(item =>
    /shoe|sneaker|trainer|boot|heel|sandal|slipper/i.test(
      `${item.name || ''} ${item.category || ''} ${item.product_type || ''}`
    )
  );

  if (containsShoes || count > 10) return { size: 'M', reason: containsShoes
    ? 'Your bag includes footwear, so we recommend Medium.'
    : `Your bag has ${count} items, so we recommend Medium or larger.` };
  if (count >= 1 && count <= 5) return { size: 'S', reason: `For ${count} item${count === 1 ? '' : 's'}, Small is our suggested starting size.` };
  if (count >= 6 && count <= 10) return { size: 'M', reason: `For ${count} items, we recommend Medium for extra room.` };
  return { size: 'M', reason: 'Medium is our suggested starting size. Choose a larger size if your parcel is bulky.' };
}

function updatePudoSizeGuidance() {
  if (!pudoParcelSize || !pudoSizeGuidance || !pudoParcelDimensions) return;
  const details = PUDO_SIZE_DETAILS[pudoParcelSize.value];
  const recommendation = getPudoRecommendation();
  pudoSizeGuidance.textContent = `${recommendation.reason} You can change the parcel size if needed.`;
  pudoParcelDimensions.textContent = details
    ? `${details.description}${details.dimensions ? ` Locker dimensions: ${details.dimensions}.` : ''}`
    : '';
}

function getPaxiRecommendation() {
  const count = cart.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
  const containsShoes = cart.some(item =>
    /shoe|sneaker|trainer|boot|heel|sandal|slipper/i.test(
      `${item.name || ''} ${item.category || ''} ${item.product_type || ''}`
    )
  );
  return containsShoes || count > 10
    ? 'Large is recommended because your order contains shoes or more than 10 items. You can still change the parcel size if needed.'
    : 'Standard is a good starting point for around five tops. If your clothing is bulky, you can choose Large instead.';
}

function updatePaxiSizeGuidance() {
  if (paxiSizeGuidance) paxiSizeGuidance.textContent = getPaxiRecommendation();
}

function calculatePaxiDeliveryFee() {
  if (!paxiService || !paxiParcelSize) return null;
  const rate = activeCourierRates.find(row =>
    String(row.courier).toUpperCase() === 'PAXI' &&
    row.service_code === paxiService.value &&
    String(row.parcel_size).toUpperCase() === paxiParcelSize.value &&
    Number(row.base_cost) >= 0
  );
  if (!rate || courierHandlingBuffer === null) return null;
  return Number(rate.base_cost) + courierHandlingBuffer;
}

async function loadCourierPricing() {
  if (!supabaseClient) return;
  try {
    const [ratesResult, settingsResult] = await Promise.all([
      supabaseClient.from('courier_rates')
        .select('courier, service_code, service_name, parcel_size, base_cost, is_active')
        .eq('is_active', true),
      supabaseClient.from('courier_settings').select('*')
    ]);

    if (ratesResult.error) throw ratesResult.error;
    activeCourierRates = Array.isArray(ratesResult.data) ? ratesResult.data : [];

    if (!settingsResult.error && Array.isArray(settingsResult.data)) {
      for (const row of settingsResult.data) {
        const entries = Object.entries(row || {});
        for (const [key, value] of entries) {
          if (/handling|buffer/i.test(key) && Number.isFinite(Number(value)) && value !== null && value !== '') {
            courierHandlingBuffer = Number(value);
            break;
          }
        }

        // Also support key/value-style settings tables.
        if (courierHandlingBuffer === null) {
          const descriptor = entries.map(([key, value]) => `${key} ${value}`).join(' ').toLowerCase();
          if (/handling.{0,20}buffer|buffer.{0,20}handling|handling fee/.test(descriptor)) {
            const numericValue = entries
              .filter(([key, value]) => !/id|created|updated|key|name|type/i.test(key))
              .map(([, value]) => Number(value))
              .find(value => Number.isFinite(value) && value >= 0);
            if (numericValue !== undefined) courierHandlingBuffer = numericValue;
          }
        }
        if (courierHandlingBuffer !== null) break;
      }
    }
  } catch (error) {
    console.error('Could not load courier pricing:', error);
    activeCourierRates = [];
    courierHandlingBuffer = null;
  }
}

function calculatePudoDeliveryFee() {
  if (!pudoService || !pudoParcelSize) return null;
  const rate = activeCourierRates.find(row =>
    String(row.courier).toUpperCase() === 'PUDO' &&
    row.service_code === pudoService.value &&
    String(row.parcel_size).toUpperCase() === pudoParcelSize.value &&
    Number(row.base_cost) >= 0
  );
  if (!rate || courierHandlingBuffer === null) return null;
  return Number(rate.base_cost) + courierHandlingBuffer;
}

function updateCheckoutDeliverySummary() {
  const delivery = document.getElementById('checkout-summary-delivery');
  const total = document.getElementById('checkout-summary-total');
  const note = document.getElementById('checkout-summary-delivery-note');
  if (!delivery || !total || !note) return;

  const subtotal = cart.reduce((sum, item) =>
    sum + (Number(item.price) || 0) * (Number(item.quantity) || 1), 0);

  if (checkoutFulfilment?.value === 'collection') {
    delivery.textContent = money(0);
    total.textContent = money(subtotal);
    note.textContent = 'Local collection has no courier delivery fee.';
    return;
  }

  if (checkoutFulfilment?.value === 'pudo') {
    const fee = calculatePudoDeliveryFee();
    if (fee === null) {
      delivery.textContent = 'Rate unavailable';
      total.textContent = 'To be confirmed';
      note.textContent = 'We could not retrieve the selected PUDO tariff and handling buffer. Please try again later or contact the shop.';
    } else {
      delivery.textContent = money(fee);
      total.textContent = money(subtotal + fee);
      note.textContent = `PUDO ${pudoService.options[pudoService.selectedIndex].text}, size ${pudoParcelSize.value}. Includes the shop handling buffer.`;
    }
    return;
  }

  delivery.textContent = 'To be calculated';
  total.textContent = 'To be confirmed';
  const fee = calculatePaxiDeliveryFee();
  if (fee === null) {
    delivery.textContent = 'Choose service';
    total.textContent = 'To be confirmed';
    note.textContent = 'Choose a PAXI service and parcel size. The delivery fee will be taken from the shop’s saved tariff plus the handling buffer.';
  } else {
    delivery.textContent = money(fee);
    total.textContent = money(subtotal + fee);
    const serviceLabel = paxiService.options[paxiService.selectedIndex].text;
    note.textContent = `PAXI ${serviceLabel}, ${paxiParcelSize.value === 'LARGE' ? 'Large' : 'Standard'} parcel. Includes the shop handling buffer.`;
  }
}

function updateCheckoutDestination() {
  if (!checkoutFulfilment || !checkoutDestinationGroup) return;
  const option = checkoutFulfilment.value;
  const needsDestination = option === 'pudo' || option === 'paxi';
  checkoutDestinationGroup.hidden = !needsDestination;
  const destination = document.getElementById('checkout-destination');
  if (destination) destination.required = needsDestination;
  if (pudoParcelOptions) pudoParcelOptions.hidden = option !== 'pudo';
  if (paxiParcelOptions) paxiParcelOptions.hidden = option !== 'paxi';
  if (paxiService) paxiService.required = option === 'paxi';
  if (paxiParcelSize) paxiParcelSize.required = option === 'paxi';
  if (option === 'pudo') updatePudoSizeGuidance();
  if (option === 'paxi') updatePaxiSizeGuidance();
  if (checkoutDestinationLabel) {
    checkoutDestinationLabel.firstChild.textContent = option === 'pudo'
      ? 'Preferred PUDO locker / point details'
      : 'Preferred PAXI point details';
  }
}

function openCheckout() {
  if (!cart.length) {
    showToast('Your shopping bag is empty. Add an item before checkout.');
    return;
  }
  if (!currentCustomerUser) {
    closeShoppingBag();
    document.getElementById('account-open')?.click();
    showToast('Please sign in before continuing to checkout.');
    return;
  }

  const profile = document.getElementById('customer-profile-form');
  document.getElementById('checkout-full-name').value = profile?.elements.full_name.value || currentCustomerUser.user_metadata?.full_name || '';
  document.getElementById('checkout-email').value = currentCustomerUser.email || '';
  document.getElementById('checkout-phone').value = profile?.elements.phone.value || currentCustomerUser.user_metadata?.phone || '';
  document.getElementById('checkout-summary-subtotal').textContent = money(cart.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 1), 0));

  checkoutForm?.elements.destination_details && (checkoutForm.elements.destination_details.value = '');
  checkoutForm?.elements.customer_notes && (checkoutForm.elements.customer_notes.value = '');
  // Courier pricing is only needed in the customer checkout, never during admin sign-in.
  loadCourierPricing().then(updateCheckoutDeliverySummary);
  updateCheckoutDestination();
  if (checkoutDetailsStep) checkoutDetailsStep.hidden = false;
  if (checkoutSummaryStep) checkoutSummaryStep.hidden = true;
  closeShoppingBag();
  checkoutOverlay?.classList.add('is-open');
  checkoutOverlay?.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function closeCheckout() {
  checkoutOverlay?.classList.remove('is-open');
  checkoutOverlay?.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

document.getElementById('cart-checkout')?.addEventListener('click', openCheckout);
function renderCheckoutOrderSummary() {
  const itemsContainer = document.getElementById('checkout-summary-items');
  if (!itemsContainer) return;

  itemsContainer.replaceChildren();
  cart.forEach(item => {
    const row = document.createElement('div');
    row.className = 'checkout-summary-item';
    const description = document.createElement('span');
    description.textContent = `${item.name || 'Selected item'}${item.size ? ` · Size ${item.size}` : ''}`;
    const price = document.createElement('strong');
    price.textContent = money((Number(item.price) || 0) * (Number(item.quantity) || 1));
    row.append(description, price);
    itemsContainer.append(row);
  });

  const subtotal = cart.reduce((sum, item) =>
    sum + (Number(item.price) || 0) * (Number(item.quantity) || 1), 0);
  document.getElementById('checkout-summary-subtotal').textContent = money(subtotal);
  updateCheckoutDeliverySummary();
}


checkoutFulfilment?.addEventListener('change', () => {
  updateCheckoutDestination();
  updateCheckoutDeliverySummary();
});
pudoService?.addEventListener('change', updateCheckoutDeliverySummary);
pudoParcelSize?.addEventListener('change', () => {
  updatePudoSizeGuidance();
  updateCheckoutDeliverySummary();
});
paxiService?.addEventListener('change', updateCheckoutDeliverySummary);
paxiParcelSize?.addEventListener('change', () => {
  updatePaxiSizeGuidance();
  updateCheckoutDeliverySummary();
});

checkoutForm?.addEventListener('submit', event => {
  event.preventDefault();
  if (!checkoutForm.reportValidity()) return;
  renderCheckoutOrderSummary();
  if (checkoutDetailsStep) checkoutDetailsStep.hidden = true;
  if (checkoutSummaryStep) checkoutSummaryStep.hidden = false;
  checkoutSummaryStep?.scrollIntoView({ block: 'start' });
});


async function submitCustomerOrder() {
  const button = document.getElementById('checkout-place-order');
  const message = document.getElementById('checkout-order-message');
  const actions = document.getElementById('checkout-summary-actions');
  if (!button || !message || !actions) return;

  if (!customerSupabaseClient || !currentCustomerUser) {
    message.textContent = 'Please sign in again before placing your order.';
    message.classList.add('error');
    return;
  }
  if (!cart.length) {
    message.textContent = 'Your shopping bag is empty. Please add an item before placing an order.';
    message.classList.add('error');
    return;
  }

  const fulfilmentType = checkoutFulfilment?.value;
  const destination = document.getElementById('checkout-destination')?.value.trim() || '';
  const serviceCode = fulfilmentType === 'pudo'
    ? pudoService?.value
    : fulfilmentType === 'paxi' ? paxiService?.value : null;
  const parcelSize = fulfilmentType === 'pudo'
    ? pudoParcelSize?.value
    : fulfilmentType === 'paxi' ? paxiParcelSize?.value : null;

  if ((fulfilmentType === 'pudo' || fulfilmentType === 'paxi') && !destination) {
    message.textContent = 'Please enter your delivery destination before placing your order.';
    message.classList.add('error');
    return;
  }
  if (fulfilmentType === 'pudo' && calculatePudoDeliveryFee() === null) {
    message.textContent = 'The selected PUDO tariff is unavailable. Please review your delivery option.';
    message.classList.add('error');
    return;
  }
  if (fulfilmentType === 'paxi' && calculatePaxiDeliveryFee() === null) {
    message.textContent = 'Please choose a valid PAXI service and parcel size.';
    message.classList.add('error');
    return;
  }

  button.disabled = true;
  button.textContent = 'Placing order…';
  message.classList.remove('error');
  message.textContent = 'Securely submitting your order…';

  try {
    const { data: sessionData, error: sessionError } = await customerSupabaseClient.auth.getSession();
    if (sessionError) throw sessionError;
    const accessToken = sessionData?.session?.access_token;
    if (!accessToken) throw new Error('Your session has expired. Please sign in again.');

    const response = await fetch(
      `${window.HEY_SONNEBLOM_SUPABASE_URL}/functions/v1/create-customer-order`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': window.HEY_SONNEBLOM_SUPABASE_KEY,
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          fulfilment_type: fulfilmentType,
          destination,
          customer_notes: document.getElementById('checkout-notes')?.value.trim() || '',
          courier_service_code: serviceCode,
          parcel_size: parcelSize,
          items: cart.map(item => ({
            product_id: item.id,
            quantity: Number(item.quantity) || 1
          }))
        })
      }
    );

    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) {
      throw new Error(result.error || 'We could not place your order. Please try again.');
    }

    const order = result.order || {};
    const orderRef = order.order_ref || order.order?.order_ref || 'Order received';
    clearShoppingBag();
    message.classList.remove('error');
    message.textContent = `${orderRef} has been placed successfully. Your selected garments are reserved for 48 hours. Please contact the shop for payment arrangements.`;
    button.hidden = true;
    document.getElementById('checkout-edit-details')?.setAttribute('hidden', '');
    document.getElementById('checkout-summary-back-to-bag')?.setAttribute('hidden', '');
  } catch (error) {
    console.error('Customer order submission error:', error);
    message.classList.add('error');
    message.textContent = error.message || 'An unexpected error occurred while placing your order.';
    button.disabled = false;
    button.textContent = 'Try placing order again';
  }
}

document.getElementById('checkout-place-order')?.addEventListener('click', submitCustomerOrder);

document.getElementById('checkout-edit-details')?.addEventListener('click', () => {
  if (checkoutSummaryStep) checkoutSummaryStep.hidden = true;
  if (checkoutDetailsStep) checkoutDetailsStep.hidden = false;
  checkoutPanelScrollTop();
});

function checkoutPanelScrollTop() {
  checkoutOverlay?.querySelector('.checkout-panel')?.scrollTo({ top: 0, behavior: 'smooth' });
}

document.getElementById('checkout-summary-back-to-bag')?.addEventListener('click', () => {
  closeCheckout();
  renderShoppingBag();
  cartOverlay?.classList.add('is-open');
  cartOverlay?.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
});
checkoutFulfilment?.addEventListener('change', updateCheckoutDestination);
document.getElementById('checkout-close')?.addEventListener('click', closeCheckout);
document.getElementById('checkout-back-to-bag')?.addEventListener('click', () => {
  closeCheckout();
  renderShoppingBag();
  cartOverlay?.classList.add('is-open');
  cartOverlay?.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
});
checkoutOverlay?.addEventListener('click', event => {
  if (event.target === checkoutOverlay) closeCheckout();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && checkoutOverlay?.classList.contains('is-open')) closeCheckout();
});

cartOverlay?.addEventListener('click', (event) => {
  if (event.target === cartOverlay) {
    closeShoppingBag();
  }
});


  // A customer-account initialisation error must not prevent public browsing.
  try {
    initCustomerAuth();
  } catch (error) {
    logShopIssue('customer-auth-init', error);
    setCustomerMessage('Customer accounts are temporarily unavailable. Please try again later.', true);
  }
  loadPublicProducts();
}
function setAdminMessage(message, isError = false) {
  const el = document.getElementById('admin-message');
  if (!el) return;
  el.textContent = message;
  el.classList.toggle('error', isError);
}

async function loadAdminDashboard() {
  const { data: products, error } = await supabaseClient
    .from('products')
    .select('id, product_ref, name, brand, category_id, size, price, status, featured, created_at, product_images(image_url, display_order)')
    .order('created_at', { ascending: false });

  if (error) throw error;

  const counts = {
    available: products.filter(p => p.status === 'available').length,
    reserved: products.filter(p => p.status === 'reserved').length,
    sold: products.filter(p => p.status === 'sold').length
  };

  document.getElementById('count-available').textContent = counts.available;
  document.getElementById('count-reserved').textContent = counts.reserved;
  document.getElementById('count-sold').textContent = counts.sold;

  const list = document.getElementById('admin-product-list');
  list.replaceChildren();

  if (!products.length) {
    list.innerHTML = '<p>No products yet. Add your first lovely find above. 🌻</p>';
    return;
  }

  products.forEach(product => {
    const row = document.createElement('article');
    row.className = 'admin-product-row';

    const photo = product.product_images?.sort((a,b) => a.display_order-b.display_order)[0]?.image_url;

    if (photo) {
      const img = document.createElement('img');
      img.src = photo;
      img.alt = '';
      row.append(img);
    } else {
      const placeholder = document.createElement('div');
      placeholder.className = 'admin-product-placeholder';
      placeholder.textContent = '🌻';
      row.append(placeholder);
    }

    const info = document.createElement('div');
    info.className = 'admin-product-details';

    const title = document.createElement('strong');
    title.textContent = `${product.product_ref} · ${product.name}`;

    const sub = document.createElement('small');
    sub.textContent = `${product.brand || 'No brand'} · ${product.size || 'No size'} · ${money(product.price)}`;

    info.append(title, sub);

    const status = document.createElement('span');
    status.className = 'status-pill';
    status.textContent = product.status;

    const actions = document.createElement('div');
    actions.className = 'admin-product-actions';

    const edit = document.createElement('button');
    edit.className = 'secondary-button';
    edit.type = 'button';
    edit.textContent = 'Edit';
    edit.addEventListener('click', () => fillProductForm(product));

    const del = document.createElement('button');
    del.className = 'danger-button';
    del.type = 'button';
    del.textContent = 'Delete';
    del.addEventListener('click', () => deleteProduct(product));

    actions.append(edit, del);
    row.append(info, status, actions);
    list.append(row);
  });
}

async function loadAdminOrders() {
  const list = document.getElementById('admin-order-list');
  const count = document.getElementById('count-new-orders');
  if (!list) return;

  list.replaceChildren();
  const loading = document.createElement('p');
  loading.className = 'loading-note';
  loading.textContent = 'Loading orders…';
  list.append(loading);

  try {
    const { data: orders, error } = await supabaseClient
      .from('orders')
      .select('id, order_ref, customer_name, customer_phone, customer_email, fulfilment_type, delivery_address, collection_point, delivery_fee, subtotal, total, status, tracking_number, customer_notes, created_at, reservation_expires_at, order_items(product_ref, product_name, size, unit_price, quantity)')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const rows = orders || [];
    if (count) count.textContent = rows.filter(order => order.status === 'pending').length;
    list.replaceChildren();

    if (!rows.length) {
      const empty = document.createElement('p');
      empty.className = 'empty-note';
      empty.textContent = 'No customer orders have been placed yet.';
      list.append(empty);
      return;
    }

    rows.forEach(order => {
      const card = document.createElement('article');
      card.className = 'admin-order-card';

      const heading = document.createElement('div');
      heading.className = 'admin-order-heading';
      const title = document.createElement('strong');
      title.textContent = order.order_ref || `Order ${String(order.id).slice(0, 8)}`;
      const status = document.createElement('span');
      status.className = 'status-pill';
      status.textContent = String(order.status || 'unknown').replaceAll('_', ' ');
      heading.append(title, status);

      const date = document.createElement('small');
      date.className = 'admin-order-date';
      date.textContent = order.created_at ? new Date(order.created_at).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' }) : 'Date not available';

      const customer = document.createElement('div');
      customer.className = 'admin-order-customer';
      const customerName = document.createElement('strong');
      customerName.textContent = order.customer_name || 'Customer name not available';
      const contact = document.createElement('small');
      contact.textContent = [order.customer_phone, order.customer_email].filter(Boolean).join(' · ') || 'No contact details recorded';
      customer.append(customerName, contact);

      const fulfilment = document.createElement('p');
      fulfilment.className = 'admin-order-fulfilment';
      const method = String(order.fulfilment_type || 'not specified').toUpperCase();
      const destination = order.fulfilment_type === 'collection'
        ? (order.collection_point || 'Local collection')
        : (order.delivery_address || order.collection_point || 'Delivery destination not recorded');
      fulfilment.textContent = `${method} · ${destination}`;

      const items = document.createElement('ul');
      items.className = 'admin-order-items';
      (order.order_items || []).forEach(item => {
        const li = document.createElement('li');
        const itemName = item.product_ref ? `${item.product_ref} · ${item.product_name || 'Item'}` : (item.product_name || 'Item');
        li.textContent = `${itemName} · Size ${item.size || 'N/A'} · Qty ${item.quantity || 1} · ${money(item.unit_price || 0)}`;
        items.append(li);
      });
      if (!order.order_items?.length) {
        const li = document.createElement('li');
        li.textContent = 'No order items returned';
        items.append(li);
      }

      const totals = document.createElement('div');
      totals.className = 'admin-order-totals';
      const subtotal = document.createElement('span');
      subtotal.textContent = `Subtotal: ${money(order.subtotal || 0)}`;
      const delivery = document.createElement('span');
      delivery.textContent = `Delivery: ${money(order.delivery_fee || 0)}`;
      const total = document.createElement('strong');
      total.textContent = `Total: ${money(order.total || 0)}`;
      totals.append(subtotal, delivery, total);

      card.append(heading, date, customer, fulfilment, items, totals);
      if (order.tracking_number) {
        const tracking = document.createElement('small');
        tracking.className = 'admin-order-extra';
        tracking.textContent = `Tracking: ${order.tracking_number}`;
        card.append(tracking);
      }
      if (order.customer_notes) {
        const notes = document.createElement('small');
        notes.className = 'admin-order-extra';
        notes.textContent = `Customer note: ${order.customer_notes}`;
        card.append(notes);
      }
      list.append(card);
    });
  } catch (error) {
    console.error('Could not load admin orders:', error);
    list.replaceChildren();
    const message = document.createElement('p');
    message.className = 'admin-orders-error';
    message.textContent = `Orders could not be loaded: ${error.message}. Check the orders and order_items admin read policies and the column names.`;
    list.append(message);
    if (count) count.textContent = '—';
  }
}

function fillProductForm(product) {
  const form = document.getElementById('product-form');

  form.elements.product_id.value = product.id;
  form.elements.name.value = product.name || '';
  form.elements.brand.value = product.brand || '';
  form.elements.category_id.value = product.category_id || '';
  form.elements.size.value = product.size || '';
  form.elements.price.value = product.price || '';
  form.elements.description.value = product.description || '';
  form.elements.status.value = product.status || 'draft';
  form.elements.featured.checked = !!product.featured;

  document.getElementById('form-heading').textContent = `Edit ${product.product_ref}`;
  window.scrollTo({ top: form.offsetTop - 100, behavior: 'smooth' });
}

async function deleteProduct(product) {
  if (!window.confirm(`Delete ${product.product_ref} · ${product.name}? This cannot be undone.`)) return;

  try {
    const { error } = await supabaseClient.from('products').delete().eq('id', product.id);
    if (error) throw error;

    showToast('Product deleted.');
    await loadAdminDashboard();
  } catch (error) {
    console.error(error);
    showToast(error.message || 'Could not delete product.');
  }
}

async function uploadProductImages(productId, files) {
  const uploaded = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error(`${file.name}: use JPG, PNG or WEBP images.`);
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new Error(`${file.name}: image must be 5 MB or smaller.`);
    }

    const safeName = file.name.toLowerCase().replace(/[^a-z0-9.-]/g, '-');
    const path = `${productId}/${Date.now()}-${i}-${safeName}`;

    const { error: uploadError } = await supabaseClient.storage.from('product-images').upload(path, file, {
      cacheControl: '3600', upsert: false, contentType: file.type
    });

    if (uploadError) throw uploadError;

    const { data } = supabaseClient.storage.from('product-images').getPublicUrl(path);

    const { error: insertError } = await supabaseClient.from('product_images').insert({
      product_id: productId, image_url: data.publicUrl, display_order: i
    });

    if (insertError) throw insertError;
    uploaded.push(path);
  }

  return uploaded;
}

async function loadCategories() {
  const select = document.getElementById('category-select');

  const { data, error } = await supabaseClient
    .from('categories')
    .select('id,name')
    .eq('active', true)
    .order('name');

  if (error) throw error;

  select.innerHTML = '<option value="">Choose a category</option>';

  (data || []).forEach(category => {
    const option = document.createElement('option');
    option.value = category.id;
    option.textContent = category.name;
    select.append(option);
  });
}

async function initAdmin() {
  const loginPanel = document.getElementById('login-panel');
  const dashboard = document.getElementById('dashboard-content');

  const { data: { session } } = await supabaseClient.auth.getSession();

  if (!session) {
    loginPanel.hidden = false;
    dashboard.hidden = true;
    return;
  }

  const { data: profile, error } = await supabaseClient
    .from('profiles')
    .select('full_name, role')
    .eq('id', session.user.id)
    .single();

  console.log('SIGNED-IN USER:', session.user);
  console.log('PROFILE RESULT:', profile);
  console.log('PROFILE ERROR:', error);
  console.log('PROFILE ROLE:', profile?.role);
  console.log('USER ID:', session.user.id);

  if (error) {
    setAdminMessage(
      `Could not retrieve administrator profile: ${error.message}`,
      true
    );
    return;
  }

  if (String(profile?.role || '').trim().toLowerCase() !== 'admin') {
    setAdminMessage(
      `Administrator access denied. Role received: ${profile?.role || 'No role found'}`,
      true
    );
    return;
  }

  loginPanel.hidden = true;
  dashboard.hidden = false;
  document.getElementById('admin-heading').textContent = `Good day, ${profile.full_name || session.user.email}`;
  document.getElementById('admin-email').textContent = session.user.email;

  await loadCategories();
  await loadAdminDashboard();
  await loadAdminOrders();
}

async function main() {
  // Connect the account icon before attempting the main database connection.
  initCustomerAccountModal();

  try {
    initSupabase();

    if (document.body.classList.contains('admin-page')) {

      document.getElementById('login-form')?.addEventListener('submit', async event => {
        event.preventDefault();

        const form = event.currentTarget;
        setAdminMessage('Signing in…');

        const { error } = await supabaseClient.auth.signInWithPassword({
          email: form.elements.email.value.trim(),
          password: form.elements.password.value
        });

        if (error) return setAdminMessage(error.message, true);
        await initAdmin();
      });

      document.getElementById('refresh-orders-button')?.addEventListener('click', loadAdminOrders);

      document.getElementById('logout-button')?.addEventListener('click', async () => {
        await supabaseClient.auth.signOut();
        window.location.reload();
      });

      document.getElementById('product-form')?.addEventListener('submit', async event => {
        event.preventDefault();

        const form = event.currentTarget;
        const saveButton = form.querySelector('[type="submit"]');
        saveButton.disabled = true;

        try {
          const payload = {
            name: form.elements.name.value.trim(),
            brand: form.elements.brand.value.trim() || null,
            category_id: form.elements.category_id.value || null,
            size: form.elements.size.value.trim() || null,
            price: Number(form.elements.price.value),
            description: form.elements.description.value.trim() || null,
            status: form.elements.status.value,
            featured: form.elements.featured.checked
          };

          const id = form.elements.product_id.value;
          let productId = id;

          if (id) {
            const { error } = await supabaseClient.from('products').update(payload).eq('id', id);
            if (error) throw error;
          } else {
            const { data, error } = await supabaseClient.from('products').insert(payload).select('id').single();
            if (error) throw error;
            productId = data.id;
          }

          const files = [...form.elements.photos.files];
          if (files.length) await uploadProductImages(productId, files);

          form.reset();
          form.elements.product_id.value = '';
          document.getElementById('form-heading').textContent = 'Add a product';
          setAdminMessage('Product saved successfully.');
          showToast('Your product has been saved.');

          await loadAdminDashboard();
        } catch (error) {
          console.error(error);
          setAdminMessage(error.message || 'Could not save product.', true);
        } finally {
          saveButton.disabled = false;
        }
      });

      document.getElementById('cancel-edit')?.addEventListener('click', () => {
        const form = document.getElementById('product-form');
        form.reset();
        form.elements.product_id.value = '';
        document.getElementById('form-heading').textContent = 'Add a product';
      });

      // Load the dashboard after all event listeners are ready.
      try {
        await initAdmin();
      } catch (error) {
        console.error('Admin dashboard initialisation error:', error);
        setAdminMessage(
          `Dashboard could not finish loading: ${error.message}`,
          true
        );
      }
    } else {
      initShop();
    }
  } catch (error) {
    logShopIssue('page-init', error);
    const code = ['HS-SDK', 'HS-CONFIG'].includes(error?.code) ? error.code : 'HS-CLIENT';
    showCatalogueFailure(code);
    if (document.body.classList.contains('admin-page')) {
      const loginPanel = document.getElementById('login-panel');
      const dashboard = document.getElementById('dashboard-content');
      if (loginPanel) loginPanel.hidden = false;
      if (dashboard) dashboard.hidden = true;
      setAdminMessage('The shop connection could not initialise (' + code + '). Please refresh and try again.', true);
    }
    showToast('The shop could not connect (' + code + '). Please refresh and try again.');
  }
}

document.addEventListener('DOMContentLoaded', main);
