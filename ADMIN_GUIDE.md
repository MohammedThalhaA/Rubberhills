# Website Admin Panel – Guide

The website has a private admin panel at **`/admin`** (for example `https://rubberhillsgroup.com/admin`).
From there the school can change text, photos, founders, teachers, timings and the brochure.
Nothing in the code needs to change for normal updates.

## What can be edited

| Admin section | What it changes |
|---|---|
| School & Contact | School name, email, phone, address, footer text, Facebook & Instagram links |
| Brochure | Upload a new PDF, remove it (hides the Home page button), change the button text |
| Photos | Every photo on the website (logo, Home, About, Campus, Activities and Classes photos), with description and focus point |
| Home | Hero label & sentence, the three "A world made for little minds" cards |
| About & Founders | Hero sentence, Our Story paragraphs, photo badge, **founders (add / edit / remove / reorder, optional photo)**, the four value cards |
| Campus | Hero sentence & captions, **photo carousel (add / remove / reorder photos)**, the four feature cards |
| Classes & Teachers | **Teachers (name, position, description, badge, colour, optional photo)**, Creche details (age, timing, weekdays, group size), Nursery / LKG / UKG ages & descriptions |
| Activities | Titles & descriptions of the nine activity cards |
| Plans & Events | Time, title & description of the six daily moments, the Wednesday section |
| Password | Change the admin password (signs out other devices) |
| Blog *(optional)* | Write articles from blocks (paragraph, heading, list, quote, image), cover photo, draft / published |
| Careers *(optional)* | Job openings (open / closed), page text, "general applications" switch |
| Applications *(optional)* | Applications sent from the Careers page: download CV, set status (New / Reviewed / Shortlisted / Not selected), delete |

**Teachers:** the "Meet Our Teachers" section on the Classes page is hidden until at least one teacher is added, so there is never an empty space on the page.

## Developer Mode – Developer Console (developers only)

Developers control **the whole website** from a hidden Developer Console:

1. Open `/admin` (signed in or not) and press **Ctrl + Shift + D** (Mac: Cmd + Shift + D).
2. Enter the **developer passcode**: `DEV_ACCESS_KEY` from `api/config.php` on the server, or `rubberhills-devmode` when running `npm run dev`.
3. The **Module Management** tab lists every module with two switches:
   - **Website (visitors)**: whether visitors see that page or section.
   - **Owner admin**: whether the school owner sees its editor in `/admin`.

   Modules are every page (About, Campus, Activities, Classes, Plans & Events, Contact, Privacy, Blog, Careers), the sections inside each page (founders, carousel, teachers, toy car animation, Wednesday special …), the brochure, and admin areas (School & Contact, Photos). Turning a parent off hides all of its sub-modules. Use search and the All / Enabled / Disabled filter to find modules. Press **Save changes**.
4. **Maintenance Mode** (the card at the top) takes the whole website offline behind a friendly “We’ll be back soon” page with your own heading and message. `/admin` keeps working.
5. The **System & Security** tab shows the session, server details and where the keys live.

- The Home page and the admin Password screen are always on.
- Blog and Careers start switched **off**.
- Blog and Careers can also be added to the **top menu**. Otherwise they are linked from the footer only. With extra links, the menu tightens its spacing and switches to the menu button earlier on narrower laptops, so it never overlaps the Home photo.
- The session **locks after 15 minutes without activity** (and always within 4 hours). Use **Lock** to leave immediately.
- The developer passcode is separate from the admin password, so the school owner can't change these switches. Leave `DEV_ACCESS_KEY` empty in `config.php` to turn Developer Mode off completely.

### Careers & CVs – privacy

- CVs (PDF / DOC / DOCX, max 4 MB) are stored in the **private** data folder, never in a public folder. They can only be downloaded by a signed-in admin.
- Applicants must tick a consent box. At most 5 applications per hour are accepted from one connection, and bots are filtered with a hidden field.
- The school also gets an email alert (through the same Web3Forms service as the Contact form). The CV itself is only in the admin.
- Delete applications you no longer need. Deleting an application also deletes its CV.

Changes go live as soon as **Save changes** is pressed. Until then they can be discarded.

## One-time setup on GoDaddy (cPanel)

1. Build and upload the website as usual (`npm run package` and upload the zip contents to `public_html`).
2. In **cPanel → File Manager → public_html/api**, copy `config.sample.php` and name the copy **`config.php`**.
3. Edit `config.php`: replace `change-me-to-a-long-secret-phrase` with your own long secret phrase (the "setup key"), and set `DEV_ACCESS_KEY` to a **different** secret that only the developers know.
4. Open `https://<your-site>/admin`. You will see **First-time setup**. Enter the setup key, then choose the admin username and password.
5. Done. From now on use the normal sign-in screen. Keep `config.php` on the server: developer mode needs the `DEV_ACCESS_KEY` in it.

`config.php` is listed in `.gitignore`, so the setup key never goes to GitHub.

## Setup on Vercel

Vercel can't run PHP, so there the admin uses `api/cms.js` and keeps its data in a Postgres database (one table, `cms_files`, created automatically).

1. In Vercel, open **Storage**, create a **Neon (Postgres)** database and press **Connect Project** to link it to this project. Vercel adds `DATABASE_URL` by itself; never put it in the code.
2. **Settings → Environment Variables**: add `ADMIN_SETUP_KEY` and `DEV_ACCESS_KEY`. Use two different secrets of 8 or more characters.
3. **Deployments → ⋯ → Redeploy**. Environment variables only apply to new deployments.
4. Open `/admin`, enter the setup key and create the admin account. Accounts are separate: the local one and the GoDaddy one do not exist on Vercel.

Good to know:

- Visitors see saved changes within about 15 seconds.
- Vercel accepts uploads up to about 4.5 MB. Large photos are resized automatically; keep the brochure PDF and CVs under 4 MB.
- Forgot the password? In the Neon SQL editor run `DELETE FROM cms_files WHERE key = 'data/admin-account.json';`, then do the first-time setup again.
- GoDaddy and Vercel each keep their own content. Use one of them as the real website.

## Where the data is stored on GoDaddy

- **Saved content, the admin account and automatic backups** (last 20 saves) go in a private folder **outside** `public_html` called `rh-cms-data`. If the host doesn't allow that, they go in `public_html/cms-data`, which is blocked from the web.
- **Uploaded photos and brochures** go in `public_html/uploads/`. Scripts can never run from this folder.
- Re-uploading a new website build **does not** delete either folder. Just don't delete `uploads/` or `rh-cms-data/` by hand.

## Using it on your own computer (`npm run dev`)

The admin also works locally without PHP. Open `http://localhost:5173/admin`.
For the first-time setup, use the setup key `rubberhills-dev` (or set `ADMIN_SETUP_KEY` in `.env`).
Local data is kept in `RubberHills/.cms-dev/` (ignored by git), so local tests never affect the live site.

## Security notes

- The password is stored only as a secure hash. Sessions last 8 hours.
- After 5 wrong passwords, sign-in is locked for 15 minutes for that connection.
- Only JPG / PNG / WEBP / GIF images (max 10 MB) and PDF brochures (max 25 MB) are accepted, and the file contents are checked.
- Links are checked when saving, so only normal `https://` or site links can be stored.
- `/admin` is hidden from search engines (`robots.txt` and a `noindex` tag).

## Forgot the password?

In File Manager, delete `rh-cms-data/admin-account.json` (or `public_html/cms-data/admin-account.json`).
Make sure `api/config.php` has a setup key, then open `/admin` and do the first-time setup again.
The website content is not affected.
