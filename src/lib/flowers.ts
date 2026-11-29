export type FlowerKind = "lily" | "rose" | "daisy" | "tulip" | "sunflower";

/** label shown in the dropdown, and the petal hue each type starts with */
export const flowerKinds: { id: FlowerKind; label: string; hue: number }[] = [
  { id: "lily", label: "Lily", hue: 352 },
  { id: "rose", label: "Rose", hue: 350 },
  { id: "daisy", label: "Daisy", hue: 330 },
  { id: "tulip", label: "Tulip", hue: 8 },
  { id: "sunflower", label: "Sunflower", hue: 45 },
];
