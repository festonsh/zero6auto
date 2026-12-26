// Search options, not stock counts. Seeded from observed model names and common
// search terms so a fresh server can offer models before it learns from listings.
const catalogue: Record<string, string[]> = {
  "Audi": ["A6 (C8)", "A7", "A7 (4K)", "New A6", "Q4 e-tron (F4)", "Q5 (80A)", "Q7 (4M)", "R8", "RS7 (4K)", "SQ5 (FY)", "e-tron"],
  "BMW": ["1 Series (F20)", "1 Series (F40)", "1M (E82)", "2 Series (F22)", "2 Series Active Tourer (F45)", "2 Series Active Tourer (U06)", "2 Series Gran Coupe (F44)", "3 Series (E90)", "3 Series (F30)", "3 Series (G20)", "3 Series GT (F34)", "4 Series (F32)", "4 Series (G22)", "5 Series (F10)", "5 Series (G30)", "5 Series (G60)", "5 Series GT (F07)", "6 Series (F12)", "6 Series GT (G32)", "7 Series", "7 Series (F01)", "7 Series (G11)", "7 Series (G70)", "8 Series (G15)", "M2 (F87)", "M2 (G87)", "M4 (F82)", "M5 (F90)", "M5 (G90)", "M6 (F12)", "X1 (E84)", "X1 (F48)", "X1 (U11)", "X2 (F39)", "X2 (U10)", "X3 (F25)", "X3 (G01)", "X3 (G45)", "X3M (G01)", "X4 (F26)", "X4 (G02)", "X5 (F15)", "X5 (G05)", "X5M (G05)", "X6 (F16)", "X6 (G06)", "X6M (G06)", "X7 (G07)", "XM (G09)", "Z4 (E89)", "Z4 (G29)", "i3", "i4", "i7 (G70)", "iX1 (U11)", "iX3"],
  "BYD": ["Atto 3", "Sealion 7"],
  "Chevrolet": ["All New Camaro", "All New Cruze", "All New Malibu", "Alpheon", "Amazing New Cruze", "Aveo Hatchback", "Aveo Sedan", "Bolt EUV", "Bolt EV", "Captiva", "Chevy Van", "Cruze", "Cruze 5", "Impala", "Malibu", "New Bolt EV", "New Damas", "New Labo", "Orlando", "Real New Colorado", "Spark", "Suburban", "Tahoe", "The New Aveo Sedan", "The New Malibu", "The New Spark", "The New Trailblazer", "The New Trax", "The Next Spark", "Tico", "Trailblazer", "Traverse", "Trax", "Trax Crossover"],
  "Chrysler": ["200 2nd Gen", "300C", "Grand Voyager"],
  "Ford": ["Explorer 6th Gen"],
  "Genesis": ["EQ900", "Electrified G80 (RG3)", "Electrified GV70", "G70", "G80", "G80 (RG3)", "G90", "G90 (RS4)", "GV60", "GV70", "GV80", "GV80 Coupe", "The New G70"],
  "Honda": ["Accord 10th Gen", "Pilot 3rd Gen"],
  "Hyundai": ["Accent (New Model)", "All New Tucson", "Avante (CN7)", "Avante AD", "Avante Hybrid (CN7)", "Avante MD", "Avante XD", "Casper", "Casper Electric", "Equus (New Model)", "Excel", "Genesis DH", "Grand Starex", "Grandeur (GN7)", "Grandeur HG", "Grandeur HG Hybrid", "Grandeur Hybrid (GN7)", "Grandeur IG", "Grandeur IG Hybrid", "Grandeur TG", "Ioniq 5", "Ioniq 6", "Ioniq Electric", "Ioniq Hybrid", "Kona", "Kona (SX2)", "Kona Electric", "Kona Electric (SX2)", "Kona Hybrid (SX2)", "LF Sonata", "Maxcruz", "New Tucson ix", "Nexo", "Palisade", "Palisade (LX3)", "Pony Tu", "Santa Fe (MX5)", "Santa Fe DM", "Santa Fe TM", "Santa Fe The Prime", "Solati", "Sonata (DN8)", "Sonata Hybrid", "Sonata Hybrid (DN8)", "Sonata New Rise", "Sonata The Edge (DN8)", "Sonata The Edge Hybrid (DN8)", "Staria", "Terracan", "The New Avante", "The New Avante (CN7)", "The New Avante AD", "The New Avante Hybrid (CN7)", "The New Grand Starex", "The New Grandeur IG", "The New Grandeur IG Hybrid", "The New Ioniq 5", "The New Ioniq Hybrid", "The New Kona", "The New Maxcruz", "The New Palisade", "The New Santa Fe", "The New Tucson Hybrid (NX4)", "The New Veloster", "Tucson (NX4)", "Tucson Hybrid (NX4)", "Tucson ix", "Veloster", "Veloster (JS)", "Venue", "YF Sonata", "i30 (PD)", "i40 Saloon"],
  "Jeep": ["Wrangler (JK)", "Wrangler (JL)"],
  "KG Mobility": ["All New Rexton", "G4 Rexton", "Korando C", "Korando Sports", "Korando Turismo", "New Korando C", "Rexton Sports", "Rexton Sports Khan", "Rexton W", "Super Rexton", "The New Korando Sports", "The New Rexton Sports", "The New Rexton Sports Khan", "Tivoli", "Tivoli Air", "Tivoli Armour", "Torres"],
  "Kia": ["All New Carnival", "All New K3", "All New K7", "All New K7 Hybrid", "All New Morning", "All New Morning (JA)", "All New Sorento", "Avella", "Capital", "Carnival 4th Gen", "EV3", "EV6", "EV9", "Elan", "K3", "K5 2nd Gen", "K5 3rd Gen", "K5 Hybrid 3rd Gen", "K7 Premier", "K7 Premier Hybrid", "K8", "K8 Hybrid", "Mohave", "Mohave The Master", "Morning Urban (JA)", "New Morning", "New Sorento R", "Niro", "Niro EV", "Ray", "Seltos", "Seltos 2nd Gen", "Sorento 4th Gen", "Sorento R", "Soul", "Soul Booster EV", "Sportage 4th Gen", "Sportage 5th Gen", "Sportage 5th Gen Hybrid", "Sportage R", "Sportage The Bold", "Stinger", "Stinger Meister", "The All New Niro", "The All New Niro EV", "The K9", "The New Carnival", "The New Carnival 4th Gen", "The New EV6", "The New K3", "The New K3 2nd Gen", "The New K5", "The New K5 2nd Gen", "The New K5 3rd Gen", "The New K5 Hybrid 3rd Gen", "The New K8 Hybrid", "The New K9", "The New K9 2nd Gen", "The New Kia Ray", "The New Kia Ray EV", "The New Mohave", "The New Niro", "The New Ray", "The New Seltos", "The New Sorento", "The New Sorento 4th Gen", "The New Sportage 5th Gen", "The New Sportage 5th Gen Hybrid", "The New Sportage R"],
  "Land Rover": ["Discovery 4", "Discovery 5", "Discovery Sport", "Discovery Sport 2nd Gen", "Range Rover 4th Gen", "Range Rover Evoque", "Range Rover Evoque 2nd Gen", "Range Rover Sport 3rd Gen", "Range Rover Velar"],
  "Lexus": ["ES", "RX", "NX", "IS"],
  "Lincoln": ["Aviator 2nd Gen", "Navigator", "MKZ"],
  "MINI": ["Cooper"],
  "Mercedes-Benz": ["A-Class W176", "A-Class W177", "AMG GT", "C-Class W204", "C-Class W205", "C-Class W206", "CLA-Class C117", "CLA-Class C118", "CLE-Class C236", "CLS-Class C257", "E-Class W212", "E-Class W213", "E-Class W214", "EQE V295", "EQS V297", "G-Class W463", "G-Class W463b", "GLA-Class X156", "GLB-Class X247", "GLC-Class X253", "GLC-Class X254", "GLE-Class W166", "GLE-Class W167", "GLS-Class X166", "GLS-Class X167", "S-Class W221", "S-Class W222", "S-Class W223", "SL-Class R232", "SLC-Class R172", "Sprinter"],
  "Nissan": ["Altima", "Maxima", "Leaf", "GT-R"],
  "Peugeot": ["2008"],
  "Porsche": ["718 Boxster", "911", "911 (992)", "Cayenne (PO536)", "Macan", "New Cayenne", "Panamera", "Panamera (971)", "Panamera (976)", "Taycan"],
  "Renault Korea": ["Clio", "Grand Koleos", "Master", "New SM3", "New SM5 Platinum", "New SM5(New Model)", "QM3", "QM5 Neo", "QM6", "SM3 Neo", "SM5 Nova", "SM6", "SM7 New Art", "SM7 Nova", "The New QM6", "XM3"],
  "Subaru": ["Impreza", "Forester", "Legacy", "Outback", "BRZ"],
  "Tesla": ["Model 3", "Model 3 Highland", "Model X", "Model Y", "Model Y Junipeo"],
  "Toyota": ["Camry (XV70)", "GR86", "Prius", "RAV4", "RAV4 5th Gen", "Sienna 4th Gen"],
  "Volkswagen": ["Arteon", "Golf 7th Gen", "Jetta 7th Gen", "Tiguan 2nd Gen", "Touareg 3rd Gen"],
  "Volvo": ["EX30", "S60 3rd Gen", "S90", "V60 Cross Country 2nd Gen", "XC40", "XC60 2nd Gen", "XC90 2nd Gen"],
}

export function catalogueModels(make: string, learned: Iterable<string>): string[] {
  const names = new Map<string, string>()
  for (const name of [...(catalogue[make] ?? []), ...learned]) names.set(name.toLowerCase(), name)
  return [...names.values()].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
}
