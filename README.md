<div align="center">

<img src="public/icon.svg" width="72" alt="Kinga logo" />

# Kinga

**Private-by-default AI for sensitive documents.**
Kinga finds personal data *on your device* with Gemini Nano, masks it, and only then lets cloud Gemini help.
Answers are re-identified locally, and every request leaves a privacy receipt.

Built for **#BuildHybridAI 2026** with **Firebase AI Logic hybrid inference** (Web / Chrome).

**[Live demo: kinga-5d8ad.web.app](https://kinga-5d8ad.web.app)**

[![CI](https://github.com/sangwa-marius/kinga/actions/workflows/ci.yml/badge.svg)](https://github.com/sangwa-marius/kinga/actions/workflows/ci.yml)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-0b6e5a.svg)](LICENSE)

</div>

> *Kinga* means "protect" in Kinyarwanda and Kiswahili.

![Kinga workspace: the clinic letter with 17 protected values, high sensitivity and the next route](docs/images/workspace.jpg)

| Masked on device, then cloud | Proof: only placeholders left the device |
|---|---|
| ![Privacy route for a Kinyarwanda translation: Scan, Mask, Generate in the cloud, Restore on device](docs/images/translate-route.jpg) | ![What was sent to Gemini and what came back, with placeholders like PERSON_1 instead of real values](docs/images/proof.jpg) |

---

## The problem

A community health worker writing a referral, a legal-aid volunteer answering a tenant, an HR officer handling a
complaint: they all work with documents full of names, national ID numbers, phone numbers and health details.
Cloud AI could save them hours every week, but pasting those documents into a chatbot sends special-category
personal data to a third party. That is a real legal risk under data-protection laws such as the GDPR and Rwanda's
2021 law on personal data protection, and it breaks the trust of the people the documents are about.

On-device models are private, free and work offline, but they are small and not available everywhere. Cloud models
are capable but see everything. **Today people have to pick one.**

## The idea: make the device/cloud boundary a privacy boundary

Most hybrid apps use the cloud as a *fallback*. Kinga uses Firebase AI Logic's inference modes as a *policy
instrument*: each request is routed by what is in the text, what the task needs and what the device can do.

```
          ┌──────────────── this device ────────────────┐            ┌──── cloud ────┐
 text ──▶ │  1. Scan        2. Mask           4. Restore │ ──masked──▶│ 3. Generate   │
          │  rules + Nano   [PERSON_1]...     vault → real│ ◀─masked── │ Gemini        │
          └─────────────────────────────────────────────┘            └───────────────┘
                  │ sensitive + fits on device?
                  └──────────▶ Gemini Nano (ONLY_ON_DEVICE): nothing leaves at all
```

| Situation | Route | Firebase AI Logic mode |
|---|---|---|
| Personal data found, task fits on device | **Stays on device** | `InferenceMode.ONLY_ON_DEVICE`: the SDK can never fall back to the cloud |
| No personal data at all | **Hybrid** | `InferenceMode.PREFER_ON_DEVICE`: free and fast locally, cloud if Nano is missing |
| Personal data, but too long / cloud-only language (Kinyarwanda, Kiswahili, French) / no Nano | **Masked cloud** | `InferenceMode.PREFER_IN_CLOUD` on *masked* text, so even an on-device fallback is safe |
| Private mode + highly sensitive, or a photo that would leave the device | **Held for consent** | Nothing is sent until the user confirms |
| Offline | **On device** | Gemini Nano keeps working with no connection |

The privacy scan itself only ever runs on the device (`ONLY_ON_DEVICE` with a JSON `responseConstraint`). If Nano is
unavailable, deterministic local detectors take over. Raw text is **never** uploaded in order to be scanned.

## Features

- **Two-layer personal-data detection, 100% local.** Deterministic detectors (emails, phone numbers including Rwandan
  formats, 16-digit Rwandan national IDs, Luhn-checked payment cards, IBANs, account and employee numbers, dates of
  birth, addresses, health terms, and Rwanda's districts and Kigali neighbourhoods when they sit next to personal data)
  plus a contextual Gemini Nano scan with structured JSON output for names, places,
  organisations and health details.
- **Reversible pseudonymisation.** Every distinct value becomes a stable placeholder (`[PERSON_1]`, `[PHONE_1]`).
  The vault never leaves the device, and output is restored locally as it streams in, even when the model mangles the
  placeholder's brackets or case.
- **Human in the loop.** Every detected value is a chip you can release or protect. "What the cloud would see" shows
  the exact masked payload before you run, and the result panel shows exactly what was sent and received.
- **Explainable routing.** A live route diagram (Scan → Mask → Generate → Restore) with plain-language reasons.
  `inferenceSource` from each response shows whether it actually ran on the device or in the cloud.
- **Five tasks:** summarise, extract action items, draft a reply, plain-language rewrite, and translate (English,
  French, Kiswahili, Kinyarwanda, Spanish).
- **Photo input.** Attach up to five JPEG/PNG photos of a paper document (for example, each page of a letter). They are processed by multimodal Gemini Nano, and they are never
  sent to the cloud without explicit consent, because images can't be masked.
- **Privacy ledger.** A receipt for every request (route, where it ran, sensitivity, how many values of each type
  were protected), synced to Firestore under owner-only rules. Receipts contain metadata only, **never** document text.
- **Three privacy modes:** Private, Balanced and Quality.
- **Offline-ready PWA.** A service worker caches the app shell, and Gemini Nano works with no connection.
- **Polished, accessible UI.** Light, dark and system themes, keyboard focus states, ARIA labels, reduced-motion
  support, and a responsive layout down to phone width. Model output is rendered as safe Markdown (never as HTML).

## How Firebase is used

| Product | Where | What it does |
|---|---|---|
| **Firebase AI Logic** (hybrid inference) | [`src/lib/ai.ts`](src/lib/ai.ts) | `getAI` + `GoogleAIBackend`; `getGenerativeModel` with `InferenceMode.ONLY_ON_DEVICE` / `PREFER_ON_DEVICE` / `PREFER_IN_CLOUD`; `onDeviceParams` (expected inputs/outputs, system prompt, JSON `responseConstraint`); `inCloudParams` (model and generation config); `initializeDeviceModel()` with download progress; `generateContentStream()`; `response.inferenceSource`; multimodal `inlineData` parts |
| **App Check** | [`src/lib/firebase.ts`](src/lib/firebase.ts) | Required by AI Logic. Uses reCAPTCHA Enterprise or v3 in production and the debug provider in development |
| **Authentication** | [`src/lib/firebase.ts`](src/lib/firebase.ts) | Anonymous sign-in gives each browser a private ledger without collecting identity |
| **Cloud Firestore** | [`src/lib/receipts.ts`](src/lib/receipts.ts), [`firestore.rules`](firestore.rules) | Append-only privacy receipts at `users/{uid}/receipts`, with schema-validated, owner-only rules |
| **Remote Config** | [`src/lib/firebase.ts`](src/lib/firebase.ts), [`remoteconfig.template.json`](remoteconfig.template.json) | Tunes the cloud model, the on-device token budget, the default privacy mode, the photo-input flag and an announcement banner without a redeploy |
| **Hosting** | [`firebase.json`](firebase.json) | SPA hosting with security and caching headers |

The policy engine is plain, testable TypeScript: [`src/lib/pii.ts`](src/lib/pii.ts) (detection),
[`src/lib/pseudonymize.ts`](src/lib/pseudonymize.ts) (mask/unmask), [`src/lib/policy.ts`](src/lib/policy.ts)
(routing) and [`src/lib/tasks.ts`](src/lib/tasks.ts) (prompts), covered by 28 unit tests in
[`src/lib/privacy.test.ts`](src/lib/privacy.test.ts), [`src/lib/scan.test.ts`](src/lib/scan.test.ts) and
[`src/components/Markdown.test.tsx`](src/components/Markdown.test.tsx), run in CI on every push.

## Run it locally

**Requirements:** Node 20+ and a Firebase project. For on-device inference you also need desktop Chrome 139 or later.

```bash
git clone https://github.com/sangwa-marius/kinga.git
cd kinga
npm install
cp .env.example .env      # then fill in your Firebase web config
npm run dev               # http://localhost:5173
npm test                  # unit tests for detection, masking and routing
```

### 1. Firebase project

1. Create a project in the [Firebase console](https://console.firebase.google.com) and add a **Web app**. Copy its config into `.env`.
2. **AI Services → AI Logic → Get started**, and choose the **Gemini Developer API** (it has a free tier). This also enforces App Check for AI Logic.
3. **Security → App Check**: register the web app with **reCAPTCHA Enterprise** (or v3) and put the site key in `.env`.
   For local development, run `npm run dev`, copy the `AppCheck debug token` printed in the browser console, and add
   it under **App Check → Apps → Manage debug tokens**.
4. **Authentication → Sign-in method**: enable **Anonymous**.
5. **Firestore Database**: create a database. The rules are deployed in the next step.

### 2. Enable Gemini Nano in Chrome (on-device inference)

1. Use desktop Chrome **139+** (check at `chrome://settings/help`).
2. Enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` and restart Chrome.
3. Open Kinga and click **Enable on-device AI** in the header. The model downloads once, which can take a few minutes.

Without Nano, Kinga still works: the local detectors mask personal data and tasks use the cloud on masked text only.

### 3. Deploy

```bash
npm install -g firebase-tools
firebase login
firebase use --add                 # select your project
npm run deploy                     # builds, then deploys Hosting, Firestore rules and Remote Config
```

## Testing guide for judges

1. Open the hosted app at **https://kinga-5d8ad.web.app** in **desktop Chrome** (with the Nano flag above for the full hybrid experience).
2. Choose **Clinic referral letter**. The privacy scan highlights 17+ values instantly; click **Deep scan** to add Gemini Nano's contextual findings.
3. Switch the preview to **What the cloud would see**.
4. Run **Summarize** in *Balanced* mode. With Nano it runs **on device** (badge: "Gemini Nano · on device").
5. Run **Translate → Kinyarwanda**. It routes to **masked cloud**. Open "Show exactly what was sent" to see that only placeholders left the device, and that the answer came back with the real names restored locally.
6. Switch to **Private** mode and translate again. Kinga **holds** the request and asks for consent.
7. Try **Public notice**. With no personal data, it uses `PREFER_ON_DEVICE` hybrid inference.
8. Open the **Privacy ledger** to see a receipt for every request.
9. Turn off the network (DevTools → Offline) and run a task. Nano keeps working.

## Project structure

```
src/
  lib/
    ai.ts            Firebase AI Logic hybrid models, device status, scan, streaming tasks
    firebase.ts      App, App Check, Auth, Firestore, Remote Config bootstrap
    pii.ts           Deterministic detectors, entity merge, sensitivity scoring
    pseudonymize.ts  Reversible masking vault
    policy.ts        Privacy routing policy
    tasks.ts         Task specs and prompts
    receipts.ts      Firestore privacy ledger
    samples.ts       Fictional demo documents
  components/        UI (React)
public/sw.js         Offline app shell
firestore.rules      Owner-only, schema-validated receipts
```

## What was built during the hackathon

Everything in this repository was created during the #BuildHybridAI submission period (November 2026). No
pre-existing code was used apart from the open-source dependencies listed in `package.json` (React, Vite, the Firebase
JS SDK and Vitest). The project was developed with the help of an AI coding assistant (Claude Code).

## Limitations

- Automatic detection can miss values, which is why every value can be reviewed and toggled before running.
- Masking removes direct identifiers, but the remaining context can still be identifying. Private mode asks before
  highly sensitive text is sent anywhere, even masked.
- On-device inference needs desktop Chrome 139+ and supports single-turn prompts with a context limit of about 9k tokens.
- Kinga is a productivity assistant, not legal or medical advice. All sample documents are fictional.

## License

[Apache License 2.0](LICENSE)
