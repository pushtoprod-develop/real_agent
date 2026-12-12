export const normalise = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-IN");
