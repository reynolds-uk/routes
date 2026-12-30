export const withDelivery = (items) => { const t = total(items); return t < 5000 ? t + 399 : t; };
