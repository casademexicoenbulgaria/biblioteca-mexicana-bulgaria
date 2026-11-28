export const features = {
  freeDonationLink:
    process.env.NODE_ENV === "development" ||
    process.env.NEXT_PUBLIC_BMB_DONATIONS_ENABLED === "true",
  integratedCheckout: false,
  mexicanPesoPayments: false,
  bookCatalogue: false,
  randomBookDonation: false,
  editorialArticles: false,
  publicBenefactors: false,
  automaticRecognition: false,
  physicalInventory: false,
  searchIndexing: process.env.NEXT_PUBLIC_SITE_URL === "https://bibliotecamexicana.org",
} as const;
