/**
 * Deterministic image resolver covering all 46 base dishes (230 variants / 3,000 items)
 * in the official Twiggy Genie v1 dataset without mutating official dataset files or schema.
 */
const DISH_PHOTO_RULES: Array<{ keywords: string[]; src: string }> = [
  // South Indian
  { keywords: ["idli", "upma", "lemon rice"], src: "/images/dishes/idli-sambar.jpg" },
  { keywords: ["vada", "dosa"], src: "/images/dishes/medu-vada.jpg" },

  // Street Food & Chaat
  {
    keywords: [
      "bhel",
      "pani puri",
      "pav bhaji",
      "dabeli",
      "vada pav",
      "chole",
      "paratha",
      "kathi roll",
      "chaat",
    ],
    src: "/images/dishes/chaat.jpg",
  },

  // Indo-Chinese
  {
    keywords: [
      "noodles",
      "manchurian",
      "chilli paneer",
      "kung pao",
      "fried rice",
      "schezwan",
    ],
    src: "/images/dishes/chinese.jpg",
  },

  // Healthy & Salads
  {
    keywords: ["quinoa", "salad", "grilled chicken bowl", "millet khichdi"],
    src: "/images/dishes/healthy.jpg",
  },

  // Desserts & Sweets
  {
    keywords: ["gulab jamun", "brownie", "rasmalai", "custard", "chikki"],
    src: "/images/dishes/desserts.jpg",
  },

  // Biryani & Rice
  {
    keywords: ["biryani", "jeera rice"],
    src: "/images/hero-biryani.jpg",
  },

  // North Indian / Curries / Coastal Seafood / Thali
  {
    keywords: [
      "butter chicken",
      "chettinad",
      "dal makhani",
      "kadai paneer",
      "paneer butter",
      "rogan josh",
      "crab",
      "fish",
      "prawn",
      "thali",
    ],
    src: "/images/food-north-indian.jpg",
  },
];

export function dishPhoto(dishName: string, fallbackCuisine?: string): string {
  const lower = (dishName || "").toLowerCase();
  for (const rule of DISH_PHOTO_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return rule.src;
    }
  }
  const c = (fallbackCuisine || "").toLowerCase();
  if (c.includes("south")) return "/images/dishes/idli-sambar.jpg";
  if (c.includes("street")) return "/images/dishes/chaat.jpg";
  if (c.includes("chinese")) return "/images/dishes/chinese.jpg";
  if (c.includes("healthy")) return "/images/dishes/healthy.jpg";
  if (c.includes("dessert")) return "/images/dishes/desserts.jpg";
  if (c.includes("biryani")) return "/images/hero-biryani.jpg";
  return "/images/food-north-indian.jpg";
}
