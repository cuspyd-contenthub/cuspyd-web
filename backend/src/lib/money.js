export const formatINR = (paise) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
