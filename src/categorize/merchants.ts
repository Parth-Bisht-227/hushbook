// Seed merchant dictionary (~330 common Indian merchants), from docs/research/bank-formats.md §5.
// Format per entry: "Display name|ALIAS|ALIAS…". Matching is on whole words of the payee name,
// or on the UPI ID's local part ("swiggy.rzp@…" → SWIGGY). This list is public knowledge, no user data.
// Later it is also served (read-only) from Firestore so it can grow without an app update.

// null category = known business, but the category depends on what was paid for → ask.
const SEED: Record<string, string[]> = {
  food: [
    'Swiggy|BUNDL TECHNOLOGIES', 'Zomato|ETERNAL', 'EatSure|REBEL FOODS', "Domino's|JUBILANT FOODWORKS|DOMINOS",
    'Pizza Hut|PIZZAHUT', "McDonald's|HARDCASTLE|MCDONALDS", 'KFC|DEVYANI', 'Burger King|RESTAURANT BRANDS ASIA',
    'Subway', 'Starbucks|TATA STARBUCKS', 'Café Coffee Day|CCD|COFFEE DAY', 'Chai Point', 'Chaayos|SUNSHINE TEAHOUSE',
    "Haldiram's|HALDIRAM|HALDIRAMS", 'Bikanervala', 'Barbeque Nation', 'Wow Momo', 'Behrouz Biryani', 'Faasos',
    'Saravana Bhavan', 'A2B|ADYAR ANANDA BHAVAN', 'Baskin Robbins', 'Naturals Ice Cream', 'Amul Parlour', 'Box8',
    'Biryani By Kilo', 'Taco Bell', 'Third Wave Coffee', 'Blue Tokai', 'Uber Eats',
  ],
  groceries: [
    'Swiggy Instamart|INSTAMART|SWIGGYINSTAMART', 'Blinkit|GROFERS', 'Zepto|KIRANAKART|ZEPTONOW',
    'BigBasket|INNOVATIVE RETAIL|SUPERMARKET GROCERY SUPPLIES|BIG BASKET', 'BB Now', 'Flipkart Minutes', 'JioMart',
    'DMart|AVENUE SUPERMARTS|D MART', 'Reliance Fresh|RELIANCE SMART', 'More Supermarket|MORE RETAIL', "Spencer's|SPENCERS",
    'Star Bazaar', "Nature's Basket|NATURES BASKET", 'Ratnadeep', 'Nilgiris', 'Pazhamudir', 'Heritage Fresh',
    'Country Delight', 'Milkbasket', 'Mother Dairy', 'Aavin', 'Nandini Milk|NANDINI DAIRY|KMF', 'Licious|DELIGHTFUL GOURMET', 'FreshToHome',
    'Otipy', 'DealShare', 'Vishal Mega Mart', 'Easyday', 'Big Bazaar|BIGBAZAAR',
  ],
  shopping: [
    'Amazon Pay|AMAZONPAY', 'Amazon|AMAZON SELLER SERVICES', 'Flipkart', 'Myntra', 'Ajio', 'Meesho|FASHNEAR',
    'Nykaa|FSN E COMMERCE', 'Tata Cliq', 'Snapdeal', 'Shopsy', 'FirstCry|BRAINBEES', 'Lenskart', 'Croma|INFINITI RETAIL',
    'Reliance Digital', 'Reliance Trends', 'Vijay Sales', 'Decathlon', 'IKEA', 'Pepperfry', 'Urban Ladder',
    'Westside|TRENT', 'Zudio', 'Pantaloons', 'Max Fashion', 'Lifestyle', 'Shoppers Stop', 'H&M|H M', 'Zara India|ZARA RETAIL',
    'Uniqlo', 'Bata', 'Titan', 'Tanishq', 'Pothys', 'Chennai Silks', 'Kalyan Jewellers', 'Mamaearth', 'boAt',
    'Apple Store', 'Samsung Store',
  ],
  transport: [
    'Uber|UBER INDIA', 'Ola|ANI TECHNOLOGIES|OLACABS', 'Rapido|ROPPEN', 'Namma Yatri', 'BluSmart',
    'Chennai Metro|CMRL', 'Delhi Metro|DMRC', 'BMRCL|NAMMA METRO', 'Mumbai Metro', 'Hyderabad Metro', 'MTC', 'BMTC',
    'BEST Bus|BEST UNDERTAKING', 'FASTag|NETC|PAYTM FASTAG', 'Park+|PARKPLUS', 'Yulu', 'Zoomcar', 'Revv',
  ],
  fuel: [
    'Indian Oil|IOCL|INDIANOIL', 'Bharat Petroleum|BPCL', 'Hindustan Petroleum|HPCL', 'Shell', 'Nayara',
    'Jio-bp|JIO BP|JIOBP', 'Ather Grid',
  ],
  travel: [
    'IRCTC', 'redBus|REDBUS', 'AbhiBus', 'MakeMyTrip', 'Goibibo', 'Cleartrip', 'Yatra', 'EaseMyTrip', 'ixigo',
    'IndiGo|INTERGLOBE', 'Air India', 'Akasa Air', 'SpiceJet', 'OYO', 'Treebo', 'FabHotels', 'Airbnb',
    'Booking.com|BOOKING COM', 'Agoda', 'TNSTC', 'KSRTC', 'SETC', 'ConfirmTkt',
  ],
  mobile: [
    'Airtel|BHARTI AIRTEL', 'Jio|RELIANCE JIO|JIO PREPAID', 'Vi Prepaid|VODAFONE IDEA|VODAFONE', 'BSNL', 'ACT Fibernet|ATRIA CONVERGENCE',
    'Hathway', 'Excitel', 'Airtel Xstream', 'JioFiber', 'Tata Play|TATA SKY', 'Dish TV', 'Sun Direct',
  ],
  utilities: [
    'TANGEDCO|TNEB|TNPDCL', 'BESCOM', 'MSEDCL|MAHAVITARAN', 'BSES|BSES RAJDHANI|BSES YAMUNA', 'Tata Power',
    'Adani Electricity', 'TSSPDCL', 'APSPDCL', 'KSEB', 'UPPCL', 'PSPCL', 'WBSEDCL', 'CESC', 'Torrent Power', 'Indane',
    'HP Gas', 'Bharat Gas', 'Mahanagar Gas|MGL', 'IGL|INDRAPRASTHA GAS', 'Adani Gas', 'CMWSSB|METRO WATER', 'BWSSB',
    'Delhi Jal Board',
  ],
  entertainment: [
    'Netflix', 'Prime Video|AMAZON PRIME', 'JioHotstar|HOTSTAR', 'SonyLIV', 'ZEE5', 'Sun NXT', 'Aha Video|AHA MEDIA',
    'YouTube Premium|GOOGLE YOUTUBE', 'Spotify', 'JioSaavn', 'Gaana', 'Apple Services|APPLE COM BILL',
    'Google Play|PLAYSTORE', 'Google One', 'BookMyShow|BIGTREE', 'PVR INOX|PVR|INOX', 'Cinepolis', 'AGS Cinemas',
    'Steam', 'PlayStation', 'Xbox', 'Audible', 'Kindle',
  ],
  software: [
    'Microsoft', 'Adobe', 'OpenAI|CHATGPT', 'Anthropic', 'GitHub', 'Notion', 'Canva', 'LinkedIn', 'Dropbox', 'Zoom',
    'Hostinger', 'GoDaddy',
  ],
  health: [
    'Apollo Pharmacy|APOLLO', 'MedPlus', 'PharmEasy|AXELIA', 'Tata 1mg|1MG', 'Netmeds', 'Wellness Forever',
    'Apollo Hospitals', 'Fortis', 'Manipal Hospitals', 'MIOT', 'Dr Lal PathLabs|LAL PATHLABS', 'Thyrocare',
    'Metropolis', 'Practo', 'Cult.fit|CUREFIT|CULTFIT', "Gold's Gym|GOLDS GYM", 'Anytime Fitness',
  ],
  education: [
    'Udemy', 'Coursera', 'Unacademy|SORTING HAT', "BYJU'S|THINK AND LEARN|BYJUS", 'PhysicsWallah', 'upGrad',
    'Scaler|INTERVIEWBIT', 'Vedantu', 'Duolingo', 'Simplilearn', 'NPTEL', 'Sapna Book House', 'Crossword',
  ],
  personal: [
    'Urban Company|URBANCLAP', 'Naturals Salon', 'Green Trends', 'Lakme Salon', 'Jawed Habib', 'UClean', 'NoBroker',
    'Dunzo', 'Blue Dart', 'DTDC', 'India Post', 'Delhivery', 'Porter Logistics|SMARTSHIFT',
  ],
  insurance: [
    'LIC|LIFE INSURANCE CORP|LIC OF INDIA', 'HDFC Life', 'ICICI Prudential Life', 'SBI Life', 'Max Life|AXIS MAX',
    'Tata AIA', 'Star Health', 'Niva Bupa', 'Care Health', 'ACKO', 'Digit|GO DIGIT', 'HDFC Ergo', 'ICICI Lombard',
    'Policybazaar',
  ],
  investments: [
    'Zerodha', 'Groww|NEXTBILLION', 'Upstox|RKSV', 'Angel One', 'Kuvera', 'INDmoney', 'Paytm Money', 'ET Money',
    'Coin by Zerodha', 'Indian Clearing Corp|ICCL|INDIAN CLEARING CORP', 'NSE Clearing|NSCCL',
    'BSE StAR MF|BSE LIMITED', 'MF Utilities', 'CAMS', 'KFintech', 'SBI Mutual Fund', 'HDFC Mutual Fund',
    'ICICI Prudential MF', 'Nippon India MF', 'Axis MF', 'Parag Parikh|PPFAS', 'Mirae Asset', 'UTI MF',
    'NPS Trust|PROTEAN|NSDL NPS', 'PPF',
  ],
  emi: [
    'Bajaj Finance|BAJAJ FIN', 'HDB Financial', 'Tata Capital', 'Home Credit', 'Muthoot Finance', 'Manappuram',
    'Shriram Finance',
  ],
  'card-bill': ['SBI Card|SBICARD', 'HDFC Credit Card', 'ICICI Credit Card', 'Axis Credit Card'],
  taxes: [
    'Income Tax|CBDT|ITDTAX', 'Passport Seva', 'Parivahan|VAHAN|SARATHI', 'e-Challan|ECHALLAN',
    'Municipal Corporation|GCC|BBMP|MCD',
  ],
  gifts: ['GiveIndia', 'Ketto', 'Milaap', 'PM CARES', 'Akshaya Patra', 'CRY Foundation|CHILD RIGHTS AND YOU'],
  // Ambiguous: a bill app / pay-later / aggregator says nothing about what was bought → ask the user.
  '': [
    'BBPS', 'CRED|DREAMPLUG', 'Paytm Bill', 'PhonePe Recharge', 'MobiKwik', 'Freecharge', 'BillDesk', 'LazyPay',
    'Simpl|GETSIMPL', 'Slice', 'KreditBee', 'MoneyView', 'Razorpay', 'PayU', 'Cashfree', 'BharatPe', 'PhonePe', 'Paytm',
  ],
}

export type Merchant = { name: string; categoryId: string | null }

/** Uppercase, punctuation → space, single spaces. */
export function normalizeName(s: string): string {
  return s.toUpperCase().replace(/&/g, ' AND ').replace(/[^A-Z0-9]+/g, ' ').trim()
}

type Entry = { alias: string; tight: string; merchant: Merchant }
const ENTRIES: Entry[] = Object.entries(SEED)
  .flatMap(([categoryId, list]) =>
    list.map((line) => {
      const [name, ...aliases] = line.split('|')
      const merchant = { name, categoryId: categoryId || null }
      return [name, ...aliases].map((a) => {
        const alias = normalizeName(a)
        return { alias, tight: alias.replace(/ /g, ''), merchant }
      })
    }),
  )
  .flat()
  .filter((e) => e.alias.length >= 2)
  // longer aliases first: "SWIGGY INSTAMART" before "SWIGGY", "AMAZON PAY" before "AMAZON"
  .sort((a, b) => b.tight.length - a.tight.length)

const VPA_SUFFIXES = ['', 'NOW', 'PAY', 'IN', 'INDIA', 'APP', 'ONLINE', 'OFFICIAL', 'PG', 'BIZ', 'STORE', 'ORDERS']

/** Find a known merchant by payee name (whole words) or by UPI ID local part. */
export function lookupMerchant(name: string | null, vpa: string | null): Merchant | null {
  if (name) {
    const spaced = ` ${normalizeName(name)} `
    const tight = spaced.replace(/ /g, '')
    for (const e of ENTRIES) {
      if (spaced.includes(` ${e.alias} `)) return e.merchant
      // "INDIANOIL", "BIGBASKET": multi-word alias written without spaces
      if (e.alias.includes(' ') && e.tight.length >= 8 && tight.includes(e.tight)) return e.merchant
    }
  }
  if (vpa) {
    const tokens = vpa.split('@')[0].toUpperCase().split(/[._\-\d]+/).filter(Boolean)
    for (const e of ENTRIES) {
      if (e.tight.length < 3) continue
      for (const t of tokens) {
        if (t.startsWith(e.tight) && VPA_SUFFIXES.includes(t.slice(e.tight.length))) return e.merchant
      }
    }
  }
  return null
}
