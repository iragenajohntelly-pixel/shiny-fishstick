# Rwanda Community Guide | Imboni

Imboni is a bilingual (English and Kinyarwanda) community-support prototype. It offers general, advisory help with questions about agriculture, health, education, work, small business, public services, and other everyday topics.

## What this prototype does

- Sends a visitor's current question and recent conversation to OpenAI and displays its response.
- Uses the same-origin `/.netlify/functions/chat` endpoint in production and a local Vite middleware during development. The OpenAI key stays on the server and is never included in browser code.
- Keeps the displayed conversation in browser memory only; refreshing the page clears it. Requests use `store: false`, but that setting does **not** mean zero provider retention.
- Offers an English/Kinyarwanda interface, responsive layouts, and keyboard-accessible controls.

## Important limits and privacy

AI responses may be incorrect, incomplete, or out of date. Imboni is not an official government service and does not have live access to verified Rwanda-specific rules, public-service directories, contacts, fees, dates, eligibility, weather, or prices. It must not diagnose, prescribe, decide eligibility, make legal or financial decisions, or promise outcomes. Confirm current details with the responsible official service or a qualified local provider. For urgent health or safety concerns, seek urgent in-person help.

Messages are sent to OpenAI to produce replies. OpenAI's standard API abuse-monitoring logs may retain prompts and responses under its current policies; `store: false` is not a zero-retention guarantee. Review OpenAI's current data controls and terms before use. Do not enter names, phone numbers, national ID numbers, passwords, precise addresses, account numbers, or other sensitive information.

The API is billable. Configure provider billing limits and monitor usage. The included per-IP rate limit is in-memory and best-effort per serverless runtime instance; it is **not shared abuse protection**. Before making a keyed deployment broadly public, add a shared rate limiter and bot protection or otherwise restrict access.

## Account access

The current prototype provides local login, signup, guest mode, and persistent browser sessions. Signup stores:

- a synthetic or non-sensitive display name,
- an email address,
- a random salt,
- and a salted PBKDF2-SHA-256 password hash.

It does **not** store a plaintext password and does not send credentials to OpenAI or a cloud account service. Browser storage is not a production authentication boundary. A real deployment would require a server-side identity provider or secure backend, HTTPS, secure cookies, rate limiting, password recovery, account verification, and audit controls. Guest mode is the recommended entry for public community use.

## Run locally

Requirements: Node.js 22.13+ and npm.

1. Install dependencies with `npm install`.
2. Set `OPENAI_API_KEY` in a local, untracked `.env` file or the shell environment. Never use a `VITE_` prefix or commit the key. `OPENAI_MODEL` is optional and defaults to `gpt-5.4-mini`.
3. Run `npm run dev` and open the local address printed by Vite.

Without a key, the interface still loads and returns a clear setup message when a visitor sends a question. The test suite does not need a real API key:

```bash
npm run test:chat
npm run build
npm run preview
```

## Deploy to Netlify

The static site and Netlify Function are configured in `netlify.toml`. Set `OPENAI_API_KEY` as a private Netlify environment variable (never as a `VITE_` variable); optionally set `OPENAI_MODEL`. Keep the key out of source control, build output, and chat messages.

1. Push the reviewed branch to the connected GitHub repository. Do not include `.env` files or credentials.
2. In Netlify, import the repository and configure the private environment variables for the site. Netlify reads the build command, publish directory, and functions directory from `netlify.toml`.
3. Deploy a preview and verify both languages, mobile and desktop layouts, the privacy notice, and the function response before sharing.
4. Configure API billing limits and add shared rate limiting and bot protection before broad public access. A custom domain and managed HTTPS can be configured in Netlify's domain settings.

I have not connected a Netlify account or published the site; no public URL has been created. A private OpenAI key has not been configured in this workspace, so live model responses remain to be tested after setup.

## Previous prototype files

The repository still contains the earlier Kora business dashboard and its MySQL-backed API, authentication, deployment files, and sample data. They are not used by the current Imboni interface. `npm run start`, the existing Dockerfile, and `render.yaml` belong to that earlier application and are **not deployment instructions for this community guide**. Do not use the older application with real citizen, health, financial, or other sensitive information.
