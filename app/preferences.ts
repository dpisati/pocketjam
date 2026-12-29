// The marketing preview keeps its practice data in its own frame's memory.
const values = new Map<string, string>();
const temporary = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => {
    values.set(key, value);
  },
  removeItem: (key: string) => {
    values.delete(key);
  },
};
export const preferences = () =>
  location.pathname === "/preview" ? temporary : window.localStorage;
