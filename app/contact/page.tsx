import type { Metadata } from 'next';
import { ArrowUpRight, Phone } from 'lucide-react';
import SiteShell from '../components/SiteShell';
import { ContactForm } from '../components/CommunityForms';
import { siteContent } from '../content';

export const metadata:Metadata={title:'Contact — Co-efficient',description:'Have a question or an idea? Start a conversation with the Co-efficient team.'};

export default function ContactPage(){
  return <SiteShell active="/contact">
    <section className="section-shell contact-page"><div className="contact-page-copy"><span className="eyebrow">CONTACT US</span><h1>Let’s start<br/><em>a conversation.</em></h1><p>A question about the community, or an idea you’d like to share? We’re listening.</p><a className="contact-phone" href={siteContent.phoneHref}><span><Phone size={20}/></span><div><small>GIVE US A CALL</small><strong>{siteContent.phone}</strong></div><ArrowUpRight size={20}/></a></div><div className="contact-page-form"><ContactForm/></div></section>
  </SiteShell>;
}
