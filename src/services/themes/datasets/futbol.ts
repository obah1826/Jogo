import { buildCuratedAvatar } from "../avatar";
import { DraftItem } from "../types";

interface FutbolEntry {
  id: string;
  name: string;
  subtitle: string;
  franchise: string;
  roleTag: string;
  accent: string;
  bg: string;
}

const ARQUEROS: FutbolEntry[] = [
  { id: "fut-gk-neuer", name: "Manuel Neuer", subtitle: "Arquero · Bayern Múnich / Alemania", franchise: "Arqueros", roleTag: "Arquero", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-gk-buffon", name: "Gianluigi Buffon", subtitle: "Arquero · Juventus / Italia", franchise: "Arqueros", roleTag: "Arquero", accent: "#18181B", bg: "#F4F4F5" },
  { id: "fut-gk-casillas", name: "Iker Casillas", subtitle: "Arquero · Real Madrid / España", franchise: "Arqueros", roleTag: "Arquero", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "fut-gk-courtois", name: "Thibaut Courtois", subtitle: "Arquero · Real Madrid / Bélgica", franchise: "Arqueros", roleTag: "Arquero", accent: "#2563EB", bg: "#EFF6FF" },
  { id: "fut-gk-yashin", name: "Lev Yashin", subtitle: "Arquero · La Araña Negra / URSS", franchise: "Arqueros", roleTag: "Arquero", accent: "#27272A", bg: "#F4F4F5" },
  { id: "fut-gk-kahn", name: "Oliver Kahn", subtitle: "Arquero · Bayern Múnich / Alemania", franchise: "Arqueros", roleTag: "Arquero", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "fut-gk-vandersar", name: "Edwin van der Sar", subtitle: "Arquero · Man. United / Países Bajos", franchise: "Arqueros", roleTag: "Arquero", accent: "#C2410C", bg: "#FFF7ED" },
  { id: "fut-gk-cech", name: "Petr Čech", subtitle: "Arquero · Chelsea / Rep. Checa", franchise: "Arqueros", roleTag: "Arquero", accent: "#1E40AF", bg: "#EFF6FF" },
  { id: "fut-gk-alisson", name: "Alisson Becker", subtitle: "Arquero · Liverpool / Brasil", franchise: "Arqueros", roleTag: "Arquero", accent: "#15803D", bg: "#F0FDF4" },
  { id: "fut-gk-terstegen", name: "Marc-André ter Stegen", subtitle: "Arquero · FC Barcelona / Alemania", franchise: "Arqueros", roleTag: "Arquero", accent: "#4338CA", bg: "#EEF2FF" },
  { id: "fut-gk-donnarumma", name: "Gianluigi Donnarumma", subtitle: "Arquero · PSG / Italia", franchise: "Arqueros", roleTag: "Arquero", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "fut-gk-oblak", name: "Jan Oblak", subtitle: "Arquero · Atlético de Madrid / Eslovenia", franchise: "Arqueros", roleTag: "Arquero", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "fut-gk-dida", name: "Dida", subtitle: "Arquero · AC Milan / Brasil", franchise: "Arqueros", roleTag: "Arquero", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "fut-gk-schmeichel", name: "Peter Schmeichel", subtitle: "Arquero · Man. United / Dinamarca", franchise: "Arqueros", roleTag: "Arquero", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-gk-zoff", name: "Dino Zoff", subtitle: "Arquero · Juventus / Italia", franchise: "Arqueros", roleTag: "Arquero", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "fut-gk-navas", name: "Keylor Navas", subtitle: "Arquero · Real Madrid / Costa Rica", franchise: "Arqueros", roleTag: "Arquero", accent: "#0F766E", bg: "#F0FDFA" },
  { id: "fut-gk-dibu", name: "Emiliano 'Dibu' Martínez", subtitle: "Arquero · Aston Villa / Argentina", franchise: "Arqueros", roleTag: "Arquero", accent: "#0284C7", bg: "#F0F9FF" },
  { id: "fut-gk-ederson", name: "Ederson", subtitle: "Arquero · Man. City / Brasil", franchise: "Arqueros", roleTag: "Arquero", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "fut-gk-higuita", name: "René Higuita", subtitle: "Arquero · Atlético Nacional / Colombia", franchise: "Arqueros", roleTag: "Arquero", accent: "#16A34A", bg: "#F0FDF4" },
  { id: "fut-gk-ospina", name: "David Ospina", subtitle: "Arquero · Selección Colombia", franchise: "Arqueros", roleTag: "Arquero", accent: "#CA8A04", bg: "#FEFCE8" },
];

const DEFENSAS: FutbolEntry[] = [
  { id: "fut-df-maldini", name: "Paolo Maldini", subtitle: "Defensa · AC Milan / Italia", franchise: "Defensas", roleTag: "Defensa", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "fut-df-ramos", name: "Sergio Ramos", subtitle: "Defensa · Real Madrid / España", franchise: "Defensas", roleTag: "Defensa", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "fut-df-puyol", name: "Carles Puyol", subtitle: "Defensa · FC Barcelona / España", franchise: "Defensas", roleTag: "Defensa", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-df-beckenbauer", name: "Franz Beckenbauer", subtitle: "Defensa · Bayern Múnich / Alemania", franchise: "Defensas", roleTag: "Defensa", accent: "#18181B", bg: "#F4F4F5" },
  { id: "fut-df-cafu", name: "Cafú", subtitle: "Lateral · AC Milan / Brasil", franchise: "Defensas", roleTag: "Defensa", accent: "#15803D", bg: "#F0FDF4" },
  { id: "fut-df-rcarlos", name: "Roberto Carlos", subtitle: "Lateral · Real Madrid / Brasil", franchise: "Defensas", roleTag: "Defensa", accent: "#CA8A04", bg: "#FEFCE8" },
  { id: "fut-df-nesta", name: "Alessandro Nesta", subtitle: "Defensa · AC Milan / Italia", franchise: "Defensas", roleTag: "Defensa", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "fut-df-cannavaro", name: "Fabio Cannavaro", subtitle: "Defensa · Balón de Oro / Italia", franchise: "Defensas", roleTag: "Defensa", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "fut-df-vandijk", name: "Virgil van Dijk", subtitle: "Defensa · Liverpool / Países Bajos", franchise: "Defensas", roleTag: "Defensa", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-df-marcelo", name: "Marcelo", subtitle: "Lateral · Real Madrid / Brasil", franchise: "Defensas", roleTag: "Defensa", accent: "#2563EB", bg: "#EFF6FF" },
  { id: "fut-df-lahm", name: "Philipp Lahm", subtitle: "Lateral · Bayern Múnich / Alemania", franchise: "Defensas", roleTag: "Defensa", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "fut-df-terry", name: "John Terry", subtitle: "Defensa · Chelsea / Inglaterra", franchise: "Defensas", roleTag: "Defensa", accent: "#1E40AF", bg: "#EFF6FF" },
  { id: "fut-df-ferdinand", name: "Rio Ferdinand", subtitle: "Defensa · Man. United / Inglaterra", franchise: "Defensas", roleTag: "Defensa", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "fut-df-zanetti", name: "Javier Zanetti", subtitle: "Lateral · Inter de Milán / Argentina", franchise: "Defensas", roleTag: "Defensa", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "fut-df-baresi", name: "Franco Baresi", subtitle: "Defensa · AC Milan / Italia", franchise: "Defensas", roleTag: "Defensa", accent: "#27272A", bg: "#F4F4F5" },
  { id: "fut-df-tsilva", name: "Thiago Silva", subtitle: "Defensa · PSG / Chelsea / Brasil", franchise: "Defensas", roleTag: "Defensa", accent: "#0F766E", bg: "#F0FDFA" },
  { id: "fut-df-cordoba", name: "Iván Ramiro Córdoba", subtitle: "Defensa · Inter de Milán / Colombia", franchise: "Defensas", roleTag: "Defensa", accent: "#CA8A04", bg: "#FEFCE8" },
  { id: "fut-df-yepes", name: "Mario Yepes", subtitle: "Defensa · Capitán Colombia", franchise: "Defensas", roleTag: "Defensa", accent: "#B45309", bg: "#FFFBEB" },
  { id: "fut-df-pique", name: "Gerard Piqué", subtitle: "Defensa · FC Barcelona / España", franchise: "Defensas", roleTag: "Defensa", accent: "#4338CA", bg: "#EEF2FF" },
  { id: "fut-df-alves", name: "Dani Alves", subtitle: "Lateral · FC Barcelona / Brasil", franchise: "Defensas", roleTag: "Defensa", accent: "#15803D", bg: "#F0FDF4" },
  { id: "fut-df-marquinhos", name: "Marquinhos", subtitle: "Defensa · PSG / Brasil", franchise: "Defensas", roleTag: "Defensa", accent: "#1E3A8A", bg: "#EFF6FF" },
  { id: "fut-df-hakimi", name: "Achraf Hakimi", subtitle: "Lateral · PSG / Marruecos", franchise: "Defensas", roleTag: "Defensa", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-df-rudiger", name: "Antonio Rüdiger", subtitle: "Defensa · Real Madrid / Alemania", franchise: "Defensas", roleTag: "Defensa", accent: "#3F3F46", bg: "#F4F4F5" },
  { id: "fut-df-saliba", name: "William Saliba", subtitle: "Defensa · Arsenal / Francia", franchise: "Defensas", roleTag: "Defensa", accent: "#DC2626", bg: "#FEF2F2" },
];

const MEDIOCAMPISTAS: FutbolEntry[] = [
  { id: "fut-mc-zidane", name: "Zinedine Zidane", subtitle: "Mediocampista · Real Madrid / Francia", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "fut-mc-xavi", name: "Xavi Hernández", subtitle: "Mediocampista · FC Barcelona / España", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#4338CA", bg: "#EEF2FF" },
  { id: "fut-mc-iniesta", name: "Andrés Iniesta", subtitle: "Mediocampista · FC Barcelona / España", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-mc-modric", name: "Luka Modrić", subtitle: "Mediocampista · Real Madrid / Croacia", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#2563EB", bg: "#EFF6FF" },
  { id: "fut-mc-kroos", name: "Toni Kroos", subtitle: "Mediocampista · Real Madrid / Alemania", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#18181B", bg: "#F4F4F5" },
  { id: "fut-mc-pirlo", name: "Andrea Pirlo", subtitle: "Mediocampista · AC Milan / Juventus / Italia", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "fut-mc-busquets", name: "Sergio Busquets", subtitle: "Mediocampista · FC Barcelona / España", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#3730A3", bg: "#EEF2FF" },
  { id: "fut-mc-gerrard", name: "Steven Gerrard", subtitle: "Mediocampista · Liverpool / Inglaterra", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-mc-lampard", name: "Frank Lampard", subtitle: "Mediocampista · Chelsea / Inglaterra", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#1E40AF", bg: "#EFF6FF" },
  { id: "fut-mc-scholes", name: "Paul Scholes", subtitle: "Mediocampista · Man. United / Inglaterra", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "fut-mc-matthaus", name: "Lothar Matthäus", subtitle: "Mediocampista · Inter / Alemania", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#27272A", bg: "#F4F4F5" },
  { id: "fut-mc-maradona", name: "Diego Maradona", subtitle: "Enganche · Napoli / Argentina", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#0284C7", bg: "#F0F9FF" },
  { id: "fut-mc-cruyff", name: "Johan Cruyff", subtitle: "Mediocampista · Ajax / Barcelona", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#C2410C", bg: "#FFF7ED" },
  { id: "fut-mc-platini", name: "Michel Platini", subtitle: "Mediocampista · Juventus / Francia", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "fut-mc-kaka", name: "Kaká", subtitle: "Mediocampista · AC Milan / Brasil", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "fut-mc-ronaldinho", name: "Ronaldinho", subtitle: "Mediapunta · FC Barcelona / Brasil", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#15803D", bg: "#F0FDF4" },
  { id: "fut-mc-debruyne", name: "Kevin De Bruyne", subtitle: "Mediocampista · Man. City / Bélgica", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "fut-mc-bellingham", name: "Jude Bellingham", subtitle: "Mediocampista · Real Madrid / Inglaterra", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#27272A", bg: "#F4F4F5" },
  { id: "fut-mc-rodri", name: "Rodri", subtitle: "Mediocampista · Man. City / España", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#0284C7", bg: "#F0F9FF" },
  { id: "fut-mc-valderrama", name: "Carlos 'El Pibe' Valderrama", subtitle: "Mediocampista · Selección Colombia", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#CA8A04", bg: "#FEFCE8" },
  { id: "fut-mc-james", name: "James Rodríguez", subtitle: "Mediocampista · Selección Colombia", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#D97706", bg: "#FFFBEB" },
  { id: "fut-mc-kante", name: "N'Golo Kanté", subtitle: "Mediocampista · Chelsea / Francia", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#1E40AF", bg: "#EFF6FF" },
  { id: "fut-mc-makelele", name: "Claude Makélélé", subtitle: "Mediocampista · Real Madrid / Chelsea", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#3F3F46", bg: "#F4F4F5" },
  { id: "fut-mc-seedorf", name: "Clarence Seedorf", subtitle: "Mediocampista · Ajax / Real Madrid / Milan", franchise: "Mediocampistas", roleTag: "Mediocampista", accent: "#7C2D12", bg: "#FFF7ED" },
];

const DELANTEROS: FutbolEntry[] = [
  { id: "fut-fw-messi", name: "Lionel Messi", subtitle: "Delantero · FC Barcelona / Argentina", franchise: "Delanteros", roleTag: "Delantero", accent: "#0284C7", bg: "#F0F9FF" },
  { id: "fut-fw-cristiano", name: "Cristiano Ronaldo", subtitle: "Delantero · Real Madrid / Portugal", franchise: "Delanteros", roleTag: "Delantero", accent: "#18181B", bg: "#F4F4F5" },
  { id: "fut-fw-pele", name: "Pelé", subtitle: "Delantero · Santos / Brasil", franchise: "Delanteros", roleTag: "Delantero", accent: "#15803D", bg: "#F0FDF4" },
  { id: "fut-fw-r9", name: "Ronaldo Nazário", subtitle: "Delantero · El Fenómeno / Brasil", franchise: "Delanteros", roleTag: "Delantero", accent: "#CA8A04", bg: "#FEFCE8" },
  { id: "fut-fw-mbappe", name: "Kylian Mbappé", subtitle: "Delantero · Real Madrid / Francia", franchise: "Delanteros", roleTag: "Delantero", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "fut-fw-haaland", name: "Erling Haaland", subtitle: "Delantero · Man. City / Noruega", franchise: "Delanteros", roleTag: "Delantero", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "fut-fw-benzema", name: "Karim Benzema", subtitle: "Delantero · Real Madrid / Francia", franchise: "Delanteros", roleTag: "Delantero", accent: "#27272A", bg: "#F4F4F5" },
  { id: "fut-fw-lewandowski", name: "Robert Lewandowski", subtitle: "Delantero · Bayern / Barcelona / Polonia", franchise: "Delanteros", roleTag: "Delantero", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-fw-henry", name: "Thierry Henry", subtitle: "Delantero · Arsenal / Francia", franchise: "Delanteros", roleTag: "Delantero", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "fut-fw-suarez", name: "Luis Suárez", subtitle: "Delantero · FC Barcelona / Uruguay", franchise: "Delanteros", roleTag: "Delantero", accent: "#0369A1", bg: "#F0F9FF" },
  { id: "fut-fw-ibra", name: "Zlatan Ibrahimović", subtitle: "Delantero · AC Milan / PSG / Suecia", franchise: "Delanteros", roleTag: "Delantero", accent: "#3F3F46", bg: "#F4F4F5" },
  { id: "fut-fw-vanbasten", name: "Marco van Basten", subtitle: "Delantero · AC Milan / Países Bajos", franchise: "Delanteros", roleTag: "Delantero", accent: "#C2410C", bg: "#FFF7ED" },
  { id: "fut-fw-romario", name: "Romário", subtitle: "Delantero · Barcelona / Brasil", franchise: "Delanteros", roleTag: "Delantero", accent: "#16A34A", bg: "#F0FDF4" },
  { id: "fut-fw-muller", name: "Gerd Müller", subtitle: "Delantero · Bayern Múnich / Alemania", franchise: "Delanteros", roleTag: "Delantero", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "fut-fw-rooney", name: "Wayne Rooney", subtitle: "Delantero · Man. United / Inglaterra", franchise: "Delanteros", roleTag: "Delantero", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-fw-aguero", name: "Sergio 'Kun' Agüero", subtitle: "Delantero · Man. City / Argentina", franchise: "Delanteros", roleTag: "Delantero", accent: "#0284C7", bg: "#F0F9FF" },
  { id: "fut-fw-neymar", name: "Neymar Jr.", subtitle: "Delantero · Santos / Barcelona / Brasil", franchise: "Delanteros", roleTag: "Delantero", accent: "#15803D", bg: "#F0FDF4" },
  { id: "fut-fw-salah", name: "Mohamed Salah", subtitle: "Delantero · Liverpool / Egipto", franchise: "Delanteros", roleTag: "Delantero", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "fut-fw-vinicius", name: "Vinícius Júnior", subtitle: "Delantero · Real Madrid / Brasil", franchise: "Delanteros", roleTag: "Delantero", accent: "#2563EB", bg: "#EFF6FF" },
  { id: "fut-fw-falcao", name: "Radamel Falcao", subtitle: "Delantero · El Tigre / Colombia", franchise: "Delanteros", roleTag: "Delantero", accent: "#CA8A04", bg: "#FEFCE8" },
  { id: "fut-fw-drogba", name: "Didier Drogba", subtitle: "Delantero · Chelsea / Costa de Marfil", franchise: "Delanteros", roleTag: "Delantero", accent: "#1E40AF", bg: "#EFF6FF" },
  { id: "fut-fw-etoo", name: "Samuel Eto'o", subtitle: "Delantero · Barcelona / Inter / Camerún", franchise: "Delanteros", roleTag: "Delantero", accent: "#15803D", bg: "#F0FDF4" },
  { id: "fut-fw-kane", name: "Harry Kane", subtitle: "Delantero · Bayern / Inglaterra", franchise: "Delanteros", roleTag: "Delantero", accent: "#334155", bg: "#F1F5F9" },
  { id: "fut-fw-lucho", name: "Luis Díaz", subtitle: "Delantero · Liverpool / Colombia", franchise: "Delanteros", roleTag: "Delantero", accent: "#B91C1C", bg: "#FEF2F2" },
];

const EQUIPOS: FutbolEntry[] = [
  { id: "fut-eq-rm", name: "Real Madrid", subtitle: "España · LaLiga", franchise: "Equipos", roleTag: "Club", accent: "#27272A", bg: "#F4F4F5" },
  { id: "fut-eq-fcb", name: "FC Barcelona", subtitle: "España · LaLiga", franchise: "Equipos", roleTag: "Club", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "fut-eq-bayern", name: "Bayern Múnich", subtitle: "Alemania · Bundesliga", franchise: "Equipos", roleTag: "Club", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-eq-mancity", name: "Manchester City", subtitle: "Inglaterra · Premier League", franchise: "Equipos", roleTag: "Club", accent: "#0284C7", bg: "#F0F9FF" },
  { id: "fut-eq-liverpool", name: "Liverpool", subtitle: "Inglaterra · Premier League", franchise: "Equipos", roleTag: "Club", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "fut-eq-manutd", name: "Manchester United", subtitle: "Inglaterra · Premier League", franchise: "Equipos", roleTag: "Club", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "fut-eq-arsenal", name: "Arsenal", subtitle: "Inglaterra · Premier League", franchise: "Equipos", roleTag: "Club", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-eq-chelsea", name: "Chelsea", subtitle: "Inglaterra · Premier League", franchise: "Equipos", roleTag: "Club", accent: "#1E40AF", bg: "#EFF6FF" },
  { id: "fut-eq-milan", name: "AC Milan", subtitle: "Italia · Serie A", franchise: "Equipos", roleTag: "Club", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "fut-eq-inter", name: "Inter de Milán", subtitle: "Italia · Serie A", franchise: "Equipos", roleTag: "Club", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "fut-eq-juve", name: "Juventus", subtitle: "Italia · Serie A", franchise: "Equipos", roleTag: "Club", accent: "#18181B", bg: "#F4F4F5" },
  { id: "fut-eq-psg", name: "Paris Saint-Germain", subtitle: "Francia · Ligue 1", franchise: "Equipos", roleTag: "Club", accent: "#1E3A8A", bg: "#EFF6FF" },
  { id: "fut-eq-atleti", name: "Atlético de Madrid", subtitle: "España · LaLiga", franchise: "Equipos", roleTag: "Club", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-eq-bvb", name: "Borussia Dortmund", subtitle: "Alemania · Bundesliga", franchise: "Equipos", roleTag: "Club", accent: "#CA8A04", bg: "#FEFCE8" },
  { id: "fut-eq-ajax", name: "Ajax", subtitle: "Países Bajos · Eredivisie", franchise: "Equipos", roleTag: "Club", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "fut-eq-porto", name: "FC Porto", subtitle: "Portugal · Primeira Liga", franchise: "Equipos", roleTag: "Club", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "fut-eq-benfica", name: "SL Benfica", subtitle: "Portugal · Primeira Liga", franchise: "Equipos", roleTag: "Club", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-eq-leverkusen", name: "Bayer Leverkusen", subtitle: "Alemania · Bundesliga", franchise: "Equipos", roleTag: "Club", accent: "#18181B", bg: "#F4F4F5" },
  { id: "fut-eq-boca", name: "Boca Juniors", subtitle: "Argentina · Liga Profesional", franchise: "Equipos", roleTag: "Club", accent: "#1E40AF", bg: "#EFF6FF" },
  { id: "fut-eq-river", name: "River Plate", subtitle: "Argentina · Liga Profesional", franchise: "Equipos", roleTag: "Club", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "fut-eq-flamengo", name: "Flamengo", subtitle: "Brasil · Brasileirão", franchise: "Equipos", roleTag: "Club", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "fut-eq-palmeiras", name: "Palmeiras", subtitle: "Brasil · Brasileirão", franchise: "Equipos", roleTag: "Club", accent: "#15803D", bg: "#F0FDF4" },
  { id: "fut-eq-saopaulo", name: "São Paulo", subtitle: "Brasil · Brasileirão", franchise: "Equipos", roleTag: "Club", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-eq-penarol", name: "Peñarol", subtitle: "Uruguay · Campeonato Uruguayo", franchise: "Equipos", roleTag: "Club", accent: "#CA8A04", bg: "#FEFCE8" },
  { id: "fut-eq-nacional-uy", name: "Nacional (URU)", subtitle: "Uruguay · Campeonato Uruguayo", franchise: "Equipos", roleTag: "Club", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "fut-eq-atlnacional", name: "Atlético Nacional", subtitle: "Colombia · Liga BetPlay", franchise: "Equipos", roleTag: "Club", accent: "#16A34A", bg: "#F0FDF4" },
  { id: "fut-eq-millonarios", name: "Millonarios", subtitle: "Colombia · Liga BetPlay", franchise: "Equipos", roleTag: "Club", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "fut-eq-america-co", name: "América de Cali", subtitle: "Colombia · Liga BetPlay", franchise: "Equipos", roleTag: "Club", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "fut-eq-junior", name: "Junior de Barranquilla", subtitle: "Colombia · Liga BetPlay", franchise: "Equipos", roleTag: "Club", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-eq-santafe", name: "Independiente Santa Fe", subtitle: "Colombia · Liga BetPlay", franchise: "Equipos", roleTag: "Club", accent: "#991B1B", bg: "#FEF2F2" },
  { id: "fut-eq-cali", name: "Deportivo Cali", subtitle: "Colombia · Liga BetPlay", franchise: "Equipos", roleTag: "Club", accent: "#15803D", bg: "#F0FDF4" },
  { id: "fut-eq-intermiami", name: "Inter Miami", subtitle: "Estados Unidos · MLS", franchise: "Equipos", roleTag: "Club", accent: "#3F3F46", bg: "#F4F4F5" },
];

const LIGAS: FutbolEntry[] = [
  { id: "fut-lg-premier", name: "Premier League", subtitle: "Inglaterra · 1ª División", franchise: "Ligas", roleTag: "Liga", accent: "#4338CA", bg: "#EEF2FF" },
  { id: "fut-lg-laliga", name: "LaLiga EA Sports", subtitle: "España · 1ª División", franchise: "Ligas", roleTag: "Liga", accent: "#DC2626", bg: "#FEF2F2" },
  { id: "fut-lg-seriea", name: "Serie A", subtitle: "Italia · 1ª División", franchise: "Ligas", roleTag: "Liga", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "fut-lg-bundesliga", name: "Bundesliga", subtitle: "Alemania · 1ª División", franchise: "Ligas", roleTag: "Liga", accent: "#B91C1C", bg: "#FEF2F2" },
  { id: "fut-lg-ligue1", name: "Ligue 1", subtitle: "Francia · 1ª División", franchise: "Ligas", roleTag: "Liga", accent: "#1E3A8A", bg: "#EFF6FF" },
  { id: "fut-lg-betplay", name: "Liga BetPlay Dimayor", subtitle: "Colombia · 1ª División", franchise: "Ligas", roleTag: "Liga", accent: "#CA8A04", bg: "#FEFCE8" },
  { id: "fut-lg-argentina", name: "Liga Profesional Argentina", subtitle: "Argentina · 1ª División", franchise: "Ligas", roleTag: "Liga", accent: "#0284C7", bg: "#F0F9FF" },
  { id: "fut-lg-brasileirao", name: "Brasileirão Série A", subtitle: "Brasil · 1ª División", franchise: "Ligas", roleTag: "Liga", accent: "#15803D", bg: "#F0FDF4" },
  { id: "fut-lg-eredivisie", name: "Eredivisie", subtitle: "Países Bajos · 1ª División", franchise: "Ligas", roleTag: "Liga", accent: "#C2410C", bg: "#FFF7ED" },
  { id: "fut-lg-primeira", name: "Primeira Liga", subtitle: "Portugal · 1ª División", franchise: "Ligas", roleTag: "Liga", accent: "#0F766E", bg: "#F0FDFA" },
  { id: "fut-lg-mls", name: "MLS", subtitle: "Estados Unidos / Canadá", franchise: "Ligas", roleTag: "Liga", accent: "#27272A", bg: "#F4F4F5" },
  { id: "fut-lg-ligamx", name: "Liga MX", subtitle: "México · 1ª División", franchise: "Ligas", roleTag: "Liga", accent: "#15803D", bg: "#F0FDF4" },
  { id: "fut-lg-saudi", name: "Saudi Pro League", subtitle: "Arabia Saudita", franchise: "Ligas", roleTag: "Liga", accent: "#047857", bg: "#ECFDF5" },
  { id: "fut-lg-championship", name: "EFL Championship", subtitle: "Inglaterra · 2ª División", franchise: "Ligas", roleTag: "Liga", accent: "#334155", bg: "#F1F5F9" },
  { id: "fut-lg-ucl", name: "UEFA Champions League", subtitle: "Europa · Torneos de Clubes", franchise: "Ligas", roleTag: "Liga", accent: "#1E3A8A", bg: "#EFF6FF" },
  { id: "fut-lg-libertadores", name: "Copa Libertadores", subtitle: "CONMEBOL · Sudamérica", franchise: "Ligas", roleTag: "Liga", accent: "#92400E", bg: "#FFFBEB" },
  { id: "fut-lg-sudamericana", name: "Copa Sudamericana", subtitle: "CONMEBOL · Sudamérica", franchise: "Ligas", roleTag: "Liga", accent: "#1D4ED8", bg: "#EFF6FF" },
  { id: "fut-lg-uel", name: "UEFA Europa League", subtitle: "Europa · Torneos de Clubes", franchise: "Ligas", roleTag: "Liga", accent: "#C2410C", bg: "#FFF7ED" },
  { id: "fut-lg-mundial", name: "Copa del Mundo FIFA", subtitle: "Selecciones · Mundial", franchise: "Ligas", roleTag: "Liga", accent: "#B45309", bg: "#FFFBEB" },
  { id: "fut-lg-euro-copa", name: "Eurocopa & Copa América", subtitle: "Selecciones · Continentales", franchise: "Ligas", roleTag: "Liga", accent: "#0369A1", bg: "#F0F9FF" },
];

function toDraftItems(entries: FutbolEntry[]): DraftItem[] {
  return entries.map((e) => ({
    id: e.id,
    name: e.name,
    subtitle: e.subtitle,
    franchise: e.franchise,
    roleTag: e.roleTag,
    imageUrl: buildCuratedAvatar(e.name, e.franchise, e.accent, e.bg),
  }));
}

export const FUTBOL_ARQUEROS_DATASET = toDraftItems(ARQUEROS);
export const FUTBOL_DEFENSAS_DATASET = toDraftItems(DEFENSAS);
export const FUTBOL_MEDIOS_DATASET = toDraftItems(MEDIOCAMPISTAS);
export const FUTBOL_DELANTEROS_DATASET = toDraftItems(DELANTEROS);
export const FUTBOL_TODOS_DATASET = [
  ...FUTBOL_ARQUEROS_DATASET,
  ...FUTBOL_DEFENSAS_DATASET,
  ...FUTBOL_MEDIOS_DATASET,
  ...FUTBOL_DELANTEROS_DATASET,
];
export const FUTBOL_EQUIPOS_DATASET = toDraftItems(EQUIPOS);
export const FUTBOL_LIGAS_DATASET = toDraftItems(LIGAS);
