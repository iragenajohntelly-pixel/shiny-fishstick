# Rwanda Community Guide | Imboni

Imboni is a bilingual (English and Kinyarwanda) prototype for helping people find a sensible first step when navigating everyday community needs in Rwanda. It brings together general guidance for agriculture, health, education, jobs and skills, small businesses, and public services.

## What this prototype does

- Lets visitors explore six support topics or ask a question in a simple chat interface.
- Provides prepared, topic-specific next-step examples and clear reminders about when to check with a qualified person or official source.
- Offers an English/Kinyarwanda interface, responsive layouts, and keyboard-accessible controls.
- Keeps the conversation in browser memory only. Refreshing the page clears it; questions are not sent to a server or saved.

## Important limits

This is an interactive concept demo, **not a live AI agent**. Its replies are prepared examples selected by simple keyword matching; it does not understand every question, check current information, or connect to government, health, agricultural, or other services. It is not an official government channel and its content is not verified policy or professional advice.

Do not use it to make decisions about health, money, legal matters, eligibility, or access to public services. Confirm current requirements directly with the responsible office, a qualified provider, or an official source. For urgent health or safety concerns, seek in-person help. Do not enter names, phone numbers, national ID numbers, passwords, or other private information.

The health topic does not diagnose or recommend treatment. Public-service responses do not provide verified forms, fees, contacts, or eligibility information. No official phone numbers or service details are invented by the demo.

## Run locally

Requirements: Node.js 22.13+ and npm.

```bash
npm install
npm run dev
```

Open the local address printed by Vite. To check a production build:

```bash
npm run build
npm run preview
```

## Deploy to Netlify

The site is static and needs no database, environment secrets, or server functions. The checked-in `netlify.toml` configures the Vite build, single-page fallback, HTTPS security headers, and long-lived caching for fingerprinted assets.

1. Push the reviewed branch to the connected GitHub repository. Do not include `.env` files, local databases, or credentials.
2. In Netlify, choose **Add new site → Import an existing project**, connect the repository, and select the intended branch. Netlify reads the build command and publish directory from `netlify.toml`; no build secrets or database variables are required.
3. Review the deploy preview at the generated `*.netlify.app` address. Check the English and Kinyarwanda interface, phone and desktop layouts, and the prototype disclaimer before sharing it.
4. For a custom domain, add it in Netlify’s domain settings and enable its managed HTTPS certificate. Keep the demo notice visible: this prototype is not a live AI agent or an official information service.

I have not connected a Netlify account or published the site. Netlify must be authorized to access the repository before it can create a hosted URL. The current guide stores no user submissions and makes no live service calls.

## Future work before any real-world use

Connecting a language model or publishing service guidance would require an explicitly approved scope, authorized and maintained sources, privacy and security design, clear consent, testing by Kinyarwanda and English speakers in the communities served, accessibility review, and human escalation routes. Any future system should remain advisory and must not make automatic decisions affecting people.

## Previous prototype files

The repository still contains the earlier Kora business dashboard and its MySQL-backed API, authentication, deployment files, and sample data. They are not used by the current Imboni interface. `npm run start`, the existing Dockerfile, and `render.yaml` belong to that earlier application and are **not deployment instructions for this community-guide prototype**. Do not use the older application with real citizen, health, financial, or other sensitive information.
