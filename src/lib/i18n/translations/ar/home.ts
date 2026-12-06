import type { Translation } from "../../texts";

export const sectionsText: Translation["sectionsText"] = {
  search: {
    tabs: { buy: "شراء", rent: "إيجار", off_plan: "على الخريطة" },
    location: "منطقة أو مبنى أو مشروع",
    locationPlaceholder: "أين تودّ أن تعيش؟",
    type: "النوع",
    anyType: "أي نوع",
    budget: "الميزانية",
    anyBudget: "أي ميزانية",
    upTo: "حتى",
    beds: "الغرف",
    anyBeds: "الكل",
    studio: "استوديو",
    submit: "بحث",
  },
  listings: { viewAll: "عرض الكل" },
  areas: { forSale: "{n} للبيع", toRent: "{n} للإيجار", noHomes: "عقارات جديدة قريبًا" },
  projects: { handover: "التسليم", from: "ابتداءً من", progress: "منجز بنسبة {n}%" },
  tools: {
    label: "أدوات",
    items: {
      mortgage: {
        title: "حاسبة الرهن العقاري",
        text: "الدفعات الشهرية والدفعة الأولى وما يمكنك اقتراضه.",
      },
      rental_returns: {
        title: "عوائد الإيجار",
        text: "العائد والتدفق النقدي والأرباح لعقار استثماري.",
      },
      compare: { title: "قارن العقارات", text: "ما يصل إلى أربعة عقارات جنبًا إلى جنب." },
    },
  },
  aiTeaser: { prompts: "أمثلة على الأسئلة", previewLabel: "محادثة نموذجية", ask: "اطرح سؤالًا" },
};
