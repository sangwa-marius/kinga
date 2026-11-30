# Devpost submission kit: Kinga

Copy and paste these sections into the Devpost form. Platform: **Web (Chrome)**.

**Tagline (short description):**
Private-by-default AI for sensitive documents. Gemini Nano finds and masks personal data on your device, so cloud Gemini never sees who the document is about.

**Built with:** firebase-ai-logic, gemini-nano, gemini, chrome-prompt-api, firebase-app-check, firebase-authentication, cloud-firestore, firebase-remote-config, firebase-hosting, react, typescript, vite, vitest

---

## Inspiration

In Rwanda, as in many places, the people who most need help with paperwork (clinic staff writing referrals, legal-aid volunteers, HR officers, NGO caseworkers) handle documents full of names, national ID numbers, phone numbers and health details. Cloud AI could save them hours, but pasting a patient letter into a chatbot sends special-category personal data to a third party. Many simply don't use AI, and others use it and take the risk.

Hybrid inference made us ask a different question. Instead of treating the cloud as a fallback, what if the boundary between the device and the cloud became a **privacy boundary**?

## What it does

Kinga is a web app where you paste (or photograph) a sensitive document and ask for a summary, action items, a reply, a plain-language version or a translation.

1. **Scan on device.** Local detectors and Gemini Nano (structured JSON output) find people, IDs, phone numbers, addresses, accounts and health information. The raw text is never uploaded in order to be scanned.
2. **Route by policy.** If the document is sensitive and the device can do the job, it runs on Gemini Nano with `ONLY_ON_DEVICE`, so nothing leaves the device. If it needs a bigger model (a long report, or translation into Kinyarwanda, Kiswahili or French), every personal value is replaced by a placeholder such as `[PERSON_1]` and only the masked text goes to cloud Gemini (`PREFER_IN_CLOUD`). Non-sensitive text uses `PREFER_ON_DEVICE`.
3. **Restore locally.** The answer streams back and the real values are restored on the device from a vault that never leaves it.
4. **Prove it.** A live route diagram explains each decision, a toggle shows exactly what the cloud would see, and every request creates a privacy receipt (metadata only) in a Firestore ledger.

It also offers three privacy modes (Private, Balanced, Quality), consent prompts for anything that can't be masked (such as photos), and offline use with Nano.

## How we built it

- **Firebase AI Logic hybrid inference (Web).** Three `GenerativeModel` instances with different `InferenceMode`s, chosen per request by a policy engine. We use `onDeviceParams` (expected inputs and outputs, system prompt, JSON `responseConstraint` for the on-device privacy scan), `inCloudParams`, `initializeDeviceModel()` with download progress, `generateContentStream()`, multimodal `inlineData` for document photos, and `response.inferenceSource` to show where each answer was really produced.
- **App Check** (reCAPTCHA in production, debug provider in development) protects the Gemini API.
- **Anonymous Authentication** and **Cloud Firestore** store the privacy ledger under owner-only, schema-validated, append-only security rules. Receipts can't contain document text.
- **Remote Config** tunes the cloud model, the on-device token budget, the default privacy mode and feature flags without redeploying.
- **React + TypeScript + Vite**, with an offline service worker, and **Vitest** unit tests for detection, masking round-trips and every routing branch.

## Challenges we ran into

- **Never leaking during a fallback.** `PREFER_ON_DEVICE` can silently fall back to the cloud, so sensitive raw text uses `ONLY_ON_DEVICE`, and anything sent with `PREFER_IN_CLOUD` is masked first. That way either path is safe.
- **Placeholders that survive the model.** Models sometimes drop brackets or change case, so the restore step tolerates `PERSON_1` and `[person_1]` but only replaces placeholders that exist in the vault.
- **Detection without a model.** Not every browser has Nano, so we built strong local detectors for Rwandan formats (+250 phones, 16-digit national IDs, KG/KN street addresses) and validated payment cards with Luhn to avoid false positives.
- **Chrome's user-activation rule** for `initializeDeviceModel()` shaped the onboarding: the model is prepared on the first click.

## Accomplishments that we're proud of

- A hybrid app where the routing decision **is** the product: explainable, testable and visible to the user.
- We verified at the network level that the request body sent to Gemini contains no names, phone numbers or diagnoses from the sample documents, only placeholders.
- A complete, polished product experience (onboarding, consent, ledger, dark mode, responsive layout), not just a demo.

## What we learned

The most interesting use of on-device AI isn't replacing the cloud. It's **deciding what the cloud is allowed to see**. A small local model is enough to understand a document's sensitivity, and that unlocks safe use of a large model.

## What's next for Kinga

- Android and iOS clients with the same policy engine (Gemini Nano on Android, Apple Foundation Models on iOS, through Firebase AI Logic).
- Organisation policies delivered through Remote Config (for example, "health data never leaves the device").
- On-device chunking for long documents (map on device, reduce in the cloud on masked summaries).
- Field pilots with a health centre and a legal-aid clinic in Rwanda.

---

## Demo video script (under 3 minutes)

| Time | Show | Say |
|---|---|---|
| 0:00–0:20 | Clinic letter in Kinga | "Health workers, legal-aid volunteers and HR teams handle letters like this every day: names, ID numbers, diagnoses. Pasting them into a cloud chatbot is a privacy risk. Kinga fixes that with Firebase AI Logic hybrid inference." |
| 0:20–0:50 | Privacy scan, Deep scan, toggle "What the cloud would see" | "Kinga scans the text on this device, first with local rules, then with Gemini Nano returning structured JSON. Nothing is uploaded to be scanned. This is exactly what the cloud would see." |
| 0:50–1:15 | Summarize → result badge "Gemini Nano · on device" | "The document is sensitive, and Nano can do this job, so the request uses ONLY_ON_DEVICE. Nothing leaves the laptop." |
| 1:15–1:55 | Translate → Kinyarwanda → expand "what was sent" | "Kinyarwanda translation needs a bigger model. Kinga masks every personal value, calls Gemini in the cloud with PREFER_IN_CLOUD, and restores the real names locally. Here's the proof: only placeholders were sent." |
| 1:55–2:15 | Private mode → consent dialog; photo attach | "In Private mode, highly sensitive text is held until you consent. Photos can't be masked, so they never leave the device without your OK." |
| 2:15–2:35 | DevTools offline → run summarize | "Offline? Gemini Nano keeps working." |
| 2:35–2:55 | Privacy ledger | "Every request gets a receipt in Firestore: where it ran and what was protected, never the text. App Check, Auth, Firestore and Remote Config power the rest." |
| 2:55–3:00 | Logo | "Kinga. The cloud never needs to know who you are." |

## Submission checklist

- [x] Firebase project set up (AI Logic with the Gemini Developer API, App Check, Anonymous Auth, Firestore), as in the README
- [x] `npm run deploy` and the hosted URL (https://kinga-5d8ad.web.app) added to the README and to Devpost
- [x] App Check reCAPTCHA key registered so judges can use the hosted app
- [ ] Demo video (3 minutes or less, English) uploaded to YouTube as **Public**
- [ ] Devpost form: platform **Web**, repository URL, video URL, hosted URL, the text above, and testing instructions (copy the "Testing guide for judges" from the README)
- [ ] Every team member added to the Devpost project and individually eligible
- [ ] Submit before **Nov 30, 2026, 2:00 PM PT** (midnight in Kigali)
