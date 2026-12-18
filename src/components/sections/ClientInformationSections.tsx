import { CalendarDays, MessageCircle, Video, ArrowUpRight, Info } from 'lucide-react';

export const HowItWorksSection = () => (
  <section id="how-it-works" className="client-band">
    <div className="odyssey-content-width">
      <div className="client-section-intro"><h2>How it works</h2><p>Take the next step when you feel ready.</p></div>
      <ol className="client-steps">
        <li><MessageCircle aria-hidden="true"/><h3>Choose your support</h3><p>Explore mental health, financial guidance or lifestyle coaching.</p></li>
        <li><CalendarDays aria-hidden="true"/><h3>Request a session</h3><p>Our team helps you confirm a suitable consultant, availability, time and fee.</p></li>
        <li><Video aria-hidden="true"/><h3>Meet online</h3><p>Join your consultation at the confirmed time using the details provided by the team.</p></li>
      </ol>
    </div>
  </section>
);

export const AppointmentSection = ({ onOpenSupport }: { onOpenSupport: () => void }) => (
  <section id="appointment" className="client-band client-appointment">
    <div className="odyssey-content-width client-appointment-inner">
      <div><h2>Book an appointment</h2><p>Start with a simple enquiry. The Thaniye team will confirm the consultant, availability and consultation fee with you.</p><p className="client-scope">Direct online booking and payment are not yet available.</p></div>
      <button type="button" className="odyssey-button odyssey-button-primary" onClick={onOpenSupport}>Request an appointment <ArrowUpRight size={17} aria-hidden="true" /></button>
    </div>
  </section>
);

const questions = [
  ['Are consultations online?', 'Yes. Thaniye consultations are online only. The team will share the joining details after your session is confirmed.'],
  ['How much does a consultation cost?', 'Fees and session durations depend on the consultant and service. Contact the team for confirmed details before making any payment.'],
  ['Can I choose my consultant?', 'You can discuss your preferred consultant and availability with the team. Individual profiles will appear when verified details are provided.'],
  ['Can children and teenagers use Thaniye?', 'Age-appropriate safeguards, parental or guardian consent where required, and suitable referral pathways apply. The team can explain the process before booking.'],
  ['How is my privacy handled?', 'Ask your professional about confidentiality, its limits and how your information is handled before a consultation. Please avoid sharing sensitive information in your first WhatsApp enquiry.'],
];

export const FaqSection = () => (
  <section id="faqs" className="client-band">
    <div className="odyssey-content-width client-faq">
      <div><h2>Frequently asked questions</h2><p>What to know before getting started.</p></div>
      <div className="client-faq-list">
        {questions.map(([question,answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
        <div className="client-safety"><Info size={20} aria-hidden="true"/><div><strong>Need urgent help?</strong><p>Thaniye is not an emergency service. If you or someone else is in immediate danger in India, call <a href="tel:112">112</a> or seek urgent medical care.</p></div></div>
      </div>
    </div>
  </section>
);
