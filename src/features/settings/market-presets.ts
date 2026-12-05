import type { SettingsOf } from "./schema";

type WorkingHours = SettingsOf<"viewings">["workingHours"];

/**
 * One-click starting points for a market (Settings -> Market): currency, units, rent habits,
 * the permit field, phone format, map, mortgage defaults, date format, first day of the week,
 * time zone and the usual working days. They only fill in values; everything stays editable.
 * Prices already entered are not converted.
 */
export const marketPresetKeys = ["uae", "saudi", "uk", "us", "pakistan", "generic"] as const;
export type MarketPresetKey = (typeof marketPresetKeys)[number];

export type MarketPreset = {
  label: string;
  market: Partial<SettingsOf<"market">>;
  general: Pick<SettingsOf<"general">, "dateFormat" | "firstDayOfWeek" | "timeZone">;
  workingHours: WorkingHours;
};

const days = (
  open: Array<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun">,
  from: string,
  to: string,
  extra: Partial<WorkingHours> = {},
): WorkingHours => {
  const all = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
  return Object.fromEntries(
    all.map((d) => [d, extra[d] ?? (open.includes(d) ? [[from, to]] : [])]),
  ) as WorkingHours;
};

const mortgage = (m: {
  down: number;
  rate: number;
  years: number;
  ltv: number;
  maxYears: number;
  registration?: number;
  agency?: number;
  arrangement?: number;
  bands: number[];
}): SettingsOf<"market">["mortgage"] => ({
  downPaymentPct: m.down,
  interestRatePct: m.rate,
  years: m.years,
  maxLtvPct: m.ltv,
  maxYears: m.maxYears,
  registrationFeePct: m.registration ?? 0,
  agencyFeePct: m.agency ?? 0,
  arrangementFeePct: m.arrangement ?? 0,
  incomeBands: m.bands,
});

export const marketPresets: Record<MarketPresetKey, MarketPreset> = {
  uae: {
    label: "United Arab Emirates",
    market: {
      baseCurrency: { code: "AED", symbol: "AED", symbolPosition: "before", decimals: 2 },
      areaUnit: "sqft",
      distanceUnit: "km",
      permit: { enabled: true, label: "Permit no.", requiredOnPublish: true },
      rentPeriod: "year",
      rentPaymentOptions: [1, 2, 4, 6, 12],
      monthlyPaymentAvailable: false,
      ownershipTypes: ["Freehold", "Leasehold"],
      countryCode: "AE",
      countryName: "United Arab Emirates",
      phoneCountryCode: "+971",
      phoneFormat: "+971 5X XXX XXXX",
      mapCenter: { lng: 55.27, lat: 25.2 },
      mapZoom: 10,
      mortgage: mortgage({
        down: 20,
        rate: 4.5,
        years: 25,
        ltv: 80,
        maxYears: 25,
        registration: 4,
        agency: 2,
        arrangement: 1,
        bands: [2_000_000, 3_500_000, 5_000_000, 10_000_000],
      }),
    },
    general: { dateFormat: "d MMM yyyy", firstDayOfWeek: 1, timeZone: "Asia/Dubai" },
    workingHours: days(["mon", "tue", "wed", "thu", "fri", "sat"], "09:00", "19:00"),
  },
  saudi: {
    label: "Saudi Arabia",
    market: {
      baseCurrency: { code: "SAR", symbol: "SAR", symbolPosition: "before", decimals: 2 },
      areaUnit: "sqm",
      distanceUnit: "km",
      permit: { enabled: true, label: "Ad licence no.", requiredOnPublish: true },
      rentPeriod: "year",
      rentPaymentOptions: [1, 2, 4],
      monthlyPaymentAvailable: false,
      ownershipTypes: ["Freehold", "Leasehold"],
      countryCode: "SA",
      countryName: "Saudi Arabia",
      phoneCountryCode: "+966",
      phoneFormat: "+966 5X XXX XXXX",
      mapCenter: { lng: 46.67, lat: 24.71 },
      mapZoom: 10,
      mortgage: mortgage({
        down: 10,
        rate: 5.5,
        years: 25,
        ltv: 90,
        maxYears: 30,
        registration: 5,
        agency: 2.5,
        bands: [1_500_000, 3_000_000, 5_000_000, 8_000_000],
      }),
    },
    general: { dateFormat: "dd/MM/yyyy", firstDayOfWeek: 0, timeZone: "Asia/Riyadh" },
    workingHours: days(["sun", "mon", "tue", "wed", "thu"], "09:00", "18:00", {
      sat: [["10:00", "16:00"]],
    }),
  },
  uk: {
    label: "United Kingdom",
    market: {
      baseCurrency: { code: "GBP", symbol: "£", symbolPosition: "before", decimals: 2 },
      areaUnit: "sqft",
      distanceUnit: "mi",
      permit: { enabled: false, label: "Permit no.", requiredOnPublish: false },
      rentPeriod: "month",
      rentPaymentOptions: [],
      monthlyPaymentAvailable: true,
      ownershipTypes: ["Freehold", "Leasehold", "Share of freehold"],
      countryCode: "GB",
      countryName: "United Kingdom",
      phoneCountryCode: "+44",
      phoneFormat: "+44 7XXX XXXXXX",
      mapCenter: { lng: -0.12, lat: 51.5 },
      mapZoom: 10,
      mortgage: mortgage({
        down: 10,
        rate: 4.5,
        years: 25,
        ltv: 90,
        maxYears: 35,
        agency: 1.5,
        bands: [300_000, 500_000, 800_000, 1_200_000],
      }),
    },
    general: { dateFormat: "dd/MM/yyyy", firstDayOfWeek: 1, timeZone: "Europe/London" },
    workingHours: days(["mon", "tue", "wed", "thu", "fri"], "09:00", "17:30", {
      sat: [["10:00", "16:00"]],
    }),
  },
  us: {
    label: "United States",
    market: {
      baseCurrency: { code: "USD", symbol: "$", symbolPosition: "before", decimals: 2 },
      areaUnit: "sqft",
      distanceUnit: "mi",
      permit: { enabled: false, label: "MLS no.", requiredOnPublish: false },
      rentPeriod: "month",
      rentPaymentOptions: [],
      monthlyPaymentAvailable: true,
      ownershipTypes: ["Fee simple", "Condominium", "Co-op"],
      countryCode: "US",
      countryName: "United States",
      phoneCountryCode: "+1",
      phoneFormat: "+1 (XXX) XXX-XXXX",
      mapCenter: { lng: -74.0, lat: 40.71 },
      mapZoom: 10,
      mortgage: mortgage({
        down: 20,
        rate: 6.5,
        years: 30,
        ltv: 95,
        maxYears: 30,
        agency: 5,
        arrangement: 1,
        bands: [500_000, 1_000_000, 1_500_000, 2_500_000],
      }),
    },
    general: { dateFormat: "MM/dd/yyyy", firstDayOfWeek: 0, timeZone: "America/New_York" },
    workingHours: days(["mon", "tue", "wed", "thu", "fri", "sat"], "09:00", "18:00"),
  },
  pakistan: {
    label: "Pakistan",
    market: {
      baseCurrency: { code: "PKR", symbol: "Rs", symbolPosition: "before", decimals: 2 },
      areaUnit: "sqft",
      distanceUnit: "km",
      permit: { enabled: false, label: "Approval no.", requiredOnPublish: false },
      rentPeriod: "month",
      rentPaymentOptions: [],
      monthlyPaymentAvailable: true,
      ownershipTypes: ["Freehold", "Leasehold"],
      countryCode: "PK",
      countryName: "Pakistan",
      phoneCountryCode: "+92",
      phoneFormat: "+92 3XX XXXXXXX",
      mapCenter: { lng: 74.35, lat: 31.52 },
      mapZoom: 10,
      mortgage: mortgage({
        down: 30,
        rate: 18,
        years: 20,
        ltv: 70,
        maxYears: 25,
        agency: 1,
        bands: [20_000_000, 50_000_000, 100_000_000, 200_000_000],
      }),
    },
    general: { dateFormat: "dd/MM/yyyy", firstDayOfWeek: 1, timeZone: "Asia/Karachi" },
    workingHours: days(["mon", "tue", "wed", "thu", "fri", "sat"], "10:00", "19:00"),
  },
  generic: {
    label: "Generic (no market)",
    market: {},
    general: { dateFormat: "d MMM yyyy", firstDayOfWeek: 1, timeZone: "UTC" },
    workingHours: days(["mon", "tue", "wed", "thu", "fri"], "09:00", "18:00", {
      sat: [["10:00", "16:00"]],
    }),
  },
};
