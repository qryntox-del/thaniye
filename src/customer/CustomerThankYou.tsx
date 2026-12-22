import { CheckCircle2, Sparkles, Volume2 } from 'lucide-react';
import { CustomerDialog } from './CustomerDialog';
import { playThankYouSound } from './whatsappHandoff';

export function CustomerThankYou({reference,onClose,onDashboard}:{reference:string;onClose:()=>void;onDashboard:()=>void}){
  return <CustomerDialog title="Thank you!" description="Your request has been saved successfully." onClose={onClose}>
    <div className="tc-thanks-celebration" aria-hidden="true">
      <Sparkles className="tc-thanks-spark tc-thanks-spark-left" size={25}/>
      <CheckCircle2 size={60} strokeWidth={1.6}/>
      <Sparkles className="tc-thanks-spark tc-thanks-spark-right" size={21}/>
    </div>
    <div className="tc-thanks-copy">
      <strong>Thank you for choosing Thaniye.</strong>
      <span>We're here for you. If you sent your WhatsApp message, our care team can match it to your request.</span>
    </div>
    <div className="tc-profile"><small>Request reference</small><code>{reference}</code><p className="tc-note">WhatsApp confirmation is recorded by the care team.</p></div>
    <div className="tc-form">
      <button type="button" className="tc-primary" onClick={onClose}>Return to website</button>
      <button type="button" className="tc-secondary" onClick={onDashboard}>Customer dashboard</button>
      <button type="button" className="tc-text-button tc-sound-button" onClick={playThankYouSound}><Volume2 size={15} aria-hidden="true"/> Play thank-you sound</button>
    </div>
  </CustomerDialog>;
}
