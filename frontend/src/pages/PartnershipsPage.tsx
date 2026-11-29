import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { INITIAL_AUDIENCE, PartnershipAudience, switchAudience } from '../features/partnerships/audiences';
import { BlueprintStep } from '../features/partnerships/blueprint';
import { InquiryForm } from '../features/partnerships/InquiryForm';

export const PartnershipsPage: React.FC = () => {
  const { lang } = useParams<{ lang: string }>();
  const locale = lang === 'ar' ? 'ar' : 'en';
  const { t } = useTranslation();
  const [audience, setAudience] = useState<PartnershipAudience>(INITIAL_AUDIENCE);
  const [openStep, setOpenStep] = useState<number | null>(null);
  const steps = t('partnerships.blueprint', { returnObjects: true }) as BlueprintStep[];
  const schools = t('partnerships.school', { returnObjects: true }) as { language: string; training: string; pipeline: string; counseling: string; assessment: string };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-4">{t('partnerships.title')}</h1>
      <div role="tablist" className="flex gap-2 mb-6">
        {(['universities', 'schools'] as const).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={audience === id}
            className="min-h-[44px] px-4 rounded border"
            onClick={() => setAudience(switchAudience(audience, id))}
          >
            {t(`partnerships.${id}`)}
          </button>
        ))}
      </div>
      {audience === 'universities' ? (
        <ol className="space-y-3">
          {steps.map((step) => {
            const open = openStep === step.order;
            return (
              <li key={step.order} className="border rounded p-3">
                <button type="button" className="w-full text-start min-h-[44px] font-semibold" aria-expanded={open} onClick={() => setOpenStep(open ? null : step.order)}>
                  {step.order}. {step.title}
                </button>
                <p>{step.summary}</p>
                <p>{step.milestone}</p>
                <p>{step.planningWindow}</p>
                {open && <p>{step.deliverables}</p>}
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="space-y-3">
          <p>{schools.language}</p>
          <p>{schools.training}</p>
          <p>{schools.pipeline}</p>
          <p>{schools.counseling}</p>
          <p>{schools.assessment}</p>
        </div>
      )}
      <div className="mt-8">
        <InquiryForm audience={audience} locale={locale} />
      </div>
    </div>
  );
};
