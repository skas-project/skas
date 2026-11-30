# RetailDesk V2 — GitHub-ready retail management app

A responsive, no-build-step web app for a **general retail shop in India**, configured for **INR (₹)** and **not GST registered**.

## Included modules

- Dashboard: daily revenue, estimated gross profit, catalogue count, low-stock alerts
- POS billing: cart, customer selection, discounts, payment methods, amount received, due balance, printable sales receipt
- Products & inventory: SKU, category, selling price, cost, stock, reorder levels
- Purchases: supplier, product, quantity, unit cost, stock increment and purchase history
- Customers: contact details and sales totals
- Suppliers: contact details and address
- Expenses: categories, payment mode and totals
- Reports: selectable date ranges, sales trend, revenue, estimated COGS, gross profit, expenses, CSV export
- Customer balances: invoice due balances, collections, payment modes and collection history\n- Stock adjustment / stocktake: manual add, remove, exact count reconciliation and adjustment audit history\n- Sales returns: returnable quantities, customer credit adjustment and optional stock restock\n- Purchase returns: return against original purchase, supplier credit history and stock deduction\n- Advanced profit reports: discount allocation by product, returned revenue / restocked cost, gross margin and CSV export\n- Automated daily Google Drive JSON backup via Apps Script time trigger\n- Staff screen: Admin / Staff role labels and local account records
- Settings: shop identity, Apps Script URL, JSON backup and restore
- Google Sheets data storage through Apps Script; localStorage fallback

## Files

- `index.html` — app screens and dialogs
- `styles.css` — responsive UI
- `app.js` — app logic, local storage, Google Sheets API client
- `Code.gs` — Apps Script backend to paste into your spreadsheet

## A. Run locally

Open `index.html` in a modern browser. Demo sign-in:
- Username: `admin`
- Password: `admin123`

The demo starts with sample products and a Walk-in Customer. Data is stored in browser localStorage until Google Sheets is connected. Clear site storage to reset the demo dataset.

## B. Set up Google Sheets storage

1. Create a **new, dedicated Google Spreadsheet**.
2. Open **Extensions → Apps Script**.
3. Replace the editor code with the full contents of `Code.gs` from this project and save.
4. Click **Deploy → New deployment**.
5. Select **Web app**.
6. Set **Execute as** to **Me**.
7. Set **Who has access** to **Anyone** (this is needed for the static frontend's JSONP requests).
8. Deploy and authorize the script.
9. Copy the Web app URL ending in `/exec`.
10. In RetailDesk, sign in, open **Settings**, paste the URL, and choose **Connect / test**.\n11. In **Settings → Backup & restore**, click **Enable daily Google Drive backup** and grant the Apps Script Drive authorization if prompted. A time-driven trigger saves a JSON snapshot to a Drive folder named `RetailDesk_Daily_Backups` once daily at approximately 2 AM in the Apps Script project's timezone.

The backend stores each application collection as JSON in a `RetailDeskData` tab. Keep this spreadsheet dedicated to this app. Do not manually edit its JSON cells unless you understand the data structure.

### Important data/security warning

This simple Apps Script adapter is a convenience for a small demo, not a secure multi-user backend. Its public endpoint can be called by anyone who obtains its URL. Frontend role checks and the demo login are not server-side authentication; passwords and records may be visible to people with access to the browser or spreadsheet. Do not use this version for sensitive customer information, real credentials, payment card details, or business-critical records without replacing the backend with authenticated server-side APIs, enforcing authorization and validating all writes on the server. Use Google account access controls and restrict spreadsheet sharing. Back up data regularly.

## C. Publish with GitHub Pages

1. Create a GitHub repository, e.g. `retaildesk-v2`.
2. Upload `index.html`, `styles.css`, `app.js`, and `README.md`. Keep `Code.gs` as a reference file (it is pasted into Apps Script, not served by Pages).
3. Go to repository **Settings → Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**.
5. Select branch `main`, folder `/ (root)`, then Save.
6. Wait for the Pages deployment. Your URL will be `https://YOUR-USERNAME.github.io/retaildesk-v2/`.

No Node.js, framework, build step, or paid hosting is required.

## D. Important workflow notes / limitations

- This starter is configured as **not GST registered**: it does not calculate GST, display GSTIN, or issue GST tax invoices. Receipts clearly say they are not GST invoices. Seek professional advice if your registration status or legal requirements change.
- Customer balances are computed as invoice totals minus sales returns / credits, POS amounts received and later collections. Collection records are not allocated invoice-by-invoice, and credit balances can appear if returns exceed amounts due.
- Profit reports are estimates. Sale lines store the unit cost at the time of sale in this version, but there is no full FIFO / weighted-average inventory valuation, landed-cost allocation, or formal accounting ledger.
- The staff/login screen is a UI demonstration only; role checks happen in the browser and do not secure data or API actions. Daily backup trigger setup is also exposed through the public Apps Script endpoint in this starter.
- CSV exports include sales transactions and product profitability. JSON backup exports all data currently loaded in the app. Daily Drive backups snapshot the connected spreadsheet as JSON.
- No barcode scanner integration, thermal printer protocol, multi-branch inventory, offline sync queue, or GST reporting is included.

## Suggested production hardening

Use a backend with real user authentication, server-side roles, per-request authorization, input validation, audit logging, transactional stock updates, database backups, and HTTPS. Review local tax, consumer and privacy obligations with a qualified professional before operating the system commercially.


## Mobile responsive layout

The interface adapts to phones and tablets:
- Navigation becomes a slide-out drawer with a dimmed backdrop and Escape-to-close support.
- POS, dashboard panels and forms stack vertically on narrow screens.
- Data tables remain readable with horizontal swipe scrolling.
- Touch targets, safe-area spacing and iOS input sizing are adjusted for mobile browsers.

The app remains a static HTML/CSS/JavaScript site. Deploy the updated `index.html`, `styles.css` and `app.js` to the root of your GitHub Pages repository; keep `Code.gs` in Google Apps Script as before.


## Install RetailDesk as a mobile app (PWA)

The project now includes a web app manifest, app icons, an install prompt, and a service worker that caches the app shell for offline opening.

### Publish
1. Upload **all** project files and the `icons/` folder to the root of your GitHub Pages repository.
2. Ensure GitHub Pages is enabled for the repository.
3. Open the published site using HTTPS, then load it once while online.
4. On supported browsers, choose **Install app** when the button appears, or use the browser menu:
   - Android / Chrome: menu → Install app (or Add to Home screen).
   - iPhone / iPad / Safari: Share → Add to Home Screen.
5. Open RetailDesk from the new home-screen icon.

### Offline behaviour and important notes
- The HTML, CSS, JavaScript, manifest and icons are cached so the app shell can open after the first successful online visit.
- Existing local browser storage remains available offline on that same device/browser.
- Google Sheets synchronisation, remote backups and other network actions require an internet connection.
- Data stored in local browser storage does not automatically synchronise between devices.
- A service worker requires HTTPS (GitHub Pages provides HTTPS) or localhost.
- After publishing updates, the service worker refreshes its cached app shell when the browser activates the new version. If an old version remains visible, close and reopen the installed app.

**Security:** the existing demo login and client-side permissions are not production-grade authentication. Do not store sensitive customer or payment-card data in this starter app.
