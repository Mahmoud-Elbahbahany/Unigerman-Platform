import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

const QUESTIONS = ['q1', 'q2'] as const;

type Props = { open: boolean; onClose: () => void };

export const PlacementModal: React.FC<Props> = ({ open, onClose }) => {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const [score, setScore] = useState(0);

  if (!open) return null;

  const close = () => {
    setStep(0);
    setScore(0);
    onClose();
  };

  const level = score >= 2 ? 'B1' : 'A2';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-deep/60 p-4" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="placement-title" className="w-full max-w-md rounded-card bg-white p-6 shadow-card">
        <h2 id="placement-title" className="text-xl font-semibold text-brand-primary">{t('hero.discover')}</h2>
        {step < QUESTIONS.length ? (
          <div className="mt-4 space-y-3">
            <p>{t(`placement.${QUESTIONS[step]}`)}</p>
            <button type="button" className="min-h-[44px] w-full rounded-button bg-brand-primary text-white" onClick={() => { setScore((s) => s + 1); setStep((n) => n + 1); }}>{t('placement.yes')}</button>
            <button type="button" className="min-h-[44px] w-full rounded-button border border-brand-border" onClick={() => setStep((n) => n + 1)}>{t('placement.notYet')}</button>
          </div>
        ) : (
          <p className="mt-4" role="status">{t('placement.result')} {level}</p>
        )}
        <button type="button" className="mt-4 min-h-[44px] text-brand-accent" onClick={close}>{t('placement.close')}</button>
      </div>
    </div>
  );
};
