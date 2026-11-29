import { track, item, ecommerce } from './analytics.js';
import { getCart, saveCart, getCoupon, applyCoupon, clearCoupon, clearCart, getOrders, saveOrder, getStats, incrementStat, calculate } from './store.js';

const app = document.querySelector('#app');
const toast = document.querySelector('#toast');
const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const attr = escape;
let products = [];
let observer;
let toastTimer;

const artShapes = {
  tote: '<path d="M70 105h100l-8 113H78z"/><path d="M93 111V83c0-31 54-31 54 0v28" fill="none" stroke="currentColor" stroke-width="8"/>',
  bag: '<rect x="57" y="106" width="126" height="107" rx="18"/><path d="M88 111V91c0-32 64-32 64 0v20" fill="none" stroke="currentColor" stroke-width="8"/><path d="M65 150h110" fill="none" stroke="#fff" opacity=".3" stroke-width="3"/>',
  pouch: '<rect x="57" y="117" width="126" height="83" rx="14"/><path d="M62 132h116" stroke="#fff" opacity=".5" stroke-width="3"/>',
  mug: '<path d="M67 105h96v73c0 25-16 38-48 38s-48-13-48-38z"/><path d="M160 121h12c30 0 30 48-10 48" fill="none" stroke="currentColor" stroke-width="11"/><path d="M82 112v91m17-91v100m17-100v103m17-103v100m17-100v91" stroke="#fff" opacity=".2" stroke-width="3"/>',
  vase: '<path d="M95 66h50v40c0 17 26 33 26 69 0 28-17 43-51 43s-51-15-51-43c0-36 26-52 26-69z"/>',
  throw: '<path d="M55 92q65-22 130 0v113q-65-22-130 0z"/><path d="M65 111q55-18 110 0M65 131q55-18 110 0M65 151q55-18 110 0M65 171q55-18 110 0" fill="none" stroke="#fff" opacity=".27" stroke-width="4"/>',
  bowl: '<path d="M51 137q4 78 69 78t69-78z"/><ellipse cx="120" cy="137" rx="69" ry="15" fill="#fff" opacity=".32"/>',
  book: '<path d="M66 70q53-15 108 0v145q-55-15-108 0z"/><path d="M81 69v144M90 95h55" fill="none" stroke="#fff" opacity=".35" stroke-width="3"/>',
  pen: '<path d="M80 197 152 77l15 9-72 120-23 16z"/><path d="m146 90 15 9" stroke="#fff" opacity=".5" stroke-width="4"/>',
  tray: '<rect x="53" y="91" width="134" height="118" rx="17"/><rect x="65" y="102" width="110" height="94" rx="10" fill="#fff" opacity=".2"/>',
  bottle: '<path d="M100 58h40v25l12 15v101q0 19-32 19t-32-19V98l12-15z"/><path d="M99 77h42" stroke="#fff" opacity=".4" stroke-width="4"/>',
  candle: '<path d="M78 115h84l-8 88q-34 25-68 0z"/><ellipse cx="120" cy="115" rx="42" ry="10" fill="#fff" opacity=".35"/><path d="M120 111V92" stroke="currentColor" stroke-width="3"/><path d="M120 88q-15-13 0-28 15 15 0 28" fill="#eab85f"/>',
  strap: '<path d="M72 105q0-34 48-34t48 34v68q0 34-48 34t-48-34z" fill="none" stroke="currentColor" stroke-width="18"/><path d="M96 105v70q0 15 24 15t24-15v-70" fill="none" stroke="currentColor" stroke-width="8"/>'
};

function artwork(product, large = false) {
  return `<div class="product-art ${attr(product.color)}${large ? ' art-large' : ''}" aria-label="Illustration of ${attr(product.name)}" role="img"><svg viewBox="0 0 240 270" aria-hidden="true">${artShapes[product.icon] || artShapes.bag}</svg><span class="art-caption">FIELDWORK / ${escape(product.category.toUpperCase())}</span></div>`;
}
function productLink(product, list, index) {
  return `<a class="product-card" href="#/product?id=${encodeURIComponent(product.id)}" data-select="${attr(product.id)}" data-list="${attr(list)}" data-index="${index}">
    ${artwork(product)}<div class="product-info"><div><span class="eyebrow">${escape(product.category)}</span><h3>${escape(product.name)}</h3></div><span class="rating">★ ${product.rating}</span></div>
    <div class="price-line"><strong>${money(product.price)}</strong><s>${money(product.compareAt)}</s><span>${Math.round((1 - product.price / product.compareAt) * 100)}% off</span></div></a>`;
}
function cards(list, name) {
  return list.map((product, index) => productLink(product, name, index)).join('');
}
function listEvent(list, name) {
  if (list.length) track('view_item_list', ecommerce(list.map((p, index) => item(p, 1, p.price, { index, item_list_name: name, item_list_id: name.toLowerCase().replace(/\s+/g, '_') })), { item_list_id: name.toLowerCase().replace(/\s+/g, '_'), item_list_name: name }));
}
function cartItems(calc) { return calc.pricedItems.map(line => item(line.product, line.quantity, line.unitPrice)); }
function cartEvent(event, calc, extra = {}) {
  track(event, ecommerce(cartItems(calc), { ...(calc.coupon ? { coupon: calc.coupon } : {}), ...extra }));
}
function updateCount() {
  document.querySelector('#cart-count').textContent = getCart().reduce((sum, line) => sum + line.quantity, 0);
}
function notify(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 2600);
}
function url() {
  const [route, query = ''] = location.hash.slice(1).split('?');
  return { route: route || '/', params: new URLSearchParams(query) };
}
function go(route) { location.hash = route; }
function heading(kicker, title, copy = '') {
  return `<div class="page-heading"><span class="eyebrow">${kicker}</span><h1>${title}</h1>${copy ? `<p>${copy}</p>` : ''}</div>`;
}
function sectionHead(kicker, title, link = '#/products', label = 'View all') {
  return `<div class="section-head"><div><span class="eyebrow">${kicker}</span><h2>${title}</h2></div><a class="text-link" href="${link}">${label} <span aria-hidden="true">↗</span></a></div>`;
}
function renderHome() {
  const featured = products.filter(p => p.featured).slice(0, 4);
  const best = [...products].sort((a, b) => b.popularity - a.popularity).slice(0, 4);
  app.innerHTML = `<section class="hero" data-promotion="everyday_edit" data-promotion-name="The everyday edit" data-creative="hero">
      <div class="hero-copy"><span class="eyebrow">THE EVERYDAY EDIT / 01</span><h1>Find joy in<br><em>the little things.</em></h1><p>Thoughtful essentials for the way you live, work, and wander.</p><a class="button button-dark" href="#/products" data-promotion-click>Explore the collection <span>↗</span></a><div class="hero-note"><span>✳</span> GOOD THINGS, MADE FOR EVERY DAY</div></div>
      <div class="hero-visual"><div class="hero-circle"></div>${artwork(products.find(p => p.id === 'FW-201'), true)}<div class="hero-tag"><span>THE ART OF</span><strong>everyday<br>living.</strong><span>EST. FOR YOU</span></div><div class="hero-index">01 / 04</div></div>
    </section>
    <div class="benefit-bar"><span>✳ &nbsp; CONSIDERED DESIGN</span><span>✳ &nbsp; MADE FOR EVERYDAY</span><span>✳ &nbsp; A LITTLE MORE JOY</span><span>✳ &nbsp; ALWAYS A DEMO</span></div>
    <section class="section container">${sectionHead('CURATED FOR YOU', 'The everyday favourites')}<div class="product-grid">${cards(featured, 'Featured products')}</div></section>
    <section class="category-section"><div class="container">${sectionHead('A PLACE FOR EVERYTHING', 'Shop by category')}<div class="category-grid">
      ${[['Living','FW-203','Make room for calm'],['Carry','FW-101','Take it all with you'],['Desk','FW-301','Make space to create'],['Wellness','FW-401','A moment for you']].map(([category,id,caption]) => `<a class="category-card" href="#/products?category=${category}">${artwork(products.find(p => p.id === id))}<div><span><strong>${category}</strong><small>${caption}</small></span><span class="round-arrow">↗</span></div></a>`).join('')}
    </div></div></section>
    <section class="section container">${sectionHead('THE PEOPLE HAVE SPOKEN', 'Best loved, for a reason')}<div class="product-grid">${cards(best, 'Best sellers')}</div></section>
    <section class="promo container" data-promotion="hello10" data-promotion-name="A little something for you" data-creative="coupon banner"><div><span class="eyebrow">A LITTLE SOMETHING FOR YOU</span><h2>Good things come<br><em>with a little extra.</em></h2><p>Take 10% off your demo order with code <strong>HELLO10</strong>.</p><a class="button button-dark" href="#/products" data-promotion-click>Find your favourites <span>↗</span></a></div><div class="promo-mark">✳<small>JUST FOR YOU</small></div></section>`;
  listEvent(featured, 'Featured products');
  listEvent(best, 'Best sellers');
  observePromotions();
}
function observePromotions() {
  observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const node = entry.target;
    track('view_promotion', ecommerce([], { promotion_id: node.dataset.promotion, promotion_name: node.dataset.promotionName, creative_name: node.dataset.creative, creative_slot: node.dataset.creative }));
    observer.unobserve(node);
  }), { threshold: 0.25 });
  app.querySelectorAll('[data-promotion]').forEach(node => observer.observe(node));
}
function renderProducts(params) {
  const category = params.get('category') || 'All';
  const query = params.get('q') || '';
  const sort = params.get('sort') || 'popular';
  let list = products.filter(p => (category === 'All' || p.category === category) && `${p.name} ${p.category} ${p.description}`.toLowerCase().includes(query.toLowerCase()));
  list = [...list].sort((a, b) => sort === 'price-asc' ? a.price - b.price : sort === 'price-desc' ? b.price - a.price : b.popularity - a.popularity);
  app.innerHTML = `<section class="container listing-page">${heading('THE FIELDWORK COLLECTION', 'Made for the everyday.', 'Good design, useful things, and little moments of joy.')}
    <div class="shop-toolbar"><div class="category-tabs" aria-label="Product categories">${['All','Living','Carry','Desk','Wellness'].map(c => `<a class="${c === category ? 'active' : ''}" href="#/products?${new URLSearchParams({ ...(c !== 'All' ? { category: c } : {}), ...(query ? { q: query } : {}), ...(sort !== 'popular' ? { sort } : {}) })}">${c}</a>`).join('')}</div>
    <form id="search-form" class="search-form" role="search"><label class="sr-only" for="search">Search products</label><input id="search" name="q" value="${attr(query)}" placeholder="Search products"><button aria-label="Search" type="submit">⌕</button></form></div>
    <div class="results-bar"><span>${list.length} ${list.length === 1 ? 'good thing' : 'good things'} ${query ? `for “${escape(query)}”` : ''}</span><label>Sort by <select id="sort"><option value="popular" ${sort === 'popular' ? 'selected' : ''}>Most popular</option><option value="price-asc" ${sort === 'price-asc' ? 'selected' : ''}>Price: low to high</option><option value="price-desc" ${sort === 'price-desc' ? 'selected' : ''}>Price: high to low</option></select></label></div>
    ${list.length ? `<div class="product-grid">${cards(list, 'Shop all')}</div>` : `<div class="empty-state"><h2>No matches just yet.</h2><p>Try a different search or explore all products.</p><a class="button button-dark" href="#/products">View all products ↗</a></div>`}</section>`;
  listEvent(list, 'Shop all');
  document.querySelector('#search-form').addEventListener('submit', event => {
    event.preventDefault();
    const term = document.querySelector('#search').value.trim();
    if (term) { track('search', { search_term: term }); incrementStat('searches'); }
    const next = new URLSearchParams({ ...(category !== 'All' ? { category } : {}), ...(term ? { q: term } : {}), ...(sort !== 'popular' ? { sort } : {}) });
    const hash = `#/products${next.size ? `?${next}` : ''}`;
    if (location.hash === hash) renderProducts(next); else location.hash = hash;
  });
  document.querySelector('#sort').addEventListener('change', event => {
    const next = new URLSearchParams({ ...(category !== 'All' ? { category } : {}), ...(query ? { q: query } : {}), ...(event.target.value !== 'popular' ? { sort: event.target.value } : {}) });
    go(`/products${next.size ? `?${next}` : ''}`);
  });
}
function renderProduct(params) {
  const product = products.find(p => p.id === params.get('id'));
  if (!product) { app.innerHTML = `<div class="container empty-state"><h1>We couldn't find that product.</h1><a class="button button-dark" href="#/products">Back to the shop ↗</a></div>`; return; }
  const related = products.filter(p => p.category === product.category && p.id !== product.id).slice(0, 4);
  app.innerHTML = `<section class="container product-page"><div class="breadcrumbs"><a href="#/">Home</a> / <a href="#/products">Shop</a> / ${escape(product.name)}</div>
    <div class="product-detail">${artwork(product, true)}<div class="detail-copy"><span class="eyebrow">${escape(product.category)} / THE EVERYDAY COLLECTION</span><h1>${escape(product.name)}</h1><div class="detail-rating">★ ★ ★ ★ ★ <span>${product.rating} / 5 · Customer favourite</span></div>
    <div class="detail-price"><strong>${money(product.price)}</strong><s>${money(product.compareAt)}</s><span>${Math.round((1 - product.price / product.compareAt) * 100)}% OFF</span></div><p>${escape(product.description)} Designed to bring a little more ease to your everyday.</p><div class="availability"><i></i> In stock & ready for your demo bag</div>
    <label class="quantity-label" for="product-quantity">QUANTITY</label><div class="buy-row"><div class="quantity-control"><button type="button" data-detail-quantity="-1" aria-label="Decrease quantity">−</button><input id="product-quantity" type="number" min="1" max="99" value="1" aria-label="Quantity"><button type="button" data-detail-quantity="1" aria-label="Increase quantity">+</button></div><button class="button button-dark add-button" data-add="${attr(product.id)}">Add to bag <span>↗</span></button></div>
    <div class="detail-footnotes"><span>✳ &nbsp; Thoughtfully designed</span><span>✳ &nbsp; Demo store, real learning</span></div></div></div>
    <div class="related">${sectionHead('YOU MIGHT ALSO LIKE', 'More good things')}<div class="product-grid">${cards(related, 'Related products')}</div></div></section>`;
  track('view_item', ecommerce([item(product)]));
  listEvent(related, 'Related products');
}
function totals(calc, includeTotal = true) {
  return `<div class="totals-row"><span>Subtotal</span><span>${money(calc.subtotal)}</span></div><div class="totals-row"><span>Discount${calc.coupon ? ` (${escape(calc.coupon)})` : ''}</span><span>− ${money(calc.discount)}</span></div><div class="totals-row"><span>Estimated tax (5%)</span><span>${money(calc.tax)}</span></div><div class="totals-row"><span>Shipping</span><span>${calc.shipping ? money(calc.shipping) : 'Free'}</span></div>${includeTotal ? `<div class="totals-row total"><strong>Total</strong><strong>${money(calc.total)}</strong></div>` : ''}`;
}
function summary(calc, action = '') {
  return `<aside class="summary"><span class="eyebrow">THE DETAILS</span><h2>Order summary</h2>${totals(calc)}${action}<p class="summary-note">Demo only. No real payment or order will be processed.</p></aside>`;
}
function renderCart() {
  const calc = calculate(getCart(), products);
  const count = getCart().reduce((sum, line) => sum + line.quantity, 0);
  if (!suppressCartView) {
    track('view_cart', ecommerce(cartItems(calc), calc.coupon ? { coupon: calc.coupon } : {}));
    incrementStat('cartViews');
  }
  app.innerHTML = `<section class="container utility-page">${heading('YOUR EVERYDAY FINDS', 'Your bag.', `${count} ${count === 1 ? 'item' : 'items'} in your bag`)}
    ${calc.lines.length ? `<div class="checkout-layout"><div><div class="cart-items">${calc.lines.map(({product,quantity}) => `<div class="cart-row"><a href="#/product?id=${encodeURIComponent(product.id)}">${artwork(product)}</a><div class="cart-item-copy"><span class="eyebrow">${escape(product.category)}</span><h3><a href="#/product?id=${encodeURIComponent(product.id)}">${escape(product.name)}</a></h3><strong>${money(product.price)}</strong><button class="remove-link" data-remove="${attr(product.id)}">Remove</button></div><div class="cart-row-right"><strong>${money(product.price * quantity)}</strong><div class="quantity-control small"><button data-cart-change="${attr(product.id)}" data-delta="-1" aria-label="Decrease ${attr(product.name)} quantity">−</button><span>${quantity}</span><button data-cart-change="${attr(product.id)}" data-delta="1" aria-label="Increase ${attr(product.name)} quantity">+</button></div></div></div>`).join('')}</div>
    <div class="coupon-box"><div><strong>Have a little something?</strong><p>Try HELLO10 or FIELD15 for a demo discount.</p></div><form id="coupon-form"><label class="sr-only" for="coupon">Coupon code</label><input id="coupon" value="${attr(calc.coupon)}" placeholder="Coupon code"><button type="submit">Apply</button></form>${calc.coupon ? '<button class="remove-link" id="remove-coupon">Remove coupon</button>' : ''}<p id="coupon-message" role="status"></p></div></div>
    ${summary(calc, '<a class="button button-dark full-width" href="#/checkout">Continue to checkout <span>↗</span></a><a class="subtle-link" href="#/products">Continue shopping</a>')}</div>` : `<div class="empty-state"><div class="empty-icon">✳</div><h2>Your bag is taking a breather.</h2><p>Fill it with a few good things.</p><a class="button button-dark" href="#/products">Explore the collection ↗</a></div>`}</section>`;
  const couponForm = document.querySelector('#coupon-form');
  if (couponForm) couponForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!applyCoupon(document.querySelector('#coupon').value)) { document.querySelector('#coupon-message').textContent = 'That demo code is not valid. Try HELLO10 or FIELD15.'; return; }
    notify('Demo coupon applied'); renderCartWithoutView();
  });
  document.querySelector('#remove-coupon')?.addEventListener('click', () => { clearCoupon(); renderCartWithoutView(); });
}
// Cart updates should not be counted as another page view.
function renderCartWithoutView() {
  suppressCartView = true;
  try { renderCart(); } finally { suppressCartView = false; }
}
let suppressCartView = false;

function renderCheckout() {
  const calc = calculate(getCart(), products);
  if (!calc.lines.length) {
    app.innerHTML = `<section class="container empty-state"><h1>Your bag is empty.</h1><p>Add something before starting checkout.</p><a class="button button-dark" href="#/products">Explore the collection ↗</a></section>`;
    return;
  }
  cartEvent('begin_checkout', calc);
  incrementStat('checkoutStarts');
  app.innerHTML = `<section class="container utility-page">${heading('ALMOST THERE', 'Checkout.', 'A safe little practice run. Please use fictional information.')}
    <div class="checkout-layout"><div class="checkout-form">
      <form id="shipping-form"><div class="form-header"><div><span class="eyebrow">STEP 01</span><h2>Shipping information</h2></div><button type="button" class="text-link" id="edit-shipping" hidden>Edit</button></div>
      <fieldset id="shipping-fields"><div class="form-grid"><label>First name<input name="firstName" required autocomplete="given-name" placeholder="Demo"></label><label>Last name<input name="lastName" required autocomplete="family-name" placeholder="Customer"></label><label class="span-two">Email address<input name="email" type="email" required autocomplete="email" placeholder="demo@example.com"></label><label class="span-two">Address<input name="address" required autocomplete="street-address" placeholder="123 Example Street"></label><label>City<input name="city" required autocomplete="address-level2" placeholder="Mumbai"></label><label>State<input name="state" required autocomplete="address-level1" placeholder="Maharashtra"></label><label>PIN code<input name="postal" required pattern="[0-9]{6}" inputmode="numeric" autocomplete="postal-code" placeholder="400001"></label><label>Country<input value="India" readonly></label></div>
      <p class="form-note">Use fictional details. Contact and address information is not stored or sent to the data layer.</p><button class="button button-dark" type="submit">Continue to payment <span>↗</span></button></fieldset></form>
      <div id="payment-section" class="payment-section" hidden><span class="eyebrow">STEP 02</span><h2>Demo payment</h2><p>No payment details are collected and no money changes hands.</p>
        <label class="payment-option"><input type="radio" name="payment" value="Demo card"> <span>Demo card <small>No card number required</small></span></label>
        <label class="payment-option"><input type="radio" name="payment" value="Demo UPI"> <span>Demo UPI <small>No UPI ID required</small></span></label>
        <label class="payment-option"><input type="radio" name="payment" value="Demo cash on delivery"> <span>Demo cash on delivery <small>No delivery will be made</small></span></label>
        <button id="place-order" class="button button-dark full-width" type="button" disabled>Place demo order <span>↗</span></button><p id="checkout-error" class="error" role="alert"></p></div>
    </div>${summary(calc, `<div class="checkout-summary-items">${calc.lines.map(({product,quantity}) => `<div><span>${escape(product.name)} × ${quantity}</span><span>${money(product.price * quantity)}</span></div>`).join('')}</div>`)}</div></section>`;
  let shippingSubmitted = false;
  let payment = '';
  const fields = document.querySelector('#shipping-fields');
  const edit = document.querySelector('#edit-shipping');
  const paymentSection = document.querySelector('#payment-section');
  const place = document.querySelector('#place-order');
  document.querySelector('#shipping-form').addEventListener('submit', event => {
    event.preventDefault();
    shippingSubmitted = true;
    fields.disabled = true;
    edit.hidden = false;
    paymentSection.hidden = false;
    cartEvent('add_shipping_info', calc, { shipping_tier: 'Standard' });
  });
  edit.addEventListener('click', () => {
    shippingSubmitted = false;
    payment = '';
    fields.disabled = false;
    edit.hidden = true;
    paymentSection.hidden = true;
    place.disabled = true;
    paymentSection.querySelectorAll('input[name="payment"]').forEach(input => { input.checked = false; });
  });
  paymentSection.addEventListener('change', event => {
    if (event.target.name !== 'payment') return;
    payment = event.target.value;
    place.disabled = false;
    cartEvent('add_payment_info', calc, { payment_type: payment });
  });
  place.addEventListener('click', () => {
    if (!shippingSubmitted || !payment || place.disabled) return;
    place.disabled = true;
    try {
      // Re-read shared storage so another tab cannot silently purchase a stale cart.
      const current = calculate(getCart(), products);
      if (JSON.stringify(current) !== JSON.stringify(calc)) throw new Error('Your bag changed in another tab. Return to your bag and start checkout again.');
      const id = `FW-${crypto.randomUUID()}`;
      const order = {
        id, date: new Date().toISOString(), currency: 'INR', payment,
        items: cartItems(calc), subtotal: calc.subtotal, discount: calc.discount,
        merchandise: calc.merchandise, tax: calc.tax, shipping: calc.shipping,
        total: calc.total, coupon: calc.coupon
      };
      saveOrder(order);
      clearCart();
      updateCount();
      // Purchase is pushed only here, after the order is stored, never on confirmation.
      track('purchase', ecommerce(order.items, {
        transaction_id: id, tax: order.tax, shipping: order.shipping,
        ...(order.coupon ? { coupon: order.coupon } : {})
      }));
      go(`/confirmation?id=${encodeURIComponent(id)}`);
    } catch (error) {
      document.querySelector('#checkout-error').textContent = `Unable to complete the demo order: ${error.message}`;
      place.disabled = false;
    }
  });
}
function renderConfirmation(params) {
  const order = getOrders().find(entry => entry.id === params.get('id'));
  if (!order) {
    app.innerHTML = `<div class="container empty-state"><h1>Order not found.</h1><p>Demo orders are only available in the browser that placed them.</p><a class="button button-dark" href="#/products">Back to the shop ↗</a></div>`;
    return;
  }
  app.innerHTML = `<section class="container confirmation-page"><div class="confirmation-intro"><div class="success-icon">✓</div><span class="eyebrow">YOUR DEMO ORDER IS COMPLETE</span><h1>Well, this is lovely.</h1><p>Thanks for practicing with us. Nothing was charged or shipped.</p><div class="order-number">ORDER NUMBER <strong>${escape(order.id)}</strong></div></div>
    <div class="confirmation-card"><div class="section-head"><div><span class="eyebrow">A LITTLE RECAP</span><h2>Your order</h2></div><span>${new Date(order.date).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</span></div>
    ${order.items.map(entry => `<div class="confirmation-item"><span>${escape(entry.item_name)} <small>× ${entry.quantity}</small></span><strong>${money(entry.price * entry.quantity)}</strong></div>`).join('')}
    <div class="confirmation-totals">${totals(order)}</div><p class="summary-note">Demo payment: ${escape(order.payment)} · Merchandise revenue: ${money(order.merchandise)}</p></div>
    <a class="button button-dark" href="#/products">Back to the collection <span>↗</span></a></section>`;
}
function renderDashboard() {
  const orders = getOrders();
  const stats = getStats();
  const revenue = orders.reduce((sum, order) => sum + Math.round(order.merchandise * 100), 0) / 100;
  const units = orders.reduce((sum, order) => sum + order.items.reduce((n, entry) => n + entry.quantity, 0), 0);
  const grouped = new Map();
  orders.forEach(order => order.items.forEach(entry => {
    const current = grouped.get(entry.item_id) || { name: entry.item_name, quantity: 0, paise: 0 };
    current.quantity += entry.quantity;
    current.paise += Math.round(entry.price * 100) * entry.quantity;
    grouped.set(entry.item_id, current);
  }));
  const best = [...grouped.values()].sort((a, b) => b.quantity - a.quantity);
  const cartValue = calculate(getCart(), products).total;
  const cards = [
    ['Merchandise revenue', money(revenue), 'After coupon, before tax & shipping'],
    ['Demo orders', orders.length, 'Stored in this browser'],
    ['Products sold', units, 'Total units ordered'],
    ['Average order value', money(orders.length ? revenue / orders.length : 0), 'Merchandise revenue / orders'],
    ['Current bag value', money(cartValue), 'Including tax & shipping']
  ];
  app.innerHTML = `<section class="container utility-page dashboard-page">${heading('YOUR LOCAL LEARNING LAB', 'The demo dashboard.', 'A little snapshot of what happened in this browser.')}
    <div class="notice"><strong>Local demo data, not a GA4 report.</strong> These numbers come from this browser’s localStorage. GA4 collects and reports separately after you configure GTM; data can differ.</div>
    <div class="metric-grid">${cards.map(([label,value,note]) => `<div class="metric"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`).join('')}</div>
    <div class="dashboard-grid"><div class="dashboard-panel"><span class="eyebrow">THE FUNNEL, LOCALLY</span><h2>Practice activity</h2><p>Page entries and searches, not unique people or a GA4 conversion rate.</p><div class="stat-line"><span>Bag page views</span><strong>${stats.cartViews || 0}</strong></div><div class="stat-line"><span>Checkout starts</span><strong>${stats.checkoutStarts || 0}</strong></div><div class="stat-line"><span>Demo orders placed</span><strong>${orders.length}</strong></div><div class="stat-line"><span>Product searches</span><strong>${stats.searches || 0}</strong></div></div>
    <div class="dashboard-panel"><span class="eyebrow">THE FAVOURITES</span><h2>Best-selling products</h2>${best.length ? best.map(entry => `<div class="stat-line"><span>${escape(entry.name)}<small>${entry.quantity} sold</small></span><strong>${money(entry.paise / 100)}</strong></div>`).join('') : '<p>No demo sales yet. Place an order to see your products here.</p>'}<p class="form-note">Amounts are product revenue after coupon, before tax and shipping.</p></div></div>
    <div class="dashboard-panel recent"><span class="eyebrow">YOUR PRACTICE RUNS</span><h2>Recent orders</h2>${orders.length ? `<div class="table-wrap"><table><thead><tr><th>Order</th><th>Date</th><th>Units</th><th>Revenue</th><th>Total paid (demo)</th></tr></thead><tbody>${orders.slice(0, 10).map(order => `<tr><td><a href="#/confirmation?id=${encodeURIComponent(order.id)}">${escape(order.id)}</a></td><td>${new Date(order.date).toLocaleDateString('en-IN')}</td><td>${order.items.reduce((n, entry) => n + entry.quantity, 0)}</td><td>${money(order.merchandise)}</td><td>${money(order.total)}</td></tr>`).join('')}</tbody></table></div>` : '<p>No demo orders yet.</p>'}</div></section>`;
}
function addProduct(id, amount) {
  const product = products.find(p => p.id === id);
  if (!product) throw new Error('Product not found.');
  const cart = getCart();
  const existing = cart.find(line => line.id === id);
  if ((existing?.quantity || 0) + amount > 99) { notify('The demo limit is 99 per product.'); return; }
  if (existing) existing.quantity += amount; else cart.push({ id, quantity: amount });
  saveCart(cart);
  track('add_to_cart', ecommerce([item(product, amount)]));
  updateCount();
  notify(`${product.name} added to your bag`);
}
function changeCart(id, delta, removeAll = false) {
  const cart = getCart();
  const line = cart.find(entry => entry.id === id);
  const product = products.find(entry => entry.id === id);
  if (!line || !product) throw new Error('Cart item not found.');
  if (delta > 0) { addProduct(id, 1); renderCartWithoutView(); return; }
  const removed = removeAll ? line.quantity : 1;
  line.quantity -= removed;
  saveCart(cart.filter(entry => entry.quantity > 0));
  track('remove_from_cart', ecommerce([item(product, removed)]));
  updateCount();
  renderCartWithoutView();
}
function route() {
  if (observer) observer.disconnect();
  const { route: path, params } = url();
  try {
    updateCount();
    if (path === '/') renderHome();
    else if (path === '/products') renderProducts(params);
    else if (path === '/product') renderProduct(params);
    else if (path === '/cart') renderCart();
    else if (path === '/checkout') renderCheckout();
    else if (path === '/confirmation') renderConfirmation(params);
    else if (path === '/dashboard') renderDashboard();
    else app.innerHTML = `<div class="container empty-state"><h1>Page not found.</h1><a class="button button-dark" href="#/">Go home ↗</a></div>`;
    window.scrollTo(0, 0);
  } catch (error) {
    console.error(error);
    app.innerHTML = `<div class="container empty-state"><h1>Something went wrong.</h1><p>${escape(error.message)}</p><a href="#/">Return home</a></div>`;
  }
}
app.addEventListener('click', event => {
  const selected = event.target.closest('[data-select]');
  if (selected) {
    const product = products.find(p => p.id === selected.dataset.select);
    if (product) {
      const name = selected.dataset.list;
      const id = name.toLowerCase().replace(/\s+/g, '_');
      track('select_item', ecommerce([item(product, 1, product.price, { index: Number(selected.dataset.index), item_list_id: id, item_list_name: name })], { item_list_id: id, item_list_name: name }));
    }
  }
  const promo = event.target.closest('[data-promotion-click]')?.closest('[data-promotion]');
  if (promo) track('select_promotion', ecommerce([], { promotion_id: promo.dataset.promotion, promotion_name: promo.dataset.promotionName, creative_name: promo.dataset.creative, creative_slot: promo.dataset.creative }));
  try {
    const add = event.target.closest('[data-add]');
    if (add) {
      const input = document.querySelector('#product-quantity');
      const quantity = Number(input.value);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) { input.setCustomValidity('Choose a whole number between 1 and 99.'); input.reportValidity(); input.setCustomValidity(''); return; }
      addProduct(add.dataset.add, quantity);
    }
    const detailQuantity = event.target.closest('[data-detail-quantity]');
    if (detailQuantity) {
      const input = document.querySelector('#product-quantity');
      input.value = Math.max(1, Math.min(99, (Number(input.value) || 1) + Number(detailQuantity.dataset.detailQuantity)));
    }
    const change = event.target.closest('[data-cart-change]');
    if (change) changeCart(change.dataset.cartChange, Number(change.dataset.delta));
    const remove = event.target.closest('[data-remove]');
    if (remove) changeCart(remove.dataset.remove, -1, true);
  } catch (error) { console.error(error); notify(`Unable to update your bag: ${error.message}`); }
});
window.addEventListener('hashchange', route);

try {
  const response = await fetch('data/products.json');
  if (!response.ok) throw new Error(`Could not load products (HTTP ${response.status}).`);
  products = await response.json();
  route();
} catch (error) {
  console.error(error);
  app.innerHTML = `<div class="container empty-state"><h1>Couldn't load the shop.</h1><p>${escape(error.message)} Serve this site over HTTP, such as GitHub Pages.</p></div>`;
}
