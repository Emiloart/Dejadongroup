import type { MarketplaceProduct } from "@/lib/marketplace-data";
import { minimumCheckoutKobo } from "@/lib/savings-types";

export const startMonths = ["January", "February", "March", "April", "May", "June", "July"] as const;
export const packageDeadline = "2027-11-30";
export const foodDashboard = "/dashboard/client/food-package-savings";
export const foodCatalogue = "/marketplace?category=food-packages#products";

export type PackageFrequency = "daily" | "monthly";
type Rate = readonly [daily: number, monthly: number];
export type FoodPackage = {
  slug: string;
  name: string;
  summary: string;
  contents: string[];
  rates: readonly [Rate, Rate, Rate, Rate, Rate, Rate, Rate];
};

// 2027 food package brochure, pages 3–16. Each row gives the daily and
// monthly rates in whole naira for January through July starts, in order.
const foodPackages: FoodPackage[] = [
  {
    slug: "odogwu-achalugo-2027", name: "Odogwu & Achalugo",
    summary: "50 kg of rice, dried fish, a live chicken, two kinds of oil and pantry staples.",
    contents: [
      "1 bag of rice (50 kg)", "10 L vegetable oil", "1 carton of tinned tomatoes",
      "1 carton of spaghetti", "1 carton of noodles", "900 g Milo", "800 g Peak milk",
      "1 carton of dried fish", "10 L palm oil", "2 painters of crayfish", "1 live chicken"
    ],
    rates: [[1500, 44600], [1650, 49050], [1800, 54500], [2050, 61300], [2300, 70100], [2700, 81750], [3250, 98100]]
  },
  {
    slug: "odogwu-2027", name: "Odogwu",
    summary: "50 kg of rice, dried fish, a live chicken, crayfish, noodles and more.",
    contents: [
      "1 bag of rice (50 kg)", "10 L vegetable oil", "1 carton of noodles", "1 carton of spaghetti",
      "900 g Milo", "800 g Peak milk", "1 carton of dried fish", "10 L palm oil",
      "1 painter of crayfish", "1 live chicken", "4 packets of Maggi"
    ],
    rates: [[1200, 35250], [1300, 38750], [1450, 43050], [1600, 48450], [1850, 55350], [2150, 64550], [2550, 77450]]
  },
  {
    slug: "ogalanya-2027", name: "Ogalanya",
    summary: "50 kg of rice, a live chicken, crayfish, two kinds of oil and breakfast staples.",
    contents: [
      "1 bag of rice (50 kg)", "5 L vegetable oil", "1 carton of noodles", "½ carton of spaghetti",
      "½ carton of tinned tomatoes", "900 g Milo", "800 g Peak milk", "5 L palm oil",
      "1 painter of crayfish", "1 live chicken", "3 packets of Maggi"
    ],
    rates: [[1000, 28800], [1050, 31700], [1200, 35200], [1300, 39600], [1500, 45250], [1750, 52800], [2100, 63350]]
  },
  {
    slug: "dike-2027", name: "Dike",
    summary: "25 kg of rice, a live chicken, noodles, tinned tomatoes, milk and more.",
    contents: [
      "1 bag of rice (25 kg)", "3 L vegetable oil", "1 carton of noodles", "½ carton of spaghetti",
      "400 g Milo", "350 g Peak milk", "½ carton of tinned tomatoes", "1 live chicken",
      "2 packets of Maggi", "3 L palm oil"
    ],
    rates: [[750, 22350], [850, 24600], [900, 27300], [1050, 30750], [1150, 35100], [1350, 40950], [1650, 49150]]
  },
  {
    slug: "achalugo-2027", name: "Achalugo",
    summary: "50 kg of rice, vegetable oil, tinned tomatoes, crayfish and palm oil.",
    contents: [
      "1 bag of rice (50 kg)", "10 L vegetable oil", "1 carton of tinned tomatoes",
      "1 painter of crayfish", "3 L palm oil"
    ],
    rates: [[800, 22950], [850, 25250], [950, 28050], [1050, 31550], [1200, 36100], [1400, 42100], [1650, 50500]]
  },
  {
    slug: "omalicha-2027", name: "Omalicha",
    summary: "25 kg of rice, noodles, spaghetti, a live chicken, oil, Milo and milk.",
    contents: [
      "1 bag of rice (25 kg)", "3 L vegetable oil", "1 carton of noodles", "400 g Milo",
      "350 g Peak milk", "½ carton of spaghetti", "3 L palm oil", "1 live chicken"
    ],
    rates: [[650, 18850], [700, 20700], [800, 23000], [850, 25900], [1000, 29600], [1150, 34500], [1400, 41400]]
  },
  {
    slug: "cow-for-5-2027", name: "Cow for 5",
    summary: "Save for one share of a cow split among five people.",
    contents: ["One share of a cow for 5 people"],
    rates: [[1100, 32400], [1200, 35600], [1300, 39600], [1500, 44500], [1700, 50900], [1950, 59350], [2350, 71200]]
  },
  {
    slug: "cow-for-10-2027", name: "Cow for 10",
    summary: "Save for one share of a cow split among ten people.",
    contents: ["One share of a cow for 10 people"],
    rates: [[550, 16200], [600, 17800], [650, 19800], [750, 22250], [800, 25450], [1000, 29700], [1200, 35600]]
  },
  {
    slug: "cow-for-20-2027", name: "Cow for 20",
    summary: "Save for one share of a cow split among twenty people.",
    contents: ["One share of a cow for 20 people"],
    rates: [[270, 8100], [300, 8900], [350, 9900], [400, 11150], [450, 12750], [500, 14850], [600, 17800]]
  }
];

export const brochureProducts: MarketplaceProduct[] = foodPackages.map(({ slug, name, summary }) => ({
  slug, name, summary, category: "food-packages",
  image: `/images/marketplace/${slug.startsWith("cow-for-") ? "cow-2027" : slug}.webp`,
  imageAlt: `${name} food package`
}));

export function brochurePackage(product: MarketplaceProduct) {
  if (product.category !== "food-packages") return;
  return foodPackages.find((item) => item.slug === product.slug);
}

// Count the current Lagos calendar day/month and the closing one inclusively.
export function periodsLeft(from: string, end: string, frequency: PackageFrequency) {
  if (from > end) return 0;
  if (frequency === "daily") return 1 + (Date.parse(end) - Date.parse(from)) / 86_400_000;
  const monthIndex = (iso: string) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7));
  return 1 + monthIndex(end) - monthIndex(from);
}

export function packageSchedule(item: FoodPackage, month: string, frequency: PackageFrequency) {
  const index = startMonths.findIndex((name) => name === month);
  if (index < 0) throw new Error("Invalid package start month");
  const startDate = `2027-0${index + 1}-01`;
  const installments = periodsLeft(startDate, packageDeadline, frequency);
  const contributionKobo = item.rates[index][frequency === "daily" ? 0 : 1] * 100;
  return { startDate, endDate: packageDeadline, installments, contributionKobo, targetKobo: contributionKobo * installments };
}

// Divide in kobo, absorbing rounding in later payments. Avoid leaving a
// sub-minimum final checkout when a cash receipt or reversal changes the balance.
export function packageInstallment(remainingKobo: number, periods: number) {
  if (!periods || !remainingKobo) return 0;
  const amount = Math.max(minimumCheckoutKobo, Math.ceil(remainingKobo / periods));
  return remainingKobo - amount < minimumCheckoutKobo ? remainingKobo : amount;
}

export function packageRates(item: FoodPackage, month: string, today: string) {
  function rate(frequency: PackageFrequency) {
    const { startDate, endDate, targetKobo } = packageSchedule(item, month, frequency);
    return packageInstallment(targetKobo, periodsLeft(today < startDate ? startDate : today, endDate, frequency));
  }
  return { daily: rate("daily"), monthly: rate("monthly") };
}

export function packageReviewHref(slug: string, month: string, frequency: PackageFrequency) {
  return `${foodDashboard}/add?${new URLSearchParams({ slug, month, frequency })}`;
}

const lagosCalendar = new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Lagos" });
export const lagosDate = (date = new Date()) => lagosCalendar.format(date);
export const packageMoney = (kobo: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: kobo % 100 ? 2 : 0 }).format(kobo / 100);
