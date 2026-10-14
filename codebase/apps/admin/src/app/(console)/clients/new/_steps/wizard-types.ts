export interface AddressDraft {
  label: string;
  line: string;
  area: string;
  siteContact: string;
  phone: string;
}

export interface ClientDraft {
  name: string;
  code: string;
  contactName: string;
  email: string;
  phone: string;
  paymentTerms: string;
  accountManagerId: string;
  addresses: AddressDraft[];
}

export const EMPTY_ADDRESS: AddressDraft = {
  label: "",
  line: "",
  area: "",
  siteContact: "",
  phone: "",
};

export const EMPTY_DRAFT: ClientDraft = {
  name: "",
  code: "",
  contactName: "",
  email: "",
  phone: "",
  paymentTerms: "30 days from invoice",
  accountManagerId: "",
  addresses: [{ ...EMPTY_ADDRESS }],
};

export const STEPS = ["Business", "Account", "Delivery", "Review"] as const;
