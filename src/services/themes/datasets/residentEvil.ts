import { localizeAnimeOrGameCharacterName } from "@/lib/latamLocalization";
import { buildCuratedAvatar } from "../avatar";
import { DraftItem } from "../types";

interface CuratedChar {
  id: string;
  name: string;
  subtitle: string;
  accent: string;
  bg: string;
}

const RE_CHARS: CuratedChar[] = [
  { id: "re-leon", name: "Leon S. Kennedy", subtitle: "R.P.D. / DSO", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "re-jill", name: "Jill Valentine", subtitle: "S.T.A.R.S. Alpha", accent: "#2563EB", bg: "#F0F9FF" },
  { id: "re-chris", name: "Chris Redfield", subtitle: "BSAA / Hound Wolf", accent: "#15803D", bg: "#F0FDF4" },
  { id: "re-wesker", name: "Albert Wesker", subtitle: "Umbrella / Tricell", accent: "#18181B", bg: "#F4F4F5" },
  { id: "re-ada", name: "Ada Wong", subtitle: "Agente Independiente", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "re-claire", name: "Claire Redfield", subtitle: "TerraSave", accent: "#DC2626", bg: "#FFF1F2" },
  { id: "re-nemesis", name: "Nemesis T-Type", subtitle: "Arma Bio-Orgánica", accent: "#3F3F46", bg: "#F4F4F5" },
  { id: "re-dimitrescu", name: "Lady Dimitrescu", subtitle: "Castillo Dimitrescu", accent: "#4338CA", bg: "#EEF2FF" },
  { id: "re-ethan", name: "Ethan Winters", subtitle: "Superviviente", accent: "#475569", bg: "#F8FAFC" },
  { id: "re-rebecca", name: "Rebecca Chambers", subtitle: "S.T.A.R.S. Bravo", accent: "#047857", bg: "#ECFDF5" },
  { id: "re-barry", name: "Barry Burton", subtitle: "S.T.A.R.S. Alpha", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "re-hunk", name: "HUNK", subtitle: "U.S.S. Alpha Team", accent: "#27272A", bg: "#F4F4F5" },
  { id: "re-carlos", name: "Carlos Oliveira", subtitle: "U.B.C.S.", accent: "#B45309", bg: "#FFFBEB" },
  { id: "re-mrx", name: "Mr. X (Tyrant T-103)", subtitle: "Umbrella Corp.", accent: "#334155", bg: "#F1F5F9" },
  { id: "re-sherry", name: "Sherry Birkin", subtitle: "Agente DSO", accent: "#7C3AED", bg: "#F5F3FF" },
  { id: "re-ashley", name: "Ashley Graham", subtitle: "RE4", accent: "#D97706", bg: "#FFFBEB" },
  { id: "re-luis", name: "Luis Serra", subtitle: "Investigador", accent: "#92400E", bg: "#FEF3C7" },
  { id: "re-krauser", name: "Jack Krauser", subtitle: "Los Iluminados", accent: "#4D7C0F", bg: "#F7FEE7" },
  { id: "re-jack-baker", name: "Jack Baker", subtitle: "Familia Baker", accent: "#78350F", bg: "#FEF3C7" },
  { id: "re-heisenberg", name: "Karl Heisenberg", subtitle: "Cuatro Señores", accent: "#52525B", bg: "#F4F4F5" },
];

export const RESIDENT_EVIL_DATASET: DraftItem[] = RE_CHARS.map((c) => {
  const displayName = localizeAnimeOrGameCharacterName(c.name, "Resident Evil");
  return {
    id: c.id,
    name: displayName,
    subtitle: c.subtitle,
    franchise: "Resident Evil",
    imageUrl: buildCuratedAvatar(
      displayName,
      "Resident Evil",
      c.accent,
      c.bg
    ),
  };
});
