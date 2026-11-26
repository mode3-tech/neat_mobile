// ALAT's values, passed through verbatim. Treat every field as an opaque
// provider string, never as an enum.
export interface KycStatus {
  accountNumber?: string;
  accountName?: string;
  accountTier?: string;
  accountStatus?: string;
  restrictionStatus?: string;
  addressVerificationStatus?: string;
}

export interface ResidentialAddress {
  building_number: string;
  street: string;
  city: string;
  state: string;
  lga: string;
  country: string;
  full_address: string;
  apartment?: string;
  town?: string;
  lcda?: string;
  landmark?: string;
  additional_information?: string;
  postal_code?: string;
}
