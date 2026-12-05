import type { SeedAiConversation } from "../types";

/**
 * The website assistant and WhatsApp assistant at work for Haven & Dune (16 §1): six
 * visitors, six languages, each ending in a viewing the assistant booked or a hand-over to
 * the team. `{day}` is the viewing's weekday in the conversation's language. People are
 * fictional.
 */
export const havenDuneAiConversations: SeedAiConversation[] = [
  {
    language: "en",
    channel: "web_chat",
    who: { name: "Daniel Brooks", email: "daniel.brooks@example.com", phone: "+447700900412" },
    purpose: "sale",
    source: "chat",
    daysAgo: 1,
    at: "22:40",
    lines: [
      {
        who: "visitor",
        body: "Hi, we're moving from London in March. Looking for a 2 bed to buy, close to the metro, with parking.",
      },
      {
        who: "ai",
        body: "Welcome, Daniel. I found a few two-bed homes that fit; {ref} is ready to move in, has parking and is a short walk from the metro. Would you like to see it?",
        tools: ["search_listings", "get_listing"],
      },
      { who: "visitor", body: "Yes please. Is {day} morning possible? I'm in Dubai that week." },
      {
        who: "ai",
        body: "{day} has 10:00, 10:30 and 11:00 free for {ref}. Which suits you?",
        tools: ["available_slots"],
      },
      { who: "visitor", body: "11:00. My number is +44 7700 900412." },
      {
        who: "ai",
        body: "Booked: {ref} on {day} at 11:00 with {agent}. You'll get a confirmation by email with a link to move or cancel.",
        tools: ["book_viewing"],
      },
    ],
    ending: { viewing: { inDays: 2, at: "11:00" } },
  },
  {
    language: "ar",
    channel: "whatsapp",
    who: { name: "Khalid Al Mansoori", phone: "+971500000411" },
    purpose: "rent",
    source: "whatsapp",
    daysAgo: 2,
    at: "21:15",
    lines: [
      { who: "visitor", body: "مرحبا، أبحث عن فيلا للإيجار بثلاث غرف نوم قريبة من المدارس." },
      {
        who: "ai",
        body: "أهلاً خالد. لدينا فيلا مناسبة برقم {ref}، ثلاث غرف نوم وحديقة، وقريبة من مدرستين. هل تود معاينتها؟",
        tools: ["search_listings", "nearby"],
      },
      { who: "visitor", body: "نعم، هل يمكن يوم {day} بعد الظهر؟" },
      {
        who: "ai",
        body: "يوم {day} متاح الساعة 4:00 أو 4:30 أو 5:00 مساءً. أي وقت يناسبك؟",
        tools: ["available_slots"],
      },
      { who: "visitor", body: "الساعة 5 مساءً من فضلك." },
      {
        who: "ai",
        body: "تم الحجز: معاينة {ref} يوم {day} الساعة 5:00 مساءً مع {agent}. سنرسل لك تأكيداً هنا على واتساب.",
        tools: ["book_viewing"],
      },
    ],
    ending: { viewing: { inDays: 4, at: "17:00" } },
  },
  {
    language: "ru",
    channel: "web_chat",
    who: { name: "Irina Volkova", email: "irina.volkova@example.com" },
    purpose: "sale",
    source: "social_form",
    sourceDetail: "Instagram ad",
    daysAgo: 3,
    at: "13:20",
    lines: [
      {
        who: "visitor",
        body: "Здравствуйте! Видела вашу рекламу в Instagram. Интересует квартира с видом на море для инвестиций.",
      },
      {
        who: "ai",
        body: "Здравствуйте, Ирина! Квартира {ref} с видом на море сейчас сдана, ожидаемая доходность около 6% в год. Показать похожие варианты?",
        tools: ["search_listings", "rental_return"],
      },
      {
        who: "visitor",
        body: "Мне нужна ипотека как нерезиденту. Какой банк лучше и какой первый взнос?",
      },
      {
        who: "ai",
        body: "Хороший вопрос для нашей команды. Я попросила {agent} ответить вам здесь, обычно в течение часа.",
        tools: ["request_human"],
      },
    ],
    ending: {
      handover: {
        reason: "Mortgage advice for a non-resident",
        reply:
          "Здравствуйте, Ирина! Для нерезидентов банки обычно просят 40–50% первого взноса. Пришлю вам два варианта банков и расчёт по {ref} сегодня.",
      },
    },
  },
  {
    language: "hi",
    channel: "whatsapp",
    who: { name: "Rohan Mehta", phone: "+971500000412" },
    purpose: "rent",
    source: "whatsapp",
    daysAgo: 1,
    at: "07:05",
    lines: [
      {
        who: "visitor",
        body: "नमस्ते, मुझे किराए पर 1 बेडरूम अपार्टमेंट चाहिए, बजट 90 हज़ार सालाना तक।",
      },
      {
        who: "ai",
        body: "नमस्ते रोहन! {ref} आपके बजट में है, फ़र्निश्ड है और मेट्रो के पास है। क्या आप इसे देखना चाहेंगे?",
        tools: ["search_listings", "get_listing"],
      },
      { who: "visitor", body: "हाँ, अगले हफ़्ते {day} सुबह?" },
      {
        who: "ai",
        body: "{day} को सुबह 10:00 या 10:30 खाली है। कौन सा समय ठीक रहेगा?",
        tools: ["available_slots"],
      },
      { who: "visitor", body: "10:30 ठीक है।" },
      {
        who: "ai",
        body: "बुक हो गया: {ref}, {day} सुबह 10:30, {agent} के साथ। पुष्टि यहीं WhatsApp पर भेज दी गई है।",
        tools: ["book_viewing"],
      },
    ],
    ending: { viewing: { inDays: 8, at: "10:30" } },
  },
  {
    language: "ur",
    channel: "web_chat",
    who: { name: "Ayesha Siddiqui", phone: "+971500000413", email: "ayesha.s@example.com" },
    purpose: "sale",
    source: "chat",
    daysAgo: 0,
    at: "06:40",
    lines: [
      { who: "visitor", body: "السلام علیکم، مجھے تین کمروں کا گھر خریدنا ہے، فیملی کے لیے۔" },
      {
        who: "ai",
        body: "وعلیکم السلام عائشہ! {ref} تین بیڈروم کا گھر ہے، بچوں کے پارک اور اسکول کے قریب۔ کیا آپ اسے دیکھنا چاہیں گی؟",
        tools: ["search_listings", "nearby"],
      },
      { who: "visitor", body: "جی ہاں، کل سہ پہر کو ممکن ہے؟" },
      {
        who: "ai",
        body: "کل 3:00 یا 3:30 بجے وقت خالی ہے۔ کون سا بہتر رہے گا؟",
        tools: ["available_slots"],
      },
      { who: "visitor", body: "3 بجے۔" },
      {
        who: "ai",
        body: "بُک ہو گیا: {ref}، کل 3:00 بجے، {agent} کے ساتھ۔ تصدیق آپ کی ای میل پر بھیج دی گئی ہے۔",
        tools: ["book_viewing"],
      },
    ],
    ending: { viewing: { inDays: 1, at: "15:00" } },
  },
  {
    language: "zh",
    channel: "web_chat",
    who: { name: "Li Wei", email: "li.wei@example.com" },
    purpose: "sale",
    source: "portal",
    sourceDetail: "Listings portal",
    daysAgo: 4,
    at: "10:10",
    lines: [
      { who: "visitor", body: "你好，我在网站上看到 {ref}，请问这套房子还在售吗？" },
      {
        who: "ai",
        body: "您好！{ref} 仍在售，现房，可以立即入住。需要我发给您户型图吗？",
        tools: ["get_listing"],
      },
      { who: "visitor", body: "业主能接受降价10%吗？我可以全款。" },
      {
        who: "ai",
        body: "价格问题需要由我们的顾问和业主沟通。我已请 {agent} 尽快在这里回复您。",
        tools: ["request_human"],
      },
    ],
    ending: {
      handover: {
        reason: "Price negotiation",
        reply:
          "您好，李先生！全款很有优势。我已和业主沟通，可以考虑降价5%左右。方便明天电话聊一下吗？",
      },
    },
  },
];
