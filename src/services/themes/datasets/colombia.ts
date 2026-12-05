import { buildCuratedAvatar } from "../avatar";
import { DraftItem } from "../types";

interface ColombiaEntry {
  id: string;
  name: string;
  subtitle: string;
  franchise: string;
  roleTag: string;
  accent: string;
  bg: string;
}

const ACTORES_COLOMBIANOS: ColombiaEntry[] = [
  { id: "co-act-sofia", name: "Sofía Vergara", subtitle: "Modern Family / Griselda", franchise: "Actores CO", roleTag: "Actor", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "co-act-leguizamo", name: "John Leguizamo", subtitle: "Encanto / El Menú / Cine", franchise: "Actores CO", roleTag: "Actor", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "co-act-abello", name: "Jorge Enrique Abello", subtitle: "Armando Mendoza · Betty la fea", franchise: "Actores CO", roleTag: "Actor", accent: "#18181B", bg: "#F4F4F5" },
  { id: "co-act-orozco", name: "Ana María Orozco", subtitle: "Beatriz Pinzón · Betty la fea", franchise: "Actores CO", roleTag: "Actor", accent: "#4338CA", bg: "#EEF2FF" },
  { id: "co-act-parra", name: "Andrés Parra", subtitle: "El Patrón del Mal / Los Reyes", franchise: "Actores CO", roleTag: "Actor", accent: "#3F3F46", bg: "#F4F4F5" },
  { id: "co-act-robinson", name: "Robinson Díaz", subtitle: "El Cabo · El Cartel / Pecados Capitales", franchise: "Actores CO", roleTag: "Actor", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "co-act-marlon", name: "Marlon Moreno", subtitle: "Pedro Pablo · El Capo", franchise: "Actores CO", roleTag: "Actor", accent: "#27272A", bg: "#F4F4F5" },
  { id: "co-act-varoni", name: "Miguel Varoni", subtitle: "Pedro Coral · Pedro el Escamoso", franchise: "Actores CO", roleTag: "Actor", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "co-act-nataliareyes", name: "Natalia Reyes", subtitle: "Pájaros de Verano / Terminator", franchise: "Actores CO", roleTag: "Actor", accent: "#0F766E", bg: "#F0FDFA" },
  { id: "co-act-gaitan", name: "Carolina Gaitán", subtitle: "Sin senos sí hay paraíso / Encanto", franchise: "Actores CO", roleTag: "Actor", accent: "#CA8A04", bg: "#FEFCE8" },
  { id: "co-act-villalobos", name: "Carmen Villalobos", subtitle: "Catalina Santana / Café", franchise: "Actores CO", roleTag: "Actor", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "co-act-cardona", name: "Manolo Cardona", subtitle: "El Cartel / ¿Quién mató a Sara?", franchise: "Actores CO", roleTag: "Actor", accent: "#1E40AF", bg: "#EFF6FF" },
  { id: "co-act-acosta", name: "Juana Acosta", subtitle: "Cine y Series Internacionales", franchise: "Actores CO", roleTag: "Actor", accent: "#7C2D12", bg: "#FFF7ED" },
  { id: "co-act-dannagarcia", name: "Danna García", subtitle: "Norma Elizondo · Pasión de Gavilanes", franchise: "Actores CO", roleTag: "Actor", accent: "#B45309", bg: "#FFFBEB" },
  { id: "co-act-pernia", name: "Gregorio Pernía", subtitle: "El Titi / Hasta que la plata nos separe", franchise: "Actores CO", roleTag: "Actor", accent: "#15803D", bg: "#F0FDF4" },
  { id: "co-act-sebastian", name: "Sebastián Martínez", subtitle: "Pa' quererte / Pálpito", franchise: "Actores CO", roleTag: "Actor", accent: "#2563EB", bg: "#EFF6FF" },
  { id: "co-act-carlostorres", name: "Carlos Torres", subtitle: "Charly Flow · La Reina del Flow", franchise: "Actores CO", roleTag: "Actor", accent: "#334155", bg: "#F1F5F9" },
  { id: "co-act-londono", name: "Laura Londoño", subtitle: "Gaviota · Café / La Ley del Corazón", franchise: "Actores CO", roleTag: "Actor", accent: "#15803D", bg: "#F0FDF4" },
  { id: "co-act-majida", name: "Majida Issa", subtitle: "La Diabla / La Ronca de Oro", franchise: "Actores CO", roleTag: "Actor", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "co-act-novoa", name: "Rafael Novoa", subtitle: "Pura Sangre / A corazón abierto", franchise: "Actores CO", roleTag: "Actor", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "co-act-roman", name: "Julián Román", subtitle: "Los Reyes / Hasta que te conocí", franchise: "Actores CO", roleTag: "Actor", accent: "#4338CA", bg: "#EEF2FF" },
  { id: "co-act-flora", name: "Flora Martínez", subtitle: "Rosario Tijeras", franchise: "Actores CO", roleTag: "Actor", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "co-act-turbay", name: "Paola Turbay", subtitle: "Ana de Nadie / Las Noches de Luciana", franchise: "Actores CO", roleTag: "Actor", accent: "#0F766E", bg: "#F0FDFA" },
  { id: "co-act-carriazo", name: "Enrique Carriazo", subtitle: "Beto Reyes · Los Reyes / La Gloria de Lucho", franchise: "Actores CO", roleTag: "Actor", accent: "#B45309", bg: "#FFFBEB" },
  { id: "co-act-cepeda", name: "Lorna Cepeda", subtitle: "Patricia 'La Peliteñida' · Betty la fea", franchise: "Actores CO", roleTag: "Actor", accent: "#CA8A04", bg: "#FEFCE8" },
  { id: "co-act-ramirez", name: "Natalia Ramírez", subtitle: "Marcela Valencia · Betty la fea", franchise: "Actores CO", roleTag: "Actor", accent: "#3F3F46", bg: "#F4F4F5" },
];

const NOVELAS_COLOMBIANAS: ColombiaEntry[] = [
  { id: "co-nov-betty", name: "Yo soy Betty, la fea", subtitle: "RCN (1999) · Ecomoda", franchise: "Novelas CO", roleTag: "Novela", accent: "#18181B", bg: "#F4F4F5" },
  { id: "co-nov-escamoso", name: "Pedro el Escamoso", subtitle: "Caracol (2001) · El Pirulino", franchise: "Novelas CO", roleTag: "Novela", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "co-nov-cafe", name: "Café, con aroma de mujer", subtitle: "RCN (1994) · Gaviota y Sebastián", franchise: "Novelas CO", roleTag: "Novela", accent: "#15803D", bg: "#F0FDF4" },
  { id: "co-nov-gavilanes", name: "Pasión de Gavilanes", subtitle: "Caracol / Telemundo (2003)", franchise: "Novelas CO", roleTag: "Novela", accent: "#B45309", bg: "#FFFBEB" },
  { id: "co-nov-nuevorico", name: "Nuevo Rico, Nuevo Pobre", subtitle: "Caracol (2007) · Brayan y Andrés", franchise: "Novelas CO", roleTag: "Novela", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "co-nov-reyes", name: "Los Reyes", subtitle: "RCN (2005) · Edilberto 'Beto' Reyes", franchise: "Novelas CO", roleTag: "Novela", accent: "#CA8A04", bg: "#FEFCE8" },
  { id: "co-nov-sintetas", name: "Sin tetas no hay paraíso", subtitle: "Caracol (2006) · Catalina", franchise: "Novelas CO", roleTag: "Novela", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "co-nov-cartel", name: "El Cartel de los Sapos", subtitle: "Caracol (2008) · Serie dramática", franchise: "Novelas CO", roleTag: "Novela", accent: "#27272A", bg: "#F4F4F5" },
  { id: "co-nov-patron", name: "Escobar, el patrón del mal", subtitle: "Caracol (2012) · Bioserie", franchise: "Novelas CO", roleTag: "Novela", accent: "#3F3F46", bg: "#F4F4F5" },
  { id: "co-nov-reinaflow", name: "La Reina del Flow", subtitle: "Caracol (2018) · Yeimy Montoya", franchise: "Novelas CO", roleTag: "Novela", accent: "#4338CA", bg: "#EEF2FF" },
  { id: "co-nov-hastaqueplata", name: "Hasta que la plata nos separe", subtitle: "RCN (2006) · Méndez y Alejandra", franchise: "Novelas CO", roleTag: "Novela", accent: "#0F766E", bg: "#F0FDFA" },
  { id: "co-nov-chepe", name: "Chepe Fortuna", subtitle: "RCN (2010) · Comedia costeña", franchise: "Novelas CO", roleTag: "Novela", accent: "#0284C7", bg: "#F0F9FF" },
  { id: "co-nov-secretario", name: "El Secretario", subtitle: "Caracol (2011) · Emilio Romero", franchise: "Novelas CO", roleTag: "Novela", accent: "#2563EB", bg: "#EFF6FF" },
  { id: "co-nov-vecinos", name: "Vecinos", subtitle: "Caracol (2008) · Óscar Leal", franchise: "Novelas CO", roleTag: "Novela", accent: "#C2410C", bg: "#FFF7ED" },
  { id: "co-nov-mariachi", name: "La Hija del Mariachi", subtitle: "RCN (2006) · Rosario y Emiliano", franchise: "Novelas CO", roleTag: "Novela", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "co-nov-juanas", name: "Las Juanas", subtitle: "RCN (1997) · Cinco hermanas", franchise: "Novelas CO", roleTag: "Novela", accent: "#047857", bg: "#ECFDF5" },
  { id: "co-nov-francisco", name: "Francisco el Matemático", subtitle: "RCN (1999) · Jimmy Carter", franchise: "Novelas CO", roleTag: "Novela", accent: "#334155", bg: "#F1F5F9" },
  { id: "co-nov-pola", name: "La Pola", subtitle: "RCN (2010) · Drama histórico", franchise: "Novelas CO", roleTag: "Novela", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "co-nov-escalona", name: "Escalona", subtitle: "Caracol (1991) · Rafael Escalona", franchise: "Novelas CO", roleTag: "Novela", accent: "#92400E", bg: "#FFFBEB" },
  { id: "co-nov-rigo", name: "Rigo", subtitle: "RCN (2023) · Rigoberto Urán", franchise: "Novelas CO", roleTag: "Novela", accent: "#16A34A", bg: "#F0FDF4" },
  { id: "co-nov-purasangre", name: "Pura Sangre", subtitle: "RCN (2007) · Eduardo y Florencia", franchise: "Novelas CO", roleTag: "Novela", accent: "#7C2D12", bg: "#FFF7ED" },
  { id: "co-nov-capo", name: "El Capo", subtitle: "RCN (2009) · Pedro Pablo León", franchise: "Novelas CO", roleTag: "Novela", accent: "#27272A", bg: "#F4F4F5" },
  { id: "co-nov-diomedes", name: "Diomedes, el Cacique de la Junta", subtitle: "RCN (2015) · Bioserie", franchise: "Novelas CO", roleTag: "Novela", accent: "#B45309", bg: "#FFFBEB" },
  { id: "co-nov-allateespero", name: "Allá te espero", subtitle: "RCN (2013) · Rosa María", franchise: "Novelas CO", roleTag: "Novela", accent: "#1E40AF", bg: "#EFF6FF" },
];

function toDraftItems(entries: ColombiaEntry[]): DraftItem[] {
  return entries.map((e) => ({
    id: e.id,
    name: e.name,
    subtitle: e.subtitle,
    franchise: e.franchise,
    roleTag: e.roleTag,
    imageUrl: buildCuratedAvatar(e.name, e.franchise, e.accent, e.bg),
  }));
}

export const ACTORES_COLOMBIA_DATASET = toDraftItems(ACTORES_COLOMBIANOS);
export const NOVELAS_COLOMBIA_DATASET = toDraftItems(NOVELAS_COLOMBIANAS);
