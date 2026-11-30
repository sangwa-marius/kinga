/**
 * Demo documents. Every name, number and address below is fictional and
 * generated for demonstration only.
 */
export interface Sample {
  id: string;
  title: string;
  audience: string;
  text: string;
}

export const SAMPLES: Sample[] = [
  {
    id: 'referral',
    title: 'Clinic referral letter',
    audience: 'Health centre',
    text: `Kigali Hills Health Centre
Referral to: Dr. Aline Uwase, Internal Medicine

Patient: Eric Mugisha
Date of birth: 14/03/1987
National ID: 1 1987 8 0012345 0 21
Phone: +250 788 123 456
Patient No: KHC-20931

Dear Dr. Uwase,

I am referring Eric Mugisha, a 39-year-old teacher, who has had uncontrolled type 2 diabetes for 18 months despite metformin 1000 mg twice daily. His last HbA1c was 9.8%. He also reports blurred vision and tingling in both feet since September.

Please assess for diabetic retinopathy and neuropathy and advise on starting insulin. Eric Mugisha prefers appointments on Tuesday mornings because of his teaching schedule. He can be reached on +250 788 123 456 or eric.mugisha@example.rw.

Sincerely,
Dr. Jean Bosco Habimana
Kigali Hills Health Centre`,
  },
  {
    id: 'hr',
    title: 'Workplace complaint',
    audience: 'HR team',
    text: `From: Grace Ingabire <grace.ingabire@example.com>
To: HR Department
Subject: Formal complaint about overtime pay

Dear HR team,

My name is Grace Ingabire (employee ID: EMP-4471) and I have worked in the Musanze warehouse since 2022. For the last three months my supervisor, Mr. Patrick Nkurunziza, has asked me to work about 12 extra hours each week without overtime pay. I have messages that confirm this.

I was also told my contract would not be renewed if I complained. I am now three months pregnant and worried about losing my job.

Please investigate before my contract review on 15 December, and pay the outstanding overtime to my account no. 4002-7781-1193. You can call me on 0722 555 019.

Regards,
Grace Ingabire`,
  },
  {
    id: 'tenancy',
    title: 'Tenancy dispute',
    audience: 'Legal aid clinic',
    text: `To the Legal Aid Desk,

I am writing on behalf of my mother, Mrs. Claudine Mukamana, who rents a flat at KG 112 St, House 7, Kimironko, Kigali. On 2 November the landlord, Mr. Samuel Kayitare, changed the locks while she was in hospital for a hip operation and kept her deposit of 300,000 RWF.

She paid rent until the end of November by bank transfer from IBAN RW12 0400 0123 4567 8901 2345. Her lease runs until June next year and does not allow the landlord to enter without notice.

What can she do to get back into the flat and recover the deposit? Please reply to me at david.mukamana@example.org.

Thank you,
David Mukamana`,
  },
  {
    id: 'public',
    title: 'Public notice (no personal data)',
    audience: 'Anyone',
    text: `Community notice: water supply maintenance

Water supply in the eastern sector will be interrupted on Saturday from 08:00 to 14:00 while pipes are replaced. Residents are advised to store enough water for drinking and cooking on Friday evening.

Public taps at the market and the primary school will remain open. Please report any leaks after the work is complete through the sector office. Thank you for your patience.`,
  },
];
