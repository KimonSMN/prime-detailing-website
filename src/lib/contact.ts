export const email = "primedetailingbusiness@gmail.com";

export function emailLink(subject: string) {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}
