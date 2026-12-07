# WhatsApp, SMS and phone calls: setup for India

The code is built and tested. What remains is the provider accounts, which only the clinic or company owner can create. Once you add their keys to Railway and fill in **Settings → Integrations → WhatsApp, SMS and calls**, everything goes live. The checklist on that card shows what is still missing.

## 1. WhatsApp (main patient channel)

**Get from Meta** (business.facebook.com → WhatsApp Manager, and developers.facebook.com → your app):
- A verified business and a WhatsApp Business phone number.
- A **permanent access token**: a system user token with the `whatsapp_business_messaging` permission.
- The **app secret** (App settings → Basic).
- Templates approved under **Utility**, in each language you serve (en, hi, kn …). At minimum, one general template, for example:
  `clinic_update`: "Hello {{1}}, a message from {{2}}: {{3}} Reply here if you have any questions."
- Optional templates per message type, for example:
  `appointment_reminder`: "Hi {{1}}, your {{2}} is on {{3}} at {{4}}. Reply C to confirm or R to change."

**Set on Railway** (both services, or only the India one):
`WHATSAPP_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` (any long random string you choose), and optionally `WHATSAPP_PHONE_ID`.

**In Meta → WhatsApp → Configuration:**
- Callback URL: `https://<your domain>/api/telephony/whatsapp`
- Verify token: the same `WHATSAPP_VERIFY_TOKEN`.
- Subscribe to the `messages` field.

**In Clinovara Settings:**
- The phone number ID.
- The general template and its parameters, e.g. `firstName, practice, message`.
- Any per-message templates. Parameters can be: firstName, lastName, practice, phone, visitType, provider, location, when, date, time, token, message.

**How it behaves**
- Patients' messages reach the AI front desk, matched to their record by phone number.
- Within 24 hours of the patient's last message, replies are plain text. After that, the approved template is used.
- If a message type has no template and SMS is connected, it goes by SMS instead.
- Delivered and read ticks show on each message in the patient record.

## 2. SMS in India (MSG91 + DLT)

TRAI's DLT rules mean every SMS must match a template registered on a DLT portal (Jio, Vodafone Idea, Airtel, BSNL…).

**Register on a DLT portal:**
- Principal entity registration, which gives you an entity ID.
- A 6-character sender ID (header), e.g. `SMLCRE`.
- Content templates. Mark them **Service Implicit** for reminders, receipts and recalls, or **Promotional** for offers. Example: "Dear {#var#}, your appointment at {#var#} is on {#var#}. -SMLCRE".

**In MSG91:**
- Link the DLT entity, sender ID and templates.
- Create one **Flow** per template.
- Copy your **auth key**.

**Set on Railway:**
- `MSG91_AUTH_KEY`.
- `MSG91_OTP_TEMPLATE_ID`, the flow for login codes, with variable `code`.
- `MSG91_WEBHOOK_TOKEN`, a long random string (for example from `openssl rand -hex 24`). It protects the delivery-report webhook.

**Delivery reports (MSG91 → Webhook):**
- Add an SMS delivery-report webhook pointing at `https://<your app>/api/telephony/msg91/dlr`, content type JSON.
- Add a custom header `x-webhook-token` whose value is your `MSG91_WEBHOOK_TOKEN`. MSG91 does not sign its webhooks, so requests without this token are refused.
- Any of MSG91's payload versions works (v2 form with `data`, v3 JSON, or the new webhook template). Include at least `requestId`, `status` and `failureReason`.
- Each SMS then moves from Sent to Delivered or Failed in the patient's messages. Failures show the reason, such as a DND number or an inactive DLT template.

**In Clinovara Settings:**
- Set the SMS provider to MSG91 and enter the sender ID and entity ID.
- For each message type, enter its flow ID and its variables in order, e.g. reminder → `firstName, practice, when`.
- A message type without a registered template is never sent by SMS, as DLT requires.

## 3. Phone calls (Twilio Voice)

**In Twilio:**
- Buy an Indian (or other) number. Indian numbers need Twilio's regulatory bundle: business documents and address proof.
- Copy the account SID and auth token.

**Set on Railway:**
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`.
- `CLINOVARA_PUBLIC_URL=https://<your domain>`, so Twilio signatures and callbacks use your public address.

**On the Twilio number:**
- "A call comes in": `https://<your domain>/api/telephony/twilio/voice` (HTTP POST)
- "Call status changes": `https://<your domain>/api/telephony/twilio/voice/status`
- "A message comes in" (if you also want SMS on this number): `https://<your domain>/api/telephony/twilio/sms`

**In Clinovara Settings:**
- The Twilio number.
- The clinic's own number, so callers can be put through to a person during opening hours.

**What callers hear**
- A language menu built from the clinic's languages (English, हिंदी, ಕನ್ನಡ …). Known patients skip it and go straight to their preferred language.
- Then a spoken conversation with the AI, using Indian-language speech recognition and voices.
- Bookings, questions and messages are written into the same call log and callback list as before.

## 4. Email (sign-up, invites, demo confirmations)

`RESEND_API_KEY` and `MAIL_FROM`, with your domain verified in Resend. Self sign-up stays off in production until this is set.

## 5. Security and DPDP Act: what is in place

**Consent**
- Kept per purpose: care messages, and marketing.
- Every change is logged with who, when and how.
- Marketing needs an explicit yes; a patient never asked counts as no.
- STOP / STOP ALL / START work on WhatsApp and SMS, in English, Hindi, Kannada, Tamil, Telugu, Malayalam, Marathi, Bengali and Gujarati.
- Every outgoing message is checked against consent. Blocked attempts stay in the outbox, marked.

**Patient rights**
- Owners and admins can download a copy of a patient's data.
- They can erase the patient's personal details. Visits, payments and clinical notes are kept, as the law requires.

**Webhooks and APIs**
- Webhooks only accept requests signed by Meta (HMAC-SHA256) or Twilio (HMAC-SHA1), or, for MSG91, which does not sign, requests carrying the shared `MSG91_WEBHOOK_TOKEN`. In production, a missing secret refuses all requests.
- FHIR patient data and the call API always need the clinic's API key. Only the sample demo clinic is open without one.

**Browser security**
- Browsers can call the clinic API only from Clinovara's own addresses.
- Pages carry a strict content security policy, HSTS and a permissions policy.

**Still worth deciding**
- **Hosting region:** Railway has no India region. Singapore (asia-southeast1) is the nearest. The DPDP Act allows transfers abroad unless the government restricts a country.
- **Grievance officer:** publish one in the privacy policy, as the DPDP Act requires.
- **Encryption at rest:** Kumuda's branch adds encryption of the data files. Merge it when the branches come together.
