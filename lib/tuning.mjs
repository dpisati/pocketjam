export const notes = [62, 67, 71, 74].map((m) => 440 * 2 ** ((m - 69) / 12));
export const names = ["Ré", "Sol", "Si", "Ré"],
  labels = ["D4", "G4", "B4", "D5"];

export const instruments = [
  { name: "Cavaquinho", notes, labels, names },
  {
    name: "Violão",
    notes: [40, 45, 50, 55, 59, 64].map((m) => 440 * 2 ** ((m - 69) / 12)),
    labels: ["E2", "A2", "D3", "G3", "B3", "E4"],
    names: ["Mi", "Lá", "Ré", "Sol", "Si", "Mi"],
  },
];
