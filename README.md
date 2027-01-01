# Butter Matter Co: preorder website

- `brand/`: logo files. Use `logo.svg` for print and anything large
- `site/`: the website (upload this folder)
- `apps-script/public/`: script that shows the menu and accepts orders
- `apps-script/studio/`: your private studio page
- `ideas/`: early sketches of the splash animations. The finished ones are in `site/splash.js`; choose with `splash` in `site/config.js`. Never upload this
- `tests/`: checks and a local preview. Never upload this

## Preview on this computer
Needs Node.js. Uses a pretend sheet, so orders are not kept. WhatsApp opens with the real number from `site/config.js`, but nothing is sent until you press send.

    node tests/dev-server.js

Website: http://localhost:8080. Studio: http://localhost:8080/studio. Run the checks with `node tests/run.js`.

## Set up (once, on a laptop)

### 1. Sheet and studio page
1. Sign in to the studio Google account and create a blank Google Sheet. Don't share it with anyone.
2. Open **Extensions > Apps Script**. Replace the contents of `Code.gs` with `apps-script/studio/Code.gs`.
3. Click **+ > HTML**, name it `Index`, and paste in `apps-script/studio/Index.html`.
4. Choose `setup` in the toolbar and click **Run**. Approve the permission prompt. If Google says the app isn't verified, choose **Advanced** and continue: it is your own script.
5. Once the studio page is published (next step), fill in the menu, delivery areas and settings there. Replace every SAMPLE item. You can also edit the sheet directly.
6. Back in Apps Script: **Deploy > New deployment > Web app**. Execute as **Me**, access **Only myself**.
7. Open that link on your phone and add it to your home screen.

### 2. Public script
1. At script.google.com create a **new, separate** project and paste in `apps-script/public/Code.gs`.
2. Set `SHEET_ID` to the long code in your sheet's address.
3. Run `doGet` once to approve permissions.
4. **Deploy > New deployment > Web app**. Execute as **Me**, access **Anyone**. Copy the link ending in `/exec`.

Don't swap the two access settings. The studio page must be **Only myself**.

### 3. Website
1. In `site/config.js`, add the `/exec` link and your WhatsApp Business number.
2. In Cloudflare, connect this GitHub repo under **Workers & Pages**. `wrangler.jsonc` makes it publish only the `site` folder, again after every push.
3. Attach your domain. In `site/index.html`, change the address in `og:url` and `og:image` to your domain, so shared links show the picture. Push the change. The picture is drawn in `brand/og.html`.

### Sending script changes with clasp
`node apps-script/push.js` sends both scripts to Google. It needs `apps-script/private.json` (the format is at the top of `push.js`; git ignores it) and one sign-in: `npx @google/clasp@3.4.1 login`.

A push only updates the code. To make it live, use **Deploy > Manage deployments > Edit > New version** in each project, which keeps the same link.

## Daily use (all on your phone)
1. New order: it appears on the studio page as **Awaiting WhatsApp**.
2. Check that the order ID, phone number and total in their message match, then tap **Message received**. The message can be edited by the customer; the studio page cannot.
3. No message? Tap **Send reminder on WhatsApp**. The card shows when the last one was sent. If nobody replies, cancel it under **Change or cancel**.
4. If they shared a location, **Open map pin** is under **Address and more**, ready to give the courier. Check the courier price, enter the final fee, tap **Confirm order**, then **Send payment details**.
5. See the money in your bank or UPI app, then tap **Mark paid**. Screenshots can be faked.
6. **Bake list** shows what to make for each date.

Sold out? Use the **Menu** tab on the studio page. Prices, new items, photos, delivery fees, time slots and your About page (in `Settings`) are edited in the Google Sheets app. Items with the same **Group** in the `Menu` tab are shown together under that heading. For a photo, paste a public image address into the Image column.

If an order arrives saying "Please verify the total", it may not have been saved. Add it to the `Orders` tab by hand if it is missing, with a unique ID, status, name, phone, date, time slot, items and items total.

## Before launch
- [ ] `images/sample-*.jpg` replaced with photos of your own bakes
- [ ] `Time slots` in `Settings` changed to the hours you can really deliver
- [ ] About name, story and photo filled in, in `Settings`
- [ ] SAMPLE rows replaced, UPI ID and alert email filled in
- [ ] Studio link does not open in a private browser window
- [ ] Full order on a real iPhone and Android phone, including from Instagram, with a Rs 1 payment
- [ ] "Use my location" and "Pick on map" tried on both phones: allow it, refuse it, and check the pincode they fill in
- [ ] `mapStart` in `site/config.js` set to your own city
- [ ] While typing on both phones, the checkout bar gets slimmer and moves to the top of the screen, and never covers the field
- [ ] FSSAI registration and Cloudflare's current free-plan terms checked
- [ ] Cancellation and refund wording decided

Placeholder photos: CC0 (public domain) from rawpixel, image pages 5926269, 6026175 and 3303470.

Fonts: Fraunces and DM Sans, both under the SIL Open Font License.

## Changing the site's code
After changing `styles.css` or a `.js` file in `site/` (not `config.js`), run `node tests/stamp.js`, then `node tests/run.js`. The first makes sure visitors get the new version straight away.

## The demo on GitHub Pages
https://suhasbhandari-pm.github.io/butter-matter/ always runs as a demo: a sample menu from `site/demo.js`, and orders that are never saved. WhatsApp still opens to the number in `site/config.js`, with the message marked `[DEMO, not a real order]`. The real site goes on Cloudflare Pages, where the demo switches itself off. **Replay** starts it again from the opening animation. To see the demo on this computer, add `?demo` to the preview address.
