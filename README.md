# ERP Autofill (IIT Kharagpur)

A browser extension that fills in your User ID, password and security-question answer on the IIT Kharagpur ERP login page, then requests the OTP for you. You still type the OTP yourself and press Log In.

It works in **Chrome** and **Firefox**.

> **Not affiliated with IIT Kharagpur.** This is an independent, unofficial tool. Read the [Security and responsibility](#security-and-responsibility) section before you install it.

## What it does

- Fills **User ID** and **Password** on the ERP login page.
- Reveals and fills the **security question** answer. It matches the question text shown on the page to the questions you saved, and shows a picker if it isn't sure.
- Clicks **Get OTP** once per page load, then clicks **OK** on the "OTP Sent!" dialog.
- Moves the cursor into the **OTP** box, and adds a **Paste OTP** button that pastes the code from your clipboard.

## What it does not do

- It **never fills the OTP** on its own. You copy the code from your email and paste or type it.
- It **never presses Log In** or submits any form.
- It **never reads your email**.
- It **does not send your credentials anywhere**. Everything stays in the browser's local extension storage.

## Requirements

- Chrome (any recent version), or Firefox 128 or later.
- A working ERP account at IIT Kharagpur.

## Installing

### Chrome

1. Download or clone this repository and unzip it so you have an `erp-autofill` folder.
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the `erp-autofill` folder.

### Firefox (temporary, for testing)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and select `manifest.json` inside the `erp-autofill` folder.

Temporary add-ons are removed when Firefox restarts. To keep it installed, sign it (see below).

### Firefox (permanent)

Firefox only keeps add-ons that Mozilla has signed.

1. Create a free account at [addons.mozilla.org](https://addons.mozilla.org) and open the Developer Hub.
2. Under **Manage API Keys**, generate a key pair. Keep the issuer and secret private.
3. Change the `browser_specific_settings.gecko.id` value in `manifest.json` to an ID you own, in the form `something@something`. The current ID belongs to the original author.
4. In a terminal in the `erp-autofill` folder, run:

   ```
   npm install --global web-ext
   web-ext sign --channel=unlisted --api-key=<issuer> --api-secret=<secret>
   ```

5. Install the signed `.xpi` file from the `web-ext-artifacts` folder: open `about:addons`, click the gear icon, choose **Install Add-on From File…**, and select the file.

## Setup

1. Open the extension's settings page:
   - **Chrome:** `chrome://extensions` → ERP Autofill → **Details** → **Extension options**.
   - **Firefox:** `about:addons` → ERP Autofill → **⋯** → **Options**.
2. Enter your **User ID** (Rollno, Employee Code or Stakeholder Code) and **Password**.
3. Under **Security questions**, enter up to three questions **exactly as the ERP shows them**, each with its answer. Leave unused slots empty.
4. Click **Save**.

## Using it

1. Open the ERP login page.
2. The extension fills User ID and Password. It then reveals and fills the security answer, and clicks **Get OTP**.
3. Press **OK** if the dialog hasn't closed on its own. The cursor moves to the OTP box.
4. Copy the OTP from your email, then either type it or click **Paste OTP**.
5. Click **Log In** yourself.

If the security question doesn't match one of your saved questions, the extension shows buttons listing your saved questions. Click the one that's on the page.

## Security and responsibility

- **Credentials are stored in plain text** in the browser's local extension storage. Anyone who can use your unlocked browser profile can read them. Don't use this on a shared or public computer.
- **Protect your browser profile.** Use a device password and lock your screen when you step away.
- **The OTP is your second factor.** This tool does not weaken it, because you still enter the code yourself. But it does make logging in faster, so treat the whole browser profile as sensitive.
- **Check the ERP's terms of use** before you automate any part of the login. You are responsible for how you use this tool.
- The tool is provided **as is**, without warranty. It may stop working if the ERP page changes.

## Troubleshooting

- **Nothing fills in.** Check that the page address is on `*.iitkgp.ac.in`. Then open the settings page and confirm your User ID and password are saved.
- **Security question doesn't appear.** Enter User ID and Password first. The extension tries to trigger the page's own reveal step, but some pages need a manual click.
- **Get OTP isn't clicked.** Make sure the security answer is filled. The extension waits for it before requesting the OTP.
- **Paste OTP does nothing.** Your browser may ask for clipboard permission the first time. Allow it, then click the button again.

## Files

| File | Purpose |
|------|---------|
| `manifest.json` | Extension definition, permissions and Firefox add-on ID |
| `content.js` | Runs on the ERP page: fills fields, handles the security question, requests the OTP |
| `options.html` / `options.js` | Settings page for saving credentials and security questions |

## License

No license has been chosen yet. Until one is added, all rights are reserved by the author.
