import { buildCuratedAvatar } from "../avatar";
import { DraftItem } from "../types";

interface CuratedSeriesEntry {
  id: string;
  name: string;
  subtitle: string;
  franchise: string;
  roleTag: string;
  accent: string;
  bg: string;
}

const SIMPSONS_CHARS: CuratedSeriesEntry[] = [
  { id: "simp-homero", name: "Homero Simpson", subtitle: "Inspector Sector 7G · D'oh!", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#CA8A04", bg: "#FEFCE8" },
  { id: "simp-marge", name: "Marge Simpson", subtitle: "La voz de la razón (y el cabello azul)", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "simp-bart", name: "Bart Simpson", subtitle: "El Barto · ¡Ay caramba!", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "simp-lisa", name: "Lisa Simpson", subtitle: "Saxofonista prodigio · IQ 159", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#D97706", bg: "#FFFBEB" },
  { id: "simp-maggie", name: "Maggie Simpson", subtitle: "La pistolera silenciosa del chupón", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#0284C7", bg: "#F0F9FF" },
  { id: "simp-burns", name: "Sr. Burns", subtitle: "Dueño de la Planta Nuclear · Excelente", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#18181B", bg: "#F4F4F5" },
  { id: "simp-smithers", name: "Waylon Smithers", subtitle: "Asistente devoto del Sr. Burns", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#4338CA", bg: "#EEF2FF" },
  { id: "simp-flanders", name: "Ned Flanders", subtitle: "Hola-holita, vecinillo", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#15803D", bg: "#F0FDF4" },
  { id: "simp-moe", name: "Moe Szyslak", subtitle: "Dueño de la Taberna de Moe", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#3F3F46", bg: "#F4F4F5" },
  { id: "simp-barney", name: "Barney Gómez", subtitle: "Cliente VIP de Moe · Eructo legendario", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#92400E", bg: "#FFFBEB" },
  { id: "simp-krusty", name: "Krusty el Payaso", subtitle: "Showman con cero ética infantil", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "simp-bob", name: "Bob Patiño", subtitle: "Enemigo mortal de Bart · Rastrillos", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "simp-gorgory", name: "Jefe Gorgory", subtitle: "Comisario amante de las rosquillas", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#1E40AF", bg: "#EFF6FF" },
  { id: "simp-ralph", name: "Ralph Gorgory", subtitle: "Mi aliento huele a comida de gato", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "simp-skinner", name: "Director Skinner", subtitle: "Escuela Primaria · Jamones al vapor", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#334155", bg: "#F1F5F9" },
  { id: "simp-edna", name: "Edna Krabappel", subtitle: "¡Ja!", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#0F766E", bg: "#F0FDFA" },
  { id: "simp-milhouse", name: "Milhouse Van Houten", subtitle: "¡Todo le está saliendo bien a Milhouse!", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#2563EB", bg: "#EFF6FF" },
  { id: "simp-nelson", name: "Nelson Muntz", subtitle: "¡Ja-ja!", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#B45309", bg: "#FFFBEB" },
  { id: "simp-apu", name: "Apu Nahasapeemapetilon", subtitle: "Kwik-E-Mart · Vuelva prontos", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#047857", bg: "#ECFDF5" },
  { id: "simp-otto", name: "Otto Mann", subtitle: "Chofer rockero del autobús escolar", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#C2410C", bg: "#FFF7ED" },
  { id: "simp-willie", name: "Jardinero Willie", subtitle: "Escocés furioso de la primaria", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "simp-abe", name: "Abuelo Abe Simpson", subtitle: "Le gritaba a una nube · Asilo", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#78350F", bg: "#FFFBEB" },
  { id: "simp-patty-selma", name: "Patty y Selma Bouvier", subtitle: "DMV · Adictas a MacGyver", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#4338CA", bg: "#EEF2FF" },
  { id: "simp-troy", name: "Troy McClure", subtitle: "Tal vez me recuerden de películas como...", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "simp-hutz", name: "Lionel Hutz", subtitle: "Abogado de dudosa reputación", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#3F3F46", bg: "#F4F4F5" },
  { id: "simp-frink", name: "Profesor Frink", subtitle: "Científico excéntrico · ¡Glavin!", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#2563EB", bg: "#EFF6FF" },
  { id: "simp-comic", name: "Jeff Albertson (Cómics)", subtitle: "Peor. Episodio. De la historia.", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#334155", bg: "#F1F5F9" },
  { id: "simp-scorpio", name: "Hank Scorpio", subtitle: "El mejor jefe (y supervillano) de Globex", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "simp-duffman", name: "Duffman", subtitle: "¡Oh sí! Mascota oficial de Cerveza Duff", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "simp-lenny", name: "Lenny Leonard", subtitle: "Mi ojo, el doctor dijo que nada de pudín", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#0F766E", bg: "#F0FDFA" },
  { id: "simp-carl", name: "Carl Carlson", subtitle: "Compañero inseparable de Lenny", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#7C2D12", bg: "#FFF7ED" },
  { id: "simp-cletus", name: "Cletus Spuckler", subtitle: "Campesino de Springfield", franchise: "Los Simpsons", roleTag: "Springfield", accent: "#4D7C0F", bg: "#F7FEE7" },
];

const DR_HOUSE_CHARS: CuratedSeriesEntry[] = [
  { id: "house-gregory", name: "Dr. Gregory House", subtitle: "Jefe de Diagnóstico · Nunca es lupus", franchise: "Dr. House", roleTag: "Dr. House", accent: "#18181B", bg: "#F4F4F5" },
  { id: "house-wilson", name: "Dr. James Wilson", subtitle: "Oncología · Único amigo de House", franchise: "Dr. House", roleTag: "Dr. House", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "house-cuddy", name: "Dra. Lisa Cuddy", subtitle: "Decana de Medicina · Princeton-Plainsboro", franchise: "Dr. House", roleTag: "Dr. House", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "house-foreman", name: "Dr. Eric Foreman", subtitle: "Neurología · El mini-House", franchise: "Dr. House", roleTag: "Dr. House", accent: "#334155", bg: "#F1F5F9" },
  { id: "house-cameron", name: "Dra. Allison Cameron", subtitle: "Inmunología · Empatía extrema", franchise: "Dr. House", roleTag: "Dr. House", accent: "#0F766E", bg: "#F0FDFA" },
  { id: "house-chase", name: "Dr. Robert Chase", subtitle: "Cuidados Intensivos y Cirugía", franchise: "Dr. House", roleTag: "Dr. House", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "house-trece", name: "Dra. Remy 'Trece' Hadley", subtitle: "Medicina Interna · Misteriosa", franchise: "Dr. House", roleTag: "Dr. House", accent: "#4338CA", bg: "#EEF2FF" },
  { id: "house-taub", name: "Dr. Chris Taub", subtitle: "Ex cirujano plástico · Pragmático", franchise: "Dr. House", roleTag: "Dr. House", accent: "#3F3F46", bg: "#F4F4F5" },
  { id: "house-kutner", name: "Dr. Lawrence Kutner", subtitle: "Medicina Deportiva · Ideas arriesgadas", franchise: "Dr. House", roleTag: "Dr. House", accent: "#15803D", bg: "#F0FDF4" },
  { id: "house-amber", name: "Dra. Amber Volakis", subtitle: "Zorra Despiadada · Competitiva", franchise: "Dr. House", roleTag: "Dr. House", accent: "#B45309", bg: "#FFFBEB" },
  { id: "house-masters", name: "Dra. Martha Masters", subtitle: "Estudiante prodigio · Ética intachable", franchise: "Dr. House", roleTag: "Dr. House", accent: "#2563EB", bg: "#EFF6FF" },
  { id: "house-adams", name: "Dra. Jessica Adams", subtitle: "Diagnóstico · Temporada 8", franchise: "Dr. House", roleTag: "Dr. House", accent: "#047857", bg: "#ECFDF5" },
  { id: "house-park", name: "Dra. Chi Park", subtitle: "Neurología · Carácter explosivo", franchise: "Dr. House", roleTag: "Dr. House", accent: "#7C2D12", bg: "#FFF7ED" },
  { id: "house-stacy", name: "Stacy Warner", subtitle: "Abogada del hospital · Ex de House", franchise: "Dr. House", roleTag: "Dr. House", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "house-lucas", name: "Lucas Douglas", subtitle: "Detective privado contratado por House", franchise: "Dr. House", roleTag: "Dr. House", accent: "#27272A", bg: "#F4F4F5" },
  { id: "house-vogler", name: "Edward Vogler", subtitle: "Empresario presidente de la junta", franchise: "Dr. House", roleTag: "Dr. House", accent: "#52525B", bg: "#F4F4F5" },
  { id: "house-tritter", name: "Detective Michael Tritter", subtitle: "Policía obsesionado con House", franchise: "Dr. House", roleTag: "Dr. House", accent: "#1E3A8A", bg: "#EFF6FF" },
  { id: "house-dominika", name: "Dominika Petrova", subtitle: "Esposa por papeles (y luego algo más)", franchise: "Dr. House", roleTag: "Dr. House", accent: "#CA8A04", bg: "#FEFCE8" },
];

const GREYS_ANATOMY_CHARS: CuratedSeriesEntry[] = [
  { id: "ga-meredith", name: "Meredith Grey", subtitle: "Cirugía General · Grey Sloan Memorial", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "ga-derek", name: "Derek Shepherd", subtitle: "Neurocirugía · McDreamy", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "ga-cristina", name: "Cristina Yang", subtitle: "Cirugía Cardiotorácica · Brillante y fría", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#18181B", bg: "#F4F4F5" },
  { id: "ga-bailey", name: "Miranda Bailey", subtitle: "Jefa de Cirugía · La Nazi", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "ga-webber", name: "Richard Webber", subtitle: "Ex Jefe de Cirugía · Mentor del hospital", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#334155", bg: "#F1F5F9" },
  { id: "ga-karev", name: "Alex Karev", subtitle: "Cirugía Pediátrica · Evolución brutal", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#0F766E", bg: "#F0FDFA" },
  { id: "ga-izzie", name: "Izzie Stevens", subtitle: "Interna · Romance con Denny Duquette", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#CA8A04", bg: "#FEFCE8" },
  { id: "ga-george", name: "George O'Malley", subtitle: "007 · El interno más noble", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#15803D", bg: "#F0FDF4" },
  { id: "ga-sloan", name: "Mark Sloan", subtitle: "Cirugía Plástica · McSteamy", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#B45309", bg: "#FFFBEB" },
  { id: "ga-lexie", name: "Lexie Grey", subtitle: "Memoria fotográfica · Lexipedia", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#4338CA", bg: "#EEF2FF" },
  { id: "ga-callie", name: "Callie Torres", subtitle: "Cirugía Ortopédica · Baila en ropa interior", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "ga-arizona", name: "Arizona Robbins", subtitle: "Cirugía Pediátrica · Patines en pasillos", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#0284C7", bg: "#F0F9FF" },
  { id: "ga-owen", name: "Owen Hunt", subtitle: "Cirugía de Trauma · Ex militar", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#C2410C", bg: "#FFF7ED" },
  { id: "ga-teddy", name: "Teddy Altman", subtitle: "Cardiotorácica · Jefa de Cirugía", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#047857", bg: "#ECFDF5" },
  { id: "ga-jackson", name: "Jackson Avery", subtitle: "Cirugía Plástica · Fundación Avery", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#2563EB", bg: "#EFF6FF" },
  { id: "ga-april", name: "April Kepner", subtitle: "Trauma · Energía caótica en emergencias", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "ga-amelia", name: "Amelia Shepherd", subtitle: "Neurocirugía · Hermana de Derek", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#3F3F46", bg: "#F4F4F5" },
  { id: "ga-maggie", name: "Maggie Pierce", subtitle: "Cardiotorácica · Hermana de Meredith", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#7C2D12", bg: "#FFF7ED" },
  { id: "ga-jo", name: "Jo Wilson", subtitle: "Cirugía General y Obstetricia", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#1E40AF", bg: "#EFF6FF" },
  { id: "ga-addison", name: "Addison Montgomery", subtitle: "Cirugía Neonatal y Ginecología", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "ga-burke", name: "Preston Burke", subtitle: "Cardiotorácica · Perfeccionista", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#27272A", bg: "#F4F4F5" },
  { id: "ga-deluca", name: "Andrew DeLuca", subtitle: "Cirugía General", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "ga-link", name: "Atticus 'Link' Lincoln", subtitle: "Cirugía Ortopédica", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#B45309", bg: "#FFFBEB" },
  { id: "ga-schmitt", name: "Levi Schmitt", subtitle: "Gafas · Residente de Cirugía", franchise: "Grey's Anatomy", roleTag: "Grey's Anatomy", accent: "#4338CA", bg: "#EEF2FF" },
];

function toDraftItems(entries: CuratedSeriesEntry[]): DraftItem[] {
  return entries.map((e) => ({
    id: e.id,
    name: e.name,
    subtitle: e.subtitle,
    franchise: e.franchise,
    roleTag: e.roleTag,
    imageUrl: buildCuratedAvatar(e.name, e.franchise, e.accent, e.bg),
  }));
}

export const SIMPSONS_DATASET = toDraftItems(SIMPSONS_CHARS);
export const DR_HOUSE_DATASET = toDraftItems(DR_HOUSE_CHARS);
export const GREYS_ANATOMY_DATASET = toDraftItems(GREYS_ANATOMY_CHARS);
