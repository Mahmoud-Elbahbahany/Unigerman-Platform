import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, HelpCircle } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

export const FAQSection: React.FC = () => {
  const { lang, isRtl } = useLanguage();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = isRtl
    ? [
        {
          id: 'what-is-unigerman',
          q: 'ما هي يوني جيرمان مصر وما الخدمات التي تقدمونها؟',
          a: 'يوني جيرمان مصر مؤسسة استشارات أكاديمية ولغوية مقرها القاهرة متخصصة في توجيه الطلاب المصريين خلال كامل رحلة الدراسة في ألمانيا، بما يشمل تدريب اللغة الألمانية، التقييم المسبق VPD، ملف التأشيرة، وضمان السكن الطلابي.',
        },
        {
          id: 'tuition-fees',
          q: 'هل الجامعات الحكومية في ألمانيا مجانية حقاً؟',
          a: 'نعم، في معظم الجامعات الحكومية الألمانية لا توجد مصروفات دراسية لبرامج البكالوريوس والماجستير المتتالي للطلاب الدوليين، ويكتفي الطالب برسوم فصلية رمزية تشمل غالباً تذكرة المواصلات.',
        },
        {
          id: 'language-req',
          q: 'هل أحتاج لتعلم الألمانية قبل التقديم أم يمكن الدراسة بالإنجليزية؟',
          a: 'توفر ألمانيا مئات البرامج باللغة الإنجليزية وتتطلب إثبات IELTS، بينما تتطلب البرامج بالألمانية مستوى B2 إلى C1. ويُنصح دائماً بتعلم أساسيات الألمانية للحياة اليومية والعمل الطلابي.',
        },
        {
          id: 'uni-assist',
          q: 'ما هو Uni-Assist ولماذا يُطلب التقييم المسبق VPD؟',
          a: 'هيئة Uni-Assist هي الجهة المركزية التي تقيم الشهادات الدولية لأكثر من ١٨٠ جامعة ألمانية للتأكد من معادلتها لشروط القبول الجامعي الألماني. تتولى يوني جيرمان مراجعة الملف وتقديمه بدقة.',
        },
        {
          id: 'accommodation',
          q: 'كيف تساعدني باقة ضمان السكن في العثور على سكن؟',
          a: 'ننسق مع مساكن طلابية خاصة معتمدة لتأمين عقد إيجار موثق وشهادة المالك الرسمية (Wohnungsgeberbestätigung) اللازمة لتسجيل البلدية (Anmeldung) فور وصولك.',
        },
        {
          id: 'visa-blocked',
          q: 'ما هو الحساب المغلق (Sperrkonto) ومتطلبات التأمين الصحي؟',
          a: 'تشترط السفارة الألمانية بالقاهرة إثبات الملاءة المالية للسنة الأولى عبر حساب مغلق معتمد مع تأمين صحي حكومي ألماني لإتمام التأشيرة والقيد الجامعي، ونرشدك في كل خطوة.',
        },
      ]
    : [
        {
          id: 'what-is-unigerman',
          q: 'What is UniGerman Egypt and what services do you provide?',
          a: 'UniGerman Egypt is a specialized academic consultancy based in Cairo dedicated to guiding Egyptian students through the complete journey of studying in Germany—including university matchmaking, Uni-Assist and ZAB verification, CEFR-aligned German training, Embassy Cairo visa guidance, student housing, and double-degree partnerships.',
        },
        {
          id: 'tuition-fees',
          q: 'Are public universities in Germany really tuition-free?',
          a: 'Yes. At the majority of public universities across 15 of Germany’s 16 federal states, undergraduate and consecutive master’s programs do not charge tuition fees to international students. Students pay only a nominal semester contribution (~€150–€350), which typically includes regional transit.',
        },
        {
          id: 'language-req',
          q: 'Do I need to speak German before applying, or can I study in English?',
          a: 'Germany offers hundreds of Bachelor’s and Master’s programs completely in English (requiring IELTS Academic). However, learning German to at least A2 or B1 is strongly recommended for daily life and student jobs. German-taught degrees require B2 to C1 (Goethe-Zertifikat or TestDaF).',
        },
        {
          id: 'uni-assist',
          q: 'What is Uni-Assist and why is VPD verification necessary?',
          a: 'Uni-Assist e.V. evaluates international school and university certificates on behalf of over 180 German universities. Through a Preliminary Review Documentation (VPD), it verifies whether your Egyptian qualifications meet German university entrance criteria. UniGerman manages this pipeline to avoid administrative errors.',
        },
        {
          id: 'accommodation',
          q: 'How does the Accommodation Guarantee Package help me find housing?',
          a: 'Our Accommodation Guarantee Package coordinates with verified private student residences and housing providers to secure a confirmed tenancy contract and the official landlord confirmation (Wohnungsgeberbestätigung) needed for mandatory municipal registration (Anmeldung).',
        },
        {
          id: 'visa-blocked',
          q: 'What is a Blocked Account (Sperrkonto) and health insurance requirement?',
          a: 'To obtain a German national student visa, the German Embassy Cairo requires proof of sufficient financial resources for your first year deposited into an approved blocked account (Sperrkonto), plus statutory German health insurance (TK/Barmer). We guide you through every step.',
        },
      ];

  return (
    <section className="relative border-t border-brand-border/60 bg-brand-surface py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center sm:mb-16">
          <span className="mb-3 inline-flex items-center rounded-full border border-brand-accent/20 bg-brand-accent-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-accent">
            {isRtl ? 'الأسئلة الشائعة' : 'Common Questions'}
          </span>
          <h2 className="text-3xl font-black leading-tight tracking-tight text-brand-primary sm:text-4xl md:text-5xl">
            {isRtl ? 'الأسئلة الأكثر تكراراً' : 'Frequently Asked Questions'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-brand-muted sm:text-base">
            {isRtl
              ? 'إجابات واضحة حول الدراسة في ألمانيا، السنة التحضيرية، التأشيرة، والحساب المغلق.'
              : 'Clear answers on German public universities, Studienkolleg, VPD, visas, and blocked accounts.'}
          </p>
        </div>

        <div className="mx-auto w-full max-w-3xl space-y-4">
          {faqs.map((item, idx) => {
            const isOpen = openIndex === idx;
            const headingId = `faq-heading-${idx}`;
            const panelId = `faq-panel-${idx}`;
            return (
              <div
                key={item.id}
                className={`overflow-hidden rounded-2xl border bg-brand-surface transition-all duration-200 ${
                  isOpen
                    ? 'border-brand-primary/30 shadow-sm ring-1 ring-brand-primary/10'
                    : 'border-brand-border hover:border-brand-border/80'
                }`}
              >
                <button
                  type="button"
                  id={headingId}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 p-5 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary sm:p-6"
                >
                  <span className="text-base font-bold leading-snug text-brand-primary sm:text-lg">
                    {item.q}
                  </span>
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform duration-200 ${
                      isOpen
                        ? 'rotate-180 bg-brand-primary text-white'
                        : 'bg-brand-purple-soft text-brand-primary'
                    }`}
                  >
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  </span>
                </button>
                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={headingId}
                    className="border-t border-brand-border/40 px-5 pb-6 pt-4 text-start text-sm leading-relaxed text-brand-muted sm:px-6 sm:text-base"
                  >
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mx-auto mt-12 flex max-w-xl flex-col items-center justify-between gap-4 rounded-2xl border border-brand-border/60 bg-brand-page p-6 text-center sm:flex-row">
          <div className="flex items-center gap-3 text-start">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-purple-soft text-brand-primary">
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-xs font-semibold text-brand-primary sm:text-sm">
              {isRtl ? 'هل لديك استفسار آخر حول ملفك الأكاديمي؟' : 'Still have questions about your academic file?'}
            </p>
          </div>

          <Link
            to={`/${lang}/contact`}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-button border border-brand-border bg-white px-4 text-sm font-bold text-brand-primary transition-colors hover:border-brand-primary"
          >
            <span>{isRtl ? 'تواصل مع فريقنا' : 'Contact Our Team'}</span>
            <ArrowRight className="h-4 w-4 rtl-flip" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
};
