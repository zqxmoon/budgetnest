// BudgetNest sample household: the Harper household (two adults, one child).
// All figures are invented demo data for November 2026 and the two months
// before it. The app stores a copy in localStorage on first run; the user
// can edit, add or delete anything, and a Reset button restores this data.

const CATEGORIES = [
  { id: 'housing', label: 'Housing', color: '#2e6b4f' },
  { id: 'groceries', label: 'Groceries', color: '#7a9e43' },
  { id: 'transport', label: 'Transport', color: '#4a7fa5' },
  { id: 'utilities', label: 'Utilities', color: '#e8a13c' },
  { id: 'dining', label: 'Dining out', color: '#c96f4a' },
  { id: 'entertainment', label: 'Entertainment', color: '#8a6fb8' },
  { id: 'health', label: 'Health', color: '#4aa3a2' },
  { id: 'kids', label: 'Kids', color: '#d97b9b' },
  { id: 'shopping', label: 'Shopping', color: '#5b7fa6' },
  { id: 'subscriptions', label: 'Subscriptions', color: '#9c8a6d' },
  { id: 'income', label: 'Income', color: '#2e6b4f' },
  { id: 'other', label: 'Other', color: '#8a8f88' },
];

function categoryOf(id) {
  return CATEGORIES.find(function (c) { return c.id === id; }) || CATEGORIES[CATEGORIES.length - 1];
}

// Monthly spending limits the household set for itself.
const DEFAULT_BUDGETS = {
  housing: 2150,
  groceries: 850,
  transport: 650,
  utilities: 400,
  dining: 350,
  entertainment: 200,
  health: 300,
  kids: 350,
  shopping: 450,
  subscriptions: 100,
};

const DEFAULT_GOALS = [
  { id: 'g-emergency', name: 'Emergency fund', target: 10000, saved: 6400, note: 'Six months of essentials, kept in a high-yield savings account.' },
  { id: 'g-holiday', name: 'Family holiday — coast trip', target: 3000, saved: 1850, note: 'A week by the sea next summer: cottage, fuel and food.' },
  { id: 'g-car', name: 'Next car down payment', target: 8000, saved: 2300, note: 'Replace the 2016 hatchback before it needs another big repair.' },
  { id: 'g-college', name: 'College fund for Leo', target: 25000, saved: 4100, note: 'A little each month now beats a loan later.' },
];

const DEFAULT_BILLS = [
  { id: 'b-rent', name: 'Rent', amount: 2150, due: '2026-12-01', recurring: 'Monthly', paid: false },
  { id: 'b-electric', name: 'Electricity', amount: 128, due: '2026-12-08', recurring: 'Monthly', paid: false },
  { id: 'b-internet', name: 'Internet', amount: 75, due: '2026-12-12', recurring: 'Monthly', paid: false },
  { id: 'b-insurance', name: 'Car insurance', amount: 142, due: '2026-12-15', recurring: 'Monthly', paid: false },
  { id: 'b-phone', name: 'Mobile phones (2 lines)', amount: 110, due: '2026-12-18', recurring: 'Monthly', paid: false },
  { id: 'b-water', name: 'Water', amount: 68, due: '2026-12-20', recurring: 'Monthly', paid: false },
  { id: 'b-gym', name: 'Gym membership', amount: 45, due: '2026-12-22', recurring: 'Monthly', paid: false },
  { id: 'b-streaming', name: 'Streaming bundle', amount: 32, due: '2026-12-25', recurring: 'Monthly', paid: false },
];

// Every transaction: { id, date, name, category, amount, kind }
// kind is 'expense' or 'income'. Amounts are dollars.
const SAMPLE_MONTHS = {
  '2026-11': {
    label: 'November 2026',
    transactions: [
      { id: 't1101', date: '2026-11-01', name: 'Rent — Maple Court Apt 4B', category: 'housing', amount: 2150, kind: 'expense' },
      { id: 't1102', date: '2026-11-01', name: 'Salary — Maya (school district)', category: 'income', amount: 4850, kind: 'income' },
      { id: 't1103', date: '2026-11-02', name: 'GreenMart weekly shop', category: 'groceries', amount: 186, kind: 'expense' },
      { id: 't1104', date: '2026-11-03', name: 'Salary — Jordan (warehouse)', category: 'income', amount: 4200, kind: 'income' },
      { id: 't1105', date: '2026-11-04', name: 'Fuel — Route 9 station', category: 'transport', amount: 52, kind: 'expense' },
      { id: 't1106', date: '2026-11-05', name: 'Electricity bill', category: 'utilities', amount: 132, kind: 'expense' },
      { id: 't1107', date: '2026-11-06', name: 'Pizza night — Tony’s', category: 'dining', amount: 48, kind: 'expense' },
      { id: 't1108', date: '2026-11-07', name: 'Cinema — family film', category: 'entertainment', amount: 54, kind: 'expense' },
      { id: 't1109', date: '2026-11-08', name: 'GreenMart weekly shop', category: 'groceries', amount: 204, kind: 'expense' },
      { id: 't1110', date: '2026-11-09', name: 'Pharmacy — prescriptions', category: 'health', amount: 86, kind: 'expense' },
      { id: 't1111', date: '2026-11-10', name: 'Kids’ shoes — Leo', category: 'kids', amount: 74, kind: 'expense' },
      { id: 't1112', date: '2026-11-11', name: 'Internet bill', category: 'utilities', amount: 75, kind: 'expense' },
      { id: 't1113', date: '2026-11-12', name: 'Car payment', category: 'transport', amount: 385, kind: 'expense' },
      { id: 't1114', date: '2026-11-13', name: 'Freelance design — Maya', category: 'income', amount: 640, kind: 'income' },
      { id: 't1115', date: '2026-11-14', name: 'Farmers market', category: 'groceries', amount: 96, kind: 'expense' },
      { id: 't1116', date: '2026-11-15', name: 'Lunch with friends', category: 'dining', amount: 62, kind: 'expense' },
      { id: 't1117', date: '2026-11-16', name: 'Streaming bundle', category: 'subscriptions', amount: 32, kind: 'expense' },
      { id: 't1118', date: '2026-11-17', name: 'Dentist check-up — Leo', category: 'health', amount: 120, kind: 'expense' },
      { id: 't1119', date: '2026-11-18', name: 'Fuel — Route 9 station', category: 'transport', amount: 58, kind: 'expense' },
      { id: 't1120', date: '2026-11-19', name: 'GreenMart weekly shop', category: 'groceries', amount: 178, kind: 'expense' },
      { id: 't1121', date: '2026-11-20', name: 'Winter coats — family', category: 'shopping', amount: 214, kind: 'expense' },
      { id: 't1122', date: '2026-11-21', name: 'Takeaway — Thai', category: 'dining', amount: 56, kind: 'expense' },
      { id: 't1123', date: '2026-11-22', name: 'Board game night supplies', category: 'entertainment', amount: 38, kind: 'expense' },
      { id: 't1124', date: '2026-11-23', name: 'Water bill', category: 'utilities', amount: 64, kind: 'expense' },
      { id: 't1125', date: '2026-11-24', name: 'Mobile phones (2 lines)', category: 'utilities', amount: 110, kind: 'expense' },
      { id: 't1126', date: '2026-11-25', name: 'GreenMart weekly shop', category: 'groceries', amount: 164, kind: 'expense' },
      { id: 't1127', date: '2026-11-25', name: 'Refund — returned blender', category: 'income', amount: 85, kind: 'income' },
      { id: 't1128', date: '2026-11-26', name: 'Thanksgiving groceries', category: 'groceries', amount: 142, kind: 'expense' },
      { id: 't1129', date: '2026-11-26', name: 'School fundraiser — Leo', category: 'kids', amount: 45, kind: 'expense' },
      { id: 't1130', date: '2026-11-27', name: 'Fuel — Route 9 station', category: 'transport', amount: 49, kind: 'expense' },
      { id: 't1131', date: '2026-11-27', name: 'Books — bedtime stories', category: 'kids', amount: 36, kind: 'expense' },
      { id: 't1132', date: '2026-11-27', name: 'Gym membership', category: 'health', amount: 45, kind: 'expense' },
    ],
  },
  '2026-10': {
    label: 'October 2026',
    transactions: [
      { id: 't1001', date: '2026-10-01', name: 'Rent — Maple Court Apt 4B', category: 'housing', amount: 2150, kind: 'expense' },
      { id: 't1002', date: '2026-10-01', name: 'Salary — Maya (school district)', category: 'income', amount: 4850, kind: 'income' },
      { id: 't1003', date: '2026-10-03', name: 'Salary — Jordan (warehouse)', category: 'income', amount: 4200, kind: 'income' },
      { id: 't1004', date: '2026-10-04', name: 'GreenMart weekly shop', category: 'groceries', amount: 192, kind: 'expense' },
      { id: 't1005', date: '2026-10-06', name: 'Electricity bill', category: 'utilities', amount: 118, kind: 'expense' },
      { id: 't1006', date: '2026-10-08', name: 'Car payment', category: 'transport', amount: 385, kind: 'expense' },
      { id: 't1007', date: '2026-10-10', name: 'GreenMart weekly shop', category: 'groceries', amount: 176, kind: 'expense' },
      { id: 't1008', date: '2026-10-11', name: 'Birthday dinner — Maya', category: 'dining', amount: 118, kind: 'expense' },
      { id: 't1009', date: '2026-10-13', name: 'Internet bill', category: 'utilities', amount: 75, kind: 'expense' },
      { id: 't1010', date: '2026-10-15', name: 'Halloween costumes', category: 'kids', amount: 88, kind: 'expense' },
      { id: 't1011', date: '2026-10-16', name: 'Fuel — Route 9 station', category: 'transport', amount: 61, kind: 'expense' },
      { id: 't1012', date: '2026-10-18', name: 'GreenMart weekly shop', category: 'groceries', amount: 205, kind: 'expense' },
      { id: 't1013', date: '2026-10-19', name: 'Streaming bundle', category: 'subscriptions', amount: 32, kind: 'expense' },
      { id: 't1014', date: '2026-10-21', name: 'Eye test + glasses — Jordan', category: 'health', amount: 210, kind: 'expense' },
      { id: 't1015', date: '2026-10-23', name: 'Takeaway — burgers', category: 'dining', amount: 44, kind: 'expense' },
      { id: 't1016', date: '2026-10-24', name: 'Fuel — Route 9 station', category: 'transport', amount: 55, kind: 'expense' },
      { id: 't1017', date: '2026-10-25', name: 'GreenMart weekly shop', category: 'groceries', amount: 169, kind: 'expense' },
      { id: 't1018', date: '2026-10-26', name: 'Water bill', category: 'utilities', amount: 59, kind: 'expense' },
      { id: 't1019', date: '2026-10-27', name: 'Mobile phones (2 lines)', category: 'utilities', amount: 110, kind: 'expense' },
      { id: 't1020', date: '2026-10-28', name: 'Autumn fair tickets', category: 'entertainment', amount: 72, kind: 'expense' },
      { id: 't1021', date: '2026-10-29', name: 'New kettle + towels', category: 'shopping', amount: 96, kind: 'expense' },
      { id: 't1022', date: '2026-10-30', name: 'Freelance design — Maya', category: 'income', amount: 410, kind: 'income' },
      { id: 't1023', date: '2026-10-31', name: 'Pumpkin + party snacks', category: 'groceries', amount: 58, kind: 'expense' },
    ],
  },
  '2026-09': {
    label: 'September 2026',
    transactions: [
      { id: 't0901', date: '2026-09-01', name: 'Rent — Maple Court Apt 4B', category: 'housing', amount: 2150, kind: 'expense' },
      { id: 't0902', date: '2026-09-01', name: 'Salary — Maya (school district)', category: 'income', amount: 4850, kind: 'income' },
      { id: 't0903', date: '2026-09-03', name: 'Salary — Jordan (warehouse)', category: 'income', amount: 4200, kind: 'income' },
      { id: 't0904', date: '2026-09-05', name: 'GreenMart weekly shop', category: 'groceries', amount: 181, kind: 'expense' },
      { id: 't0905', date: '2026-09-06', name: 'Electricity bill', category: 'utilities', amount: 141, kind: 'expense' },
      { id: 't0906', date: '2026-09-08', name: 'Car payment', category: 'transport', amount: 385, kind: 'expense' },
      { id: 't0907', date: '2026-09-10', name: 'School supplies — Leo', category: 'kids', amount: 132, kind: 'expense' },
      { id: 't0908', date: '2026-09-12', name: 'GreenMart weekly shop', category: 'groceries', amount: 197, kind: 'expense' },
      { id: 't0909', date: '2026-09-14', name: 'Internet bill', category: 'utilities', amount: 75, kind: 'expense' },
      { id: 't0910', date: '2026-09-16', name: 'Fuel — Route 9 station', category: 'transport', amount: 63, kind: 'expense' },
      { id: 't0911', date: '2026-09-18', name: 'GreenMart weekly shop', category: 'groceries', amount: 188, kind: 'expense' },
      { id: 't0912', date: '2026-09-20', name: 'Streaming bundle', category: 'subscriptions', amount: 32, kind: 'expense' },
      { id: 't0913', date: '2026-09-22', name: 'Dentist — Maya', category: 'health', amount: 95, kind: 'expense' },
      { id: 't0914', date: '2026-09-24', name: 'Takeaway — pizza', category: 'dining', amount: 41, kind: 'expense' },
      { id: 't0915', date: '2026-09-26', name: 'GreenMart weekly shop', category: 'groceries', amount: 174, kind: 'expense' },
      { id: 't0916', date: '2026-09-27', name: 'Water bill', category: 'utilities', amount: 66, kind: 'expense' },
      { id: 't0917', date: '2026-09-28', name: 'Mobile phones (2 lines)', category: 'utilities', amount: 110, kind: 'expense' },
      { id: 't0918', date: '2026-09-29', name: 'New school shoes — Leo', category: 'kids', amount: 69, kind: 'expense' },
      { id: 't0919', date: '2026-09-30', name: 'Fuel — Route 9 station', category: 'transport', amount: 57, kind: 'expense' },
    ],
  },
};

// The month the site opens on.
const FIRST_MONTH = '2026-11';
// Months in order, oldest first.
const MONTH_ORDER = ['2026-09', '2026-10', '2026-11'];
