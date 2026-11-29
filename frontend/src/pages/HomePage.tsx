import React from 'react';
import { useParams } from 'react-router-dom';
import { HeroSection } from '../components/sections/HeroSection';
import { TrustStrip } from '../components/sections/TrustStrip';
import { CinematicScrollJourney } from '../components/sections/CinematicScrollJourney';
import { AboutPreview } from '../components/sections/AboutPreview';
import { ServicesPreview } from '../components/sections/ServicesPreview';
import { FeaturedCourses } from '../components/sections/FeaturedCourses';
import { HowItWorks } from '../components/sections/HowItWorks';
import { Testimonials } from '../components/sections/Testimonials';
import { FAQSection } from '../components/sections/FAQSection';
import { CTASection } from '../components/sections/CTASection';
import { Reveal } from '../components/common/Reveal';

export const HomePage: React.FC = () => {
  const { lang = 'en' } = useParams();
  return (
    <div className="bg-brand-page text-brand-text">
      <HeroSection lang={lang} />
      <Reveal><TrustStrip /></Reveal>
      <Reveal><CinematicScrollJourney /></Reveal>
      <Reveal><AboutPreview lang={lang} /></Reveal>
      <Reveal><ServicesPreview lang={lang} /></Reveal>
      <Reveal><FeaturedCourses lang={lang} /></Reveal>
      <Reveal><HowItWorks /></Reveal>
      <Reveal><Testimonials /></Reveal>
      <Reveal><FAQSection /></Reveal>
      <Reveal><CTASection lang={lang} /></Reveal>
    </div>
  );
};
