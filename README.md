# Coach Mohamed Joda — client site

Static Arabic site for Coach Mohamed Joda: intake form, packages, about, FAQ, calorie calculator,
the client code portal and the coach page.

- `index.html` — the intake form (package, code, data, photos, payment)
- `packages.html` — the three packages and prices
- `about.html`, `faq.html`, `calculator.html`, `results.html`
- `client.html` — the client's private page, opened with their code
- `admin.html` — the coach page, opened with the coach's own secret code
- `terms.html`, `privacy.html`
- `css/`, `js/`, `assets/`

The form posts to a Google Apps Script web app; the client and coach pages talk to the same script.
No secrets live in this repository.
