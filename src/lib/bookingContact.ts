export const OWNER_EMAIL = "kimonsmirlianos@gmail.com";
export const isOwnerEmail = (email: string | null | undefined) => (email ?? "").trim().toLowerCase() === OWNER_EMAIL;
