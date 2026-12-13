import type { DiningTable, MenuCategory, MenuItem, RestaurantSettings } from '../types/restaurant';

export const HERO_PLATE_IMAGE = '/images/farzi/farzi_1.webp';
export const HERO_AMBIENCE_IMAGE = '/src/assets/images/hero_farzi_ambience_1797151682868.webp';
export const COCKTAIL_BAR_IMAGE = '/src/assets/images/ambience_cocktail_bar_1797151683708.webp';
export const LIVE_DINING_IMAGE = '/src/assets/images/ambience_live_dining_1797151683732.webp';
export const CHAAT_THEATRE_IMAGE = '/src/assets/images/dish_chaat_theatre_1797151684135.webp';
export const TRUFFLE_KULCHA_IMAGE = '/src/assets/images/dish_truffle_kulcha_1797151682577.webp';

export const DISH_PHOTO_MAP: Array<{ pattern: RegExp; src: string }> = [
  { pattern: /Truffle Kulcha/i, src: TRUFFLE_KULCHA_IMAGE },
  { pattern: /Chaat|Puchka|Espuma/i, src: CHAAT_THEATRE_IMAGE },
  { pattern: /Biryani/i, src: '/images/farzi/farzi_2.webp' },
  { pattern: /Fried Chicken|FFC/i, src: '/images/farzi/farzi_3.webp' },
  { pattern: /Bao/i, src: '/images/farzi/farzi_4.webp' },
  { pattern: /Arancini/i, src: '/images/farzi/farzi_5.webp' },
  { pattern: /Ras Malai/i, src: '/images/farzi/farzi_6.webp' },
  { pattern: /Margherita|Four Cheese|Kulcha|Pizza/i, src: '/images/farzi/farzi_7.webp' },
  { pattern: /Burger|Slider|Vada Pav/i, src: '/images/farzi/farzi_8.webp' },
  { pattern: /Cocktail|Bar/i, src: COCKTAIL_BAR_IMAGE },
  { pattern: /Interiors|Dining Room/i, src: HERO_AMBIENCE_IMAGE },
  { pattern: /Live music|Evening/i, src: LIVE_DINING_IMAGE },
];

export function resolveDishPhoto(name: string, category?: string): string {
  const direct = DISH_PHOTO_MAP.find((entry) => entry.pattern.test(name));
  if (direct) return direct.src;
  if (category === 'fire-pizzas') return '/images/farzi/farzi_7.webp';
  if (category === 'burgers') return '/images/farzi/farzi_8.webp';
  if (category === 'desserts') return '/images/farzi/farzi_6.webp';
  if (category === 'small-plates-veg') return CHAAT_THEATRE_IMAGE;
  if (category === 'small-plates-non-veg') return '/images/farzi/farzi_3.webp';
  if (category === 'non-veg-mains') return '/images/farzi/farzi_2.webp';
  return HERO_PLATE_IMAGE;
}

export const RESTAURANT_LOCATION = {
  brand: 'FARZI CAFÉ',
  branch: 'Connaught Place · New Delhi',
  addressLines: [
    'E-38/39, Inner Circle',
    'Connaught Place',
    'New Delhi, Delhi 110001',
  ],
  phone: '+91 11 4355 0240',
  email: 'reservations@farzicafe-cp.example',
  mapsQuery: 'Farzi%20Cafe%2C%20E-38%2F39%2C%20Inner%20Circle%2C%20Connaught%20Place%2C%20New%20Delhi%20110001',
};

export const MENU_CATEGORIES: MenuCategory[] = [
  { id: 'soups', label: 'Soups', suppliedAs: 'SOUPS' },
  { id: 'small-plates-veg', label: 'Small Plates · Vegetarian', suppliedAs: 'VEGETARIAN TAPAS' },
  { id: 'small-plates-non-veg', label: 'Small Plates · Non-Vegetarian', suppliedAs: 'NON-VEGETARIAN TAPAS' },
  { id: 'fire-pizzas', label: 'Fire Pizzas', suppliedAs: 'FIRE PIZZAS' },
  { id: 'burgers', label: 'Burgers', suppliedAs: 'BURGERS' },
  { id: 'veg-mains', label: 'Vegetarian Mains', suppliedAs: 'VEGETARIAN MAINS' },
  { id: 'non-veg-mains', label: 'Non-Vegetarian Mains', suppliedAs: 'NON-VEGETARIAN MAINS' },
  { id: 'family-sharing', label: 'Family Sharing', suppliedAs: 'FAMILY SHARING' },
  { id: 'sides', label: 'Sides', suppliedAs: 'SIDES' },
  { id: 'desserts', label: 'Desserts · Meetha', suppliedAs: 'DESSERTS / MEETHA' },
];

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const buildItems = (
  category: string,
  defaultDietary: 'veg' | 'non-veg' | 'unspecified',
  rows: Array<
    [
      string,
      number | [number, number],
      ('veg' | 'non-veg' | 'unspecified')?,
      Partial<MenuItem>?,
    ]
  >,
): MenuItem[] =>
  rows.map(([name, price, dietary, extra]) => ({
    id: `${category}-${slug(name)}`,
    name,
    price,
    currency: 'INR',
    category,
    dietary: dietary ?? defaultDietary,
    priceSource: extra?.priceSource ?? 'supplied',
    ...extra,
  }));

export const MENU_ITEMS: MenuItem[] = [
  ...buildItems('soups', 'unspecified', [
    ['Smoked Dal Shorba Ghee Foam', 400, 'veg', { description: 'Slow-simmered yellow lentil broth finished table-side with clarified butter foam and roasted cumin.' }],
    ['Pepper & Curry Leaf Chicken Broth', 435, 'non-veg', { description: 'Aromatic South Indian spiced consommé infused with crushed Tellicherry black pepper and crispy curry leaves.' }],
    ['Sweet Corn Soup', 345, 'veg', { description: 'Velvety charred sweet corn velouté with toasted garlic oil and micro-herbs.' }],
  ]),
  ...buildItems('small-plates-veg', 'veg', [
    ['Dal Chawal Arancini', 425, 'veg', { featured: true, popular: true, description: 'Crisp golden risotto spheres of comforting dal-chawal, stuffed with aged cheddar and served over tangy achaar mayo and papad crumble.' }],
    ['Vada Pav #Farzified', 425, 'veg', { description: 'Deconstructed Mumbai street classic in a brioche bun with spiced batata sphere and garlic thecha dust.' }],
    ['Crispy American Corn', 295, 'veg', { description: 'Wok-tossed sweet corn kernels with roasted bell peppers, curry leaves, and smoked chaat spice.' }],
    ['Dahi Puchka Chaat', 295, 'veg', { description: 'Crisp semolina shells filled with chilled saffron yogurt espuma, mint chutney, and ruby pomegranate.' }],
    ['Smoked Masala Peanuts', 295, 'veg', { description: 'Roasted heirloom peanuts tossed with charred shallots, coriander, lime zest, and house masala.' }],
    ['Oops I Dropped My Chaat', 395, 'veg', { description: 'Table-side theatrical chaat plated directly onto a slate canvas with lotus crisps, tamarind pearls, and saffron foam.' }],
    ['Tofu Akuri Pot Stickers', 475, 'veg', { description: 'Pan-seared dumplings filled with Parsi-spiced scrambled tofu, fresh green chilli, and caramelised onions.' }],
    ['Chilli Mushroom Tacos', 465, 'veg', { description: 'Charred wild mushrooms glazed in Indo-Chinese chilli reduction inside soft roomali shells.' }],
    ['Tandoori Soya Chops', 445, 'veg', { description: 'Charcoal-grilled soya medallions marinated in hung curd, Kashmiri chilli, and toasted fenugreek.' }],
    ['Tomato Mozzarella Samosa', 425, 'veg', { description: 'Crisp pastry parcels filled with roasted San Marzano tomato concassé, fresh mozzarella, and basil chutney.' }],
    ['Gupta Ji Slider', 365, 'veg', { description: 'Spiced Delhi-style potato patty nestled in a butter-toasted mini brioche with mint aioli.' }],
    ['Chilli Cheese Toast', 445, 'veg', { description: 'Artisanal sourdough baked with three-cheese fondue, pickled green chillies, and truffle oil drizzle.' }],
    ['Dakhni Paneer Tikka', 485, 'veg', { description: 'Velvety cottage cheese marinated in roasted coconut, curry leaf, and red chilli paste, charred in the clay tandoor.' }],
    ['Tandoori Malai Broccoli', 465, 'veg', { description: 'Creamy cardamom-marinated broccoli florets roasted over glowing charcoal until delicately blistered.' }],
    ['Margherita Kulcha', 485, 'veg', { description: 'Hand-stretched tandoor kulcha topped with slow-simmered tomato sauce, fior di latte, and fresh basil.' }],
    ['Cottage Cheese Quesadillas', 445, 'veg', { description: 'Crisp folded tortillas packed with smoky paneer bhurji, roasted peppers, and aged cheddar.' }],
    ['Cheese & Truffle Kulcha', 495, 'veg', { featured: true, popular: true, description: 'Blistered tandoor-baked flatbread folded with three artisanal cheeses, scented with white truffle oil and shaved black truffle.' }],
  ]),
  ...buildItems('small-plates-non-veg', 'non-veg', [
    ['Eggs Kejriwal', 395, 'non-veg', { description: 'Sourdough toast layered with spiced cheese, sunny-side farm egg, and green chilli relish.' }],
    ['Haleem', 575, 'non-veg', { description: 'Twelve-hour slow-pounded mutton and broken wheat delicacy topped with caramelised onions and saffron ghee.' }],
    ['Guntur Chilly Chicken', 575, 'non-veg', { description: 'Crisp chicken morsels tossed in fiery Andhra Guntur chilli glaze and tempered curry leaves.' }],
    ['Bhatti Ka Murgh', 575, 'non-veg', { description: 'Charcoal-roasted chicken marinated in roasted garlic, black cardamom, and smoked yoghurt.' }],
    ['Lahori Butter Choosa', [425, 725], 'non-veg', { description: 'Charred spring chicken glazed in velvety butter-pepper emulsion, served in half or full portions.' }],
    ['FFC – Farzi Fried Chicken', 575, 'non-veg', { featured: true, popular: true, description: 'Spiced buttermilk-brined crispy chicken coated in signature Farzi spice crust with pickled radish and smoked chilli emulsion.' }],
    ['Chicken Tikka', 575, 'non-veg', { description: 'Succulent tandoor-charred chicken thighs marinated in Kashmiri red chilli and roasted cumin.' }],
    ['Goli Kebab', 655, 'non-veg', { description: 'Melt-in-the-mouth spiced lamb medallions pan-seared in clarified butter with mint chutney.' }],
    ['Tempura Fried Prawns', 695, 'non-veg', { description: 'Crisp tiger prawns in aerated tempura batter with smoked garlic aioli and spiced lime salt.' }],
    ['Fire Fish Bhetki', 695, 'non-veg', { description: 'Kolkata Bhetki fillet seared with charred mustard-chilli crust and kaffir lime butter.' }],
    ['Naga Chilli Pork Ribs', 795, 'non-veg', { description: 'Slow-braised pork ribs glazed in smoky Naga ghost-pepper caramel and toasted sesame.' }],
    ['Ambarsari Chicken Slider', 445, 'non-veg', { description: 'Crisp ajwain-spiced chicken fillet inside soft buttered brioche with pickled slaw.' }],
    ['Butter Chicken Bao', 445, 'non-veg', { featured: true, popular: true, description: 'Pillow-soft steamed bao filled with classic Old Delhi makhani chicken, crispy shallots, and coriander.' }],
    ['Galouti Slider', 565, 'non-veg', { description: 'Lucknowi saffron-smoked lamb galouti served on saffron ulta-tawa brioche.' }],
    ['Kerala Chicken Quesadillas', 475, 'non-veg', { description: 'Pepper-roasted Malabar chicken folded with melted cheese inside crisp roomali flatbread.' }],
    ['Keema Kulcha', 595, 'non-veg', { description: 'Flaky tandoor kulcha stuffed with slow-cooked spiced lamb mince and fresh ginger juliennes.' }],
  ]),
  ...buildItems('fire-pizzas', 'unspecified', [
    ['Cottage Cheese & Onion', 395, 'veg'],
    ['Chicken Tikka & Jalapeno', 425, 'non-veg'],
    ['Classic Margherita', 395, 'veg'],
    ['Four Cheese & Garlic', 455, 'veg'],
    ['Pepperoni', 525, 'non-veg'],
  ]),
  ...buildItems('burgers', 'unspecified', [
    ['Vegan Gratitude Burger', 375, 'veg'],
    ['Fried Chicken Burger', 375, 'non-veg'],
    ['Desi Chicken Burger', 395, 'non-veg'],
    ['Exotic Vegetable Burger', 425, 'veg'],
    ['Grilled Chicken Burger', 495, 'non-veg'],
    ['Smashed Buff Burger', 525, 'non-veg'],
    ['Exotic Mushroom Burger', 545, 'veg'],
    ['Giant Cheese Burger', 625, 'non-veg'],
    ['Grand Royale Burger', 995, 'non-veg'],
  ]),
  ...buildItems('veg-mains', 'veg', [
    ['Herb Crusted Paneer Tikka', 595, 'veg', { description: 'Charcoal-grilled cottage cheese crusted with garden herbs in velvet makhani gravy.' }],
    ['Desi Chowmein', 425, 'veg'],
    ['Double Dairy Dal Makhani', 565, 'veg', { popular: true, description: 'Twenty-four-hour slow-cooked black lentils finished with cultured white butter and smoked cream.' }],
    ['Wok Tossed Assorted Veggies', 575, 'veg'],
    ['Farzified Malai Kofta', 625, 'veg', { description: 'Ricotta and fig dumplings poached in saffron-cashew velouté.' }],
    ['Mathania Arrabiata', 565, 'veg'],
    ['Kolhapuri Bhaji Pulao', 495, 'veg'],
    ['Shroom Risotto', 575, 'veg'],
    ['Pao Bhaji Ratatouille', 565, 'veg'],
  ]),
  ...buildItems('non-veg-mains', 'non-veg', [
    ['Mutton Irachi Pepper Fry', 765, 'non-veg'],
    ['C.T.M. Chicken Tikka Masala', 695, 'non-veg', { description: 'Charred chicken morsels simmered in smoked tomato-fenugreek cream sauce.' }],
    ['Chingri Malai Curry', 695, 'non-veg', { description: 'Bengali-style jumbo prawns gently simmered in tender coconut milk and mustard oil.' }],
    ['Illusion Chicken Tikka Biryani', 625, 'non-veg', { featured: true, popular: true, description: 'Fragrant saffron-aged basmati sealed under flaky pastry, accompanied by burhani raita and smoked mirchi salan.' }],
    ['Kerala Mutton Biryani', 775, 'non-veg'],
  ]),
  ...buildItems('family-sharing', 'unspecified', [
    ['Sikandari Raan', 2755, 'non-veg', { description: 'Whole braised leg of lamb marinated for 48 hours in dark rum, malt vinegar, and royal spices; carved table-side.' }],
  ]),
  ...buildItems('sides', 'unspecified', [
    ['Selection of Indian Breads', 135, 'veg'],
    ['Steam Rice', 145, 'veg'],
    ['Sauteed Seasonal Vegetables', 325, 'veg'],
  ]),
  ...buildItems('desserts', 'unspecified', [
    ['Ras Malai Tres Leches', 495, 'veg', { featured: true, popular: true, description: 'Saffron-cardamom sponge soaked in three milks, crowned with whipped rabri cream, rose petals, and pistachio brittle.' }],
    ['Sabudana Kheer', 495, 'veg'],
    ['Rabri Toast', 495, 'veg'],
    ['Burnt Basque Cheesecake', 495, 'veg'],
  ]),
];

export const SEASONAL_ITEMS: MenuItem[] = [
  { id: 'seasonal-ram-laddu', name: 'Ram Laddu, Coriander Espuma', price: 395, currency: 'INR', category: 'seasonal', dietary: 'veg', description: 'Crisp lentil fritters paired with aerated coriander foam and pickled radish.' },
  { id: 'seasonal-kathal-quesadilla', name: 'Kathal Hara Masala, Malabar Quesadilla', price: 425, currency: 'INR', category: 'seasonal', dietary: 'veg', description: 'Young jackfruit braised in fresh green spice inside flaky Malabar parotta.' },
  { id: 'seasonal-palak-patta', name: 'Palak Patta & Muhammara', price: 445, currency: 'INR', category: 'seasonal', dietary: 'veg', description: 'Crisp batter-fried baby spinach over smoked walnut and red pepper muhammara.' },
  { id: 'seasonal-patrani-macchi', name: 'Patrani Macchi, Green Mole', price: 595, currency: 'INR', category: 'seasonal', dietary: 'non-veg', description: 'Banana-leaf steamed fish dressed in Parsi green herb chutney and toasted pepitas.' },
  { id: 'seasonal-chicken-sukka-bao', name: 'Chicken Sukka Bao', price: 575, currency: 'INR', category: 'seasonal', dietary: 'non-veg', description: 'Mangalorean roasted-coconut chicken tucked into warm steamed bao.' },
];

export const SIGNATURE_DISHES = MENU_ITEMS.filter((item) => item.featured);

export const EXPERIENCES_DATA = [
  {
    number: '01',
    title: 'Experimental Presentation',
    description: 'Familiar classics plated with quiet theatre: nitrogen foams, smoke domes, and textural contrast where the surprise always serves the flavour.',
  },
  {
    number: '02',
    title: 'Contemporary Indian Craft',
    description: 'Regional memories from Old Delhi, Lucknow, Malabar, and Bombay reworked through modern culinary technique and seasonal Indian produce.',
  },
  {
    number: '03',
    title: 'The Dining Room & Bar',
    description: 'Burgundy velvet banquettes, brushed champagne brass, and a botanical apothecary cocktail bar crafted for unhurried evenings.',
  },
  {
    number: '04',
    title: 'Acoustic Evenings & Private Tables',
    description: 'Live acoustic sessions, tasting menus, and curated celebratory tables in the heart of Connaught Place.',
  },
];

export interface GalleryEntry {
  title: string;
  span: string;
  src: string;
  category: string;
  art?: 'plate' | 'ivory-orbit' | 'stone-orbit';
}

export const EVENT_CELEBRATION_IMAGE = '/src/assets/images/event_celebration_toast_1797153491337.webp';
export const EVENT_TERRACE_IMAGE = '/src/assets/images/event_terrace_soiree_1797153492046.webp';
export const EVENT_ACOUSTIC_IMAGE = '/src/assets/images/event_acoustic_session_1797153491778.webp';

export const CAFE_LOUNGE_IMAGE = '/src/assets/images/cafe_interior_lounge.webp';
export const CAFE_FESTIVE_IMAGE = '/src/assets/images/cafe_interior_festive.webp';
export const CAFE_WINDOW_IMAGE = '/src/assets/images/cafe_window_lounge.webp';
export const CAFE_BAR_IMAGE = '/src/assets/images/cafe_bar_lights.webp';

export const GALLERY_ITEMS: GalleryEntry[] = [
  {
    title: 'Champagne & Celebration Evenings',
    span: 'row-span-2',
    src: EVENT_CELEBRATION_IMAGE,
    category: 'Private Events',
  },
  {
    title: 'Apothecary Mixology Nights',
    span: '',
    src: COCKTAIL_BAR_IMAGE,
    category: 'Cocktail Soirée',
  },
  {
    title: 'Courtyard Terrace Gatherings',
    span: '',
    src: EVENT_TERRACE_IMAGE,
    category: 'Terrace Night',
  },
  {
    title: 'The Bar · Inner Circle',
    span: 'col-span-2',
    src: CAFE_BAR_IMAGE,
    category: 'Architectural Craft',
  },
  {
    title: 'Candlelit Salon Dinners',
    span: '',
    src: LIVE_DINING_IMAGE,
    category: 'Evening Hospitality',
  },
  {
    title: 'Wicker Lamps & Leather Banquettes',
    span: '',
    src: CAFE_LOUNGE_IMAGE,
    category: 'Hosted Evenings',
  },
  {
    title: 'Live Acoustic Sessions',
    span: 'row-span-2',
    src: EVENT_ACOUSTIC_IMAGE,
    category: 'Live Performances',
  },
  {
    title: 'Festive Evenings on the Floor',
    span: '',
    src: CAFE_FESTIVE_IMAGE,
    category: 'Seasonal Spirit',
  },
  {
    title: 'The Window Lounge',
    span: '',
    src: CAFE_WINDOW_IMAGE,
    category: 'Evening Hospitality',
  },
];

export const GUEST_REVIEWS = [
  {
    quote: 'The Dal Chawal Arancini and Cheese & Truffle Kulcha strike that rare balance between childhood nostalgia and genuine culinary invention.',
    author: 'Aarav Malhotra',
    role: 'Culinary Critic · Delhi Food & Wine Chronicle',
    course: 'Tasting Dinner · Table for 4',
  },
  {
    quote: 'From the smoked saffron cocktails at the brass bar to the Ras Malai Tres Leches, the pacing and atmosphere felt effortlessly five-star.',
    author: 'Meera Kapoor',
    role: 'Architectural Director · Studio Vana, New Delhi',
    course: 'Anniversary Evening · Courtyard Terrace',
  },
  {
    quote: 'Seamless online table booking and attentive table service—our private alcove dinner for eight ran like clockwork from first chaat to digestif.',
    author: 'Rohan Singhania',
    role: 'Managing Partner · Meridian Capital India',
    course: 'Executive Hosting · Private Alcove',
  },
];

export const DEFAULT_RESTAURANT_SETTINGS: RestaurantSettings = {
  restaurantName: 'Farzi Café · Connaught Place',
  timezone: 'Asia/Kolkata',
  phone: '+91 11 4355 0240',
  email: 'reservations@farzicafe-cp.example',
  lunchStart: '12:00',
  lunchEnd: '15:30',
  dinnerStart: '18:30',
  dinnerEnd: '23:00',
  slotIntervalMinutes: 30,
  bookingDurationMinutes: 90,
  bufferMinutes: 15,
  maxGuestsPerBooking: 12,
  advanceBookingDays: 30,
  autoConfirm: false,
  closedDates: [],
  blockedSlots: [],
  specialOpeningDays: [],
  seatingAreas: [
    {
      id: 'indoor',
      label: 'Indoor Dining Room',
      description: 'Velvet banquettes, warm brass pendants, and open kitchen theatre.',
      enabled: true,
    },
    {
      id: 'outdoor',
      label: 'Courtyard Terrace',
      description: 'Open-air Connaught Place veranda seating beneath warm lanterns.',
      enabled: true,
    },
    {
      id: 'private',
      label: "Private Chef's Alcove",
      description: 'Secluded curated table suited to celebrations and executive hosting.',
      enabled: true,
    },
  ],
};

export const DEFAULT_TABLES: DiningTable[] = [
  { id: 'T01', name: 'Table 01', capacity: 2, minGuests: 1, seatingArea: 'indoor', isActive: true, notes: 'Window banquette' },
  { id: 'T02', name: 'Table 02', capacity: 2, minGuests: 1, seatingArea: 'indoor', isActive: true, notes: 'Intimate corner' },
  { id: 'T03', name: 'Table 03', capacity: 4, minGuests: 2, seatingArea: 'indoor', isActive: true, notes: 'Main salon' },
  { id: 'T04', name: 'Table 04', capacity: 4, minGuests: 2, seatingArea: 'indoor', isActive: true, notes: 'Main salon' },
  { id: 'T05', name: 'Table 05', capacity: 6, minGuests: 3, seatingArea: 'indoor', isActive: true, notes: 'Chef pass view' },
  { id: 'T06', name: 'Table 06', capacity: 8, minGuests: 4, seatingArea: 'indoor', isActive: true, notes: 'Grand salon booth' },
  { id: 'T07', name: 'Terrace 01', capacity: 2, minGuests: 1, seatingArea: 'outdoor', isActive: true, notes: 'Veranda rail' },
  { id: 'T08', name: 'Terrace 02', capacity: 4, minGuests: 2, seatingArea: 'outdoor', isActive: true, notes: 'Lantern pergola' },
  { id: 'T09', name: 'Terrace 03', capacity: 4, minGuests: 2, seatingArea: 'outdoor', isActive: true, notes: 'Lantern pergola' },
  { id: 'T10', name: 'Terrace 04', capacity: 6, minGuests: 3, seatingArea: 'outdoor', isActive: true, notes: 'Corner terrace' },
  { id: 'T11', name: 'Alcove 01', capacity: 8, minGuests: 4, seatingArea: 'private', isActive: true, notes: 'Curtained private booth' },
  { id: 'T12', name: 'Alcove 02', capacity: 12, minGuests: 6, seatingArea: 'private', isActive: true, notes: 'Private dining table' },
];

export function formatINR(price: number | [number, number]): string {
  const list = Array.isArray(price) ? price : [price];
  return list.map((v) => `₹${v.toLocaleString('en-IN')}`).join(' / ');
}
