export const transactions = { SALE: "Sale", RENT: "Rent" } as const;
export const propertyTypes = {
  FLAT: "Flat",
  VILLA: "Villa",
  INDEPENDENT_HOUSE: "Independent house",
  OFFICE: "Office",
  SHOP: "Shop",
  PLOT: "Plot",
  WAREHOUSE: "Warehouse",
} as const;
export const availabilityLabels = {
  AVAILABLE: "Available",
  RESERVED: "Reserved",
  CLOSED: "Closed",
} as const;
export const furnishingLabels = {
  FURNISHED: "Furnished",
  SEMI_FURNISHED: "Semi-furnished",
  UNFURNISHED: "Unfurnished",
} as const;
export type PropertyType = keyof typeof propertyTypes;
export const isResidential = (type: PropertyType) =>
  type === "FLAT" || type === "VILLA" || type === "INDEPENDENT_HOUSE";
export const canFurnish = (type: PropertyType) =>
  type !== "PLOT" && type !== "WAREHOUSE";
export const areaLabel = (type: PropertyType) =>
  type === "PLOT" ? "Land area" : "Carpet area";
export const DEMO_AGENCY_ID = "749af96d-0fe6-468f-9a10-2e19654fc745";
export const DEMO_USER_ID = "5b0f3a52-8a51-4a0e-9a2b-3c1d6c2f7e10";
