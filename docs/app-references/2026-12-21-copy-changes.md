# Wave Spa app: store text to update (21 Dec 2026)

The theme side is live (app page, FAQ, "Wave Spa app" naming: PRs #149–#151). These changes are store content (products, metafields, collection, blog, files), so they need the Shopify connector or Shopify admin.

Rules used:

- The app is the **Wave Spa app** ("Wave Spa App" in headings). Never "SmartSpa™", which is Bestway's name.
- **Wi-Fi included:** Lush and Luxe, plus the original Como, Garda, Tahoe and Adriatic. The original Ontario has it in its external heater.
- **Wi-Fi controller upgrade:** Lite, plus the original Aegean, Atlantic and Pacific. The controller is not sold to Como, Garda or Tahoe owners, because those spas come with one.
- The UK and US follow the same rules.
  - UK controller: /products/handheld-wifi-controller-ukca
  - US controller: /en-us/products/handheld-wifi-controller-etl
- New guide PDF: https://cdn.shopify.com/s/files/1/0058/2284/0889/files/APP_instruction_ebc9afdb-6b84-4a79-a179-c251bf28cb9e.pdf?v=1797858136

## 1. App block on the 24 spa pages (metafields)

| Field | Now | New |
|---|---|---|
| `custom.product_hero_image_1_title`; Adriatic uses `custom.product_hero_image_2_title` | Meet the new Wave Spas app | Meet the new Wave Spa app |
| `custom.product_hero_image_1_description`; Adriatic uses `custom.product_hero_image_2_description` | …from the free Wave Spas app… | …from the free Wave Spa app… |
| Alt text on file `wave-spas-app-pdp.jpg` and on the controller's app image | The new Wave Spas app on iPad… | The new Wave Spa app on iPad, iPhone and Apple Watch, with Download on the App Store and Get it on Google Play badges |

## 2. Key features: the original spas (UK, CE and US versions)

| Spa | Now | New |
|---|---|---|
| Como, Garda, Tahoe, Adriatic | – SmartSpa™ App & Integrated Wi-Fi Control | – Wave Spa app with built-in Wi-Fi |
| Ontario | – SmartSpa™ App & Integrated Wi-Fi | – Wave Spa app, with Wi-Fi in the external heater |
| Aegean, Atlantic, Pacific | – SmartSpa™ App & Integrated Wi-Fi (Upgradable) | – Wave Spa app with the Wi-Fi controller upgrade |
| Como, Garda, Tahoe, Adriatic | – 150 hour Filtration with Smart App tracking | – 150-hour filter life, tracked in the Wave Spa app |

## 3. Product descriptions: original spas

| Spa | Now | New |
|---|---|---|
| Como | …Dual Circulation System and integrated SmartSpa™ Wi-Fi control. | …Dual Circulation System and built-in Wi-Fi for the Wave Spa app. |
| Como (also on the homepage) | With the SmartSpa™ app, you can set the temperature and schedule all from your phone, so it's ready when you walk through the door… | With the Wave Spa app, you can set the temperature and plan the heating from your phone, so it's ready when you walk through the door… |
| Tahoe | …Dual Circulation System and integrated SmartSpa™ Wi-Fi control. | …Dual Circulation System and built-in Wi-Fi for the Wave Spa app. |
| Tahoe | With the SmartSpa™ app and our award winning Waveflow™ technology, you have total efficiency and control in the palm of your hand… | With the Wave Spa app and our award-winning WaveFlow™ technology, you have total efficiency and control in the palm of your hand… |
| Garda | Featuring our award winning Waveflow™ technology and SmartSpa™ Wi-Fi control, the Garda is… | Featuring our award-winning WaveFlow™ technology and built-in Wi-Fi for the Wave Spa app, the Garda is… |

Any other "SmartSpa" in the descriptions of Adriatic, Ontario, Aegean, Atlantic or Pacific follows the same pattern. For Aegean, Atlantic and Pacific, say "with the Wi-Fi controller upgrade", not "built-in".

## 4. Handheld Wi-Fi Controller (UK and US): description

Replace the opening paragraph, the "Easy Installation" point and the "Compatibility" line. The link goes to the UK or US page as appropriate.

> Add Wi-Fi to your Wave spa and run it from the free Wave Spa app on your phone, iPad or Apple Watch. Set the temperature, switch on the bubbles and check the water from anywhere, and let Ready by plan the heating so the spa is warm when you want to get in.
>
> **Easy installation:** swap it for your spa's current controller, then add the spa in the Wave Spa app. The [Wave Spa App guide (PDF)](https://cdn.shopify.com/s/files/1/0058/2284/0889/files/APP_instruction_ebc9afdb-6b84-4a79-a179-c251bf28cb9e.pdf?v=1797858136) walks you through it.
>
> **Compatibility:** the Lite range (Tahoe Lite, Atlantic Lite, Pacific Lite) and the original Aegean, Atlantic and Pacific. Lush, Luxe, and the original Como, Garda, Tahoe, Ontario and Adriatic already have Wi-Fi.

Also:

- **Product card feature** "Eco-Foam Upgrade · For 2025…" should read "Wi-Fi Upgrade · For Lite & original inflatables".
- **"Wifi Setup Guide" tab link:** it points to the old article. Keep it once that article is rewritten (section 6).

> Check before publishing: does the "swap it for your spa's current controller" step match how the upgrade is actually fitted?

## 5. Collection: Inflatable Hot Tubs (description)

| Now | New |
|---|---|
| Features such as Wi-Fi controls and freeze protection are included, allowing you to enjoy your inflatable hot tub year-round and with added convenience. | Freeze protection is included, so you can enjoy your inflatable hot tub year-round. Wi-Fi comes with our Lush and Luxe spas; on Lite and our original Aegean, Atlantic and Pacific, add the Wi-Fi controller and run your spa from the free Wave Spa app. |
| You can also enhance your comfort with optional headrests, cup holders and wifi controls. | You can also add headrests, cup holders and the Wi-Fi controller. |

## 6. Blog: /blogs/knowledge-base/wifi-setup (UK and US)

Rewrite it from the new guide. The new version:

- **Title:** Wave Spa App: Wi-Fi Set-up and Troubleshooting
- **Sections:**
  - What you need (a spa with Wi-Fi or the Wi-Fi controller; 2.4 GHz Wi-Fi that reaches the spa; Bluetooth on your phone)
  - Already using the app? (it's a free update; nothing to re-pair)
  - Add your spa
  - If set-up doesn't finish (the six fixes)
  - Spa shows as offline
  - Supported devices
  - Link to the guide PDF
- **Remove:** "Wave Smart App", "Smart Spa" and the "WiFi Extender" upsell. The guide says a strong signal at the spa matters most; an extender can stay as a suggestion if you want it.

## 7. Files

Replace the contents of the old `APP_instruction.pdf` with the new guide, keeping its link, so any old links in emails or print open the new one. Nothing on the site links to the old file any more (scan of 21 Dec 2026).
