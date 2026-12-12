/**
 * نموذج «رأيك في ذكرى» للمختبِرين في الإطلاق التجريبي.
 * ينشئ نموذج Google وجدولًا تصل إليه الإجابات. كل الأسئلة فيه اختيارية.
 *
 * طريقة التشغيل، مرة واحدة:
 * ١. افتح https://script.google.com واضغط «مشروع جديد».
 * ٢. احذف ما في المحرر، والصق هذا الملف كله، ثم احفظ.
 * ٣. اختر الدالة createThekraBetaForm من أعلى المحرر، واضغط «تشغيل».
 * ٤. وافق على الصلاحيات، وهي إنشاء نموذج وجدول في حسابك فقط.
 * ٥. افتح «سجل التنفيذ» تجد فيه ثلاثة روابط: رابط النموذج لترسله إلى المختبِرين، ورابط تعديله، ورابط جدول الإجابات.
 *
 * ملخّص الإجابات بالرسوم يظهر في تبويب «الإجابات» داخل النموذج نفسه.
 */

const TITLE = 'رأيك في ذكرى';
const SCALE = ['ضعيف', 'مقبول', 'جيد', 'جيد جدًا', 'ممتاز'];
const YES_MAYBE_NO = ['نعم', 'ربما', 'لا'];

// أنواع الأسئلة: rate سلّم التقييم، choice اختيار واحد، checkbox أكثر من اختيار، line سطر قصير، text فقرة.
const PAGES = [
  {
    questions: [
      { type: 'line', title: 'اسمك' },
      {
        type: 'checkbox',
        title: 'على أي جهاز استعملت ذكرى؟',
        choices: ['آيفون', 'أندرويد', 'المتصفح على الجوال', 'المتصفح على الحاسوب'],
      },
      {
        type: 'choice',
        title: 'كم مرة استعملته في الأسبوع الأخير؟',
        choices: ['كل يوم تقريبًا', 'عدة مرات', 'مرة أو مرتين', 'لم أستعمله'],
      },
    ],
  },
  {
    title: 'انطباعك الأول',
    questions: [
      { type: 'rate', title: 'ما رأيك في الصفحة الرئيسية؟' },
      { type: 'choice', title: 'هل فهمت من أول مرة ما الذي يقدّمه ذكرى؟', choices: ['نعم', 'إلى حدٍّ ما', 'لا'] },
      { type: 'choice', title: 'هل عرفت من أين تبدأ؟', choices: ['نعم', 'بعد بحث قليل', 'لا'] },
    ],
  },
  {
    title: 'أبواب الخير',
    questions: [
      { type: 'rate', title: 'ما رأيك في «الطاعات»؟' },
      { type: 'rate', title: 'ما رأيك في «تذكّر الآخرة»؟' },
      { type: 'rate', title: 'ما رأيك في «تخفَّف من ذنب»؟' },
      { type: 'rate', title: 'ما رأيك في «شعب الإيمان»؟' },
      { type: 'rate', title: 'ما رأيك في «ورد اليوم»؟' },
      { type: 'text', title: 'هل عندك ملاحظة على هذه الأبواب؟' },
    ],
  },
  {
    title: 'الأحاديث والآيات',
    questions: [
      { type: 'rate', title: 'ما رأيك في طريقة عرض الأحاديث والآيات؟' },
      { type: 'rate', title: 'ما رأيك في الشرح والتفسير؟' },
      { type: 'choice', title: 'هل كان واضحًا لك مصدر كل حديث ودرجته؟', choices: ['نعم', 'أحيانًا', 'لا'] },
      { type: 'text', title: 'هل رأيت نصًّا أو مصدرًا تظن أن فيه خطأ؟', help: 'اذكر الصفحة والنص إن استطعت.' },
    ],
  },
  {
    title: 'عاداتي',
    questions: [
      { type: 'rate', title: 'ما رأيك في إضافة عادة ومتابعتها في «عاداتي»؟' },
      { type: 'rate', title: 'ما رأيك في «الأعمال الدورية»؟' },
      { type: 'rate', title: 'ما رأيك في «صلة الرحم والأحباب»؟' },
      { type: 'rate', title: 'ما رأيك في «لحظة مجاهدة»؟' },
      { type: 'rate', title: 'ما رأيك في «رسائلي إلى نفسي»؟' },
      { type: 'rate', title: 'ما رأيك في «محاسبتي»؟' },
      { type: 'rate', title: 'ما رأيك في «سجلّي»؟' },
      { type: 'rate', title: 'ما رأيك في «صحبة»؟' },
      { type: 'text', title: 'هل عندك ملاحظة على «عاداتي»؟' },
    ],
  },
  {
    title: 'الاستعمال اليومي',
    questions: [
      { type: 'rate', title: 'ما رأيك في التذكيرات؟' },
      { type: 'rate', title: 'ما رأيك في «المحفوظات»؟' },
      { type: 'rate', title: 'ما رأيك في مشاركة النصوص؟' },
      { type: 'rate', title: 'ما رأيك في البحث؟' },
      { type: 'rate', title: 'ما رأيك في إنشاء الحساب وتسجيل الدخول؟' },
      { type: 'rate', title: 'ما رأيك في وضوح الخط وسهولة القراءة؟' },
      { type: 'rate', title: 'ما رأيك في شكل ذكرى وألوانه؟' },
      { type: 'rate', title: 'ما رأيك في سرعته؟' },
      { type: 'text', title: 'هل وجدت شيئًا لم تفهم كيف يعمل؟' },
    ],
  },
  {
    title: 'رأيك العام',
    questions: [
      { type: 'rate', title: 'ما تقييمك لذكرى بشكل عام؟' },
      { type: 'choice', title: 'هل ستستمر في استعماله؟', choices: YES_MAYBE_NO },
      { type: 'choice', title: 'لو لم يعد ذكرى موجودًا غدًا، هل ستفتقده؟', choices: ['نعم، كثيرًا', 'قليلًا', 'لا'] },
      { type: 'choice', title: 'هل تنصح به أحدًا تعرفه؟', choices: YES_MAYBE_NO },
      {
        type: 'choice',
        title: 'هل اطمأننت إلى أن ما تسجّله في ذكرى يبقى خاصًّا بك؟',
        choices: ['نعم', 'لست متأكدًا', 'لا'],
      },
    ],
  },
  {
    title: 'بكلماتك',
    questions: [
      { type: 'text', title: 'ما أكثر ما أعجبك في ذكرى؟' },
      { type: 'text', title: 'ما أكثر ما أزعجك؟' },
      {
        type: 'text',
        title: 'هل واجهت خطأ؟ ماذا حدث، وفي أي صفحة؟',
        help: 'وإن كانت عندك صورة للشاشة فأرسلها إلينا.',
      },
      { type: 'text', title: 'ما الذي تتمنى أن يُضاف؟' },
      { type: 'text', title: 'لو كان بيدك أن تغيّر شيئًا واحدًا، فماذا تغيّر؟' },
    ],
  },
];

function addQuestion(form, question) {
  const item = {
    rate: () => form.addMultipleChoiceItem().setChoiceValues(SCALE),
    choice: () => form.addMultipleChoiceItem().setChoiceValues(question.choices),
    checkbox: () => form.addCheckboxItem().setChoiceValues(question.choices),
    line: () => form.addTextItem(),
    text: () => form.addParagraphTextItem(),
  }[question.type]();
  item.setTitle(question.title);
  if (question.help) item.setHelpText(question.help);
}

function buildQuestions(form) {
  form
    .setTitle(TITLE)
    .setDescription(
      'شكرًا لأنك جرّبت ذكرى قبل إطلاقه. رأيك يساعدنا على تحسينه.\n' +
        'كل الأسئلة اختيارية: أجب عمّا جرّبته، واترك ما لم تجرّبه.',
    )
    .setProgressBar(true)
    .setAllowResponseEdits(true)
    .setConfirmationMessage('وصلتنا إجاباتك. جزاك الله خيرًا.');

  PAGES.forEach((page) => {
    if (page.title) form.addPageBreakItem().setTitle(page.title);
    page.questions.forEach((question) => addQuestion(form, question));
  });
}

function createThekraBetaForm() {
  const form = FormApp.create(TITLE);
  buildQuestions(form);

  const sheet = SpreadsheetApp.create('إجابات: ' + TITLE);
  form.setDestination(FormApp.DestinationType.SPREADSHEET, sheet.getId());

  Logger.log('رابط النموذج للمختبِرين: ' + form.getPublishedUrl());
  Logger.log('رابط تعديل النموذج: ' + form.getEditUrl());
  Logger.log('جدول الإجابات: ' + sheet.getUrl());
}
