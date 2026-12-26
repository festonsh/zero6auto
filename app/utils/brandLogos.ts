/**
 * Brands that have a logo in public/brand-logos.svg (one SVG sprite: Simple Icons, CC0; Genesis,
 * KG Mobility and Lexus from Wikimedia Commons, public domain; the marks are trademarks of their owners). The sprite is a separate cached file, so the logos are not
 * repeated in every page's HTML and JS (the Porsche crest alone is 24 KB).
 * Logos in their original colours are separate files in public/brands/<id>.webp (BRAND_COLOUR; from the
 * open car-logos-dataset, cropped to the mark and resized to 240 × 160 at most). BrandLogo.vue shows the
 * colour file when there is one and the sprite symbol otherwise (KG Mobility: its mark is black).
 * Every brand in MAKES has one. A brand added later without a logo gets a monogram in BrandLogo.vue;
 * add a <symbol> to the sprite and an entry here.
 */
export const BRAND_LOGOS: Record<string, string> = {
  "Hyundai": "hyundai",
  "Kia": "kia",
  "Renault Korea": "renault-korea",
  "Chevrolet": "chevrolet",
  "BMW": "bmw",
  "Audi": "audi",
  "Volkswagen": "volkswagen",
  "Porsche": "porsche",
  "Volvo": "volvo",
  "Toyota": "toyota",
  "Tesla": "tesla",
  "Genesis": "genesis",
  "KG Mobility": "kg-mobility",
  "Mercedes-Benz": "mercedes-benz",
  "Land Rover": "land-rover",
  "Lexus": "lexus",
  "MINI": "mini",
  "Jeep": "jeep",
  "Ford": "ford",
  "Honda": "honda",
  "Nissan": "nissan",
  "Peugeot": "peugeot",
  // Simplified monochrome drawings for small sizes.
  "BYD": "byd",
  "Lincoln": "lincoln",
  "Subaru": "subaru",
  "Chrysler": "chrysler",
}

/** Pixel size of each colour file, so the browser reserves the logo's real shape. */
export const BRAND_SIZE: Record<string, readonly [number, number]> = {
  audi: [240, 85], bmw: [160, 160], chevrolet: [240, 106], genesis: [240, 93], hyundai: [240, 150], kia: [240, 57],
  'land-rover': [240, 126], lexus: [240, 99], 'mercedes-benz': [240, 138], porsche: [240, 121], 'renault-korea': [190, 160],
  tesla: [124, 160], toyota: [240, 156], volkswagen: [160, 160], volvo: [160, 160],
}

/** Sprite ids that also have a colour file public/brands/<id>.webp. */
export const BRAND_COLOUR: ReadonlySet<string> = new Set([
  'hyundai', 'kia', 'renault-korea', 'chevrolet', 'bmw', 'audi', 'volkswagen', 'porsche', 'volvo', 'toyota',
  'tesla', 'genesis', 'mercedes-benz', 'land-rover', 'lexus',
])
