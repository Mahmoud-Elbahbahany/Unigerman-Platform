import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Quote, Sparkles } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

export const Testimonials: React.FC = () => {
  const { isRtl } = useLanguage();
  const [currentIndex, setCurrentIndex] = useState(0);

  const stories = [
    {
      id: 1,
      quote: isRtl
        ? 'ساعدتني يوني جيرمان على اجتياز امتحان B2 في وقت قياسي. المعلمون وتدريبات المحاكاة منحوني الثقة الكاملة لامتحان جوته.'
        : 'Helped me pass my B2 exam in record time. Thank you UniGerman! The instructors and mock exam drills gave me the exact confidence needed for the Goethe-Zertifikat.',
      highlight: isRtl ? 'اجتياز B2 في وقت قياسي' : 'Passed B2 in Record Time',
      author: isRtl ? 'محمود علي' : 'Mahmoud Ali',
      target: isRtl ? 'مهندس • متقدم لجامعة ميونخ التقنية' : 'Engineer • TU Munich Aspirant',
      tag: isRtl ? 'اللغة والتأشيرة' : 'Language & Visa',
    },
    {
      id: 2,
      quote: isRtl
        ? 'أفضل دورة لغة ألمانية التحقت بها على الإطلاق. الجلسات التفاعلية للمصطلحات الطبية جعلت مسار المعادلة الطبية أوضح بكثير.'
        : 'The best German course I have ever taken. Highly recommended! The interactive medical terminology sessions made my Approbation journey much clearer.',
      highlight: isRtl ? 'أفضل تجربة لتعلم الألمانية' : 'Best German Course Experience',
      author: isRtl ? 'د. سارة محمد' : 'Dr. Sarah Mohamed',
      target: isRtl ? 'طبيبة • مسار المعادلة الطبية' : 'Medical Doctor • Approbation Pathway',
      tag: isRtl ? 'الألمانية الطبية' : 'Medical German',
    },
    {
      id: 3,
      quote: isRtl
        ? 'معلمون محترفون ومحتوى ممتاز. الإرشاد خلال خطوات Uni-Assist وتقييم VPD وفّر عليّ شهوراً من القلق والتجربة.'
        : 'Professional instructors and great material. The guidance through Uni-Assist and the VPD evaluation saved me months of uncertainty.',
      highlight: isRtl ? 'تقييم VPD بدون أخطاء' : 'Flawless Uni-Assist VPD Audit',
      author: isRtl ? 'نور الدين' : 'Nour El-Din',
      target: isRtl ? 'طالب بكالوريوس • RWTH Aachen' : 'Undergraduate Student • RWTH Aachen',
      tag: isRtl ? 'القبول الجامعي' : 'University Admissions',
    },
    {
      id: 4,
      quote: isRtl
        ? 'تأمين سكن طلابي مسجل والحصول على وثيقة تسجيل البلدية قبل السفر كان عاملاً حاسماً جعل وصولي إلى برلين سلساً تماماً.'
        : 'I love the interactive platform. Learning is fun here. Finding registered student housing and receiving the Wohnungsgeberbestätigung before my flight was an absolute lifesaver.',
      highlight: isRtl ? 'سكن طلابي مضمون ومسجل' : 'Guaranteed Student Housing',
      author: isRtl ? 'أحمد حسن' : 'Ahmed Hassan',
      target: isRtl ? 'طالب معلوماتية • TU Berlin' : 'Informatics Student • TU Berlin',
      tag: isRtl ? 'السكن الطلابي' : 'Accommodation',
    },
  ];

  const current = stories[currentIndex];

  return (
    <section className="relative overflow-hidden border-t border-brand-border/60 bg-brand-page py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center sm:mb-16">
          <span className="mb-3 inline-flex items-center rounded-full border border-brand-accent/20 bg-brand-accent-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-accent">
            {isRtl ? 'قصص النجاح' : 'Student Outcomes'}
          </span>
          <h2 className="text-3xl font-black leading-tight tracking-tight text-brand-primary sm:text-4xl md:text-5xl">
            {isRtl ? 'ماذا يقول طلابنا' : 'What Students Say'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-brand-muted sm:text-base">
            {isRtl
              ? 'تجارب حقيقية لطلاب مصريين انتقلوا بنجاح إلى الجامعات والمستشفيات الألمانية.'
              : 'Real experiences from Egyptian students who transitioned into German universities and careers.'}
          </p>
        </div>

        <div className="relative mx-auto max-w-4xl">
          <div className="relative overflow-hidden rounded-[32px] border border-brand-border/80 bg-brand-surface p-8 text-start shadow-card sm:p-12 md:p-14">
            <div className="pointer-events-none absolute end-0 top-0 h-64 w-64 rounded-full bg-brand-accent/10 blur-3xl" />

            <div className="mb-8 flex items-center justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-accent-soft text-brand-accent">
                <Quote className="h-6 w-6 fill-current opacity-85" aria-hidden="true" />
              </div>
              <span className="rounded-full border border-brand-accent/20 bg-brand-accent-soft px-3.5 py-1 text-xs font-bold text-brand-accent">
                {current.tag}
              </span>
            </div>

            <div className="mb-4">
              <span className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-brand-accent sm:text-sm">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {current.highlight}
              </span>
            </div>

            <blockquote className="mb-8 text-xl font-extrabold leading-snug text-brand-primary sm:text-2xl md:text-3xl">
              &ldquo;{current.quote}&rdquo;
            </blockquote>

            <div className="flex flex-col items-start justify-between gap-4 border-t border-brand-border/60 pt-6 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-purple-soft text-base font-black text-brand-primary">
                  {current.author.charAt(0)}
                </div>
                <div>
                  <h3 className="text-base font-bold leading-tight text-brand-primary">
                    {current.author}
                  </h3>
                  <p className="mt-0.5 text-xs text-brand-muted">{current.target}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIndex((prev) => (prev === 0 ? stories.length - 1 : prev - 1))
                  }
                  aria-label={isRtl ? 'القصة السابقة' : 'Previous quote'}
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-purple-soft text-brand-primary transition-colors hover:bg-brand-primary hover:text-white"
                >
                  <ChevronLeft className="h-5 w-5 rtl-flip" aria-hidden="true" />
                </button>
                <div className="flex items-center gap-1 px-2 text-xs font-bold text-brand-muted">
                  <span>{currentIndex + 1}</span>
                  <span>/</span>
                  <span>{stories.length}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCurrentIndex((prev) => (prev + 1) % stories.length)}
                  aria-label={isRtl ? 'القصة التالية' : 'Next quote'}
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-purple-soft text-brand-primary transition-colors hover:bg-brand-primary hover:text-white"
                >
                  <ChevronRight className="h-5 w-5 rtl-flip" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-center gap-2">
            {stories.map((story, idx) => (
              <button
                key={story.id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                aria-label={`${isRtl ? 'انتقل إلى الشريحة' : 'Go to slide'} ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  currentIndex === idx
                    ? 'w-8 bg-brand-accent'
                    : 'w-2 bg-brand-border hover:bg-brand-primary/40'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
