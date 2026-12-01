import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Radio,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

export const CinematicScrollJourney: React.FC = () => {
  const { lang, isRtl } = useLanguage();
  const [activeChapter, setActiveChapter] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  const chapters = [
    {
      id: 'chapter-1',
      number: '01',
      badge: isRtl ? 'المرحلة ١ • أكاديمية القاهرة' : 'Milestone 1 • Cairo Academy',
      title: isRtl
        ? 'الانطلاقة اللغوية (من A1 حتى B2)'
        : 'The Linguistic Awakening (A1 to B2)',
      shortTitle: isRtl ? 'الانطلاقة اللغوية' : 'The Linguistic Awakening',
      tagline: isRtl
        ? 'إتقان لغة جوته والعلوم والهندسة.'
        : 'Mastering the language of Goethe, science, and engineering.',
      description: isRtl
        ? 'تبدأ رحلتك في قاعاتنا بالقاهرة الجديدة أو المعادي مع معلمين معتمدين وتدريبات دورية على امتحانات جوته وتلك لاكتساب طلاقة تواصلية وأكاديمية حقيقية.'
        : 'Your transformation begins in our New Cairo or Maadi classrooms. Through interactive cohorts, native German instructors, and Goethe/telc exam simulations, you develop real communicative fluency and scientific vocabulary.',
      image: '/images/language-learning.jpg',
      hudStats: [
        { label: isRtl ? 'الهدف اللغوي' : 'CEFR Target', value: 'B2 / TestDaF 4x4' },
        { label: isRtl ? 'حجم المجموعة' : 'Cohort Format', value: isRtl ? 'صغيرة (حتى ١٠)' : 'Small (Max 10)' },
        { label: isRtl ? 'نسبة النجاح' : 'Success Rate', value: isRtl ? '٩٨٪ من أول محاولة' : '98% First Attempt' },
      ],
      highlights: isRtl
        ? [
            'تأسيس شامل للصوتيات والقواعد الألمانية',
            'تدريبات أسبوعية محاكية لامتحانات جوته وتلك',
            'إعداد مباشر للمصطلحات الجامعية والعلمية',
          ]
        : [
            'Comprehensive phonetics and grammar foundations',
            'Weekly Goethe and telc mock examination drills',
            'Direct university technical vocabulary preparation',
          ],
      ctaText: isRtl ? 'استكشف مسارات اللغة' : 'Explore German Tracks',
      ctaLink: `/${lang}/courses`,
    },
    {
      id: 'chapter-2',
      number: '02',
      badge: isRtl ? 'المرحلة ٢ • التقييم الأكاديمي' : 'Milestone 2 • Academic Evaluation',
      title: isRtl
        ? 'تدقيق الملفات ويوني أسيست VPD'
        : 'Bureaucracy Demystified: Uni-Assist & VPD',
      shortTitle: isRtl ? 'تدقيق الملفات و VPD' : 'Bureaucracy Demystified',
      tagline: isRtl
        ? 'دقة كاملة وترجمة معتمدة للشهادات.'
        : 'Zero rejection tolerance. Flawless credential translation.',
      description: isRtl
        ? 'نقوم بمراجعة شهاداتك المصرية وفق قاعدة بيانات Anabin وتحويل الدرجات إلى النظام الألماني وتجهيز ملف Uni-Assist للحصول على وثيقة التقييم المسبق VPD دون أخطاء.'
        : 'Navigating the Central Office for Foreign Education (ZAB) and Uni-Assist requires exact precision. We audit Egyptian transcripts against the Anabin database, convert grades to the German 1–5 scale, and secure your Vorprüfungsdokumentation (VPD).',
      image: '/images/cv-verification.jpg',
      hudStats: [
        { label: isRtl ? 'تصنيف أنابين' : 'Anabin Rating', value: 'H+ Verified' },
        { label: isRtl ? 'معادلة التقدير' : 'Grade Target', value: '1.3 – 1.7 Sehr Gut' },
        { label: isRtl ? 'المعالجة' : 'Processing', value: isRtl ? 'تقييم VPD سريع' : 'Expedited VPD' },
      ],
      highlights: isRtl
        ? [
            'تدقيق شامل لشهادات الثانوية العامة والجامعة المصرية',
            'إعداد السيرة الذاتية الألمانية Europass وخطابات الدافع',
            'متابعة مباشرة لبوابات التقديم والرد على استفسارات الجامعات',
          ]
        : [
            'Egyptian secondary and university credential audit',
            'German Europass-format academic CV & motivation letters',
            'Direct portal liaison and dispute resolution with evaluators',
          ],
      ctaText: isRtl ? 'عرض باقات التوثيق' : 'View Verification Packages',
      ctaLink: `/${lang}/courses`,
    },
    {
      id: 'chapter-3',
      number: '03',
      badge: isRtl ? 'المرحلة ٣ • التأشيرة القنصلية' : 'Milestone 3 • Consular Clearance',
      title: isRtl
        ? 'تأشيرة السفارة الألمانية بالقاهرة والحساب المغلق'
        : 'The Sovereign Gate: Embassy Cairo Visa Dossier',
      shortTitle: isRtl ? 'تأشيرة السفارة بالقاهرة' : 'The Sovereign Gate',
      tagline: isRtl
        ? 'جاهزية مالية كاملة واستعداد تام لمقابلة السفارة.'
        : 'Complete financial compliance and embassy interview readiness.',
      description: isRtl
        ? 'ندير معك تجهيز ملف التأشيرة الدراسية الوطنية وفتح الحساب المغلق (Sperrkonto) بقيمة €11,904 والتأمين الصحي الحكومي مع جلسات محاكاة لمقابلة السفارة.'
        : 'Securing the German national student visa (Visum zu Studienzwecken) requires complete compliance. We manage your blocked account (Sperrkonto) setup holding €11,904, statutory health insurance (TK / Barmer), and conduct 1-on-1 consular interview simulations.',
      image: '/images/visa-preparation.jpg',
      hudStats: [
        { label: isRtl ? 'الحساب المغلق' : 'Sperrkonto', value: '€11,904 Locked' },
        { label: isRtl ? 'التأمين الصحي' : 'Healthcare', value: 'TK / Barmer GKV' },
        { label: isRtl ? 'قائمة الانتظار' : 'Waitlist', value: 'Embassy Cairo Active' },
      ],
      highlights: isRtl
        ? [
            'تنظيم حجز موعد السفارة الألمانية بالقاهرة ومراجعة الملف',
            'فتح الحساب المغلق المعتمد عبر Expatrio أو Fintiba',
            'جلسات محاكاة واقعية لمقابلة التأشيرة بالألمانية والإنجليزية',
          ]
        : [
            'German Embassy Cairo waitlist strategy and file audit',
            'Approved blocked account opening with Expatrio/Fintiba',
            'Realistic mock interview simulations in German and English',
          ],
      ctaText: isRtl ? 'تفاصيل دعم التأشيرة' : 'Visa Support Details',
      ctaLink: `/${lang}/courses`,
    },
    {
      id: 'chapter-4',
      number: '04',
      badge: isRtl ? 'المرحلة ٤ • الوصول والحرم الجامعي' : 'Milestone 4 • Arrival & Campus',
      title: isRtl
        ? 'الوصول، ضمان السكن، وبداية الحياة الجامعية'
        : 'Landing, Housing Guarantee & German Campus Life',
      shortTitle: isRtl ? 'الوصول وضمان السكن' : 'Landing, Housing Guarantee',
      tagline: isRtl
        ? 'من مطار فرانكفورت أو ميونخ إلى قاعة المحاضرات.'
        : 'From Frankfurt or Munich Airport to your lecture hall.',
      description: isRtl
        ? 'تصل إلى ألمانيا بسكن طلابي مؤكد ومسجل رسمياً، مع استلام المفاتيح وشهادة تسجيل السكن (Anmeldung) وفتح الحساب البنكي وتفعيل تذكرة المواصلات الطلابية.'
        : 'You land in Germany with confirmed, registered housing. Receive your key handover, official Wohnungsgeberbestätigung for municipal registration (Anmeldung), German current account (Girokonto), and student semester transit ticket.',
      image: '/images/germany-campus.jpg',
      hudStats: [
        { label: isRtl ? 'حالة السكن' : 'Housing Status', value: 'Anmeldung Guaranteed' },
        { label: isRtl ? 'المصروفات الجامعية' : 'Tuition Fee', value: '€0 Public Unis' },
        { label: isRtl ? 'تذكرة المواصلات' : 'Student Transit', value: 'Semesterticket Active' },
      ],
      highlights: isRtl
        ? [
            'سكن طلابي مؤكد مع إثبات تسجيل البلدية القانوني',
            'استقبال من المطار وإرشاد للمدينة في ميونخ أو برلين أو فرانكفورت',
            'مرافقة في إجراءات القيد الجامعي الرسمي (Immatrikulation)',
          ]
        : [
            'Guaranteed student apartment with legal registration confirmation',
            'Airport reception and city orientation in Munich, Berlin, or Frankfurt',
            'Official university matriculation (Immatrikulation) accompaniment',
          ],
      ctaText: isRtl ? 'باقات السكن الطلابي' : 'Accommodation Packages',
      ctaLink: `/${lang}/courses`,
    },
  ];

  useEffect(() => {
    if (!isPlaying) return;
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const interval = setInterval(() => {
      setActiveChapter((prev) => (prev + 1) % chapters.length);
    }, 7000);
    return () => clearInterval(interval);
  }, [isPlaying, chapters.length]);

  const current = chapters[activeChapter];

  return (
    <section className="relative overflow-hidden border-y border-white/10 bg-[#0E061A] py-24 text-white sm:py-32">
      <div className="pointer-events-none absolute -start-40 top-1/4 h-[600px] w-[600px] rounded-full bg-brand-accent/20 blur-[160px]" />
      <div className="pointer-events-none absolute -end-40 bottom-1/4 h-[600px] w-[600px] rounded-full bg-brand-accent-warm/15 blur-[180px]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.5) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-12 max-w-3xl text-start sm:mb-16">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand-accent/40 bg-brand-accent/20 px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest text-brand-accent-soft backdrop-blur-sm">
            <Radio className="h-3.5 w-3.5 animate-pulse text-brand-accent" aria-hidden="true" />
            <span>
              {isRtl
                ? 'رحلة الطالب نحو ألمانيا • 4 محطات رئيسية'
                : 'Cinematic Student Odyssey • Der Weg Nach Deutschland'}
            </span>
          </div>

          <h2 className="text-3xl font-black leading-[1.08] tracking-tight text-white sm:text-5xl md:text-6xl">
            {isRtl ? 'من القاهرة إلى الحرم الجامعي:' : 'From Cairo to Campus:'} <br />
            <span className="bg-gradient-to-r from-[#FF6B6B] via-[#F28A32] to-[#FFD166] bg-clip-text text-transparent">
              {isRtl ? 'رحلة أكاديمية في ٤ مراحل' : 'A 4-Milestone Academic Journey'}
            </span>
          </h2>

          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">
            {isRtl
              ? 'تعرّف على خطوات التحول المنظمة التي تنقل طلاب الثانوية والجامعات المصريين إلى خريجين معتمدين في ألمانيا.'
              : 'Explore the milestone transformation that turns Egyptian high school and university talent into accredited European graduates.'}
          </p>
        </div>

        <div className="mb-10 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          {chapters.map((ch, idx) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => {
                setActiveChapter(idx);
                setIsPlaying(false);
              }}
              aria-pressed={activeChapter === idx}
              className={`relative overflow-hidden rounded-2xl p-4 text-start transition-colors ${
                activeChapter === idx
                  ? 'border-2 border-brand-accent bg-white/15 shadow-elevated'
                  : 'border border-white/10 bg-white/5 opacity-75 hover:bg-white/10 hover:opacity-100'
              }`}
            >
              {activeChapter === idx && (
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-accent to-brand-accent-warm" />
              )}
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-mono text-xs font-black text-brand-accent-soft">
                  {ch.number}
                </span>
                <span className="text-[10px] font-bold uppercase text-white/60">
                  {isRtl ? `خطوة ${idx + 1} من ٤` : `Step ${idx + 1} of 4`}
                </span>
              </div>
              <span className="block truncate text-xs font-bold text-white sm:text-sm">
                {ch.shortTitle}
              </span>
            </button>
          ))}
        </div>

        <div className="relative overflow-hidden rounded-[36px] border border-white/20 bg-[#160B29] shadow-elevated">
          <div className="grid min-h-[520px] grid-cols-1 items-stretch lg:grid-cols-12">
            <div className="group relative min-h-[340px] overflow-hidden lg:col-span-6 lg:min-h-full">
              <img
                src={current.image}
                alt={current.title}
                className="h-full w-full object-cover transition-transform duration-1000 ease-out group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#160B29] via-[#160B29]/40 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-[#160B29]/30 lg:to-[#160B29]" />

              <div className="absolute start-5 top-5 flex items-center gap-2 rounded-xl border border-white/20 bg-brand-deep/85 px-3.5 py-1.5 backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5 text-brand-accent-soft" aria-hidden="true" />
                <span className="text-xs font-bold uppercase tracking-wider text-white">
                  {current.badge}
                </span>
              </div>

              <div className="absolute inset-x-5 bottom-5 grid grid-cols-3 gap-2 rounded-2xl border border-white/15 bg-[#140824]/90 p-3.5 backdrop-blur-md">
                {current.hudStats.map((stat) => (
                  <div key={stat.label} className="text-start">
                    <span className="block truncate text-[9px] font-semibold uppercase tracking-wider text-white/60">
                      {stat.label}
                    </span>
                    <span className="mt-0.5 block truncate text-xs font-black text-brand-accent-soft">
                      {stat.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between space-y-6 p-8 text-start sm:p-12 lg:col-span-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-widest text-brand-accent-soft">
                  <span>{isRtl ? `المرحلة ${current.number}` : `Milestone ${current.number}`}</span>
                  <span>•</span>
                  <span>{current.tagline}</span>
                </div>

                <h3 className="text-2xl font-black leading-tight tracking-tight text-white sm:text-4xl">
                  {current.title}
                </h3>

                <p className="text-sm leading-relaxed text-white/80 sm:text-base">
                  {current.description}
                </p>

                <div className="space-y-2.5 pt-2">
                  {current.highlights.map((item) => (
                    <div
                      key={item}
                      className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                      <span className="text-xs font-medium text-white/90 sm:text-sm">{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col items-stretch justify-between gap-4 border-t border-white/15 pt-6 sm:flex-row sm:items-center">
                <Link
                  to={current.ctaLink}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-button bg-brand-gradient px-5 text-sm font-bold text-white shadow-card"
                >
                  <span>{current.ctaText}</span>
                  <ArrowRight className="h-4 w-4 rtl-flip" aria-hidden="true" />
                </Link>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveChapter((prev) => (prev === 0 ? chapters.length - 1 : prev - 1));
                      setIsPlaying(false);
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20"
                    aria-label={isRtl ? 'المرحلة السابقة' : 'Previous Chapter'}
                  >
                    <ChevronLeft className="h-5 w-5 rtl-flip" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveChapter((prev) => (prev + 1) % chapters.length);
                      setIsPlaying(false);
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20"
                    aria-label={isRtl ? 'المرحلة التالية' : 'Next Chapter'}
                  >
                    <ChevronRight className="h-5 w-5 rtl-flip" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
