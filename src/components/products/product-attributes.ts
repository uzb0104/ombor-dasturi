export const VOLTAGE_OPTIONS = ["6V", "12V", "24V", "36V", "48V", "60V", "72V"];
export const isBattery = (cat: string) => /akkumulyator/i.test(cat);
export const isTire = (cat: string) => /shina|balon/i.test(cat);

