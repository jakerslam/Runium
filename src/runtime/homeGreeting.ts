/** Use the device's local calendar so greetings change at local midnight. */
export function homeGreeting(displayName: string | undefined, date = new Date(), locale = "en"): string {
  const raw = displayName?.trim();
  const name = raw && raw.toLowerCase() !== "local developer" ? raw.split(/\s+/)[0] : undefined;
  const month = date.getMonth();
  const day = date.getDate();
  let greeting: string;
  if ((month === 11 && day === 31) || (month === 0 && day === 1)) greeting = "Happy New Year";
  else if (month === 11 && day === 25) greeting = "Merry Christmas";
  else if (month === 10 && /^en-US(?:-|$)/i.test(locale) && date.getDay() === 4 && day >= 22 && day <= 28) greeting = "Happy Thanksgiving";
  else if (day % 2 === 0) return name ? `What are we building today, ${name}?` : "What are we building today?";
  else greeting = "Welcome back";
  return name ? `${greeting}, ${name}` : greeting;
}
