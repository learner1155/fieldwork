const KEYS = { cart: 'fieldwork_cart_v1', coupon: 'fieldwork_coupon_v1', orders: 'fieldwork_orders_v1', stats: 'fieldwork_stats_v1' };
const COUPONS = { HELLO10: 10, FIELD15: 15 };

function read(key, fallback) {
  const value = localStorage.getItem(key);
  if (value === null) return fallback;
  try { return JSON.parse(value); }
  catch { throw new Error('Saved demo data is invalid. Clear this site’s local storage to reset it.'); }
}
function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

export const getCart = () => read(KEYS.cart, []);
export const saveCart = cart => write(KEYS.cart, cart);
export const getCoupon = () => read(KEYS.coupon, '');
export const getOrders = () => read(KEYS.orders, []);
export const getStats = () => read(KEYS.stats, {});
export function incrementStat(name) {
  const stats = getStats();
  stats[name] = (stats[name] || 0) + 1;
  write(KEYS.stats, stats);
}
export function applyCoupon(code) {
  const normalized = code.trim().toUpperCase();
  if (!Object.hasOwn(COUPONS, normalized)) return false;
  write(KEYS.coupon, normalized);
  return true;
}
export function clearCoupon() { localStorage.removeItem(KEYS.coupon); }
export function clearCart() { localStorage.removeItem(KEYS.cart); clearCoupon(); }
export function saveOrder(order) {
  const orders = getOrders();
  orders.unshift(order);
  write(KEYS.orders, orders);
}

// Allocate coupon discount in paise across individual units, so summed GA4 item
// revenue is exactly the merchandise total, even for fractional-rupee discounts.
export function calculate(cart, products, coupon = getCoupon()) {
  const lines = cart.map(entry => {
    const product = products.find(p => p.id === entry.id);
    if (!product || !Number.isInteger(entry.quantity) || entry.quantity < 1) {
      throw new Error('The saved cart contains an invalid product or quantity. Clear this site’s local storage to reset it.');
    }
    return { product, quantity: entry.quantity };
  });
  const subtotalPaise = lines.reduce((sum, line) => sum + line.product.price * 100 * line.quantity, 0);
  const rate = COUPONS[coupon] || 0;
  const discountPaise = Math.round(subtotalPaise * rate / 100);
  let allocated = 0;
  let remainingBase = subtotalPaise;
  let remainingDiscount = discountPaise;
  const pricedItems = [];
  for (const { product, quantity } of lines) {
    const base = product.price * 100;
    for (let i = 0; i < quantity; i++) {
      const share = remainingBase ? Math.round(remainingDiscount * base / remainingBase) : 0;
      remainingBase -= base;
      remainingDiscount -= share;
      allocated += share;
      const unit = (base - share) / 100;
      const previous = pricedItems[pricedItems.length - 1];
      if (previous && previous.product.id === product.id && previous.unitPrice === unit) previous.quantity++;
      else pricedItems.push({ product, quantity: 1, unitPrice: unit });
    }
  }
  const merchandisePaise = subtotalPaise - allocated;
  const taxPaise = Math.round(merchandisePaise * 0.05);
  const shippingPaise = subtotalPaise > 0 && merchandisePaise < 250000 ? 9900 : 0;
  return {
    lines, pricedItems, coupon: rate ? coupon : '', subtotal: subtotalPaise / 100,
    discount: discountPaise / 100, merchandise: merchandisePaise / 100,
    tax: taxPaise / 100, shipping: shippingPaise / 100,
    total: (merchandisePaise + taxPaise + shippingPaise) / 100
  };
}
