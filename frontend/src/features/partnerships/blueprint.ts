export type LocaleCode = 'en' | 'ar';

export interface BlueprintStep {
  order: number;
  title: string;
  summary: string;
  milestone: string;
  deliverables: string;
  planningWindow: string;
  expanded: false;
}

const STEPS: Record<LocaleCode, BlueprintStep[]> = {
  en: [
    { order: 1, title: 'Institutional Feasibility and Strategic Alignment', summary: 'Confirm demand, campus capacity, and board mandate for a German Faculty.', milestone: 'Signed feasibility decision by the board.', deliverables: 'Demand study, capacity note, and alignment minute.', planningWindow: 'Guidance: one academic planning season', expanded: false },
    { order: 2, title: 'Curriculum Compatibility and Dual-Degree Framework', summary: 'Map Egyptian programs to the German partner curriculum and dual award.', milestone: 'Agreed dual-degree framework.', deliverables: 'Course map and credit recognition rules.', planningWindow: 'Guidance: one curriculum cycle', expanded: false },
    { order: 3, title: 'Ministry and Supreme Council Licensing', summary: 'Prepare the licensing file for the Ministry of Higher Education and the Supreme Council of Universities.', milestone: 'Regulatory file accepted for review.', deliverables: 'License dossier and response log.', planningWindow: 'Guidance: follows the regulator calendar', expanded: false },
    { order: 4, title: 'German Academic Partner Twinning', summary: 'Formalize twinning with MCI and other German partner universities.', milestone: 'Partner twinning term sheet.', deliverables: 'Partner roles and academic calendar alignment.', planningWindow: 'Guidance: negotiated with the German partner', expanded: false },
    { order: 5, title: 'Faculty Training, Exchange, and German Accreditation', summary: 'Train faculty and complete the German accreditation review.', milestone: 'Accreditation review opened.', deliverables: 'Training plan and accreditation evidence pack.', planningWindow: 'Guidance: one faculty development cycle', expanded: false },
    { order: 6, title: 'Student Intake and Language Foundation', summary: 'Set intake rules, A1–B2 language foundation, and Studienkolleg equivalency.', milestone: 'First intake rules published.', deliverables: 'Language pathway and equivalency criteria.', planningWindow: 'Guidance: before the first intake', expanded: false },
    { order: 7, title: 'Turnkey Academic Delivery and Quality Auditing', summary: 'Run teaching operations with scheduled quality audits.', milestone: 'First quality audit completed.', deliverables: 'Delivery handbook and audit report.', planningWindow: 'Guidance: the first operating year', expanded: false },
    { order: 8, title: 'Dual Degree Issuance and Alumni Pathways', summary: 'Issue the dual degree and support alumni routes into the German labor market.', milestone: 'Memorandum ready for signature.', deliverables: 'Award rules and alumni pathway note.', planningWindow: 'Guidance: after the first graduating cohort is planned', expanded: false },
  ],
  ar: [
    { order: 1, title: 'الجدوى المؤسسية والمواءمة الاستراتيجية', summary: 'تأكيد الطلب وطاقة الحرم وقرار مجلس الأمناء بإنشاء كلية ألمانية.', milestone: 'قرار جدوى موقع من المجلس.', deliverables: 'دراسة طلب ومذكرة طاقة ومحضر مواءمة.', planningWindow: 'إرشاد: موسم تخطيط أكاديمي واحد', expanded: false },
    { order: 2, title: 'توافق المناهج وإطار الدرجة المزدوجة', summary: 'مواءمة البرامج المصرية مع منهج الشريك الألماني والدرجة المشتركة.', milestone: 'إطار درجة مزدوجة متفق عليه.', deliverables: 'خريطة مقررات وقواعد احتساب الساعات.', planningWindow: 'إرشاد: دورة مناهج واحدة', expanded: false },
    { order: 3, title: 'ترخيص الوزارة والمجلس الأعلى للجامعات', summary: 'إعداد ملف الترخيص لوزارة التعليم العالي والمجلس الأعلى للجامعات.', milestone: 'قبول الملف التنظيمي للمراجعة.', deliverables: 'ملف الترخيص وسجل الردود.', planningWindow: 'إرشاد: وفق تقويم الجهة المنظمة', expanded: false },
    { order: 4, title: 'توأمة الشريك الأكاديمي الألماني', summary: 'تثبيت التوأمة مع MCI والجامعات الألمانية الشريكة.', milestone: 'ورقة شروط التوأمة.', deliverables: 'أدوار الشريك ومواءمة التقويم الأكاديمي.', planningWindow: 'إرشاد: بالتفاوض مع الشريك الألماني', expanded: false },
    { order: 5, title: 'تدريب هيئة التدريس والتبادل والاعتماد الألماني', summary: 'تدريب أعضاء هيئة التدريس واستكمال مراجعة الاعتماد الألماني.', milestone: 'فتح مراجعة الاعتماد.', deliverables: 'خطة تدريب وحزمة أدلة الاعتماد.', planningWindow: 'إرشاد: دورة تطوير واحدة لهيئة التدريس', expanded: false },
    { order: 6, title: 'قبول الطلاب والتأسيس اللغوي', summary: 'وضع قواعد القبول وتأسيس اللغة من A1 إلى B2 ومعادلة Studienkolleg.', milestone: 'نشر قواعد أول دفعة.', deliverables: 'مسار اللغة ومعايير المعادلة.', planningWindow: 'إرشاد: قبل أول دفعة', expanded: false },
    { order: 7, title: 'التشغيل الأكاديمي المتكامل ومراجعة الجودة', summary: 'تشغيل الدراسة مع مراجعات جودة مجدولة.', milestone: 'إتمام أول مراجعة جودة.', deliverables: 'دليل التشغيل وتقرير المراجعة.', planningWindow: 'إرشاد: سنة التشغيل الأولى', expanded: false },
    { order: 8, title: 'إصدار الدرجة المزدوجة ومسار الخريجين', summary: 'إصدار الدرجة المزدوجة ودعم مسار الخريجين نحو سوق العمل الألماني.', milestone: 'مذكرة التفاهم جاهزة للتوقيع.', deliverables: 'قواعد المنح ومذكرة مسار الخريجين.', planningWindow: 'إرشاد: بعد التخطيط لأول دفعة خريجين', expanded: false },
  ],
};

export function getBlueprint(locale: LocaleCode): BlueprintStep[] {
  return STEPS[locale].map((step) => ({ ...step }));
}
