import { create } from "zustand";
import {
  DraftItem,
  fetchDraftPool,
  ThemeCategoryId,
} from "@/services/themes";
import {
  advanceMatchWinner,
  BracketMatch,
  buildBracketFromParticipants,
  buildDefaultSlotCriteria,
  buildTurnOrder,
  CriteriaMode,
  DraftOrderMode,
  DraftPlayer,
  drawTableCards,
  GameMode,
  getContextualCriteriaConfig,
  getCriterionForSlot,
  mapCriterionToRoleTag,
  PlayerCount,
  PoolSize,
  seedDraftPlayersIntoBracket,
  TableCardCount,
} from "@/lib/torneosEngine";
import { shuffleArray } from "@/services/themes/http";

export type TorneosPhase =
  | "lobby"
  | "loading"
  | "draft"
  | "comparison"
  | "bracket";

const EMPTY_SUBTHEMES_BY_CATEGORY: Record<ThemeCategoryId, string[]> = {
  futbol: [],
  colombia: [],
  cine_series: [],
  videojuegos: [],
  anime: [],
  pokemon: [],
  superheroes: [],
  poderes: [],
  custom: [],
};

function buildSyncedCriteria(
  category: ThemeCategoryId,
  subThemes: string[],
  poolSize: PoolSize,
  playerCount: PlayerCount
): {
  criteriaMode: CriteriaMode;
  singleCriterion: string;
  slotCriteria: string[];
} {
  const picks = Math.floor(poolSize / playerCount);
  const cfg = getContextualCriteriaConfig(category, subThemes);
  return {
    criteriaMode: cfg.preferPerSlot ? "per_slot" : "single",
    singleCriterion: cfg.recommendedSingle,
    slotCriteria: buildDefaultSlotCriteria(picks, category, subThemes),
  };
}

interface TorneosState {
  // Config
  activeCategory: ThemeCategoryId;
  subThemesByCategory: Record<ThemeCategoryId, string[]>;
  selectedSubThemes: string[];
  extraItemsByCategory: Partial<Record<ThemeCategoryId, DraftItem[]>>;
  customText: string;
  poolSize: PoolSize;
  playerCount: PlayerCount;
  tableCardCount: TableCardCount;
  playerNames: string[];
  gameMode: GameMode;
  draftOrderMode: DraftOrderMode;
  showImages: boolean;
  frikiMode: boolean;
  criteriaMode: CriteriaMode;
  singleCriterion: string;
  slotCriteria: string[];

  // Runtime
  phase: TorneosPhase;
  errorMessage: string | null;
  warnings: string[];
  deck: DraftItem[];

  // Draft state
  players: DraftPlayer[];
  tableCards: DraftItem[];
  usedIds: string[];
  seenOnTableIds: string[];
  turnOrder: number[];
  currentTurnIndex: number;

  // Comparison state
  positionWinners: Record<number, number | null>;

  // Bracket state
  bracketOrigin: "direct" | "draft";
  bracketRounds: BracketMatch[][];

  // Actions - Lobby
  setActiveCategory: (category: ThemeCategoryId) => void;
  toggleSubTheme: (subThemeId: string) => void;
  addSubTheme: (subThemeId: string) => void;
  removeSubTheme: (subThemeId: string) => void;
  setSubThemesForCategory: (
    categorySubThemeIds: string[],
    selectAll: boolean
  ) => void;
  clearCategorySubThemes: () => void;
  addExtraItem: (item: DraftItem) => void;
  removeExtraItem: (itemId: string) => void;
  setCustomText: (text: string) => void;
  setPoolSize: (size: PoolSize) => void;
  setPlayerCount: (count: PlayerCount) => void;
  setTableCardCount: (count: TableCardCount) => void;
  setPlayerName: (index: number, name: string) => void;
  setGameMode: (mode: GameMode) => void;
  setDraftOrderMode: (mode: DraftOrderMode) => void;
  setShowImages: (show: boolean) => void;
  setFrikiMode: (enabled: boolean) => void;
  setCriteriaMode: (mode: CriteriaMode) => void;
  setSingleCriterion: (criterion: string) => void;
  setSlotCriterion: (slotIndex: number, criterion: string) => void;
  randomizeSlotCriteria: () => void;

  // Actions - Game Lifecycle
  startGame: () => Promise<void>;
  pickCard: (item: DraftItem) => void;
  rerollTable: () => void;
  setPositionWinner: (roundIndex: number, playerIndex: number | null) => void;
  launchFinalBracket: () => void;
  voteBracketMatch: (
    roundIndex: number,
    matchIndex: number,
    side: "A" | "B"
  ) => void;
  backToComparison: () => void;
  resetToLobby: () => void;
  resetAllSession: () => void;
  clearError: () => void;
}

const DEFAULT_NAMES = ["Jugador 1", "Jugador 2", "Jugador 3", "Jugador 4"];
const EMPTY_NAMES = ["", "", "", ""];

function buildFreshInitialState() {
  return {
    activeCategory: "futbol" as ThemeCategoryId,
    subThemesByCategory: { ...EMPTY_SUBTHEMES_BY_CATEGORY },
    selectedSubThemes: [] as string[],
    extraItemsByCategory: {} as Partial<Record<ThemeCategoryId, DraftItem[]>>,
    customText: "",
    poolSize: 16 as PoolSize,
    playerCount: 2 as PlayerCount,
    tableCardCount: 4 as TableCardCount,
    playerNames: [...EMPTY_NAMES],
    gameMode: "draft" as GameMode,
    draftOrderMode: "snake" as DraftOrderMode,
    showImages: true,
    frikiMode: true,
    criteriaMode: "per_slot" as CriteriaMode,
    singleCriterion: "Mejor en su prime",
    slotCriteria: buildDefaultSlotCriteria(8, "futbol", []),

    phase: "lobby" as TorneosPhase,
    errorMessage: null as string | null,
    warnings: [] as string[],
    deck: [] as DraftItem[],

    players: [] as DraftPlayer[],
    tableCards: [] as DraftItem[],
    usedIds: [] as string[],
    seenOnTableIds: [] as string[],
    turnOrder: [] as number[],
    currentTurnIndex: 0,

    positionWinners: {} as Record<number, number | null>,
    bracketOrigin: "direct" as "direct" | "draft",
    bracketRounds: [] as BracketMatch[][],
  };
}

export const useTorneosStore = create<TorneosState>()((set, get) => ({
  ...buildFreshInitialState(),

  setActiveCategory: (category) =>
    set((state) => {
      const nextSelected = state.subThemesByCategory?.[category] ?? [];
      return {
        activeCategory: category,
        selectedSubThemes: [...nextSelected],
        ...buildSyncedCriteria(
          category,
          nextSelected,
          state.poolSize,
          state.playerCount
        ),
        errorMessage: null,
      };
    }),

      toggleSubTheme: (subThemeId) =>
        set((state) => {
          const current = state.selectedSubThemes;
          const exists = current.includes(subThemeId);
          const next = exists
            ? current.filter((id) => id !== subThemeId)
            : [...current, subThemeId];
          return {
            selectedSubThemes: next,
            subThemesByCategory: {
              ...state.subThemesByCategory,
              [state.activeCategory]: next,
            },
            ...buildSyncedCriteria(
              state.activeCategory,
              next,
              state.poolSize,
              state.playerCount
            ),
            errorMessage: null,
          };
        }),

      addSubTheme: (subThemeId) =>
        set((state) => {
          if (state.selectedSubThemes.includes(subThemeId)) {
            return state;
          }
          const next = [...state.selectedSubThemes, subThemeId];
          return {
            selectedSubThemes: next,
            subThemesByCategory: {
              ...state.subThemesByCategory,
              [state.activeCategory]: next,
            },
            ...buildSyncedCriteria(
              state.activeCategory,
              next,
              state.poolSize,
              state.playerCount
            ),
            errorMessage: null,
          };
        }),

      removeSubTheme: (subThemeId) =>
        set((state) => {
          const next = state.selectedSubThemes.filter((id) => id !== subThemeId);
          return {
            selectedSubThemes: next,
            subThemesByCategory: {
              ...state.subThemesByCategory,
              [state.activeCategory]: next,
            },
            ...buildSyncedCriteria(
              state.activeCategory,
              next,
              state.poolSize,
              state.playerCount
            ),
            errorMessage: null,
          };
        }),

      setSubThemesForCategory: (categorySubThemeIds, selectAll) =>
        set((state) => {
          const next = selectAll ? [...categorySubThemeIds] : [];
          return {
            selectedSubThemes: next,
            subThemesByCategory: {
              ...state.subThemesByCategory,
              [state.activeCategory]: next,
            },
            ...buildSyncedCriteria(
              state.activeCategory,
              next,
              state.poolSize,
              state.playerCount
            ),
            errorMessage: null,
          };
        }),

      clearCategorySubThemes: () =>
        set((state) => ({
          selectedSubThemes: [],
          subThemesByCategory: {
            ...state.subThemesByCategory,
            [state.activeCategory]: [],
          },
          extraItemsByCategory: {
            ...state.extraItemsByCategory,
            [state.activeCategory]: [],
          },
          errorMessage: null,
        })),

      addExtraItem: (item) =>
        set((state) => {
          const current = state.extraItemsByCategory[state.activeCategory] ?? [];
          if (current.some((x) => x.id === item.id)) return state;
          return {
            extraItemsByCategory: {
              ...state.extraItemsByCategory,
              [state.activeCategory]: [...current, item],
            },
            errorMessage: null,
          };
        }),

      removeExtraItem: (itemId) =>
        set((state) => {
          const current = state.extraItemsByCategory[state.activeCategory] ?? [];
          return {
            extraItemsByCategory: {
              ...state.extraItemsByCategory,
              [state.activeCategory]: current.filter((x) => x.id !== itemId),
            },
            errorMessage: null,
          };
        }),

      setCustomText: (text) => set({ customText: text, errorMessage: null }),
      setPoolSize: (size) =>
        set((state) => {
          const picks = Math.floor(size / state.playerCount);
          const defaults = buildDefaultSlotCriteria(
            picks,
            state.activeCategory,
            state.selectedSubThemes
          );
          const nextSlots = defaults.map(
            (fallback, idx) => state.slotCriteria[idx] || fallback
          );
          return { poolSize: size, slotCriteria: nextSlots };
        }),
      setPlayerCount: (count) =>
        set((state) => {
          const picks = Math.floor(state.poolSize / count);
          const defaults = buildDefaultSlotCriteria(
            picks,
            state.activeCategory,
            state.selectedSubThemes
          );
          const nextSlots = defaults.map(
            (fallback, idx) => state.slotCriteria[idx] || fallback
          );
          return { playerCount: count, slotCriteria: nextSlots };
        }),
      setTableCardCount: (count) => set({ tableCardCount: count }),

      setPlayerName: (index, name) =>
        set((state) => {
          const next = [...state.playerNames];
          next[index] = name;
          return { playerNames: next };
        }),

      setGameMode: (mode) => set({ gameMode: mode }),
      setDraftOrderMode: (mode) => set({ draftOrderMode: mode }),
      setShowImages: (show) => set({ showImages: show }),
      setFrikiMode: (enabled) => set({ frikiMode: enabled }),
      setCriteriaMode: (mode) => set({ criteriaMode: mode }),
      setSingleCriterion: (criterion) => set({ singleCriterion: criterion }),
      setSlotCriterion: (slotIndex, criterion) =>
        set((state) => {
          const next = [...state.slotCriteria];
          next[slotIndex] = criterion;
          return { slotCriteria: next };
        }),
      randomizeSlotCriteria: () =>
        set((state) => {
          const picks = Math.floor(state.poolSize / state.playerCount);
          const cfg = getContextualCriteriaConfig(
            state.activeCategory,
            state.selectedSubThemes
          );
          const pool = shuffleArray(cfg.presets.filter((c) => c !== "Libre"));
          const next = Array.from(
            { length: picks },
            (_, idx) => pool[idx % pool.length]
          );
          return { slotCriteria: next };
        }),
      clearError: () => set({ errorMessage: null }),

      startGame: async () => {
        const state = get();
        const activeSubThemes =
          state.subThemesByCategory?.[state.activeCategory] ??
          state.selectedSubThemes;
        const extraItems =
          state.extraItemsByCategory?.[state.activeCategory] ?? [];

        if (activeSubThemes.length === 0 && extraItems.length === 0) {
          set({
            errorMessage:
              "Añade al menos una franquicia o elemento en tu selección antes de iniciar.",
          });
          return;
        }

        set({ phase: "loading", errorMessage: null, warnings: [] });

        try {
          const { items, warnings } = await fetchDraftPool(
            activeSubThemes,
            state.customText,
            extraItems,
            { includeDeepCuts: state.frikiMode }
          );

          const requiredMinimum =
            state.gameMode === "bracket"
              ? state.poolSize
              : Math.floor(state.poolSize / state.playerCount) *
                state.playerCount;

          if (items.length < requiredMinimum) {
            set({
              phase: "lobby",
              errorMessage: `Se encontraron ${items.length} elementos válidos, pero necesitas al menos ${requiredMinimum} para este tamaño de torneo. Añade más franquicias o reduce el tamaño a ${items.length >= 16 ? "16" : "8"}.`,
            });
            return;
          }

          if (state.gameMode === "bracket") {
            const bracketItems = items.slice(0, state.poolSize).map((item) => ({
              item,
            }));
            const rounds = buildBracketFromParticipants(bracketItems);

            set({
              phase: "bracket",
              deck: items,
              warnings,
              bracketOrigin: "direct",
              bracketRounds: rounds,
              players: [],
              tableCards: [],
              usedIds: [],
              seenOnTableIds: [],
              turnOrder: [],
              currentTurnIndex: 0,
              positionWinners: {},
            });
            return;
          }

          const players: DraftPlayer[] = Array.from(
            { length: state.playerCount },
            (_, idx) => ({
              id: `player-${idx}`,
              name: state.playerNames[idx]?.trim() || DEFAULT_NAMES[idx],
              picks: [],
              rerollsLeft: 2,
            })
          );

          const turnOrder = buildTurnOrder(
            state.playerCount,
            state.poolSize,
            state.draftOrderMode
          );

          const firstCriterion = getCriterionForSlot(
            state.criteriaMode,
            state.singleCriterion,
            state.slotCriteria,
            0
          );
          const { cards, nextSeenIds } = drawTableCards(
            items,
            [],
            [],
            [],
            state.tableCardCount ?? 4,
            mapCriterionToRoleTag(firstCriterion)
          );

          set({
            phase: "draft",
            deck: items,
            warnings,
            players,
            tableCards: cards,
            usedIds: [],
            seenOnTableIds: nextSeenIds,
            turnOrder,
            currentTurnIndex: 0,
            positionWinners: {},
            bracketRounds: [],
          });
        } catch (err) {
          set({
            phase: "lobby",
            errorMessage:
              err instanceof Error
                ? err.message
                : "No se pudo cargar la partida. Inténtalo de nuevo.",
          });
        }
      },

      pickCard: (item) => {
        const state = get();
        if (state.phase !== "draft") return;

        const activePlayerIdx = state.turnOrder[state.currentTurnIndex];
        if (activePlayerIdx === undefined) return;

        const updatedPlayers = state.players.map((p, idx) =>
          idx === activePlayerIdx
            ? { ...p, picks: [...p.picks, item] }
            : p
        );
        const nextUsedIds = [...state.usedIds, item.id];
        const nextTurnIndex = state.currentTurnIndex + 1;

        if (nextTurnIndex >= state.turnOrder.length) {
          set({
            players: updatedPlayers,
            usedIds: nextUsedIds,
            tableCards: [],
            currentTurnIndex: nextTurnIndex,
            phase: "comparison",
            positionWinners: {},
          });
          return;
        }

        const currentIds = state.tableCards.map((c) => c.id);
        const nextRoundSlot = Math.floor(nextTurnIndex / state.players.length);
        const nextCriterion = getCriterionForSlot(
          state.criteriaMode,
          state.singleCriterion,
          state.slotCriteria,
          nextRoundSlot
        );
        const { cards, nextSeenIds } = drawTableCards(
          state.deck,
          nextUsedIds,
          state.seenOnTableIds,
          currentIds,
          state.tableCardCount ?? 4,
          mapCriterionToRoleTag(nextCriterion)
        );

        set({
          players: updatedPlayers,
          usedIds: nextUsedIds,
          tableCards: cards,
          seenOnTableIds: nextSeenIds,
          currentTurnIndex: nextTurnIndex,
        });
      },

      rerollTable: () => {
        const state = get();
        if (state.phase !== "draft") return;

        const activePlayerIdx = state.turnOrder[state.currentTurnIndex];
        const activePlayer = state.players[activePlayerIdx];
        if (!activePlayer || activePlayer.rerollsLeft <= 0) return;

        const remainingCount = state.deck.length - state.usedIds.length;
        if (remainingCount <= state.tableCards.length) return;

        const currentIds = state.tableCards.map((c) => c.id);
        const currentRoundSlot = Math.floor(
          state.currentTurnIndex / state.players.length
        );
        const currentCriterion = getCriterionForSlot(
          state.criteriaMode,
          state.singleCriterion,
          state.slotCriteria,
          currentRoundSlot
        );
        const { cards, nextSeenIds } = drawTableCards(
          state.deck,
          state.usedIds,
          state.seenOnTableIds,
          currentIds,
          state.tableCardCount ?? 4,
          mapCriterionToRoleTag(currentCriterion)
        );

        const updatedPlayers = state.players.map((p, idx) =>
          idx === activePlayerIdx
            ? { ...p, rerollsLeft: p.rerollsLeft - 1 }
            : p
        );

        set({
          players: updatedPlayers,
          tableCards: cards,
          seenOnTableIds: nextSeenIds,
        });
      },

      setPositionWinner: (roundIndex, playerIndex) =>
        set((state) => ({
          positionWinners: {
            ...state.positionWinners,
            [roundIndex]:
              state.positionWinners[roundIndex] === playerIndex
                ? null
                : playerIndex,
          },
        })),

      launchFinalBracket: () => {
        const state = get();
        if (state.players.length === 0) return;
        const rounds = seedDraftPlayersIntoBracket(
          state.players,
          state.criteriaMode === "per_slot"
        );
        set({
          phase: "bracket",
          bracketOrigin: "draft",
          bracketRounds: rounds,
        });
      },

      voteBracketMatch: (roundIndex, matchIndex, side) =>
        set((state) => ({
          bracketRounds: advanceMatchWinner(
            state.bracketRounds,
            roundIndex,
            matchIndex,
            side
          ),
        })),

      backToComparison: () =>
        set((state) =>
          state.bracketOrigin === "draft" ? { phase: "comparison" } : state
        ),

      resetToLobby: () =>
        set({
          phase: "lobby",
          errorMessage: null,
          warnings: [],
          players: [],
          tableCards: [],
          usedIds: [],
          seenOnTableIds: [],
          turnOrder: [],
          currentTurnIndex: 0,
          positionWinners: {},
          bracketRounds: [],
        }),

      resetAllSession: () => set(buildFreshInitialState()),
}));
