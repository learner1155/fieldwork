// All GA4 tracking goes through this module. Configure GA4 tags and triggers in GTM,
// not with gtag.js on the site. Never put customer/contact details in the data layer.
window.dataLayer = window.dataLayer || [];

export function track(event, parameters = {}) {
  const ecommerceEvents = new Set([
    'view_item_list', 'select_item', 'view_item', 'add_to_cart',
    'remove_from_cart', 'view_cart', 'begin_checkout', 'add_shipping_info',
    'add_payment_info', 'purchase', 'view_promotion', 'select_promotion'
  ]);
  if (ecommerceEvents.has(event)) {
    window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push({ event, ecommerce: parameters });
  } else {
    window.dataLayer.push({ event, ...parameters });
  }
}

export function item(product, quantity = 1, unitPrice = product.price, extra = {}) {
  return {
    item_id: product.id,
    item_name: product.name,
    item_category: product.category,
    price: unitPrice,
    discount: +(product.compareAt - unitPrice).toFixed(2),
    quantity,
    ...extra
  };
}

export function ecommerce(items, extra = {}) {
  return {
    currency: 'INR',
    value: +(items.reduce((sum, entry) => sum + Math.round(entry.price * 100) * entry.quantity, 0) / 100).toFixed(2),
    items,
    ...extra
  };
}
