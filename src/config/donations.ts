export const donations = {
  provider: "stripe",
  paymentLink:
    "https://donate.stripe.com/9B65kD2lxdoWa5X4ESasg02",
  currencies: {
    default: "EUR",
    mexico: "MXN",
  },
  exchangeRateReference: "ECB",
  recognition: {
    title: "Reconocimiento de gratitud",
    showAmount: false,
    personalSignature: false,
    institutionalIssuer: true,
    archiveRequired: true,
    immediateDeliveryRequired: true,
  },
} as const;
