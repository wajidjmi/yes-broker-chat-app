// Privacy Policy + Terms — app mein dikhne wala text (English). Abhi closed beta ka DRAFT:
// lawyer review + company / Grievance Officer ki details launch se pehle bharni hain (docs/legal/README.md).
// Text badla → LAST_UPDATED bhi badlo.

export const LEGAL_DOCS = ['privacy', 'terms'] as const;
export type LegalDoc = (typeof LEGAL_DOCS)[number];

export const isLegalDoc = (v: unknown): v is LegalDoc => LEGAL_DOCS.includes(v as LegalDoc);

export interface LegalSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface LegalDocument {
  title: string;
  lastUpdated: string;
  intro: string;
  sections: LegalSection[];
}

const LAST_UPDATED = '11 December 2026';

/** Launch se pehle asli details — tab tak app mein saaf likha hai ki abhi nahi hain */
const CONTACT = 'Contact details will be published here before the public launch.';

export const DRAFT_NOTICE =
  'Draft for the closed beta. This text will be reviewed by a lawyer and updated before the public launch.';

const privacy: LegalDocument = {
  title: 'Privacy Policy',
  lastUpdated: LAST_UPDATED,
  intro:
    'This policy explains what personal data Yes Broker ("we", "us") collects when you use the Yes Broker app and website, why we collect it, who can see it, and the choices and rights you have. It is written to meet the Digital Personal Data Protection Act, 2023 and the Information Technology Act, 2000 and the rules under them.',
  sections: [
    {
      heading: '1. Data we collect and why',
      bullets: [
        'Mobile number: to create your account and log you in with a one-time password (OTP), and to connect masked calls. It is never shown to other users on listings or in chats started from a listing.',
        'Name, role (owner, broker, builder or buyer) and company name: shown on your profile, listings and chats so people know who they are talking to.',
        'Listings you post (property details, price, address, map location and photos): shown publicly to other users so buyers and tenants can find the property.',
        'Chat messages and photos you send: stored so they can be delivered to the other person and synced across your devices.',
        'Call requests: which listing you called about and when, to connect the call, prevent spam and resolve complaints. We do not record calls.',
        'Reports you send about a listing or user: to review them and act on abuse. The person you report is not told who reported them.',
        'Device location (only if you allow it): to show nearby listings and to place your property on the map. We do not track your location in the background.',
        'Push notification token: to notify you about new messages. It is deleted when you log out.',
        'Usage and technical data (listing views, IP address, device type, app version, error logs): to count views and leads on listings, keep the service secure, stop abuse and fix problems.',
      ],
    },
    {
      heading: '2. Consent',
      paragraphs: [
        'We process your personal data based on the consent you give when you create an account and use features such as location or notifications, and for legitimate uses allowed by law (for example, complying with legal requests or preventing fraud).',
        'You can withdraw consent at any time: turn off location or notifications in your phone settings, delete a listing, or delete your account in the app (Profile → Delete account). Withdrawing consent does not affect processing already done, and some features may stop working.',
      ],
    },
    {
      heading: '3. What other users can see',
      bullets: [
        'Your name, role, company name and your listings (including photos and approximate or exact location you choose).',
        'Your online status and "last seen" only to people you already have a chat with.',
        "Your mobile number only if someone started a chat with you by typing your number (they already know it). Calls through listings use number masking, so neither side sees the other's number.",
      ],
    },
    {
      heading: '4. Who we share data with',
      paragraphs: [
        'We do not sell your personal data. We share it only with service providers that help us run Yes Broker, under contracts that require them to protect it:',
      ],
      bullets: [
        'Cloud hosting and storage providers (servers, database and photo storage).',
        'SMS provider, to send OTPs.',
        'Calling provider, to connect masked calls.',
        'Expo, Google Firebase Cloud Messaging and Apple Push Notification service, to deliver notifications.',
        'Map tile and script providers (such as OpenStreetMap and cdnjs), which receive your IP address when a map is loaded.',
        'Government or law-enforcement authorities when required by law.',
      ],
    },
    {
      heading: '5. How long we keep data',
      bullets: [
        'Account data: while your account is active. When you delete your account, your profile, number, listings and photos are erased immediately; reports and security logs may be kept for a limited time where the law requires it.',
        'Listings: while live, and for a limited time after they are sold, rented or removed, so you can see them in your profile.',
        'Chat messages: while the chat exists for either participant.',
        'Security logs and call requests: for up to 1 year, or longer if needed for a legal claim or investigation.',
      ],
    },
    {
      heading: '6. Your rights',
      bullets: [
        'Access a summary of your personal data and how we use it.',
        'Correct or update your data. You can edit your profile and listings in the app.',
        'Delete your account at any time in the app (Profile → Delete account). Your profile, name, mobile number, listings and photos are erased right away. Messages you already sent stay in the other person\'s chat, shown as "Deleted account".',
        'Withdraw consent (see section 2).',
        'Nominate another person to exercise your rights if you die or become unable to do so.',
        'Raise a grievance with us, and if you are not satisfied with our response, complain to the Data Protection Board of India.',
      ],
      paragraphs: [
        'To use any of these rights, contact our Grievance Officer (section 10). We will respond within the time limits set by law.',
      ],
    },
    {
      heading: '7. Security',
      paragraphs: [
        "We use encrypted connections (HTTPS / WSS), access controls, rate limits against abuse, and store login tokens in your device's secure storage. No system is perfectly secure. If a personal data breach affects you, we will inform you and the Data Protection Board as required by law.",
      ],
    },
    {
      heading: '8. Children',
      paragraphs: [
        'Yes Broker is only for people aged 18 or older. We do not knowingly collect data from children. If you believe a child has created an account, please contact us and we will delete it.',
      ],
    },
    {
      heading: '9. Changes to this policy',
      paragraphs: [
        'We may update this policy. If the changes are significant, we will tell you in the app before they take effect. The date at the top shows when it was last updated.',
      ],
    },
    {
      heading: '10. Contact and Grievance Officer',
      paragraphs: [
        'For questions, requests or complaints about your personal data, contact our Grievance Officer. We acknowledge complaints within 24 hours and aim to resolve them within 15 days.',
        CONTACT,
      ],
    },
  ],
};

const terms: LegalDocument = {
  title: 'Terms of Service',
  lastUpdated: LAST_UPDATED,
  intro:
    'These terms are an agreement between you and Yes Broker for using the Yes Broker app and website (the "Service"). By creating an account or using the Service, you agree to these terms and to our Privacy Policy. If you do not agree, please do not use the Service.',
  sections: [
    {
      heading: '1. Who can use Yes Broker',
      bullets: [
        'You must be at least 18 years old and able to enter a binding contract under Indian law.',
        'You must register with your own mobile number and give your real name. One person, one account.',
        'You are responsible for everything done through your account. Do not share your OTP with anyone — we will never ask for it.',
      ],
    },
    {
      heading: '2. What Yes Broker is (and is not)',
      paragraphs: [
        'Yes Broker is an online platform that lets property owners, brokers and builders post listings, and lets buyers and tenants find them and talk to the poster. We are an intermediary under the Information Technology Act, 2000.',
        'We are not a party to any deal, agreement or payment between users. We do not own, inspect or verify the properties listed, and we do not guarantee that any listing, price, document or user is genuine. Always visit the property, check the documents and verify the other party (including RERA registration where it applies) before paying any money.',
      ],
    },
    {
      heading: '3. Your listings',
      bullets: [
        'You may only post a property you own or are authorised to sell or rent out.',
        'Listings must be accurate and current: real photos of that property, the correct price, area, location and availability. Mark a listing sold or rented once it is no longer available.',
        'Do not post duplicate listings for the same property.',
        'For projects registered under RERA, include the project RERA registration number, and brokers must include their agent RERA registration number where the law requires it.',
        'You keep ownership of your content. You give Yes Broker a non-exclusive, royalty-free licence to host, display, resize and share it (for example in search results and shared links) for running and promoting the Service.',
      ],
    },
    {
      heading: '4. Things you must not do',
      paragraphs: ['You must not post, send or share anything that:'],
      bullets: [
        'belongs to someone else and you have no right to use;',
        'is false, misleading or fraudulent, including fake listings, bait prices or impersonating another person, broker or company;',
        'is obscene, pornographic, harmful to children, defamatory, harassing, hateful, or discriminates based on religion, caste, gender or any other protected ground;',
        'infringes any patent, trademark, copyright or other proprietary right;',
        'threatens the unity, integrity, defence, security or sovereignty of India, public order or friendly relations with other countries;',
        'contains viruses or malicious code, or is otherwise unlawful.',
      ],
    },
    {
      heading: '5. Chat and calls',
      bullets: [
        'Use chat and calls only for genuine property enquiries. No spam, bulk messages, or unsolicited marketing.',
        'Calls are connected with number masking. We limit how many messages and calls can be made in a period to prevent abuse.',
        "Do not try to collect other users' personal data, scrape the Service, or use bots or automated tools.",
      ],
    },
    {
      heading: '6. Fees',
      paragraphs: [
        'Yes Broker is free during the beta. If we introduce paid plans, we will show the price and terms clearly before you pay. Any brokerage or fee between users is solely their own arrangement.',
      ],
    },
    {
      heading: '7. Removing content and suspending accounts',
      paragraphs: [
        'We may remove any listing or message, or suspend or delete any account, that breaks these terms or the law, or when required by a court or government order. Where possible, we will tell you why.',
        'You can stop using the Service at any time and delete your account from Profile → Delete account.',
      ],
    },
    {
      heading: '8. Disclaimers and limitation of liability',
      paragraphs: [
        'The Service is provided "as is" and "as available". We do our best to keep it running and secure, but we do not promise it will be error-free or uninterrupted.',
        'To the extent permitted by law, Yes Broker is not liable for any loss arising from dealings between users, from the content of listings or messages, or for indirect or consequential losses. Our total liability to you for any claim is limited to the amount you paid us in the 12 months before the claim (which is nil while the Service is free).',
      ],
    },
    {
      heading: '9. Indemnity',
      paragraphs: [
        'You agree to compensate Yes Broker for any claims, losses or costs caused by your content, your dealings with other users, or your breach of these terms or the law.',
      ],
    },
    {
      heading: '10. Governing law and disputes',
      paragraphs: [
        'These terms are governed by the laws of India. Courts at the city of our registered office will have jurisdiction, subject to any rights you have under consumer protection law.',
      ],
    },
    {
      heading: '11. Changes to these terms',
      paragraphs: [
        'We may update these terms. If the changes are significant, we will tell you in the app before they take effect. Continuing to use the Service after that means you accept the new terms.',
      ],
    },
    {
      heading: '12. Grievances and contact',
      paragraphs: [
        'To report a listing or user, tap "Report" on the listing or in the chat. For any other complaint, contact our Grievance Officer. We acknowledge complaints within 24 hours and resolve them within 15 days (72 hours for requests to remove unlawful content).',
        CONTACT,
      ],
    },
  ],
};

export const LEGAL_DOCUMENTS: Record<LegalDoc, LegalDocument> = { privacy, terms };
