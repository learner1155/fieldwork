# Fieldwork: GA4 + GTM ecommerce learning demo

A complete, static, fictional Indian-rupee storefront. Browse 24 products, search and filter, manage a bag, use demo coupons, place a simulated order, and inspect local sales. There is **no backend, real payment, delivery, or GA4 data in the dashboard**. Use fictional contact information and do not enter card numbers, UPI IDs, or other sensitive information anywhere.

The site uses only HTML, CSS and vanilla JavaScript; product data is in `data/products.json`. Product illustrations are locally generated SVGs. Web fonts are optional and have system fallbacks. The single HTML page uses hash routes (`#/products`, `#/cart`, etc.), so all links work under a GitHub Pages repository subpath and GTM installation has one location. JavaScript and HTTP hosting are required.

## 1. Run or publish

### GitHub Pages

1. Create a GitHub repository. Upload the contents of this folder to its root, including `index.html`, `assets/` and `data/`, and commit to the default branch. For example, on your own machine: `git init`, `git add .`, `git commit -m "Add demo"`, add your GitHub repository as `origin`, and push.
2. In the repository, open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, select your branch and `/ (root)`, then save.
3. Wait for the deployment. Open the URL shown in Pages, typically `https://USERNAME.github.io/REPOSITORY/` (or `https://USERNAME.github.io/` for a user site). Visit the exact published URL in GTM Preview.
4. If you publish from a folder other than the repository root, select the appropriate Pages source and keep the relative file structure together.

For local testing, serve the folder over HTTP, e.g. `npx --yes http-server .` or `python -m http.server 8000`, and open the server URL. Opening `index.html` directly as a `file://` URL is not supported because browsers may block module imports and JSON fetches.

## 2. Create GA4

1. In [Google Analytics](https://analytics.google.com/), go to **Admin → Create → Account**, enter an account name and complete the prompts.
2. Create a **GA4 property** for this demo. Configure its reporting time zone and currency as appropriate; the site sends INR explicitly.
3. Under **Admin → Data collection and modification → Data streams**, add a **Web** stream. Enter your published Pages URL and a stream name.
4. Open the stream and copy its **Measurement ID**, formatted `G-XXXXXXXXXX`. This ID belongs in the GTM Google tag configuration, not the site source.

Google's interface labels may change. See [GA4 setup](https://support.google.com/analytics/answer/9304153) and [ecommerce measurement](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce).

## 3. Install and configure GTM

1. In [Google Tag Manager](https://tagmanager.google.com/), create an account and a **Web** container. Find its container ID (`GTM-XXXXXXXX`) in the container header or **Admin → Install Google Tag Manager**.
2. Open `index.html`. In the clearly marked **GTM HEAD START/END** block, either uncomment the supplied standard container script and replace `GTM-XXXXXXXX`, or paste the exact head snippet supplied by GTM there. Keep `window.dataLayer = window.dataLayer || []` before GTM.
3. In **GTM BODY START/END**, immediately after `<body>`, uncomment the iframe and replace its ID with the same container ID, or paste GTM's noscript snippet. The iframe is a fallback and cannot run the JavaScript ecommerce app. Never publish literal placeholder IDs.
4. In GTM, create a **Google tag**, enter your GA4 measurement ID (`G-XXXXXXXXXX`), and trigger it on **Initialization – All Pages**. This sends data to your GA4 property. Do not separately install `gtag.js`, a second GA4 configuration tag, or another copy of the container.
5. Create **Custom Event** triggers for each event in the reference below. Use the exact event name, such as `add_to_cart`, and **All Custom Events** for that trigger. Do not use page-view or click triggers for these events: the site already triggers them at the correct point.
6. Create a **Google Analytics: GA4 Event** tag for each ecommerce event. Set its Measurement ID to the same web stream ID, set **Event Name** to the exact event name, and choose the matching Custom Event trigger. In **More settings / Ecommerce**, enable **Send Ecommerce data** and select **Data Layer** as the data source. GTM reads the `ecommerce` object pushed with the event. The precise panel label can vary with GTM updates. Use the GA4 event tag's built-in ecommerce data option *or* manually map ecommerce parameters, not both.
7. For `search`, create a separate GA4 Event tag and Custom Event trigger named `search`. Add an event parameter named `search_term` whose value is a GTM Data Layer Variable named `search_term` (Data Layer Variable Name: `search_term`, version 2). Search is not an ecommerce object.
8. For manual mapping, create version-2 Data Layer Variables with exact names such as `ecommerce.currency`, `ecommerce.value`, `ecommerce.items`, `ecommerce.transaction_id`, `ecommerce.tax`, `ecommerce.shipping`, `ecommerce.coupon`, `ecommerce.shipping_tier`, `ecommerce.payment_type`, `ecommerce.item_list_id`, `ecommerce.item_list_name`, `ecommerce.promotion_id`, `ecommerce.promotion_name`, `ecommerce.creative_name` and `ecommerce.creative_slot`. Map each to the corresponding GA4 event parameter without the `ecommerce.` prefix, and only map parameters relevant to that event. Pass `items` as the actual array, not a string. The Data Layer ecommerce option in step 6 is generally simpler. `item_id`, `item_name`, `item_category`, `price`, `quantity`, `discount`, and optional list metadata are already fields of each `items` array element: do not flatten them into event-level parameters.
9. In particular, the `purchase` tag must be triggered **only** by the `purchase` Custom Event, not the confirmation page or a history change. It must receive `transaction_id`, `currency`, `value`, `tax`, `shipping`, and `items` via the ecommerce data option or manual mapping. The transaction ID is generated once and saved with the order; reloading the confirmation route does not push a purchase.
10. Use **Preview** first. When satisfied, use **Submit → Publish** to make the container live. Workspace edits do not affect production until published.

The app is a hash-routed single-page application. Ecommerce events do not need virtual pageview tags. If you also want GA4 page views for every route, configure exactly one SPA pageview approach: disable competing automatic history tracking first, use a GTM History Change trigger and set the page location correctly. Test the initial page and each route for exactly one page view. See [Google's SPA guidance](https://developers.google.com/analytics/devguides/collection/ga4/single-page-applications).

## 4. Event tracking reference

All ecommerce pushes first clear stale data with `dataLayer.push({ ecommerce: null })`, followed by `{ event: EVENT, ecommerce: { ... } }`. `currency` is `"INR"`; `value` is the sum of `price × quantity` for the event's items, excluding tax and shipping. Each item has `item_id`, `item_name`, `item_category`, `price`, `quantity`, and `discount`. `price` is the actual discounted per-unit price; `discount` is the per-unit reduction from the original compare-at price, including any coupon allocation. List items additionally carry `index`, `item_list_id`, and `item_list_name`. Item arrays can contain more than one entry for the same product when coupon rounding gives units different prices.

Create a GTM Custom Event trigger and GA4 Event tag of the **same name** for each row. Enable GTM's **Send Ecommerce data → Data Layer** for all rows except `search`, which maps `search_term` separately.

| Event | Trigger condition | Parameters and expected `dataLayer` structure | GTM |
|---|---|---|---|
| `view_item_list` | A nonempty featured, best-seller, related or filtered product list is rendered. Filtering/sorting can render another list. | `{event:"view_item_list", ecommerce:{currency:"INR", value, item_list_id, item_list_name, items}}` | Custom Event `view_item_list` → same-name ecommerce tag |
| `select_item` | A product card in one of those lists is clicked. | `{event:"select_item", ecommerce:{currency:"INR", value, item_list_id, item_list_name, items:[item]}}` | Custom Event `select_item` → same-name ecommerce tag |
| `view_item` | A valid product detail route is opened. | `{event:"view_item", ecommerce:{currency:"INR", value, items:[item]}}` | Custom Event `view_item` → same-name ecommerce tag |
| `add_to_cart` | A product is successfully added or its bag quantity increased. The item quantity is the increment. | `{event:"add_to_cart", ecommerce:{currency:"INR", value, items:[item]}}` | Custom Event `add_to_cart` → same-name ecommerce tag |
| `remove_from_cart` | An item is removed or its quantity decreased. The item quantity is the amount removed. | `{event:"remove_from_cart", ecommerce:{currency:"INR", value, items:[item]}}` | Custom Event `remove_from_cart` → same-name ecommerce tag |
| `view_cart` | The bag route is opened, including an empty bag; changing quantity/coupon does not count as another view. | `{event:"view_cart", ecommerce:{currency:"INR", value, items, coupon?}}` | Custom Event `view_cart` → same-name ecommerce tag |
| `begin_checkout` | A nonempty bag enters the checkout route. Reopening or refreshing checkout is a new checkout start. | `{event:"begin_checkout", ecommerce:{currency:"INR", value, items, coupon?}}` | Custom Event `begin_checkout` → same-name ecommerce tag |
| `add_shipping_info` | A valid fictional shipping form is submitted. Editing and submitting again is another submission. | `{event:"add_shipping_info", ecommerce:{currency:"INR", value, items, shipping_tier:"Standard", coupon?}}` | Custom Event `add_shipping_info` → same-name ecommerce tag |
| `add_payment_info` | A demo payment radio option is selected or changed. | `{event:"add_payment_info", ecommerce:{currency:"INR", value, items, payment_type, coupon?}}` | Custom Event `add_payment_info` → same-name ecommerce tag |
| `purchase` | A demo order is successfully saved, before navigating to confirmation. | `{event:"purchase", ecommerce:{transaction_id, currency:"INR", value, tax, shipping, items, coupon?}}` | Custom Event `purchase` → same-name ecommerce tag; never use confirmation page as trigger |
| `search` | A nonempty search form is submitted. | `{event:"search", search_term:"mug"}` | Custom Event `search` → same-name tag; map `search_term` |
| `view_promotion` | At least 25% of a promotional banner enters the viewport. Each rendered banner is reported once. | `{event:"view_promotion", ecommerce:{currency:"INR", value:0, items:[], promotion_id, promotion_name, creative_name, creative_slot}}` | Custom Event `view_promotion` → same-name ecommerce tag |
| `select_promotion` | The call-to-action within a promotional banner is clicked. | `{event:"select_promotion", ecommerce:{currency:"INR", value:0, items:[], promotion_id, promotion_name, creative_name, creative_slot}}` | Custom Event `select_promotion` → same-name ecommerce tag |
| `refund` | Not implemented: the demo has no refund action. | No `refund` is pushed. | No tag required unless you implement a genuine demo refund action. |

Example purchase:

```js
dataLayer.push({ ecommerce: null });
dataLayer.push({
  event: "purchase",
  ecommerce: {
    transaction_id: "FW-example-unique-id",
    currency: "INR",
    value: 809.10,
    tax: 40.46,
    shipping: 99,
    coupon: "HELLO10",
    items: [{
      item_id: "FW-201", item_name: "Ripple Ceramic Mug",
      item_category: "Living", price: 809.10, quantity: 1, discount: 389.90
    }]
  }
});
```

In this example the product's original compare-at price is ₹1,199; its sale price is ₹899; the 10% coupon makes the item ₹809.10. `value` is ₹809.10, and the demo grand total is ₹948.56 after 5% tax and ₹99 shipping. GA4 purchase `value` deliberately excludes tax and shipping; sending the grand total would inflate item revenue. Shipping is free when discounted merchandise is at least ₹2,500; otherwise it is ₹99. Tax is 5% of discounted merchandise, rounded to the nearest paise. `HELLO10` is 10% off and `FIELD15` is 15% off. These rules are fictional.

## 5. Test and debug

1. Install your container, configure tags, and choose **Preview** in GTM. Enter the published site URL and connect [Tag Assistant](https://tagassistant.google.com/). Ensure the correct container and Google tag are found. In Tag Assistant's event timeline, select each custom event, inspect **Data Layer** and check that exactly one matching GA4 Event tag fired with the expected parameters.
2. Start on home: wait for the hero, scroll to the lower banner, click a banner, then browse a product list, submit a search, select a product and add multiple units. Open the bag, increase and decrease quantity, remove an item, and apply `HELLO10`.
3. Enter **fictional** shipping information, submit it, select a demo payment option, and place the demo order. Verify `begin_checkout`, `add_shipping_info`, `add_payment_info` and exactly one `purchase`, in order. Compare transaction ID, items, unit prices, quantity, coupon, `value`, tax and shipping against the confirmation and local dashboard. Refresh confirmation: no new `purchase` should appear. An empty cart cannot place an order.
4. Use **GA4 Admin → DebugView** and select the debug device to inspect events and parameters. Tag Assistant preview normally marks events as debug traffic; if needed, set `debug_mode: true` on the test tags in GTM, remove it before publishing if not desired. Check **Reports → Realtime** as well; standard reports and revenue can take longer to populate. DebugView and Realtime show GA4 data, not the local dashboard.
5. In browser Developer Tools → **Console**, type `window.dataLayer` to inspect pushes. For a useful subset: `window.dataLayer.filter(x => x.event)`; inspect the `ecommerce: null` immediately before each ecommerce event and the subsequent object. The Network tab can help inspect GA4 collection requests, subject to browser privacy settings. The data layer can exist and show events even when GTM has not been installed.
6. For missing events, check the exact container ID, publish status, page URL, console errors, network blockers, consent/privacy settings, GTM trigger names, tag firing, measurement ID and DebugView device. For duplicates, check for multiple GTM snippets, direct `gtag.js`, overlapping triggers/tags, automatic SPA pageviews, and a purchase tag incorrectly attached to the confirmation page. The clear push is not an event and should not trigger a tag.

Do not search for names, emails, addresses or other personal information: GA4's `search_term` is sent as entered. Contact/address form values are not pushed to the data layer or saved in orders. The browser may offer to autofill form fields; use only fictional details.

## 6. Local demo data and limitations

- The dashboard aggregates order merchandise revenue after coupons and before tax/shipping; AOV is this merchandise revenue divided by demo order count. It separately shows each order's demo grand total and the current bag total including tax/shipping. Best sellers and product revenue are based on locally stored order items. Funnel counters are page entries/searches, not users, sessions, real conversion rates or GA4 metrics.
- `localStorage` is per browser and origin, not shared between users or devices. Clearing it deletes the bag, orders and counters. Private browsing, disabled storage, quotas, browser policies and concurrent tabs can affect operation. An order stored on one browser will not appear on another. No sensitive shipping details are saved.
- This is client-side, untrusted demo code: prices, orders and events can be changed by the visitor. The UUID transaction ID uses the browser's secure-context Crypto API (HTTPS or localhost). No actual payment, inventory, fulfillment, authentication, server validation, or refunds exist.
- A real store requires a secure backend, server-side price/inventory validation, payment provider integration, reliable order persistence, privacy/consent controls and appropriate security practices. This demo is not suitable for real transactions.
