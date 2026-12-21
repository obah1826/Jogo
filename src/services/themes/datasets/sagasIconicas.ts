import { localizeAnimeOrGameCharacterName } from "@/lib/latamLocalization";
import { buildCuratedAvatar } from "../avatar";
import { DraftItem } from "../types";

interface SagaChar {
  id: string;
  name: string;
  franchise: string;
  subtitle: string;
  accent: string;
  bg: string;
}

const SAGAS_CHARS: SagaChar[] = [
  { id: "saga-kratos", name: "Kratos", franchise: "God of War", subtitle: "Fantasma de Esparta", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "saga-atreus", name: "Atreus", franchise: "God of War", subtitle: "Loki", accent: "#B45309", bg: "#FFFBEB" },
  { id: "saga-cj", name: "Carl \"CJ\" Johnson", franchise: "GTA San Andreas", subtitle: "Grove Street", accent: "#15803D", bg: "#F0FDF4" },
  { id: "saga-trevor", name: "Trevor Philips", franchise: "GTA V", subtitle: "Los Santos", accent: "#9A3412", bg: "#FFF7ED" },
  { id: "saga-tommy", name: "Tommy Vercetti", franchise: "GTA Vice City", subtitle: "Vice City", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "saga-geralt", name: "Geralt de Rivia", franchise: "The Witcher", subtitle: "Lobo Blanco", accent: "#3F3F46", bg: "#F4F4F5" },
  { id: "saga-ciri", name: "Ciri", franchise: "The Witcher", subtitle: "Sangre Antigua", accent: "#0F766E", bg: "#F0FDFA" },
  { id: "saga-yennefer", name: "Yennefer de Vengerberg", franchise: "The Witcher", subtitle: "Hechicera", accent: "#4338CA", bg: "#EEF2FF" },
  { id: "saga-masterchief", name: "Master Chief (John-117)", franchise: "Halo", subtitle: "Spartan-II", accent: "#166534", bg: "#F0FDF4" },
  { id: "saga-arbiter", name: "The Arbiter (Thel 'Vadam)", franchise: "Halo", subtitle: "Sangheili", accent: "#475569", bg: "#F8FAFC" },
  { id: "saga-scorpion", name: "Scorpion", franchise: "Mortal Kombat", subtitle: "Shirai Ryu", accent: "#CA8A04", bg: "#FEFCE8" },
  { id: "saga-subzero", name: "Sub-Zero", franchise: "Mortal Kombat", subtitle: "Lin Kuei", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "saga-raiden", name: "Raiden", franchise: "Mortal Kombat", subtitle: "Dios del Trueno", accent: "#0284C7", bg: "#F0F9FF" },
  { id: "saga-liukang", name: "Liu Kang", franchise: "Mortal Kombat", subtitle: "Campeón Earthrealm", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "saga-ryu", name: "Ryu", franchise: "Street Fighter", subtitle: "Guerrero Errante", accent: "#1E293B", bg: "#F8FAFC" },
  { id: "saga-chunli", name: "Chun-Li", franchise: "Street Fighter", subtitle: "Interpol", accent: "#2563EB", bg: "#EFF6FF" },
  { id: "saga-ken", name: "Ken Masters", franchise: "Street Fighter", subtitle: "Ansatsuken", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "saga-akuma", name: "Akuma", franchise: "Street Fighter", subtitle: "Maestro del Puño", accent: "#7F1D1D", bg: "#FEF2F2" },
  { id: "saga-malenia", name: "Malenia", franchise: "Elden Ring", subtitle: "Espada de Miquella", accent: "#B45309", bg: "#FFFBEB" },
  { id: "saga-ranni", name: "Ranni la Bruja", franchise: "Elden Ring", subtitle: "Era de las Estrellas", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "saga-radahn", name: "General Radahn", franchise: "Elden Ring", subtitle: "Azote de las Estrellas", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "saga-arthur", name: "Arthur Morgan", franchise: "Red Dead Redemption 2", subtitle: "Banda Van der Linde", accent: "#78350F", bg: "#FEF3C7" },
  { id: "saga-john-marston", name: "John Marston", franchise: "Red Dead Redemption", subtitle: "Forajido", accent: "#57534E", bg: "#F5F5F4" },
  { id: "saga-joel", name: "Joel Miller", franchise: "The Last of Us", subtitle: "Superviviente", accent: "#3F6212", bg: "#F7FEE7" },
  { id: "saga-ellie", name: "Ellie Williams", franchise: "The Last of Us", subtitle: "Inmune", accent: "#0F766E", bg: "#F0FDFA" },
  { id: "saga-snake", name: "Solid Snake", franchise: "Metal Gear Solid", subtitle: "FOXHOUND", accent: "#334155", bg: "#F1F5F9" },
  { id: "saga-link", name: "Link", franchise: "The Legend of Zelda", subtitle: "Héroe de Hyrule", accent: "#15803D", bg: "#F0FDF4" },
  { id: "saga-zelda", name: "Princesa Zelda", franchise: "The Legend of Zelda", subtitle: "Sabiduría de Hyrule", accent: "#6D28D9", bg: "#F5F3FF" },
  { id: "saga-doomslayer", name: "Doom Slayer", franchise: "DOOM", subtitle: "Centinela Nocturno", accent: "#166534", bg: "#F0FDF4" },
  { id: "saga-laracroft", name: "Lara Croft", franchise: "Tomb Raider", subtitle: "Arqueóloga", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "saga-ezio", name: "Ezio Auditore", franchise: "Assassin's Creed", subtitle: "Hermandad Italiana", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "saga-dante", name: "Dante", franchise: "Devil May Cry", subtitle: "Cazador de Demonios", accent: "#B91C1C", bg: "#FEF2F2" },
];

export const SAGAS_ICONICAS_DATASET: DraftItem[] = SAGAS_CHARS.map((c) => {
  const displayName = localizeAnimeOrGameCharacterName(c.name, c.franchise);
  return {
    id: c.id,
    name: displayName,
    subtitle: c.subtitle,
    franchise: c.franchise,
    imageUrl: buildCuratedAvatar(displayName, c.franchise, c.accent, c.bg),
  };
});
