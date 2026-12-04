import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Clock, Compass, RotateCw, Sparkles } from 'lucide-react';
import { PlacementModal } from '../common/PlacementModal';
import { Globe } from '../common/Globe';

const LEVELS = ['A1', 'A2', 'B1', 'B2'] as const;
type Level = (typeof LEVELS)[number];

const VOCAB_WORDS = [
  {
    fullDe: 'Die Zukunft',
    phonetic: '[ˈtsuːkʊnft]',
    english: 'The Future',
    arabic: 'المستقبل',
    sentence: 'Eine gute Ausbildung ist der Schlüssel für die Zukunft.',
    sentenceEn: 'A good education is the key to the future.',
    sentenceAr: 'التعليم الجيد هو المفتاح الحقيقي للمستقبل.',
    categoryEn: 'Key Vocabulary • A2',
    categoryAr: 'مفردات أساسية • A2',
  },
  {
    fullDe: 'Das Studium',
    phonetic: '[ˈʃtuːdi̯ʊm]',
    english: 'University Study / Degree',
    arabic: 'الدراسة الجامعية',
    sentence: 'Mein Studium an einer deutschen Universität beginnt im Oktober.',
    sentenceEn: 'My studies at a German university begin in October.',
    sentenceAr: 'تبدأ دراستي في الجامعة الألمانية في شهر أكتوبر.',
    categoryEn: 'Academic German • B1',
    categoryAr: 'ألمانية أكاديمية • B1',
  },
  {
    fullDe: 'Die Chance',
    phonetic: '[ˈʃɑ̃ːsə]',
    english: 'Opportunity / Possibility',
    arabic: 'الفرصة',
    sentence: 'Deutschland bietet internationale Chancen für talentierte Studenten.',
    sentenceEn: 'Germany offers international opportunities for talented students.',
    sentenceAr: 'توفر ألمانيا فرصاً دولية متميزة للطلاب الموهوبين.',
    categoryEn: 'Career Track • B2',
    categoryAr: 'المسار المهني • B2',
  },
];

export const HeroSection: React.FC<{ lang: string }> = ({ lang }) => {
  const { t } = useTranslation();
  const isRtl = lang === 'ar';
  const [level, setLevel] = useState<Level>('B1');
  const [flipped, setFlipped] = useState(false);
  const [activeWordIdx, setActiveWordIdx] = useState(0);
  const [open, setOpen] = useState(false);

  const headline = t('hero.headline');
  const [lead, rest] = headline.split('.');
  const currentWord = VOCAB_WORDS[activeWordIdx];

  const handleNextWord = (e: React.MouseEvent) => {
    e.stopPropagation();
    setFlipped(false);
    setActiveWordIdx((prev) => (prev + 1) % VOCAB_WORDS.length);
  };

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#140924] via-[#24133F] to-[#180D2D] pb-16 pt-28 text-white sm:pb-24 sm:pt-36 lg:pb-32 lg:pt-40">
      <div className="pointer-events-none absolute start-1/4 top-0 -z-10 h-[500px] w-[500px] rounded-full bg-brand-accent/20 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-10 end-1/4 -z-10 h-[600px] w-[600px] rounded-full bg-brand-accent-warm/15 blur-[140px]" />
      <div
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.04]"
        style={{
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.4) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="flex flex-col items-start text-start lg:col-span-6">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand-accent/40 bg-brand-accent/20 px-3.5 py-1.5 text-xs font-bold tracking-wide text-brand-accent-soft backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('hero.eyebrow')}</span>
            </p>

            <h1 className="mb-5 text-4xl font-black leading-[1.08] tracking-tight text-white drop-shadow-sm sm:text-5xl md:text-6xl">
              {lead}.{' '}
              <br className="hidden sm:inline" />
              <span className="bg-gradient-to-r from-[#FF6B6B] via-[#F28A32] to-[#FFD166] bg-clip-text text-transparent">
                {rest ? `${rest.trim()}.` : t('hero.headline')}
              </span>
            </h1>

            <p className="mb-6 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
              {t('hero.paragraph')}
            </p>

            <div className="mb-8 w-full rounded-2xl border border-white/15 bg-white/5 p-3 shadow-elevated backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand-purple-soft/80">
                  {isRtl ? 'مسارات الإطار الأوروبي:' : 'CEFR Learning Tracks:'}
                </span>
                <span className="text-[11px] font-bold text-brand-accent-soft">
                  {isRtl ? 'متوافق مع جوته وتلك' : 'Goethe & telc Aligned'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2" role="group" aria-label="CEFR level">
                {LEVELS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={level === key}
                    className={`min-h-[44px] rounded-xl p-2 text-center transition-colors ${
                      level === key
                        ? 'bg-gradient-to-r from-brand-accent to-brand-accent-warm font-black text-white shadow-md'
                        : 'bg-white/10 font-bold text-white/90 hover:bg-white/20'
                    }`}
                    onClick={() => setLevel(key)}
                  >
                    <span className="block text-sm leading-none sm:text-base">{key}</span>
                    <span className="mt-0.5 block text-[10px] font-medium opacity-80" aria-hidden="true">
                      {t(`hero.hours${key}`)}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-xs text-white/80">
                <span className="font-bold text-white">{level}</span>
                <span>{t(`hero.milestone${level}`)}</span>
              </p>
            </div>

            <div className="mb-8 flex w-full flex-col items-stretch gap-4 sm:w-auto sm:flex-row sm:items-center">
              <Link
                to={`/${lang}/courses`}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-button bg-gradient-to-r from-brand-accent to-brand-accent-warm px-6 text-base font-bold text-white shadow-card transition-shadow hover:shadow-card-hover"
              >
                <span>{t('hero.explore')}</span>
                <ArrowRight className="h-4 w-4 rtl-flip" aria-hidden="true" />
              </Link>
              <button
                type="button"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-button border border-white/25 bg-white/10 px-6 text-base font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                onClick={() => setOpen(true)}
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>{t('hero.discover')}</span>
              </button>
            </div>

            <div className="grid w-full grid-cols-3 gap-4 border-t border-white/15 pt-6">
              <div>
                <span className="block text-2xl font-black text-white sm:text-3xl">A1 – C1</span>
                <span className="text-[11px] font-semibold text-white/75 sm:text-xs">{t('hero.metricTracks')}</span>
              </div>
              <div>
                <span className="block text-2xl font-black text-[#FF6B6B] sm:text-3xl">100%</span>
                <span className="text-[11px] font-semibold text-white/75 sm:text-xs">{t('hero.metricCurriculum')}</span>
              </div>
              <div>
                <span className="block text-2xl font-black text-white sm:text-3xl">
                  {isRtl ? 'بحد أقصى 10' : 'Max 10'}
                </span>
                <span className="text-[11px] font-semibold text-white/75 sm:text-xs">{t('hero.metricCohort')}</span>
              </div>
            </div>
          </div>

          <div className="relative lg:col-span-6">
            <div className="relative mx-auto max-w-md sm:max-w-lg lg:max-w-none">
              <div className="group relative overflow-hidden rounded-[32px] border-2 border-white/20 bg-brand-deep shadow-elevated">
                <img
                  src="/images/language-learning.jpg"
                  alt=""
                  width={640}
                  height={480}
                  className="h-[420px] w-full object-cover sm:h-[480px]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-brand-deep/90 via-brand-deep/30 to-transparent" />

                <div className="absolute start-5 top-5 flex items-center gap-2 rounded-xl border border-white/20 bg-brand-deep/85 px-3 py-1.5 shadow-sm backdrop-blur-md">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />
                  <span className="text-[11px] font-bold text-white">
                    {isRtl ? 'دفعات القاهرة والأونلاين مفتوحة للتسجيل' : 'Live Online & Cairo Cohorts Enrolling'}
                  </span>
                </div>

                <div className="absolute inset-x-5 bottom-5 text-start text-white md:pe-64">
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    <span className="inline-block rounded-md bg-white/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-brand-accent-soft backdrop-blur-md">
                      {isRtl ? 'أكاديمية اللغة الألمانية' : 'German Language Academy'}
                    </span>
                    <span className="inline-block rounded-md bg-brand-accent/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white backdrop-blur-md">
                      {isRtl ? 'القاهرة الجديدة والمعادي' : 'New Cairo & Maadi'}
                    </span>
                  </div>
                  <p className="text-sm font-bold leading-snug text-white/95 sm:text-base">
                    {isRtl
                      ? 'تحضير منهجي لاختبارات جوته وتلك واختبار القبول الجامعي.'
                      : 'Structured preparation for Goethe-Zertifikat, telc, and TestDaF.'}
                  </p>
                </div>
              </div>

              {/* Interactive Flippable Vocabulary Flashcard */}
              <div className="relative z-30 mt-4 w-full rounded-2xl border border-white/80 bg-white/95 p-4 text-start text-brand-primary shadow-elevated backdrop-blur-md sm:absolute sm:-end-6 sm:-top-8 sm:mt-0 sm:w-60">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-brand-accent">
                    {isRtl ? currentWord.categoryAr : currentWord.categoryEn}
                  </span>
                  <button
                    type="button"
                    onClick={handleNextWord}
                    aria-label={isRtl ? 'الكلمة التالية' : 'Next German word'}
                    className="rounded-md p-1 text-brand-muted transition-colors hover:bg-brand-purple-soft hover:text-brand-primary"
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  aria-pressed={flipped}
                  onClick={() => setFlipped((v) => !v)}
                  className="w-full text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  {!flipped ? (
                    <div className="space-y-1.5">
                      <span dir="ltr" className="block text-xl font-black tracking-tight text-brand-primary sm:text-2xl">
                        {currentWord.fullDe}
                      </span>
                      <span dir="ltr" className="block font-mono text-[11px] text-brand-muted">
                        {currentWord.phonetic}
                      </span>
                      <p dir="ltr" className="line-clamp-2 border-t border-brand-border/40 pt-1 text-xs italic text-brand-primary/80">
                        &ldquo;{currentWord.sentence}&rdquo;
                      </p>
                      <span className="flex items-center gap-1 pt-1 text-[10px] font-bold text-brand-accent">
                        <span>{isRtl ? 'اضغط لعرض المعنى' : 'Click to reveal English'}</span>
                        <ArrowRight className="h-3 w-3 rtl-flip" aria-hidden="true" />
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1.5 rounded-xl bg-brand-purple-soft/30 p-2">
                      <span className="text-[10px] font-bold uppercase text-brand-muted">
                        {isRtl ? 'المعنى والترجمة' : 'Meaning & Translation'}
                      </span>
                      <span className="block text-base font-black text-brand-primary sm:text-lg">
                        {isRtl ? currentWord.arabic : currentWord.english}
                      </span>
                      <p className="text-xs italic text-brand-muted">
                        &ldquo;{isRtl ? currentWord.sentenceAr : currentWord.sentenceEn}&rdquo;
                      </p>
                      <span className="block pt-1 text-[10px] font-bold text-brand-accent">
                        {isRtl ? 'اضغط للعودة' : 'Click to flip back'}
                      </span>
                    </div>
                  )}
                </button>
              </div>

              {/* Floating Live Session Progress Card */}
              <div className="absolute -start-6 top-1/2 z-20 hidden max-w-[240px] -translate-y-1/2 rounded-2xl border border-white/20 bg-[#180D2D]/90 p-4 text-start text-white shadow-elevated backdrop-blur-md sm:-start-10 sm:block">
                <div className="mb-2 flex items-center gap-2">
                  <span className="h-2 w-2 animate-ping rounded-full bg-emerald-400" />
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                    {isRtl ? 'جلسة مباشرة نشطة' : 'Live Session Active'}
                  </span>
                </div>
                <p className="text-xs font-extrabold leading-tight text-white">
                  {isRtl ? 'المسار المكثف للمستوى المتوسط' : 'German B1 Intensive Track'}
                </p>
                <div className="mt-2 space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-white/70">{isRtl ? 'تقدم المجموعة' : 'Cohort Progress'}</span>
                    <span className="text-brand-accent-soft">84%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                    <div className="h-full w-[84%] rounded-full bg-gradient-to-r from-brand-accent to-brand-accent-warm" />
                  </div>
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t border-white/15 pt-2 text-[10px] text-white/75">
                  <span className="flex items-center gap-1 font-semibold">
                    <Clock className="h-3 w-3 text-brand-accent-soft" aria-hidden="true" />
                    {isRtl ? 'اليوم ٦:٠٠ مساءً' : 'Today 6:00 PM'}
                  </span>
                  <span className="font-bold text-white">{isRtl ? 'دفعة #١٤' : 'Cohort #14'}</span>
                </div>
              </div>

              {/* Interactive 3D Academic Connection Globe */}
              <div className="absolute -bottom-10 -end-6 z-20 hidden rounded-3xl border border-white/20 bg-[#180D2D]/95 p-2 shadow-elevated backdrop-blur-md md:block sm:-bottom-12 sm:-end-10">
                <Globe size={240} />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center justify-center text-center sm:mt-16">
          <a
            href="#trust-strip"
            className="group inline-flex flex-col items-center gap-1.5 text-xs font-bold text-white/70 transition-colors hover:text-white"
          >
            <span className="text-[10px] uppercase tracking-widest">
              {isRtl ? 'اكتشف المزيد' : 'Scroll Down'}
            </span>
            <span className="flex h-10 w-6 items-start justify-center rounded-full border-2 border-white/40 p-1 transition-colors group-hover:border-white">
              <span className="h-2 w-1.5 animate-bounce rounded-full bg-brand-accent" />
            </span>
          </a>
        </div>
      </div>

      <PlacementModal open={open} onClose={() => setOpen(false)} />
    </section>
  );
};
