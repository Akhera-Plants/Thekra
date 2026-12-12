/**
 * نموذج تقييم ذكرى للمختبِرين في الإطلاق التجريبي.
 * ينشئ نموذج Google قصيرًا، يأخذ نحو أربع دقائق، وجدولًا تصل إليه الإجابات.
 *
 * طريقة التشغيل، مرة واحدة:
 * ١. افتح https://script.google.com واضغط «مشروع جديد».
 * ٢. احذف ما في المحرر، والصق هذا الملف كله، ثم احفظ.
 * ٣. اختر الدالة createThekraBetaForm من أعلى المحرر، واضغط «تشغيل».
 * ٤. وافق على الصلاحيات، وهي إنشاء نموذج وجدول في حسابك فقط.
 * ٥. افتح «سجل التنفيذ» تجد فيه ثلاثة روابط: رابط النموذج لترسله إلى المختبِرين، ورابط تعديله، ورابط جدول الإجابات.
 *
 * ملخّص الإجابات بالرسوم يظهر في تبويب «الإجابات» داخل النموذج نفسه.
 * تشغيله مرة ثانية ينشئ نموذجًا جديدًا ولا يمسّ القديم.
 */

const SCALE = ['ضعيف', 'مقبول', 'جيد', 'جيد جدًا', 'ممتاز'];
const NOT_TRIED = 'لم أجرّبه';

const ASPECTS = [
  'وضوح فكرة ذكرى من أول زيارة',
  'سهولة الوصول إلى ما تريد',
  'راحة القراءة: الخط والمسافات',
  'الثقة بالنصوص ومصادرها',
  'فائدة الشرح والتفسير',
  '«عاداتي» ومتابعة العادات اليومية',
  'التذكيرات',
  'الهدوء والطمأنينة في التصميم',
  'السرعة',
  'الشعور بالخصوصية والستر',
];

const OPEN_QUESTIONS = [
  ['ما أكثر ما أعجبك في ذكرى؟', ''],
  ['ما أكثر ما أزعجك أو أربكك؟', ''],
  ['هل واجهت خطأ؟ صف ما حدث وفي أي صفحة.', 'وإن كانت عندك لقطة شاشة فأرسلها إلينا مباشرة.'],
  ['لو كان بيدك تغيير شيء واحد، فما هو؟', ''],
];

function createThekraBetaForm() {
  const form = FormApp.create('تقييم ذكرى — الإطلاق التجريبي');
  form
    .setDescription(
      'شكرًا لأنك جرّبت ذكرى قبل إطلاقه. يأخذ هذا النموذج نحو أربع دقائق، والاسم فيه اختياري.',
    )
    .setProgressBar(true)
    .setAllowResponseEdits(true)
    .setConfirmationMessage('وصلت إجاباتك. جزاك الله خيرًا على وقتك.');

  form.addTextItem().setTitle('اسمك (اختياري)');
  form
    .addCheckboxItem()
    .setTitle('على أي جهاز جرّبت ذكرى؟')
    .setChoiceValues(['آيفون', 'أندرويد', 'متصفح الجوال', 'متصفح الحاسوب'])
    .setRequired(true);
  form
    .addMultipleChoiceItem()
    .setTitle('كم مرة فتحت ذكرى في الأسبوع الأخير؟')
    .setChoiceValues(['كل يوم تقريبًا', 'بضع مرات', 'مرة أو مرتين', 'لم أفتحه'])
    .setRequired(true);

  form.addPageBreakItem().setTitle('قيّم تجربتك');
  form
    .addGridItem()
    .setTitle('كيف وجدت كل جانب من هذه الجوانب؟')
    .setHelpText('اختر «' + NOT_TRIED + '» لما لم تستعمله.')
    .setRows(ASPECTS)
    .setColumns(SCALE.concat(NOT_TRIED))
    .setRequired(true);

  form.addPageBreakItem().setTitle('بشكل عام');
  form.addMultipleChoiceItem().setTitle('تقييمك العام لذكرى').setChoiceValues(SCALE).setRequired(true);
  form
    .addMultipleChoiceItem()
    .setTitle('لو لم يعد ذكرى متاحًا غدًا، كيف ستشعر؟')
    .setChoiceValues(['سأفتقده كثيرًا', 'سأفتقده قليلًا', 'لن أفتقده'])
    .setRequired(true);
  form
    .addMultipleChoiceItem()
    .setTitle('هل تنصح به أحدًا تعرفه؟')
    .setChoiceValues(['نعم', 'ربما', 'لا'])
    .setRequired(true);

  form.addPageBreakItem().setTitle('بكلماتك').setHelpText('كل الأسئلة هنا اختيارية.');
  OPEN_QUESTIONS.forEach(([title, help]) => form.addParagraphTextItem().setTitle(title).setHelpText(help));

  const sheet = SpreadsheetApp.create('إجابات تقييم ذكرى — الإطلاق التجريبي');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, sheet.getId());

  Logger.log('رابط النموذج للمختبِرين: ' + form.getPublishedUrl());
  Logger.log('رابط تعديل النموذج: ' + form.getEditUrl());
  Logger.log('جدول الإجابات: ' + sheet.getUrl());
}
