import type { SiteContent } from '../../admin/mediaSchema';
export const AboutSection = ({content}:{content:SiteContent}) => (
  <section id="about" className="client-about client-band">
    <div className="odyssey-content-width client-about-grid">
      <div>
        <p className="client-service-category">About THANIYE</p>
        <h2>Support for every part of life.</h2>
        <p>{content.aboutText}</p>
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
