# Dispatch Routes

Winter route app for Heninger Landscaping crews. Crews sign in with their name and a 6-digit PIN, start and complete each site (with GPS), and confirm their Nektar Task & FLHA. The office sees every route live, fixes mistakes, edits routes and sites, manages people and PINs, and saves reports.

- **Crew app:** `index.html` (installable on a phone's home screen; works without signal and sends when back in range)
- **Office dashboard:** `admin.html`
- **One-time setup:** `setup.html`

## How it's built

- Plain HTML, CSS and JavaScript, hosted free on GitHub Pages. No build step.
- Data and sign-in: Firebase (Firestore + Authentication, free Spark plan). `js/firebase-config.js` holds the project's public web config; access is controlled by `firestore.rules`.
- Client addresses, notes, crew names and visit records live only in Firestore behind sign-in, never in this repository.

## Setup (once)

1. Firebase project with Firestore (production mode) and Email/Password sign-in turned on.
2. GitHub Pages: Settings → Pages → Deploy from branch → `main` / root.
3. Open `setup.html`, create the owner's office login, copy the rules it shows into Firestore → Rules, and publish.
4. Open `admin.html`, finish setup, then import the starting data file on **Import & backup**.
5. Add people and make PINs on **People & PINs**.

## Office features

Dispatch (crew start times per route, triggers per route, snowfall, notes to crews, + Add crew, add / skip / move sites for one event, machine swaps, client call log), live flags (late start, behind plan, long shifts, extra billing), Reports (by event, site, day, billing by client, crew hours, problems, client calls, route timing; Excel export and print) and field tickets (one page per site per day, with the logo in `logo.png`). Developed and tried first in the dispatch-routes-test copy.

## Site maps

Each site can have a property map (green = plow, yellow = sidewalks, red = snow piles). Upload one on **Addresses** → the site, or several at once on **Import & backup → Site maps** (pictures named after their sites, or a site maps file), checking the matches before saving. Maps are stored in Firestore (`sitemaps/{siteId}`, behind sign-in, never in this repository); crews open them with the **🗺 Site map** button on each stop.
The `sitemaps` block in `firestore.rules` must be published in the Firebase console for maps to save and show.

The older way still works: a PDF or image in a public `maps/` folder in this repository, with its file name entered on the site.

## Testing

`test/backend-mock.js` is an in-memory stand-in for Firebase used by automated browser tests. It isn't used by the live app.
