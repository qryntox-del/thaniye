import type { SiteContent } from '../../admin/mediaSchema';
export const AboutSection = ({content}:{content:SiteContent}) => (
  <section id="about" className="client-about client-band">
    <div className="odyssey-content-width client-about-grid">
      <div>
        <p className="client-service-category">About THANIYE</p>
        <h2>What is Thaniye?</h2>
        <p>Thaniye brings mental health support, financial guidance and lifestyle coaching together in one online wellbeing platform. Connect with professionals and take meaningful steps towards a more balanced life.</p>
      </div>
      <div className="client-mission">
        <h3>Our vision</h3>
        <p>{content.vision}</p>
        <h3>Our mission</h3>
        <p>{content.mission}</p>
      </div>
    </div>
  </section>
);
