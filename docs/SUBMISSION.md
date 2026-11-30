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

## Demo video script (final cut: 2:14)

Record in desktop Chrome at https://kinga-5d8ad.web.app, browser window about 1280 px wide, light theme.
For the on-device shots, use Chrome 139+ with `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`
enabled and click **Enable on-device AI** once *before* recording, so the model is already downloaded.
If Nano is not available on the recording machine, skip scene 3 and say the line marked *(no Nano)*.

| # | Time | On screen | Voice-over |
|---|---|---|---|
| 1 | 0:00–0:15 | The Kinga home page, clinic referral letter loaded. Slowly scroll the letter. | "This is a real kind of document: a clinic referral with a patient's name, national ID, phone number and diabetes diagnosis. People who write letters like this every day could save hours with AI, but pasting it into a chatbot sends all of it to a third party." |
| 2 | 0:15–0:40 | Point at the 17 coloured chips, the **High** meter and the top metrics. Click **What the cloud would see**. | "Kinga is built on Firebase AI Logic hybrid inference. Before any model sees the text, Kinga scans it on this device, with local rules and Gemini Nano. It found seventeen personal values. And this is exactly what the cloud would see: placeholders like PERSON_1, never the real values." |
| 3 | 0:40–1:00 | Click **Deep scan** (Nano chip appears), then **Summarize** → **Run privately**. Zoom on the badge **Gemini Nano · on device**. | "The document is highly sensitive and Gemini Nano can do this job, so Kinga uses the ONLY_ON_DEVICE inference mode. The summary is produced on this laptop and nothing is uploaded. Not even the text." *(no Nano: "On a device with Gemini Nano, this summary runs with ONLY_ON_DEVICE and nothing is uploaded at all. Here Nano isn't available, so Kinga does the next safest thing.")* |
| 4 | 1:00–1:40 | Choose **Translate → Kinyarwanda**, Run. Show the route diagram (Scan → Mask → Generate in cloud → Restore), then the result. Open **Show exactly what was sent**. | "Translating into Kinyarwanda needs a bigger model. So Kinga masks every personal value on the device, sends only the masked text to cloud Gemini with PREFER_IN_CLOUD, and restores the real names locally as the answer streams back. Here's the proof: this is what was sent, and this is what came back. Only placeholders ever left the device." |
| 5 | 1:40–2:00 | Switch privacy mode to **Private**, Run again. The consent dialog appears. Click **Keep it on this device**. | "Privacy is a choice, not a setting buried in a menu. In Private mode, highly sensitive text is held until you consent, even masked. Photos of documents can't be masked, so they never leave the device without your OK." |
| 6 | 2:00–2:15 | Load **Public notice**. Point at **0** protected values and sensitivity **None**. Run Summarize. | "When there's no personal data at all, there's nothing to protect. With Nano, Kinga uses PREFER_ON_DEVICE: free and fast on the device, with the cloud as a fallback." |
| 7 | 2:15–2:35 | Open **Privacy ledger**. | "Every request leaves a receipt in Cloud Firestore: where it ran, how sensitive it was, and what was protected. Never the text itself. App Check protects the Gemini API, anonymous Auth keeps each ledger private, and Remote Config tunes the model and the on-device budget without a redeploy." |
| 8 | 2:35–2:50 | Back to the workspace, top of page with the logo. | "Kinga means 'protect' in Kinyarwanda. With hybrid AI, the cloud never needs to know who you are. Try it at kinga-5d8ad.web.app." |

**Recording tips:** keep the cursor slow, zoom in (Ctrl +) on the badge and the "what was sent" panel, keep total length under 3:00,
upload to YouTube as **Public**, and add English captions.

## Submission checklist

- [x] Firebase project set up (AI Logic with the Gemini Developer API, App Check, Anonymous Auth, Firestore), as in the README
- [x] `npm run deploy` and the hosted URL (https://kinga-5d8ad.web.app) added to the README and to Devpost
- [x] App Check reCAPTCHA key registered so judges can use the hosted app
- [ ] Demo video (3 minutes or less, English) uploaded to YouTube as **Public**
- [ ] Devpost form: platform **Web**, repository URL, video URL, hosted URL, the text above, and testing instructions (copy the "Testing guide for judges" from the README)
- [ ] Every team member added to the Devpost project and individually eligible
- [ ] Submit before **Nov 30, 2026, 2:00 PM PT** (midnight in Kigali)
