/** US edition of the demo clinic and new-clinic defaults (generated from seed.in.js, then edited). Imported via seed.js. */
import { id, nowIso, addDays, addMinutes, dayKey, localDateTime } from './lib.js';
import { defaultProcedures, defaultFeePolicy } from './domain/catalogue.js';

const HOURS = { mon: ['08:00', '17:00'], tue: ['08:00', '17:00'], wed: ['08:00', '17:00'], thu: ['08:00', '17:00'], fri: ['08:00', '15:00'], sat: ['09:00', '14:00'], sun: null };

export function defaultSettings() {
  return {
    practice: {
      name: 'SmileCare Dental',
      tagline: 'Family and cosmetic dentistry in Austin',
      phone: '(512) 555-0100',
      whatsapp: '(512) 555-0100',
      email: 'hello@smilecaredental.example',
      address: '600 Congress Ave, Suite 210, Austin, TX 78701',
      website: 'smilecaredental.example',
      hours: HOURS,
      slotMinutes: 15,
      registrationNumber: 'NPI 1234567890',
      clinicalEstablishmentNo: '',
      gstin: '',
      taxId: 'EIN 74-1234567',
      city: 'Austin', state: 'TX', country: 'United States', zip: '78701',
    },
    holidays: defaultHolidays(),
    marketing: { googleReviewUrl: 'https://g.page/r/smilecare-demo/review', quietHours: { start: '09:00', end: '20:00' }, optOutText: 'Reply STOP to opt out.', autoThankYou: { enabled: true, mode: 'queue', delayMinutes: 60 }, autoReview: { enabled: true, mode: 'queue', delayHours: 4 }, festivals: [{ date: thanksgiving(), name: 'Thanksgiving' }] },
    locale: {
      country: 'US', currency: 'USD', currencySymbol: '$', numberLocale: 'en-US', phoneCountryCode: '1', timezone: 'America/Chicago',
      languages: [{ code: 'en', name: 'English' }, { code: 'es', name: 'Español' }],
      defaultLanguage: 'en', defaultChannel: 'sms',
    },
    locations: [
      { id: 'loc_downtown', name: 'Downtown', address: '600 Congress Ave, Suite 210, Austin, TX 78701', phone: '(512) 555-0100', hours: HOURS, chairs: 4, kioskCode: 'DTX1', hfrId: '' },
      { id: 'loc_roundrock', name: 'Round Rock', address: '2100 S Mays St, Suite 140, Round Rock, TX 78664', phone: '(512) 555-0150', hours: { ...HOURS, sat: ['09:00', '14:00'] }, chairs: 2, kioskCode: 'RRK1', hfrId: '' },
    ],
    providers: [
      { id: 'prov_rao', name: 'Dr. Sarah Mitchell', role: 'Dentist', specialty: 'General & cosmetic dentistry', qualifications: 'DDS', councilRegNo: 'TX 34561', hprId: 'NPI 1487650021', locationIds: ['loc_downtown'], consultationFee: 150 },
      { id: 'prov_menon', name: 'Dr. David Chen', role: 'Dentist', specialty: 'Endodontist', qualifications: 'DDS, MS (Endodontics)', councilRegNo: 'TX 29874', hprId: 'NPI 1598760032', locationIds: ['loc_downtown', 'loc_roundrock'], consultationFee: 195 },
      { id: 'prov_khan', name: 'Dr. Rachel Adams', role: 'Dentist', specialty: 'Orthodontist', qualifications: 'DMD, MS (Orthodontics)', locationIds: ['loc_roundrock'], consultationFee: 0 },
      { id: 'prov_iyer', name: 'Dr. Michael Turner', role: 'Dentist', specialty: 'Pediatric dentist', qualifications: 'DDS (Pediatric Dentistry)', locationIds: ['loc_downtown'], consultationFee: 125 },
      { id: 'prov_reddy', name: 'Amanda Reyes', role: 'Hygienist', specialty: 'Dental hygienist', qualifications: 'RDH', locationIds: ['loc_downtown', 'loc_roundrock'], consultationFee: 0 },
    ],
    visitTypes: [
      { id: 'vt_cleaning', name: 'Cleaning & check-up', durationMin: 45, providerRole: 'Hygienist', fee: 225, keywords: ['cleaning', 'clean', 'scaling', 'polish', 'hygiene', 'checkup', 'check-up', 'check up', 'recall', 'six month', 'limpieza', 'chequeo'] },
      { id: 'vt_newpatient', name: 'New patient consultation', durationMin: 60, providerRole: 'Dentist', fee: 250, keywords: ['new patient', 'first visit', 'first time', 'never been', 'new here', 'consultation', 'consult', 'check my teeth', 'paciente nuevo', 'primera vez', 'x-ray', 'xray', 'panoramic'] },
      { id: 'vt_ortho', name: 'Braces / aligner consult', durationMin: 30, providerRole: 'Dentist', fee: 0, keywords: ['braces', 'aligner', 'aligners', 'invisalign', 'orthodont', 'crooked', 'gap in teeth', 'frenos', 'brackets'] },
      { id: 'vt_procedure', name: 'Procedure', durationMin: 60, providerRole: 'Dentist', fee: 0, keywords: ['filling', 'crown', 'root canal', 'rct', 'extraction', 'procedure', 'treatment', 'bridge', 'implant', 'veneer', 'whitening', 'bleaching', 'cap', 'wisdom tooth', 'empaste', 'corona', 'endodoncia'] },
      { id: 'vt_child', name: "Child's dental visit", durationMin: 30, providerRole: 'Dentist', fee: 125, keywords: ['child', 'kid', 'kids', 'son', 'daughter', 'baby', 'niño', 'niña', 'hijo', 'hija', 'school'] },
      { id: 'vt_followup', name: 'Follow-up', durationMin: 20, providerRole: 'Dentist', fee: 0, keywords: ['follow up', 'follow-up', 'followup', 'review', 'suture', 'stitches', 'check the'] },
      { id: 'vt_urgent', name: 'Urgent visit', durationMin: 30, providerRole: 'Dentist', fee: 175, keywords: ['pain', 'hurts', 'hurting', 'toothache', 'emergency', 'urgent', 'swelling', 'swollen', 'broken', 'chipped', 'cracked', 'knocked out', 'bleeding', 'abscess', 'pus', 'lost a crown', 'lost a filling', 'asap', 'dolor', 'me duele', 'hinchazón', 'urgencia'] },
    ],
    faqs: [
      { id: 'faq_hours', question: 'What are your hours?', answer: 'We are open Monday to Thursday 8:00 AM to 5:00 PM, Friday 8:00 AM to 3:00 PM, and Saturday 9:00 AM to 2:00 PM. We are closed on Sundays and federal holidays. You can text us any time and our assistant will help you book.', keywords: ['hours', 'open', 'close', 'closing', 'opening', 'sunday', 'saturday', 'holiday', 'horario', 'abierto'] },
      { id: 'faq_location', question: 'Where are you located?', answer: 'Downtown: 600 Congress Ave, Suite 210, Austin (validated parking in the building garage). Round Rock: 2100 S Mays St, Suite 140, with free parking out front. Both offices are on Google Maps as SmileCare Dental.', keywords: ['where', 'located', 'address', 'location', 'office', 'offices', 'parking', 'directions', 'dónde', 'dirección', 'map'] },
      { id: 'faq_insurance', question: 'Do you take my insurance?', answer: 'We are in network with most PPO plans, including Delta Dental, Cigna, MetLife, Aetna, Guardian and UnitedHealthcare, and we accept Texas Medicaid and CHIP for children. Send us your insurance card and we will verify your eligibility and benefits before your visit, so you know what is covered.', keywords: ['insurance', 'in network', 'out of network', 'ppo', 'hmo', 'dhmo', 'delta', 'cigna', 'metlife', 'aetna', 'guardian', 'united', 'medicaid', 'chip', 'medicare', 'covered', 'coverage', 'benefits', 'seguro', 'aseguranza'] },
      { id: 'faq_payment', question: 'How can I pay and what does it cost?', answer: 'We accept all major credit and debit cards, HSA and FSA cards, Apple Pay and cash, and we offer CareCredit and monthly payment plans for larger treatment. Without insurance, a new patient exam with x-rays is $250 and a cleaning and check-up is $225, or join our in-office membership plan for $29 a month. You always get a written estimate before any treatment.', keywords: ['payment', 'pay', 'card', 'credit', 'hsa', 'fsa', 'carecredit', 'financing', 'payment plan', 'membership', 'cost', 'price', 'fees', 'fee', 'charge', 'how much', 'cuánto', 'precio'] },
      { id: 'faq_newpatient', question: 'What should I bring to my first visit?', answer: 'Please bring a photo ID, your dental insurance card, a list of current medications and any recent x-rays from your previous dentist. Filling out the new patient forms on your phone before you arrive saves about 15 minutes.', keywords: ['bring', 'first visit', 'what do i need', 'documents', 'forms', 'paperwork', 'new patient forms', 'qué traer'] },
      { id: 'faq_kids', question: 'Do you see children?', answer: 'Yes. Dr. Michael Turner is our pediatric dentist at the Downtown office. We recommend a first visit by age 1 and a check-up every 6 months, and we accept Texas Medicaid and CHIP for children.', keywords: ['kids', 'children', 'child', 'pediatric', 'toddler', 'niños', 'hijos'] },
      { id: 'faq_abha', question: 'Can you get my records from my old dentist?', answer: 'Yes. Sign a records release in your new patient forms and we will request your x-rays and chart from your previous dentist, so you do not need to repeat them.', keywords: ['records', 'old dentist', 'previous dentist', 'transfer', 'x-rays from', 'expediente'] },
      { id: 'faq_cancel', question: 'What is your cancellation policy?', answer: 'Please give us at least 24 hours notice to reschedule or cancel so we can offer the time to another patient. Reply to any of our texts to change your appointment.', keywords: ['cancellation policy', 'cancel policy', 'late fee', 'no show', 'notice', 'cancelar'] },
      { id: 'faq_rct', question: 'How many visits does a root canal take?', answer: 'Most root canals at SmileCare are done in one visit of about 60 to 90 minutes, followed by a crown a couple of weeks later. Dr. Chen will confirm after examining the tooth and x-ray.', keywords: ['root canal visits', 'how many visits', 'how long does root canal', 'endodoncia'] },
    ],
    escalationKeywords: ['diagnose', 'diagnosis', 'should i take', 'dose', 'dosage', 'antibiotic', 'prescription', 'prescribe', 'medication question', 'x-ray results', 'results', 'is it normal', 'infection', 'numb', 'complaint', 'refund', 'dispute', 'lawyer', 'records', 'hipaa', 'mistake', 'wrong tooth', 'allergic reaction', 'pregnant', 'blood thinner'],
    rules: {
      cancelNoticeHours: 24,
      reminderHoursBefore: [24, 2],
      waitlistAutoOffer: true,
      recallIntervalMonths: 6,
      kioskResetSeconds: 90,
      unansweredMinutes: 30,
      bookingHorizonDays: 45,
      tokensPerLocation: true,
      noShowAfterMinutes: 20,
    },
    afterHours: { enabled: true, takeMessages: true, message: { en: 'We are closed right now and open {{opens}}. I can still book or change an appointment for you, or take a message for the team to call you back first thing.', es: 'Ahora estamos cerrados y abrimos {{opens}}. Aún puedo programar o cambiar una cita, o tomar un mensaje para que el equipo le llame a primera hora.' }, emergency: 'If this is an emergency — uncontrolled bleeding, swelling spreading to the eye or neck, or trouble breathing — please go to the nearest emergency room or call 911.' },
    paymentModes: ['Card', 'Cash', 'HSA / FSA', 'Insurance', 'CareCredit / payment plan'],
    insuranceOptions: [
      { id: 'private', label: 'Dental PPO', examples: 'Delta Dental, Cigna, MetLife, Aetna, Guardian, UnitedHealthcare' },
      { id: 'corporate', label: 'Dental HMO / DHMO' },
      { id: 'pmjay', label: 'Medicaid / CHIP' },
      { id: 'cghs', label: 'Medicare Advantage (with dental)' },
      { id: 'esic', label: 'In-office membership plan' },
      { id: 'self', label: 'Self-pay (no insurance)' },
    ],
    templates: [
      { id: 'tpl_reminder24', type: 'reminder', name: 'Reminder — 1 day before', body: { en: 'Hi {{firstName}}, this is {{practice}}. You have a {{visitType}} on {{when}} with {{provider}} at our {{location}} branch. Reply C to confirm or R to reschedule.', es: 'Hola {{firstName}}, le saluda {{practice}}. Tiene {{visitType}} el {{when}} con {{provider}} en nuestra oficina de {{location}}. Responda C para confirmar o R para cambiar la cita.' } },
      { id: 'tpl_reminder2', type: 'reminder', name: 'Reminder — 2 hours before', body: { en: 'Hi {{firstName}}, see you at {{time}} today at {{practice}} {{location}}. Check in at the kiosk when you arrive.', es: 'Hola {{firstName}}, le esperamos hoy a las {{time}} en {{practice}} {{location}}. Regístrese en el quiosco al llegar.' } },
      { id: 'tpl_prep', type: 'prep', name: 'Preparation instructions', body: { en: 'Hi {{firstName}}, before your {{visitType}} on {{when}}: eat a light meal, bring your previous x-rays or reports, and arrive 10 minutes early. Reply here with any questions.', es: 'Hola {{firstName}}, antes de su {{visitType}} el {{when}}: coma algo ligero, traiga sus radiografías anteriores y llegue 10 minutos antes. Responda aquí si tiene preguntas.' } },
      { id: 'tpl_forms', type: 'forms', name: 'Pre-visit form', body: { en: 'Hi {{firstName}}, please fill your pre-visit form before your {{visitType}} on {{when}}: {{formsLink}} — it takes about 5 minutes and saves time at the clinic.', es: 'Hola {{firstName}}, por favor complete sus formularios antes de su {{visitType}} el {{when}}: {{formsLink}}. Toma unos 5 minutos.' } },
      { id: 'tpl_recall', type: 'recall', name: 'Recall — due for a cleaning', body: { en: 'Hi {{firstName}}, it has been 6 months since your last cleaning at {{practice}}. Reply BOOK and we will find a time that works for you.', es: 'Hola {{firstName}}, han pasado 6 meses desde su última limpieza en {{practice}}. Responda CITA y le buscamos un horario.' } },
      { id: 'tpl_postvisit', type: 'post_visit', name: 'Post-visit check-in', body: { en: 'Hi {{firstName}}, thank you for visiting {{practice}} today. How are you feeling? Reply here if you have any questions about your treatment or next steps.', es: 'Hola {{firstName}}, gracias por visitar {{practice}} hoy. ¿Cómo se siente? Responda aquí si tiene preguntas sobre su tratamiento.' } },
      { id: 'tpl_waitlist', type: 'waitlist', name: 'Waitlist offer', body: { en: 'Hi {{firstName}}, an earlier {{visitType}} opened up on {{when}} with {{provider}} at {{location}}. Reply YES within 2 hours to take it.', es: 'Hola {{firstName}}, se abrió un horario más temprano para {{visitType}} el {{when}} con {{provider}} en {{location}}. Responda SÍ en las próximas 2 horas para tomarlo.' } },
      { id: 'tpl_unscheduled', type: 'treatment', name: 'Unscheduled treatment follow-up', body: { en: 'Hi {{firstName}}, {{provider}} recommended {{treatment}} at your last visit. Shall we find a time for it? Reply here and we will help you book.', es: 'Hola {{firstName}}, en su última visita {{provider}} recomendó {{treatment}}. ¿Le buscamos un horario? Responda aquí.' } },
      { id: 'tpl_missed_appt', type: 'missed_appointment', name: 'Missed appointment', body: { en: 'Hi {{firstName}}, we missed you for your {{visitType}} with {{provider}} today at {{time}}. No problem — reply here and we will find another time that suits you, or reply BOOK.', es: 'Hola {{firstName}}, le extrañamos hoy a las {{time}} para su {{visitType}} con {{provider}}. Responda aquí y le buscamos otro horario.' } },
      { id: 'tpl_missed_call', type: 'missed_call', name: 'Missed call (open hours)', body: { en: 'Hi {{firstName}}, sorry we missed your call to {{practice}}. Reply here with what you need and we will help right away, or we will call you back within the hour.', es: 'Hola {{firstName}}, perdimos su llamada a {{practice}}. Responda aquí con lo que necesita y le ayudamos enseguida, o le llamamos dentro de una hora.' } },
      { id: 'tpl_missed_call_closed', type: 'missed_call', name: 'Missed call (after hours)', body: { en: 'Hi {{firstName}}, thanks for calling {{practice}}. We are closed now and open {{opens}}. Reply here to book or leave a message and we will call you back first thing. For emergencies call 911 or go to the nearest emergency room.', es: 'Hola {{firstName}}, gracias por llamar a {{practice}}. Ahora estamos cerrados y abrimos {{opens}}. Responda aquí para programar una cita o dejar un mensaje. En una emergencia llame al 911.' } },
      { id: 'tpl_token', type: 'token', name: 'Token issued', body: { en: 'Hi {{firstName}}, your token at {{practice}} {{location}} is {{token}}. We will call you shortly; you can watch the display board.', es: 'Hola {{firstName}}, su turno en {{practice}} {{location}} es {{token}}. Le llamaremos en breve.' } },
    ],
    consentText: 'I consent to dental examination and treatment as explained to me by my dentist, including local anesthesia and x-rays where needed. I understand the treatment plan and estimate may change after examination, that I may ask questions at any time, and that I am financially responsible for charges not covered by my insurance. I acknowledge that I have been offered SmileCare Dental\'s Notice of Privacy Practices, which explains how my health information is used and protected under HIPAA.',
    integrations: {
      apiKey: '',
      webhooks: [],
      messaging: { provider: 'none', senderId: '', notes: 'Connect a business texting number (Twilio with A2P 10DLC registration) here, and optionally WhatsApp. Until then messages are recorded in the outbox only.' },
      ehr: { name: '', fhirBaseUrl: '', notes: '' },
      abdm: { hipId: '', hipName: '', enabled: false },
    },
    procedures: defaultProcedures(),
    fees: defaultFeePolicy(),
    assistant: { enabled: true, answerWhen: 'closed', takeNotes: true, phrases: {} },
  };
}

const P = (firstName, lastName, dob, gender, phone, email, extra = {}) => ({
  id: id('pat'), firstName, lastName, dob, gender, phone, email,
  preferredLanguage: 'en', abhaNumber: '', abhaAddress: '', locationId: 'loc_downtown', city: 'Austin', address: '', marketingOptIn: true,
  insurance: { type: 'self', carrier: '', memberId: '', groupNumber: '', tpa: '', cardScannedAt: null, verified: false },
  lastVisit: null, nextRecallDue: null, notes: '', tags: [], createdAt: nowIso(), ...extra,
});

export function buildSeed() {
  const settings = defaultSettings();
  const now = nowIso();
  const today = dayKey(now);
  const d = (n) => dayKey(addDays(now, n));
  const IND = 'loc_downtown'; const WHF = 'loc_roundrock';

  const patients = [
    P('Emily', 'Carter', '1988-04-12', 'female', '5125550101', 'emily.carter@example.com', { insurance: { type: 'private', carrier: 'Delta Dental PPO', memberId: 'DD4471902', groupNumber: '0034511', tpa: '', cardScannedAt: null, verified: true }, lastVisit: d(-182), nextRecallDue: d(-2) }),
    P('Carlos', 'Ramirez', '1979-11-03', 'male', '5125550102', 'carlos.ramirez@example.com', { preferredLanguage: 'es', insurance: { type: 'private', carrier: 'Cigna Dental PPO (Dell employer plan)', memberId: 'CG9910023', groupNumber: 'DELL-22', tpa: '', cardScannedAt: null, verified: false }, lastVisit: d(-40) }),
    P('Lucia', 'Hernandez', '1995-07-21', 'female', '5125550103', 'lucia.hernandez@example.com', { preferredLanguage: 'es', lastVisit: d(-210), nextRecallDue: d(-28) }),
    P('Robert', 'Miller', '1952-01-30', 'male', '5125550104', 'bob.miller@example.com', { insurance: { type: 'cghs', carrier: 'Humana Medicare Advantage (dental rider)', memberId: 'H5216-220191', groupNumber: '', tpa: '', cardScannedAt: d(-5), verified: true }, lastVisit: d(-95), notes: 'Retired teacher. Prefers morning appointments.' }),
    P('Olivia', 'Brooks', '2001-09-09', 'female', '5125550105', 'olivia.brooks@example.com', {}),
    P('Jason', 'Lee', '1990-03-15', 'male', '5125550106', 'jason.lee@example.com', { insurance: { type: 'private', carrier: 'MetLife PDP Plus', memberId: 'ML7731212', groupNumber: '', tpa: '', cardScannedAt: null, verified: true }, lastVisit: d(-150), nextRecallDue: d(30) }),
    P('Maria', 'Gonzalez', '1975-12-02', 'female', '5125550107', 'maria.gonzalez@example.com', { preferredLanguage: 'es', locationId: WHF, lastVisit: d(-400), nextRecallDue: d(-220) }),
    P('Ethan', 'Walker', '2016-05-27', 'male', '5125550108', 'walker.family@example.com', { insurance: { type: 'pmjay', carrier: 'Texas CHIP (DentaQuest)', memberId: 'CHIP-88213', groupNumber: '', tpa: '', cardScannedAt: null, verified: true }, lastVisit: d(-190), nextRecallDue: d(-10), notes: 'Pediatric patient. Mother Jessica Walker attends. Shares phone with sister Lily.' }),
    P('Lily', 'Walker', '2019-08-14', 'female', '5125550108', 'walker.family@example.com', { notes: 'Pediatric patient. Shares phone with brother Ethan.' }),
    P('Grace', 'Thompson', '1984-08-18', 'female', '5125550109', 'grace.thompson@example.com', { locationId: WHF, lastVisit: d(-12) }),
    P('Daniel', 'Kim', '1998-02-06', 'male', '5125550110', 'daniel.kim@example.com', { locationId: WHF, lastVisit: d(-365), nextRecallDue: d(-185) }),
    P('Ashley', 'Davis', '1993-06-30', 'female', '5125550111', 'ashley.davis@example.com', { locationId: WHF, insurance: { type: 'corporate', carrier: 'Aetna DMO', memberId: 'AE-88213', groupNumber: '', tpa: '', cardScannedAt: null, verified: false } }),
  ];
  const [meera, rohan, lakshmi, suresh, priya, arjun, fatima, aarav, zoya, grace, omar, kavya] = patients; // variable names kept from the India seed; see the P(...) calls for the US patients

  const appt = (patient, visitTypeId, providerId, locationId, day, hhmm, status = 'scheduled', extra = {}) => {
    const vt = settings.visitTypes.find((v) => v.id === visitTypeId);
    const start = localDateTime(day, hhmm);
    return {
      id: id('apt'), patientId: patient.id, visitTypeId, providerId, locationId, start, end: addMinutes(start, vt.durationMin),
      status, source: 'staff', notes: '', reminders: [], createdAt: addDays(now, -7), confirmedAt: null,
      cancelledAt: null, cancelReason: null, fee: vt.fee || settings.providers.find((p) => p.id === providerId)?.consultationFee || 0, paymentStatus: 'unpaid', paymentMode: null, ...extra,
    };
  };

  const appointments = [
    appt(meera, 'vt_cleaning', 'prov_reddy', IND, today, '09:00', 'completed', { confirmedAt: addDays(now, -1), completedAt: localDateTime(today, '09:50'), paymentStatus: 'paid', paymentMode: 'Insurance', paidAmount: 225, paidAt: localDateTime(today, '09:52'), paymentReference: 'DD-CLM-4471' }),
    appt(rohan, 'vt_procedure', 'prov_menon', IND, today, '10:00', 'arrived', { confirmedAt: addDays(now, -1), fee: 1150, notes: 'Root canal #19' }),
    appt(suresh, 'vt_newpatient', 'prov_rao', IND, today, '10:30', 'arrived', { confirmedAt: addDays(now, -2) }),
    appt(grace, 'vt_cleaning', 'prov_reddy', WHF, today, '11:00', 'confirmed', { confirmedAt: addDays(now, -1) }),
    appt(priya, 'vt_newpatient', 'prov_rao', IND, today, '11:30', 'scheduled', { source: 'ai' }),
    appt(arjun, 'vt_procedure', 'prov_menon', IND, today, '14:30', 'confirmed', { confirmedAt: addDays(now, -1), fee: 1150, notes: 'Root canal #30' }),
    appt(aarav, 'vt_child', 'prov_iyer', IND, today, '16:00', 'scheduled'),
    appt(kavya, 'vt_ortho', 'prov_khan', WHF, today, '16:30', 'scheduled', { source: 'patient' }),
    appt(lakshmi, 'vt_cleaning', 'prov_reddy', IND, d(1), '09:30', 'scheduled', { source: 'ai' }),
    appt(omar, 'vt_urgent', 'prov_menon', WHF, d(2), '09:00', 'scheduled', { source: 'patient' }),
    appt(grace, 'vt_procedure', 'prov_menon', WHF, d(6), '10:00', 'scheduled', { fee: 245 }),
    appt(rohan, 'vt_cleaning', 'prov_reddy', IND, d(-3), '15:00', 'cancelled', { cancelledAt: addDays(now, -3.2), cancelReason: 'Work meeting', cancelledLate: true }),
    appt(arjun, 'vt_ortho', 'prov_khan', WHF, d(-8), '17:30', 'no_show'),
    appt(meera, 'vt_cleaning', 'prov_reddy', IND, d(-182), '09:00', 'completed', { completedAt: addDays(now, -182), paymentStatus: 'paid', paymentMode: 'Card', paidAmount: 195, paidAt: addDays(now, -182) }),
    appt(suresh, 'vt_procedure', 'prov_rao', IND, d(-95), '10:00', 'completed', { completedAt: addDays(now, -95), paymentStatus: 'paid', paymentMode: 'Insurance', paidAmount: 640, paidAt: addDays(now, -95) }),
    appt(grace, 'vt_newpatient', 'prov_rao', IND, d(-12), '11:00', 'completed', { completedAt: addDays(now, -12), paymentStatus: 'paid', paymentMode: 'Card', paidAmount: 250, paidAt: addDays(now, -12) }),
  ];
  const [aMeeraToday, aRohanToday, aSureshToday, aGraceToday, aPriyaToday, aArjunToday, aAaravToday, aKavyaToday, aLakshmi, aOmar, aGraceProc] = appointments;

  const section = (complete, data = {}) => ({ complete, updatedAt: complete ? addDays(now, -1) : null, data });
  const packet = (patient, a, status, sections) => ({
    id: id('pkt'), patientId: patient.id, appointmentId: a.id, token: id('tok').replace('tok_', ''),
    sentAt: addDays(now, -3), status, updatedAt: addDays(now, -1), remindersSent: 0,
    sections: { medicalHistory: section(false), dentalConcerns: section(false), medications: section(false), allergies: section(false), insurance: section(false), consent: section(false), ...sections },
  });
  const formPackets = [
    packet(rohan, aRohanToday, 'complete', {
      medicalHistory: section(true, { conditions: ['High blood pressure'], surgeries: '', smoker: 'no', pregnant: 'not applicable', notes: '' }),
      dentalConcerns: section(true, { concerns: 'Pain in lower left molar when chewing', lastCleaning: '6–12 months', anxiety: 'a little', bleedingGums: 'sometimes' }),
      medications: section(true, { list: 'Lisinopril 10mg daily', bloodThinners: 'no' }),
      allergies: section(true, { list: 'Penicillin', latex: 'no' }),
      insurance: section(true, { type: 'private', carrier: 'Cigna Dental PPO (Dell employer plan)', memberId: 'CG9910023', groupNumber: 'DELL-22', tpa: '', abhaNumber: '' }),
      consent: section(true, { signature: 'Carlos Ramirez', signedAt: addDays(now, -1) }),
    }),
    packet(suresh, aSureshToday, 'partial', {
      medicalHistory: section(true, { conditions: ['Diabetes', 'Heart condition'], surgeries: 'Knee replacement 2019', smoker: 'former', pregnant: 'not applicable', notes: '' }),
      dentalConcerns: section(true, { concerns: 'Interested in implant for missing lower molar', lastCleaning: 'under 6 months', anxiety: 'no', bleedingGums: 'no' }),
      medications: section(true, { list: 'Metformin 500mg, Atorvastatin 20mg, Aspirin 81mg', bloodThinners: 'yes' }),
      allergies: section(false),
      insurance: section(true, { type: 'cghs', carrier: 'Humana Medicare Advantage (dental rider)', memberId: 'H5216-220191', groupNumber: '', tpa: '', abhaNumber: '' }),
      consent: section(false),
    }),
    packet(grace, aGraceToday, 'complete', {
      medicalHistory: section(true, { conditions: [], surgeries: '', smoker: 'no', pregnant: 'no', notes: '' }),
      dentalConcerns: section(true, { concerns: '', lastCleaning: 'over a year', anxiety: 'no', bleedingGums: 'no' }),
      medications: section(true, { list: 'None', bloodThinners: 'no' }),
      allergies: section(true, { list: 'None', latex: 'no' }),
      insurance: section(true, { type: 'self', selfPay: true, carrier: 'Self-pay', memberId: '', groupNumber: '', abhaNumber: '' }),
      consent: section(true, { signature: 'Grace Thompson', signedAt: addDays(now, -2) }),
    }),
    packet(priya, aPriyaToday, 'sent', {}),
    packet(arjun, aArjunToday, 'partial', {
      medicalHistory: section(true, { conditions: ['Asthma'], surgeries: '', smoker: 'no', pregnant: 'not applicable', notes: '' }),
      medications: section(true, { list: 'Albuterol inhaler as needed', bloodThinners: 'no' }),
    }),
    packet(lakshmi, aLakshmi, 'sent', {}),
    packet(kavya, aKavyaToday, 'sent', {}),
  ];

  const visits = [
    { id: id('vis'), appointmentId: aMeeraToday.id, patientId: meera.id, locationId: IND, token: 'A01', arrivedAt: localDateTime(today, '08:52'), checkInSource: 'kiosk', status: 'done', missing: [], helpRequested: false, insuranceScannedAt: localDateTime(today, '08:54'), consentSignedAt: localDateTime(today, '08:55'), readyAt: localDateTime(today, '08:56'), calledAt: localDateTime(today, '09:02'), broughtBackAt: localDateTime(today, '09:03'), doneAt: localDateTime(today, '09:50') },
    { id: id('vis'), appointmentId: aRohanToday.id, patientId: rohan.id, locationId: IND, token: 'A02', arrivedAt: localDateTime(today, '09:48'), checkInSource: 'kiosk', status: 'ready', missing: [], helpRequested: false, insuranceScannedAt: localDateTime(today, '09:50'), consentSignedAt: addDays(now, -1), readyAt: localDateTime(today, '09:51'), calledAt: null, broughtBackAt: null },
    { id: id('vis'), appointmentId: aSureshToday.id, patientId: suresh.id, locationId: IND, token: 'A03', arrivedAt: localDateTime(today, '10:11'), checkInSource: 'desk', status: 'needs_attention', missing: ['Allergies', 'Consent'], helpRequested: true, helpNote: 'Needs larger text on the kiosk', insuranceScannedAt: null, consentSignedAt: null, readyAt: null, calledAt: null, broughtBackAt: null },
  ];

  const msg = (from, text, minsAgo, extra = {}) => ({ id: id('msg'), from, text, at: addMinutes(now, -minsAgo), ...extra });
  const conversations = [
    {
      id: id('cnv'), patientId: null, contactName: 'Hannah Scott', contactPhone: '5125550199', channel: 'sms', status: 'ai',
      reason: 'New patient asking about insurance', createdAt: addMinutes(now, -14), updatedAt: addMinutes(now, -12), assignedTo: null,
      messages: [
        msg('patient', 'Hi, are you in network with Delta Dental PPO? And are you taking new patients in Round Rock?', 14, { intent: 'faq' }),
        msg('ai', 'Yes on both. We are in network with Delta Dental PPO, and our Round Rock office is welcoming new patients. Send a photo of your insurance card and we will verify your benefits before the visit. Would you like to book a new patient exam? It takes about an hour, including x-rays.', 13, { intent: 'faq' }),
        msg('patient', 'Yes, something next week in the evening if possible', 12, { intent: 'book' }),
      ],
      unread: true,
    },
    {
      id: id('cnv'), patientId: omar.id, contactName: 'Daniel Kim', contactPhone: omar.phone, channel: 'sms', status: 'needs_staff',
      reason: 'Question about antibiotic before urgent visit', createdAt: addMinutes(now, -55), updatedAt: addMinutes(now, -50), assignedTo: null,
      messages: [
        msg('patient', 'My tooth is really swollen. Should I take the leftover amoxicillin I have at home before my appointment?', 55, { intent: 'clinical' }),
        msg('ai', 'I am sorry you are dealing with that. I cannot advise on medicines, so I am passing this to our dentist and someone will reply here shortly. Your urgent visit is booked for the day after tomorrow at 9:00 AM in Round Rock. If the swelling spreads to your eye or neck or you have trouble breathing, please call 911 or go to the nearest emergency room.', 54, { intent: 'clinical', escalated: true }),
        msg('patient', 'Ok thank you', 50),
      ],
      escalation: { reason: 'Medication question (clinical)', at: addMinutes(now, -54) },
      unread: true,
    },
    {
      id: id('cnv'), patientId: lakshmi.id, contactName: 'Lucia Hernandez', contactPhone: lakshmi.phone, channel: 'call', status: 'closed',
      reason: 'Booked overdue cleaning', createdAt: addDays(now, -1), updatedAt: addDays(now, -1), assignedTo: null,
      messages: [
        msg('patient', '[Voice] Hola, creo que ya me toca la limpieza. ¿Puedo ir mañana en la mañana?', 1500, { intent: 'book' }),
        msg('ai', 'Claro. Tengo mañana a las 9:30 AM con Amanda Reyes, nuestra higienista, en la oficina Downtown. ¿Se la programo?', 1499, { intent: 'book' }),
        msg('patient', '[Voice] Sí, por favor.', 1498),
        msg('ai', 'Listo. Tiene su limpieza y chequeo mañana a las 9:30 AM. Le envié la confirmación por mensaje de texto y sus formularios.', 1497, { intent: 'booked' }),
      ],
      unread: false,
    },
    {
      id: id('cnv'), patientId: arjun.id, contactName: 'Jason Lee', contactPhone: arjun.phone, channel: 'sms', status: 'staff',
      reason: 'Reply to reminder', createdAt: addDays(now, -1), updatedAt: addMinutes(now, -200), assignedTo: 'Front desk',
      messages: [
        msg('ai', 'Hi Jason, this is SmileCare Dental. You have a Procedure today at 2:30 PM with Dr. David Chen at our Downtown office. Reply C to confirm or R to reschedule.', 1440, { intent: 'reminder' }),
        msg('patient', 'C. Also, can you send my panoramic x-ray to my orthodontist?', 300, { intent: 'records' }),
        msg('ai', 'Thanks, you are confirmed. For records requests I will loop in our team, who will follow up with you here.', 299, { intent: 'records', escalated: true }),
        msg('staff', 'Hi Jason, happy to help. Please reply with your orthodontist\'s office name and fax or secure email, and we will send it once you sign a records release.', 200, { by: 'Front desk' }),
      ],
      escalation: { reason: 'Records request (sensitive)', at: addMinutes(now, -299) },
      unread: false,
    },
  ];

  const waitlist = [
    { id: id('wl'), patientId: fatima.id, visitTypeId: 'vt_newpatient', locationId: WHF, preferredDays: ['mon', 'tue', 'wed'], preferredTime: 'morning', note: 'Wants a morning consultation in Round Rock; replied BOOK to recall', createdAt: addDays(now, -4), status: 'waiting', offer: null },
    { id: id('wl'), patientId: omar.id, visitTypeId: 'vt_urgent', locationId: null, preferredDays: ['any'], preferredTime: 'any', note: 'Take anything earlier, either office', createdAt: addDays(now, -1), status: 'waiting', offer: null },
  ];

  const treatmentPlans = [
    {
      id: id('tp'), patientId: suresh.id, appointmentId: appointments[14].id, providerId: 'prov_rao', createdAt: addDays(now, -95), approvedBy: 'Dr. Sarah Mitchell', approvedAt: addDays(now, -95),
      items: [
        { id: id('tpi'), procedure: 'Implant consultation — #19', tooth: '36', priority: 'recommended', status: 'scheduled', estCost: 0, note: 'Consult booked' },
        { id: id('tpi'), procedure: 'Zirconia crown — #30', tooth: '46', priority: 'high', status: 'accepted', estCost: 1350, note: 'Patient wants to wait until his benefits reset in January' },
      ],
      patientQuestions: [{ id: id('q'), question: 'Will my Medicare Advantage plan cover the crown?', answer: 'The dental rider covers 50% of a crown up to the $1,500 annual maximum. Estimate shared: about $675 out of pocket.', at: addDays(now, -90), answeredBy: 'Front desk' }],
      nextSteps: 'Schedule crown prep after consult; send pre-authorization to Humana.', nextVisitScheduled: true, nextAppointmentId: aSureshToday.id,
      followUps: [{ at: addDays(now, -60), by: 'Front desk', note: 'Called about the crown; patient will call back after the holidays.' }],
    },
    {
      id: id('tp'), patientId: grace.id, appointmentId: appointments[15].id, providerId: 'prov_rao', createdAt: addDays(now, -12), approvedBy: 'Dr. Sarah Mitchell', approvedAt: addDays(now, -12),
      items: [
        { id: id('tpi'), procedure: 'Composite filling — #14 MO', tooth: '26', priority: 'high', status: 'scheduled', estCost: 245, note: '' },
        { id: id('tpi'), procedure: 'Night guard', tooth: '', priority: 'elective', status: 'recommended', estCost: 495, note: 'Signs of grinding' },
      ],
      patientQuestions: [], nextSteps: 'Filling booked in Round Rock; discuss night guard at that visit.', nextVisitScheduled: true, nextAppointmentId: aGraceProc.id, followUps: [],
    },
    {
      id: id('tp'), patientId: meera.id, appointmentId: aMeeraToday.id, providerId: 'prov_rao', createdAt: addMinutes(now, -120), approvedBy: 'Dr. Sarah Mitchell', approvedAt: addMinutes(now, -120),
      items: [{ id: id('tpi'), procedure: 'Composite filling — #3 O', tooth: '16', priority: 'high', status: 'recommended', estCost: 245, note: 'Early decay' }],
      patientQuestions: [{ id: id('q'), question: 'Can this wait until my Delta Dental maximum resets in January?', answer: '', at: addMinutes(now, -110), answeredBy: null }],
      nextSteps: 'Patient left without booking. Follow up this week.', nextVisitScheduled: false, nextAppointmentId: null, followUps: [],
    },
    {
      id: id('tp'), patientId: arjun.id, appointmentId: appointments[12].id, providerId: 'prov_menon', createdAt: addDays(now, -20), approvedBy: 'Dr. David Chen', approvedAt: addDays(now, -20),
      items: [
        { id: id('tpi'), procedure: 'Root canal — #30', tooth: '46', priority: 'high', status: 'scheduled', estCost: 1150, note: '' },
        { id: id('tpi'), procedure: 'PFM crown — #30', tooth: '46', priority: 'high', status: 'recommended', estCost: 1250, note: 'After root canal' },
      ],
      patientQuestions: [], nextSteps: 'Root canal today; book crown 2 weeks out.', nextVisitScheduled: true, nextAppointmentId: aArjunToday.id, followUps: [],
    },
  ];

  const comm = (patient, type, body, minsAgo, extra = {}) => ({ id: id('cm'), patientId: patient.id, type, channel: 'sms', body, sentAt: addMinutes(now, -minsAgo), status: 'sent', appointmentId: null, delivery: 'simulated', ...extra });
  const communications = [
    comm(rohan, 'reminder', 'Hola Carlos, le saluda SmileCare Dental. Tiene su procedimiento hoy a las 10:00 AM con Dr. David Chen en nuestra oficina Downtown. Responda C para confirmar o R para cambiar la cita.', 1440, { appointmentId: aRohanToday.id, lang: 'es' }),
    comm(rohan, 'token', 'Hola Carlos, su turno en SmileCare Dental Downtown es A02. Le llamaremos en breve.', 130, { appointmentId: aRohanToday.id, lang: 'es' }),
    comm(arjun, 'reminder', 'Hi Jason, this is SmileCare Dental. You have a Procedure today at 2:30 PM with Dr. David Chen at our Downtown office. Reply C to confirm or R to reschedule.', 1440, { appointmentId: aArjunToday.id }),
    comm(lakshmi, 'forms', 'Hi Lucia, please fill out your new patient forms before your Cleaning & check-up tomorrow at 9:30 AM. It takes about 5 minutes.', 1490, { appointmentId: aLakshmi.id }),
    comm(meera, 'post_visit', 'Hi Emily, thank you for visiting SmileCare Dental today. How are you feeling? Reply here if you have any questions about your treatment or next steps.', 100, { appointmentId: aMeeraToday.id }),
    comm(fatima, 'recall', 'Hola Maria, han pasado 6 meses desde su última limpieza en SmileCare Dental. Responda CITA y le buscamos un horario.', 7000, { lang: 'es' }),
  ];

  const blocks = [
    { id: id('blk'), providerId: 'prov_khan', locationId: WHF, start: localDateTime(d(1), '09:00'), end: localDateTime(d(1), '19:00'), reason: 'Conference (AAO Annual Session)', createdAt: now },
    { id: id('blk'), providerId: 'prov_rao', locationId: IND, start: localDateTime(today, '13:00'), end: localDateTime(today, '14:00'), reason: 'Lunch', createdAt: now },
  ];

  const activity = [
    { id: id('act'), type: 'kiosk', text: 'Carlos Ramirez checked in at the Downtown kiosk (token A02)', at: localDateTime(today, '09:51') },
    { id: id('act'), type: 'ai', text: 'AI front desk booked a cleaning for Lucia Hernandez', at: addDays(now, -1) },
    { id: id('act'), type: 'escalation', text: 'Conversation with Daniel Kim sent to staff (medication question)', at: addMinutes(now, -54) },
  ];

  // Marks the calendar day this demo was generated for. Every appointment above is anchored to "today" at
  // generation time, so once the real date moves past it the whole demo (kiosk, arrivals, doctor's day) goes
  // stale — nothing due "today" any more. registry.js checks this on startup and reseeds automatically.

  // Ninety days of past activity so dashboards and charts have something real to show. Deterministic, so reseeding never shuffles it.
  {
    let seedN = 20260101; const rnd = () => { seedN |= 0; seedN = (seedN + 0x6D2B79F5) | 0; let t = Math.imul(seedN ^ (seedN >>> 15), 1 | seedN); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const weighted = (pairs) => { let r = rnd() * pairs.reduce((a, [, w]) => a + w, 0); for (const [v, w] of pairs) { r -= w; if (r <= 0) return v; } return pairs[0][0]; };
    const firsts = ['James', 'Sarah', 'Michael', 'Jessica', 'Chris', 'Ashley', 'Matthew', 'Amanda', 'Jose', 'Megan', 'Tyler', 'Brittany', 'Kevin', 'Rachel', 'Brandon', 'Nicole', 'Luis', 'Samantha', 'Ryan', 'Lauren', 'Andrew', 'Priya', 'Anthony', 'Kayla'];
    const lasts = ['Smith', 'Johnson', 'Williams', 'Garcia', 'Martinez', 'Brown', 'Davis', 'Rodriguez', 'Wilson', 'Anderson', 'Taylor', 'Thomas', 'Moore', 'Jackson', 'Nguyen', 'Patel'];
    const crowd = [];
    for (let i = 0; i < 130; i += 1) {
      const loc = rnd() < 0.7 ? IND : WHF; const born = addDays(now, -Math.floor(7000 + rnd() * 18000));
      const pt = P(pick(firsts), pick(lasts), dayKey(born), rnd() < 0.5 ? 'male' : 'female', `51255${String(30000 + i * 37).slice(0, 5)}`, '', { locationId: loc });
      pt.createdAt = addDays(now, -Math.floor(rnd() * 90) - 1); crowd.push(pt);
    }
    patients.push(...crowd);
    const pool = [...patients];
    const roles = { vt_cleaning: ['prov_reddy'], vt_newpatient: ['prov_rao'], vt_ortho: ['prov_khan'], vt_procedure: ['prov_menon', 'prov_rao'], vt_child: ['prov_iyer'], vt_followup: ['prov_menon', 'prov_rao'], vt_urgent: ['prov_rao', 'prov_menon'] };
    const fees = { vt_cleaning: [195, 225, 260], vt_newpatient: [250, 310], vt_ortho: [0, 450, 1200], vt_procedure: [245, 690, 1150, 1350], vt_child: [125, 160], vt_followup: [0, 95], vt_urgent: [175, 245] };
    for (let back = 90; back >= 1; back -= 1) {
      const day = d(-back); const dow = new Date(`${day}T12:00:00`).getDay(); if (dow === 0) continue;
      const base = 9 + Math.round((90 - back) / 30) * 2 + (dow === 6 ? 0 : 4); const n = Math.max(4, base + Math.floor(rnd() * 6) - 2);
      for (let k = 0; k < n; k += 1) {
        const vtId = weighted([['vt_cleaning', 30], ['vt_newpatient', 16], ['vt_ortho', 10], ['vt_procedure', 18], ['vt_child', 9], ['vt_followup', 12], ['vt_urgent', 5]]);
        const hour = weighted([[9, 8], [10, 14], [11, 14], [12, 8], [14, 11], [15, 13], [16, 14], [17, 10], [18, 5]]);
        const patient = pick(pool); const status = weighted([['completed', 80], ['no_show', 8], ['cancelled', 12]]);
        const fee = pick(fees[vtId]); const a = appt(patient, vtId, pick(roles[vtId]), patient.locationId || IND, day, `${String(hour).padStart(2, '0')}:${rnd() < 0.5 ? '00' : '30'}`, status, { source: weighted([['staff', 55], ['website', 15], ['ai', 20], ['patient', 10]]), fee, createdAt: addDays(now, -back - 3) });
        if (status === 'completed') { a.completedAt = addMinutes(a.start, 50); const mode = weighted([['Insurance', 50], ['Card', 32], ['HSA / FSA', 10], ['Cash', 4], ['CareCredit / payment plan', 4]]); if (back > 5 || rnd() < 0.8) Object.assign(a, { paymentStatus: 'paid', paymentMode: mode, paidAmount: fee, paidAt: addMinutes(a.start, 65) }); }
        if (status === 'cancelled') { a.cancelledAt = addDays(a.start, -1); a.cancelReason = 'Patient request'; }
        appointments.push(a);
      }
    }
    // Where the synthetic patients heard about the clinic, and 90 days of outreach with bookings that followed it.
    for (const pt of crowd) pt.source = weighted([['Google search', 30], ['Google Maps', 20], ['Friend or family', 24], ['Instagram or Facebook', 12], ['Walked past', 8], ['Doctor referral', 6]]);
    const sentComm = (patient, type, sentAt, body, meta = {}, by = 'Clinovara') => communications.push({ id: id('cm'), patientId: patient.id, type, channel: 'sms', body, sentAt, status: 'sent', appointmentId: null, meta, by, delivery: 'simulated', lang: 'en' });
    const followWith = (patient, sentAt) => { // a booking a few days after the message, for some patients
      const later = appointments.filter((x) => x.patientId === patient.id && x.status !== 'cancelled' && x.start > addDays(sentAt, 3) && x.start < addDays(now, 0)).sort((x, y) => x.start.localeCompare(y.start))[0];
      if (later && rnd() < 0.3) later.createdAt = addDays(sentAt, 1 + Math.floor(rnd() * 3));
    };
    const camp = (name, goal, segment, backDays, count, body) => {
      const sentAt = addDays(now, -backDays); const cid = id('cmp'); const audience = [...pool].sort(() => rnd() - 0.5).slice(0, count);
      for (const pt of audience) { sentComm(pt, 'marketing', sentAt, body.replace('{{firstName}}', pt.firstName), { campaignId: cid, goal }, `Campaign: ${name}`); followWith(pt, sentAt); }
      (settings.marketingCampaigns ||= []).unshift({ id: cid, name, goal, segment, locationId: null, lang: 'en', body, notes: '', brief: '', festival: '', promptId: null, engine: 'rules', status: 'sent', createdBy: 'Jessica Morgan', createdAt: addDays(sentAt, -2), updatedAt: sentAt, approvedBy: 'Dr. Sarah Mitchell', approvedAt: addDays(sentAt, -1), sentAt, sentBy: 'Dr. Ananya Rao', sentCount: count, history: [{ at: addDays(sentAt, -2), by: 'Jessica Morgan', action: 'created' }, { at: addDays(sentAt, -1), by: 'Dr. Ananya Rao', action: 'approve', reason: '' }, { at: sentAt, by: 'Dr. Ananya Rao', action: 'send', reason: '' }] });
    };
    camp('Thanksgiving greeting', 'festival', 'all', 12, 30, 'Happy Thanksgiving, {{firstName}}! We are grateful for you. From all of us at SmileCare Dental.');
    camp('Use your benefits before year end', 'recall', 'overdue_recall', 24, 18, 'Hi {{firstName}}, your dental benefits reset on January 1 and your cleaning and check-up at SmileCare Dental is due. Reply BOOK and we will find a convenient time.');
    camp('Win back inactive patients', 'reactivation', 'inactive_12m', 41, 22, 'Hi {{firstName}}, it has been a while since we saw you at SmileCare Dental. A check-up keeps small issues from becoming big ones.');
    camp('Whitening month offer', 'offer', 'all', 63, 26, 'Hi {{firstName}}, this month at SmileCare Dental: professional whitening at a special price. Reply YES to book.');
    for (let k = 0; k < 40; k += 1) { const pt = pick(pool); const when = addDays(now, -Math.floor(rnd() * 28) - 1); sentComm(pt, 'recall', when, `Hi ${pt.firstName}, your cleaning and check-up is due. Reply BOOK.`); followWith(pt, when); }
    for (const a of appointments.filter((x) => x.status === 'completed' && x.start > addDays(now, -30) && rnd() < 0.5)) { const pt = patients.find((x) => x.id === a.patientId); if (!pt) continue; sentComm(pt, 'thank_you', addMinutes(a.start, 120), `Thank you for visiting SmileCare Dental today, ${pt.firstName}.`); if (rnd() < 0.6) sentComm(pt, 'review_request', addMinutes(a.start, 300), `Hi ${pt.firstName}, if you were happy with your visit, a Google review would mean a lot.`); }
  }

  // Some patients wrote back after a campaign or recall, as real patients do. Closed threads, so the inbox stays as it was.
  { let n = 31; const r3 = () => { n = (n * 1103515245 + 12345) & 0x7fffffff; return n / 0x7fffffff; };
    const replies = ['Yes please, is Saturday free?', 'Thank you, can I come next week?', 'Please book me for the morning', 'Yes, what time is available?', 'Can my wife come in too?'];
    for (const c of communications) {
      if (!['marketing', 'recall', 'treatment'].includes(c.type) || c.meta?.goal === 'festival' || r3() > 0.16) continue;
      const pt = patients.find((x) => x.id === c.patientId); if (!pt) continue;
      const at = new Date(new Date(c.sentAt).getTime() + (1 + Math.floor(r3() * 20)) * 3600000).toISOString(); if (at > now) continue;
      conversations.push({ id: id('cnv'), patientId: pt.id, contactName: `${pt.firstName} ${pt.lastName}`, contactPhone: pt.phone, channel: 'sms', status: 'closed', reason: 'Replied to a message', createdAt: at, updatedAt: at, messages: [{ id: id('msg'), from: 'patient', text: replies[Math.floor(r3() * replies.length)], at }], assignedTo: null, unread: false });
    } }

  // Sample booking-page traffic for the demo clinic only (a real clinic starts at zero and counts real visits).
  { let n = 77; const r2 = () => { n = (n * 1103515245 + 12345) & 0x7fffffff; return n / 0x7fffffff; };
    appointments.forEach((a, i) => { if (i % 6 === 2 && a.source !== 'ai' && a.status !== 'cancelled') a.source = 'website'; }); // some of the history came in through the booking page
    const stats = (settings.siteStats = {});
    for (let i = 90; i >= 0; i -= 1) {
      const day = dayKey(addDays(now, -i)); const dow = new Date(day + 'T12:00:00').getDay();
      const views = Math.round((dow === 0 ? 9 : 17) + r2() * 12 + (90 - i) * 0.05);
      const sources = {}; for (let k = 0; k < views; k += 1) { const x = r2(); const src = x < 0.42 ? 'google' : x < 0.68 ? 'maps' : x < 0.84 ? 'instagram' : 'direct'; sources[src] = (sources[src] || 0) + 1; }
      stats[day] = { views, slotChecks: Math.round(views * (0.35 + r2() * 0.15)), bookings: appointments.filter((a) => a.source === 'website' && dayKey(a.createdAt) === day).length, sources };
    } }

  settings.demoSeededDate = today;

  return { settings, patients, appointments, waitlist, conversations, formPackets, visits, treatmentPlans, communications, kioskSessions: [], activity, blocks, webhookLog: [], callbacks: [] };
}


/** US federal holidays most dental offices close for (the clinic edits the list in Settings). */
function nthWeekday(year, month, weekday, n) { // n = 1..4, or -1 for the last one
  if (n > 0) { const first = new Date(Date.UTC(year, month, 1)).getUTCDay(); return new Date(Date.UTC(year, month, 1 + ((weekday - first + 7) % 7) + (n - 1) * 7)).toISOString().slice(0, 10); }
  const last = new Date(Date.UTC(year, month + 1, 0)); return new Date(Date.UTC(year, month, last.getUTCDate() - ((last.getUTCDay() - weekday + 7) % 7))).toISOString().slice(0, 10);
}
function thanksgiving(year = new Date().getFullYear()) { return nthWeekday(year, 10, 4, 4); }
export function defaultHolidays(year = new Date().getFullYear()) {
  return [
    { date: `${year}-01-01`, name: "New Year's Day" },
    { date: nthWeekday(year, 0, 1, 3), name: 'Martin Luther King Jr. Day' },
    { date: nthWeekday(year, 4, 1, -1), name: 'Memorial Day' },
    { date: `${year}-07-04`, name: 'Independence Day' },
    { date: nthWeekday(year, 8, 1, 1), name: 'Labor Day' },
    { date: thanksgiving(year), name: 'Thanksgiving Day' },
    { date: `${year}-12-25`, name: 'Christmas Day' },
  ];
}

const NEUTRAL_FAQ = {
  faq_insurance: 'Coverage depends on your plan. Please message or call the front desk and we will check what is possible before your visit.',
  faq_payment: 'Please ask our front desk which payment options we accept. The dentist gives you a written estimate before any treatment starts.',
  faq_abha: 'Yes. Sign a records release in your new patient forms and we will request your records from your previous dentist.',
  faq_rct: 'The number of visits for a root canal depends on the tooth. The dentist will confirm after examining it and taking an x-ray.',
};

/** Settings for a newly registered clinic: dental presets, no demo patients. */
export function blankSettings({ name = 'My Dental Clinic', city = '', phone = '', email = '', whatsapp = '' } = {}) {
  const s = defaultSettings();
  return {
    ...s,
    practice: { ...s.practice, name, tagline: '', phone, whatsapp: whatsapp || phone, email, address: '', website: '', registrationNumber: '', clinicalEstablishmentNo: '', gstin: '', city, state: '' },
    locations: [{ id: 'loc_main', name: 'Main branch', address: '', phone, hours: HOURS, chairs: 2, kioskCode: 'MAIN1', hfrId: '' }],
    providers: [],
    // A new clinic must not inherit the demo clinic's claims (insurers, EMI, prices, another clinic's name): neutral answers until the owner writes their own.
    faqs: s.faqs.map((f) => ({ ...f, answer: NEUTRAL_FAQ[f.id] || f.answer.replace(/SmileCare( Dental)?/g, name).replace(/Downtown: [\s\S]*?Both offices are on Google Maps as [^.]*\./, 'Please update the address in Settings → Approved FAQs.').replace(/Dr\. Michael Turner is our pediatric dentist at the Downtown office\. /, '').replace(/, and we accept Texas Medicaid and CHIP for children\./, '.') })),
    marketing: { ...s.marketing, googleReviewUrl: '' }, // never ask a new clinic's patients to review the demo clinic
    paymentModes: ['Card', 'Cash', 'HSA / FSA'],
    insuranceOptions: (s.insuranceOptions || []).map((o) => ({ ...o, examples: '' })),
    integrations: { apiKey: '', webhooks: [], messaging: { provider: 'none', senderId: '', notes: '' }, ehr: { name: '', fhirBaseUrl: '', notes: '' }, abdm: { hipId: '', hipName: '', enabled: false } },
    fees: defaultFeePolicy(),
    assistant: { enabled: true, answerWhen: 'closed', takeNotes: true, phrases: {} },
    consentText: s.consentText.replace(/SmileCare Dental/g, name),
  };
}

export function buildBlank(tenant = {}) {
  return { settings: blankSettings(tenant), patients: [], appointments: [], waitlist: [], conversations: [], formPackets: [], visits: [], treatmentPlans: [], communications: [], kioskSessions: [], activity: [{ id: id('act'), type: 'settings', text: `${tenant.name || 'Clinic'} registered on Clinovara`, at: nowIso() }], blocks: [], webhookLog: [], callbacks: [], calls: [], ehrOutbox: [] };
}

/** Dental visit-type presets offered during onboarding. */
export const VISIT_TYPE_PRESETS = defaultSettings().visitTypes.concat([
  { id: 'vt_implant', name: 'Implant consultation', durationMin: 45, providerRole: 'Dentist', fee: 1000, keywords: ['implant', 'implants', 'missing tooth', 'dental implant'] },
  { id: 'vt_whitening', name: 'Teeth whitening', durationMin: 60, providerRole: 'Dentist', fee: 8000, keywords: ['whitening', 'bleaching', 'white teeth', 'stains', 'yellow'] },
  { id: 'vt_extraction', name: 'Extraction / wisdom tooth', durationMin: 45, providerRole: 'Dentist', fee: 1500, keywords: ['extraction', 'remove tooth', 'wisdom tooth', 'pull out', 'nikalna'] },
  { id: 'vt_denture', name: 'Dentures', durationMin: 45, providerRole: 'Dentist', fee: 800, keywords: ['denture', 'dentures', 'false teeth', 'nakli daant'] },
]);
