# Especificación de Base de Datos Maestra — Edición Extendida (Torneos, Grid 3×3 & Higher or Lower)

> **INSTRUCCIÓN PARA EL AGENTE DE IA (ANTIGRAVITY):**
> Este documento contiene el catálogo maestro extendido de **30 Animes** y **30 Videojuegos** (clásicos y modernos) preparado para alimentar múltiples minijuegos: **Torneos/Draft**, **Grid 3×3 (Immaculate Grid)** y **Higher or Lower (Nivel de Poder)**.
>
> 1. Utiliza el **Esquema TypeScript** de la Sección 1 para tipar la base de datos (`src/data/catalog/`).
> 2. **Sintaxis de Metadatos en Corchetes:** Cada personaje incluye al final un bloque estructurado:
>    `[tags: tag1, tag2, ... | aliases: Alias 1, Alias 2 | power: 3800 | image: https://...]`
>    *(Los campos `aliases` e `image` son opcionales; `tags` y `power` son obligatorios).*
> 3. **Regla de Expansión Masiva (50 a 70+ personajes):** Para los universos en tabla resumida, expande cada personaje aplicando estrictamente la **Taxonomía de Tags** de la Sección 1.2 y asignando un `power` coherente (1–10000) y `aliases` comunes.

---

## 1. Esquema de Datos y Taxonomía de Tags

### 1.1. TypeScript Interface

```ts
export type CategoryType = 'anime' | 'videogame';
export type EraType = 'classic' | 'modern';
export type CharacterRole = 'main' | 'secondary' | 'antagonist' | 'deep_cut';

export interface CharacterEntry {
  id: string;                 // Slug único: ej. "itachi-uchiha"
  name: string;               // Nombre oficial
  role: CharacterRole;        // "main" | "secondary" | "antagonist" | "deep_cut"
  description: string;        // Descripción corta (1 línea)
  tags: string[];             // Tags verificados para Grid 3x3
  aliases?: string[];         // Nombres cortos / apodos aceptados en autocomplete
  power: number;              // Escala 1 a 10000 para Higher or Lower
  imageUrl?: string | null;   // URL de retrato (API o fallback minimalista)
}

export interface FranchiseEntry {
  id: string;
  title: string;
  category: CategoryType;
  era: EraType;
  releaseYear: number;
  synopsis: string;
  targetCount: number;
  characters: CharacterEntry[];
}
```

### 1.2. Taxonomía Oficial de Tags (Grid 3×3)

* **Tags Globales (Animes y Videojuegos):**
  * **Rol:** `protag` (Héroe / Aliado / Jugable) · `villain` (Villano / Jefe / Antagonista). *Personajes redimidos o anti-héroes pueden llevar ambos.*
  * **Combate:** `weapon` (usa espada, arma de fuego o herramienta física) · `power_energy` (usa magia, energía, ki, chakra, Stand o poder elemental).
  * **Apariencia (Solo Anime):** `dark_hair` (cabello negro, café oscuro, azul/morado oscuro) · `light_hair` (rubio, blanco, plateado, celeste claro).
  * **Época (Solo Videojuegos):** `classic` (debut o saga pre-2010) · `modern` (debut o entrega principal 2010+). *Sagas vigentes en ambas eras llevan ambos.*
* **Tags Exclusivos por Universo:**
  * **Naruto:** `leaf`, `akatsuki`, `uchiha`, `kage_sannin`, `dojutsu`, `jinchuriki`
  * **Dragon Ball:** `saiyan`, `god_fusion`, `android_bio`, `earth_namek`, `golden_silver`
  * **One Piece:** `strawhat`, `yonko_legend`, `marine_wg`, `devil_fruit`, `conqueror`, `elemental`
  * **Jujutsu Kaisen / Demon Slayer:** `elite` (Pilar / Grado Especial / Luna Superior), `elemental`

### 1.3. Escala de Poder Referencial (`power`: 1 – 10000)
* `100 – 1000`: Humanos normales, estrategas sin poderes o personajes cómicos.
* `1001 – 3000`: Soldados de élite, ninjas/cazadores promedio, agentes tácticos.
* `3001 – 5500`: Capitanes, Pilares, Akatsuki, Kages, Jefes de saga, Almirantes.
* `5501 – 8000`: Yonkos, Grados Especiales top, semidioses, seres planetarios.
* `8001 – 10000`: Dioses de la Destrucción, entidades cósmicas, omnipotentes.

---

## 2. Catálogo Maestro de Animes (30 Franquicias — 50 a 70+ Personajes c/u)

### 2.1. Dragon Ball (Clásico / Z / Super / GT) — `classic` (1989) | Meta: `70 personajes`
* **Sinopsis:** Guerreros saiyajin y defensores de la Tierra protegen el multiverso de amenazas cósmicas mediante artes marciales y las Esferas del Dragón.
* **Personajes (70):**
  1. **Son Goku** (`main`): Saiyajin criado en la Tierra que busca superar constantemente sus límites. [tags: protag, power_energy, dark_hair, saiyan, god_fusion, golden_silver | aliases: Goku, Kakarotto | power: 9200]
  2. **Vegeta** (`main`): Orgulloso príncipe de los saiyajin y eterno rival de Goku. [tags: protag, villain, power_energy, dark_hair, saiyan, god_fusion, golden_silver | aliases: Príncipe Vegeta | power: 9100]
  3. **Son Gohan** (`main`): Hijo mayor de Goku con un potencial oculto devastador. [tags: protag, power_energy, dark_hair, saiyan, golden_silver | aliases: Gohan, Gohan Bestia | power: 8900]
  4. **Piccolo** (`main`): Guerrero namekiano, antiguo enemigo y mentor de Gohan. [tags: protag, villain, power_energy, earth_namek | aliases: Piccolo Jr, Orange Piccolo | power: 8400]
  5. **Trunks del Futuro** (`main`): Espadachín viajero del tiempo hijo de Vegeta y Bulma. [tags: protag, weapon, power_energy, light_hair, saiyan, golden_silver | aliases: Trunks, Future Trunks | power: 7600]
  6. **Bulma** (`secondary`): Genio científica y creadora del Radar del Dragón. [tags: protag, weapon, light_hair, earth_namek | aliases: Bulma Brief | power: 250]
  7. **Krillin** (`secondary`): El humano más fuerte y mejor amigo de la infancia de Goku. [tags: protag, power_energy, earth_namek | aliases: Krilin | power: 3200]
  8. **Freezer** (`antagonist`): Emperador galáctico responsable de la destrucción del planeta Vegeta. [tags: villain, power_energy, golden_silver | aliases: Frieza, Black Freezer | power: 9400]
  9. **Cell** (`antagonist`): Bioandroide creado por el Dr. Gero que busca la perfección absoluta. [tags: villain, power_energy, android_bio | aliases: Cell Perfecto | power: 6800]
  10. **Majin Buu** (`antagonist`): Entidad mágica ancestral de poder destructivo incalculable. [tags: villain, protag, power_energy | aliases: Buu, Kid Buu | power: 7500]
  11. **Androide 18** (`secondary`): Ciborg de energía ilimitada y esposa de Krillin. [tags: protag, villain, power_energy, light_hair, android_bio | aliases: 18, Lazuli | power: 5800]
  12. **Androide 17** (`secondary`): Hermano gemelo de 18, guardabosques y ganador del Torneo del Poder. [tags: protag, villain, power_energy, dark_hair, android_bio | aliases: 17, Lapis | power: 7900]
  13. **Maestro Roshi** (`secondary`): Legendario artista marcial creador del Kamehameha. [tags: protag, power_energy, earth_namek | aliases: Roshi, Kame Sennin | power: 3000]
  14. **Tenshinhan** (`secondary`): Disciplinado guerrero de tres ojos maestro del Kikoho. [tags: protag, power_energy, earth_namek | aliases: Ten | power: 3100]
  15. **Yamcha** (`secondary`): Exbandido del desierto y usuario del Rouga Fufuken. [tags: protag, power_energy, dark_hair, earth_namek | aliases: Yamcha | power: 2400]
  16. **Son Goten** (`secondary`): Hijo menor de Goku y mejor amigo de Trunks. [tags: protag, power_energy, dark_hair, saiyan, golden_silver | aliases: Goten | power: 6200]
  17. **Bills (Beerus)** (`secondary`): Dios de la Destrucción del Universo 7. [tags: protag, villain, power_energy, god_fusion | aliases: Bills, Beerus | power: 9600]
  18. **Whis** (`secondary`): Ángel guía y maestro de artes marciales de Bills. [tags: protag, weapon, power_energy, light_hair, god_fusion | aliases: Whis | power: 9850]
  19. **Broly** (`antagonist`): Saiyajin legendario con un poder que crece sin control al combatir. [tags: villain, protag, power_energy, dark_hair, saiyan, golden_silver | aliases: Broly | power: 9150]
  20. **Jiren** (`antagonist`): El guerrero más poderoso de las Tropas del Orgullo del Universo 11. [tags: villain, protag, power_energy | aliases: Jiren el Gris | power: 9050]
  21. **Hit** (`secondary`): Sicario legendario del Universo 6 capaz de saltar en el tiempo. [tags: protag, power_energy | aliases: Hit | power: 8300]
  22. **Goku Black** (`antagonist`): Zamasu en el cuerpo robado de Goku buscando erradicar a los mortales. [tags: villain, weapon, power_energy, dark_hair, saiyan, god_fusion | aliases: Black Goku | power: 8600]
  23. **Videl** (`secondary`): Artista marcial hija de Mr. Satán y esposa de Gohan. [tags: protag, dark_hair, earth_namek | aliases: Videl | power: 1100]
  24. **Mr. Satán** (`secondary`): Campeón mundial de artes marciales considerado salvador por la humanidad. [tags: protag, dark_hair, earth_namek | aliases: Hercule, Satan | power: 600]
  25. **Bardock** (`secondary`): Padre biológico de Goku que enfrentó solo a Freezer. [tags: protag, power_energy, dark_hair, saiyan | aliases: Bardock | power: 4200]
  26. **Raditz** (`antagonist`): Hermano mayor de Goku que reveló el origen saiyajin. [tags: villain, power_energy, dark_hair, saiyan | aliases: Raditz | power: 3300]
  27. **Nappa** (`antagonist`): General saiyajin que acompañó a Vegeta a la Tierra. [tags: villain, power_energy, saiyan | aliases: Nappa | power: 3600]
  28. **Capitán Ginyu** (`antagonist`): Líder de las Fuerzas Especiales Ginyu capaz de cambiar de cuerpo. [tags: villain, power_energy | aliases: Ginyu | power: 4500]
  29. **Dabura** (`antagonist`): Rey del Reino de los Demonios controlado por Babidi. [tags: villain, weapon, power_energy | aliases: Dabura | power: 6700]
  30. **Pan** (`secondary`): Nieta de Goku e hija de Gohan y Videl con gran espíritu de lucha. [tags: protag, power_energy, dark_hair, saiyan | aliases: Pan | power: 4000]
  31. **Chaoz** (`secondary`): Fiel compañero de Tenshinhan con poderes telequinéticos. [tags: protag, power_energy, earth_namek | aliases: Chiaotzu | power: 2100]
  32. **Milk (Chi-Chi)** (`secondary`): Esposa de Goku, princesa del Monte Frypan y artista marcial. [tags: protag, dark_hair, earth_namek | aliases: Chi-Chi, Milk | power: 950]
  33. **Androide 16** (`secondary`): Androide pacífico amante de la naturaleza cuya muerte despertó a Gohan. [tags: protag, power_energy, android_bio | aliases: 16 | power: 6100]
  34. **Dr. Gero (Androide 20)** (`antagonist`): Científico de la Patrulla Roja creador de los androides y Cell. [tags: villain, power_energy, light_hair, android_bio | aliases: Dr. Gero, Androide 20 | power: 4800]
  35. **Androide 19** (`antagonist`): Androide absorbente de energía compañero de Gero. [tags: villain, power_energy, android_bio | aliases: 19 | power: 4700]
  36. **Zamasu** (`antagonist`): Aprendiz de Kaioshin del Universo 10 obsesionado con el Plan Cero Mortales. [tags: villain, power_energy, light_hair, god_fusion | aliases: Zamasu | power: 8200]
  37. **Toppo** (`antagonist`): Líder de las Tropas del Orgullo y candidato a Dios de la Destrucción. [tags: villain, protag, power_energy, god_fusion | aliases: Toppo | power: 8500]
  38. **Dyspo** (`antagonist`): Guerrero supersónico del Universo 11. [tags: villain, power_energy | aliases: Dyspo | power: 7400]
  39. **Caulifla** (`secondary`): Saiyajin prodigio del Universo 6. [tags: protag, power_energy, dark_hair, saiyan, golden_silver | aliases: Caulifla | power: 7300]
  40. **Kale** (`secondary`): Saiyajin tímida del Universo 6 con poder berserker. [tags: protag, power_energy, dark_hair, saiyan, golden_silver | aliases: Kale | power: 7600]
  41. **Cabba** (`secondary`): Joven saiyajin del Universo 6 discípulo de Vegeta. [tags: protag, power_energy, dark_hair, saiyan, golden_silver | aliases: Cabba, Kyabe | power: 7000]
  42. **Zeno-Sama** (`secondary`): Rey de Todo y gobernante absoluto del multiverso. [tags: protag, power_energy, god_fusion | aliases: Zeno | power: 10000]
  43. **Daishinkan** (`secondary`): Gran Sacerdote y padre de todos los ángeles. [tags: protag, power_energy, light_hair, god_fusion | aliases: Gran Sacerdote | power: 9950]
  44. **Champa** (`secondary`): Dios de la Destrucción del Universo 6 y hermano gemelo de Bills. [tags: protag, villain, power_energy, god_fusion | aliases: Champa | power: 9500]
  45. **Vados** (`secondary`): Ángel guía de Champa y hermana mayor de Whis. [tags: protag, weapon, power_energy, light_hair, god_fusion | aliases: Vados | power: 9880]
  46. **Shin (Kaioshin del Este)** (`secondary`): Deidad suprema del Universo 7. [tags: protag, power_energy, light_hair, god_fusion | aliases: Shin, Supremo Kaiosama | power: 5900]
  47. **Kibito** (`deep_cut`): Asistente del Kaioshin con habilidad de curación y teletransportación. [tags: protag, power_energy, light_hair, god_fusion | aliases: Kibito | power: 4100]
  48. **Babidi** (`antagonist`): Hechicero que despertó a Majin Buu. [tags: villain, power_energy | aliases: Babidi | power: 1500]
  49. **Zarbon** (`antagonist`): Elegante mano derecha de Freezer con transformación monstruosa. [tags: villain, power_energy | aliases: Zarbon | power: 4000]
  50. **Dodoria** (`antagonist`): Brutal guardaespaldas de Freezer en Namek. [tags: villain, power_energy | aliases: Dodoria | power: 3900]
  51. **Recoome** (`antagonist`): Miembro más resistente y teatral de las Fuerzas Ginyu. [tags: villain, power_energy | aliases: Recoome | power: 4300]
  52. **Burter** (`antagonist`): Autoproclamado el ser más rápido del universo en las Fuerzas Ginyu. [tags: villain, power_energy | aliases: Burter | power: 4250]
  53. **Jeice** (`antagonist`): Miembro rojo de las Fuerzas Ginyu experto en ataques de energía. [tags: villain, power_energy, light_hair | aliases: Jeice | power: 4250]
  54. **Guldo** (`deep_cut`): Miembro de las Fuerzas Ginyu capaz de detener el tiempo aguantando la respiración. [tags: villain, power_energy | aliases: Guldo | power: 3500]
  55. **Nail** (`deep_cut`): Guerrero namekiano guardián del Gran Patriarca que se fusionó con Piccolo. [tags: protag, power_energy, earth_namek | aliases: Nail | power: 4350]
  56. **Dende** (`secondary`): Namekiano sanador y actual Kami-sama de la Tierra. [tags: protag, power_energy, earth_namek | aliases: Dende | power: 1200]
  57. **Mr. Popo** (`deep_cut`): Guardián milenario del Templo Sagrado de Kami. [tags: protag, power_energy, earth_namek | aliases: Popo | power: 2200]
  58. **Maestro Karin** (`deep_cut`): Gato ermitaño cultivador de las Semillas del Ermitaño. [tags: protag, earth_namek | aliases: Karin | power: 1600]
  59. **Yajirobe** (`deep_cut`): Samurái glotón que cortó la cola de Vegeta Ozaru. [tags: protag, weapon, dark_hair, earth_namek | aliases: Yajirobe | power: 1700]
  60. **Tao Pai Pai** (`antagonist`): Legendario asesino a sueldo hermano del Maestro Tsuru. [tags: villain, power_energy, dark_hair, earth_namek | aliases: Tao Pai Pai | power: 2000]
  61. **Piccolo Daimaoh** (`antagonist`): Mitad malvada original de Kami-sama y primer gran tirano. [tags: villain, power_energy, earth_namek | aliases: Rey Piccolo | power: 2600]
  62. **Pilaf** (`deep_cut`): Pequeño villano obsesionado con dominar el mundo con las Esferas del Dragón. [tags: villain, weapon, earth_namek | aliases: Emperador Pilaf | power: 300]
  63. **Lunch** (`deep_cut`): Joven que cambia de personalidad y color de cabello al estornudar. [tags: protag, weapon, light_hair, earth_namek | aliases: Launch | power: 500]
  64. **Uub** (`deep_cut`): Reencarnación humana buena de Kid Buu y discípulo de Goku. [tags: protag, power_energy, dark_hair, earth_namek | aliases: Uub, Majuub | power: 7400]
  65. **Cooler** (`antagonist`): Hermano mayor de Freezer con una quinta transformación. [tags: villain, power_energy, golden_silver | aliases: Cooler, Meta-Cooler | power: 6300]
  66. **Janemba** (`antagonist`): Demonio nacido de la maldad acumulada en el Otro Mundo. [tags: villain, weapon, power_energy | aliases: Super Janemba | power: 7800]
  67. **Tapion** (`deep_cut`): Héroe del planeta Konats que le regaló su espada a Trunks. [tags: protag, weapon | aliases: Tapion | power: 4600]
  68. **Baby Vegeta** (`antagonist`): Parásito Tsufuru de GT que poseyó el cuerpo de Vegeta. [tags: villain, power_energy, light_hair, saiyan | aliases: Baby | power: 8100]
  69. **Omega Shenron** (`antagonist`): Dragón maligno definitivo nacido de la energía negativa de las esferas. [tags: villain, power_energy | aliases: Yi Xing Long | power: 8450]
  70. **Granolah** (`secondary`): Último superviviente cerealiano que pidió ser el más fuerte del universo. [tags: protag, villain, power_energy | aliases: Granolah | power: 9120]

---

### 2.2. Naruto / Naruto Shippuden — `classic` (2002) | Meta: `70 personajes`
* **Sinopsis:** Un joven ninja marginado con un zorro demonio sellado en su interior lucha por ser reconocido y convertirse en Hokage.
* **Personajes (70):**
  1. **Naruto Uzumaki** (`main`): Jinchuriki del Nueve Colas con el sueño de ser Hokage. [tags: protag, power_energy, light_hair, leaf, kage_sannin, jinchuriki | aliases: Naruto, Séptimo Hokage | power: 6800]
  2. **Sasuke Uchiha** (`main`): Último sobreviviente del clan Uchiha en busca de venganza y redención. [tags: protag, villain, weapon, power_energy, dark_hair, leaf, uchiha, dojutsu | aliases: Sasuke | power: 6750]
  3. **Sakura Haruno** (`main`): Kunoichi médica discípula de Tsunade con fuerza sobrehumana. [tags: protag, power_energy, leaf | aliases: Sakura | power: 4200]
  4. **Kakashi Hatake** (`main`): Líder del Equipo 7 conocido como el Ninja que Copia. [tags: protag, weapon, power_energy, light_hair, leaf, kage_sannin, dojutsu | aliases: Kakashi, Sexto Hokage | power: 4800]
  5. **Itachi Uchiha** (`secondary`): Prodigio de los Uchiha que sacrificó su honor para proteger Konoha. [tags: protag, villain, power_energy, dark_hair, leaf, akatsuki, uchiha, dojutsu | aliases: Itachi | power: 5400]
  6. **Madara Uchiha** (`antagonist`): Cofundador de Konoha y leyenda absoluta del clan Uchiha. [tags: villain, weapon, power_energy, dark_hair, leaf, uchiha, dojutsu, jinchuriki | aliases: Madara | power: 7100]
  7. **Obito Uchiha** (`antagonist`): Antiguo compañero de Kakashi que inició la Cuarta Guerra Ninja. [tags: villain, protag, weapon, power_energy, dark_hair, leaf, akatsuki, uchiha, dojutsu, jinchuriki | aliases: Obito, Tobi | power: 6500]
  8. **Pain (Nagato)** (`antagonist`): Líder de Akatsuki portador del Rinnegan que busca la paz mediante el dolor. [tags: villain, power_energy, akatsuki, dojutsu | aliases: Pain, Nagato | power: 5900]
  9. **Jiraiya** (`secondary`): Uno de los Tres Sannin Legendarios y padrino de Naruto. [tags: protag, power_energy, light_hair, leaf, kage_sannin | aliases: Jiraiya, Sabio Pervertido | power: 5000]
  10. **Tsunade Senju** (`secondary`): Quinta Hokage y la mejor ninja médico del mundo. [tags: protag, power_energy, light_hair, leaf, kage_sannin | aliases: Tsunade, Quinta Hokage | power: 4700]
  11. **Orochimaru** (`antagonist`): Sannin obsesionado con la inmortalidad y los jutsus prohibidos. [tags: villain, protag, weapon, power_energy, dark_hair, leaf, akatsuki, kage_sannin | aliases: Orochimaru | power: 5100]
  12. **Minato Namikaze** (`secondary`): Cuarto Hokage, padre de Naruto y Relámpago Amarillo. [tags: protag, weapon, power_energy, light_hair, leaf, kage_sannin, jinchuriki | aliases: Minato, Cuarto Hokage | power: 5800]
  13. **Gaara** (`secondary`): Jinchuriki del Una Cola y Quinto Kazekage de la Arena. [tags: protag, villain, power_energy, kage_sannin, jinchuriki | aliases: Gaara | power: 4900]
  14. **Rock Lee** (`secondary`): Especialista puro en taijutsu incapaz de usar ninjutsu o genjutsu. [tags: protag, dark_hair, leaf | aliases: Lee | power: 3800]
  15. **Neji Hyuga** (`secondary`): Genio de la rama secundaria del clan Hyuga y maestro del Byakugan. [tags: protag, dark_hair, leaf, dojutsu | aliases: Neji | power: 3700]
  16. **Hinata Hyuga** (`secondary`): Heredera del clan Hyuga admiradora incondicional de Naruto. [tags: protag, dark_hair, leaf, dojutsu | aliases: Hinata | power: 3100]
  17. **Shikamaru Nara** (`secondary`): Estratega brillante con un coeficiente intelectual superior a 200. [tags: protag, power_energy, dark_hair, leaf, kage_sannin | aliases: Shikamaru | power: 3300]
  18. **Might Guy** (`secondary`): Maestro de taijutsu capaz de abrir las Ocho Puertas Internas. [tags: protag, dark_hair, leaf | aliases: Guy, Gai | power: 6200]
  19. **Hashirama Senju** (`secondary`): Primer Hokage y conocido como el Dios de los Shinobi. [tags: protag, power_energy, dark_hair, leaf, kage_sannin | aliases: Hashirama, Primer Hokage | power: 6600]
  20. **Tobirama Senju** (`secondary`): Segundo Hokage y creador de múltiples jutsus fundamentales. [tags: protag, weapon, power_energy, light_hair, leaf, kage_sannin | aliases: Tobirama, Segundo Hokage | power: 5600]
  21. **Hiruzen Sarutobi** (`secondary`): Tercer Hokage y maestro de los Tres Sannin. [tags: protag, weapon, power_energy, light_hair, leaf, kage_sannin | aliases: Hiruzen, Tercer Hokage | power: 4900]
  22. **Killer Bee** (`secondary`): Jinchuriki del Ocho Colas y rapero de Kumogakure. [tags: protag, weapon, power_energy, light_hair, jinchuriki | aliases: Bee, Killer B | power: 5500]
  23. **Deidara** (`antagonist`): Miembro de Akatsuki que utiliza arcilla explosiva como arte. [tags: villain, power_energy, light_hair, akatsuki | aliases: Deidara | power: 4400]
  24. **Sasori** (`antagonist`): Maestro marionetista de Akatsuki que convirtió su propio cuerpo en marioneta. [tags: villain, weapon, akatsuki | aliases: Sasori | power: 4500]
  25. **Kisame Hoshigaki** (`antagonist`): Espadachín de la Niebla portador de Samehada y compañero de Itachi. [tags: villain, weapon, power_energy, dark_hair, akatsuki | aliases: Kisame | power: 4950]
  26. **Konan** (`secondary`): Cofundadora de Akatsuki que domina el ninjutsu de papel. [tags: villain, protag, power_energy, dark_hair, akatsuki | aliases: Konan | power: 4300]
  27. **Hidan** (`antagonist`): Miembro inmortal de Akatsuki devoto del dios Jashin. [tags: villain, weapon, light_hair, akatsuki | aliases: Hidan | power: 3900]
  28. **Kakuzu** (`antagonist`): Tesorero de Akatsuki con cinco corazones robados. [tags: villain, power_energy, dark_hair, akatsuki | aliases: Kakuzu | power: 4600]
  29. **Kabuto Yakushi** (`antagonist`): Espía y mano derecha de Orochimaru que perfeccionó el Edo Tensei. [tags: villain, power_energy, light_hair | aliases: Kabuto | power: 5300]
  30. **Kaguya Otsutsuki** (`antagonist`): Progenitora del chakra y amenaza final de la guerra. [tags: villain, power_energy, light_hair, dojutsu | aliases: Kaguya | power: 7500]
  31. **Ino Yamanaka** (`secondary`): Kunoichi especialista en jutsus de transferencia mental. [tags: protag, power_energy, light_hair, leaf | aliases: Ino | power: 2600]
  32. **Choji Akimichi** (`secondary`): Ninja capaz de expandir su tamaño corporal y convertir calorías en chakra. [tags: protag, dark_hair, leaf | aliases: Choji | power: 3200]
  33. **Kiba Inuzuka** (`secondary`): Rastreador salvaje que combate junto a su perro ninja Akamaru. [tags: protag, dark_hair, leaf | aliases: Kiba | power: 2800]
  34. **Shino Aburame** (`secondary`): Ninja reservado que alberga insectos destructores en su cuerpo. [tags: protag, power_energy, dark_hair, leaf | aliases: Shino | power: 3100]
  35. **Tenten** (`secondary`): Especialista en invocación y manejo de todo tipo de armas ninja. [tags: protag, weapon, dark_hair, leaf | aliases: Tenten | power: 2500]
  36. **Asuma Sarutobi** (`secondary`): Líder del Equipo 10 y maestro de cuchillas de chakra de viento. [tags: protag, weapon, power_energy, dark_hair, leaf | aliases: Asuma | power: 3600]
  37. **Kurenai Yuhi** (`secondary`): Líder del Equipo 8 y especialista en genjutsu. [tags: protag, power_energy, dark_hair, leaf | aliases: Kurenai | power: 3300]
  38. **Temari** (`secondary`): Kunoichi de la Arena experta en abanico gigante y estilo viento. [tags: protag, weapon, power_energy, light_hair | aliases: Temari | power: 3500]
  39. **Kankuro** (`secondary`): Maestro marionetista de la Arena hermano de Gaara. [tags: protag, weapon, dark_hair | aliases: Kankuro | power: 3400]
  40. **Sai** (`secondary`): Exmiembro de Raíz que da vida a sus dibujos con tinta. [tags: protag, weapon, power_energy, dark_hair, leaf | aliases: Sai | power: 3300]
  41. **Yamato (Tenzo)** (`secondary`): Ninja de Konoha capaz de usar el Elemento Madera de Hashirama. [tags: protag, power_energy, dark_hair, leaf | aliases: Yamato, Tenzo | power: 3900]
  42. **Zabuza Momochi** (`antagonist`): Demonio de la Niebla Oculta y primer gran rival del Equipo 7. [tags: villain, weapon, power_energy, dark_hair | aliases: Zabuza | power: 3700]
  43. **Haku** (`antagonist`): Prodigio del Elemento Hielo devoto a Zabuza. [tags: villain, weapon, power_energy, dark_hair | aliases: Haku | power: 3400]
  44. **Shisui Uchiha** (`deep_cut`): Mejor amigo de Itachi y usuario del genjutsu definitivo Kotoamatsukami. [tags: protag, weapon, power_energy, dark_hair, leaf, uchiha, dojutsu | aliases: Shisui | power: 5300]
  45. **Danzo Shimura** (`antagonist`): Líder extremista de Raíz con un brazo lleno de Sharingan. [tags: villain, power_energy, dark_hair, leaf, kage_sannin, dojutsu | aliases: Danzo | power: 4600]
  46. **Kushina Uzumaki** (`secondary`): Madre de Naruto y anterior Jinchuriki de Kurama. [tags: protag, power_energy, leaf, jinchuriki | aliases: Kushina | power: 4300]
  47. **Iruka Umino** (`secondary`): Maestro de la academia y primera figura paterna de Naruto. [tags: protag, dark_hair, leaf | aliases: Iruka | power: 1800]
  48. **Konohamaru Sarutobi** (`secondary`): Nieto del Tercer Hokage y discípulo de Naruto. [tags: protag, power_energy, dark_hair, leaf | aliases: Konohamaru | power: 3400]
  49. **Suigetsu Hozuki** (`secondary`): Espadachín del equipo Taka capaz de licuar su cuerpo. [tags: protag, weapon, power_energy, light_hair | aliases: Suigetsu | power: 3600]
  50. **Karin Uzumaki** (`secondary`): Ninja sensorial y sanadora obsesionada con Sasuke. [tags: protag, power_energy | aliases: Karin | power: 2400]
  51. **Jugo** (`secondary`): Origen del Sello Maldito capaz de absorber energía natural. [tags: protag, power_energy | aliases: Jugo | power: 3800]
  52. **Kimimaro** (`antagonist`): Último del clan Kaguya capaz de manipular sus propios huesos como armas. [tags: villain, weapon, light_hair | aliases: Kimimaro | power: 4100]
  53. **A (Cuarto Raikage)** (`secondary`): Líder de Kumogakure con armadura de rayo ultrarrápida. [tags: protag, power_energy, light_hair, kage_sannin | aliases: Raikage, Ay | power: 5100]
  54. **Onoki (Tercer Tsuchikage)** (`secondary`): Anciano líder de Iwagakure usuario del Elemento Polvo. [tags: protag, power_energy, light_hair, kage_sannin | aliases: Onoki, Tsuchikage | power: 5200]
  55. **Mei Terumi (Quinta Mizukage)** (`secondary`): Líder de Kirigakure con dos Kekkei Genkai (Lava y Vapor). [tags: protag, power_energy, kage_sannin | aliases: Mei, Mizukage | power: 4600]
  56. **Darui** (`deep_cut`): Mano derecha del Raikage usuario del Rayo Negro y Elemento Tormenta. [tags: protag, weapon, power_energy, light_hair, kage_sannin | aliases: Darui | power: 4200]
  57. **Mifune** (`deep_cut`): General samurái del País del Hierro inmune a sellos manuales por su velocidad. [tags: protag, weapon, light_hair | aliases: Mifune | power: 4300]
  58. **Hanzo de la Salamandra** (`deep_cut`): Leyenda de la Aldea de la Lluvia que bautizó a los Tres Sannin. [tags: villain, weapon, power_energy, dark_hair | aliases: Hanzo | power: 5000]
  59. **Chiyo** (`deep_cut`): Anciana maestra marionetista de la Arena que venció a Sasori. [tags: protag, weapon, light_hair | aliases: Abuela Chiyo | power: 4200]
  60. **Zetsu Negro** (`antagonist`): Manifestación de la voluntad de Kaguya que manipuló la historia ninja. [tags: villain, power_energy, akatsuki | aliases: Zetsu | power: 3500]
  61. **Utakata** (`deep_cut`): Jinchuriki del Seis Colas que combate con burbujas explosivas. [tags: protag, power_energy, dark_hair, jinchuriki | aliases: Utakata | power: 4400]
  62. **Yugito Nii** (`deep_cut`): Jinchuriki del Dos Colas de Kumogakure. [tags: protag, power_energy, light_hair, jinchuriki | aliases: Yugito | power: 4300]
  63. **Roshi** (`deep_cut`): Jinchuriki del Cuatro Colas usuario del Elemento Lava. [tags: protag, power_energy, jinchuriki | aliases: Roshi | power: 4500]
  64. **Tayuya** (`deep_cut`): Miembro de los Cuatro del Sonido que usa genjutsu con flauta. [tags: villain, weapon, power_energy | aliases: Tayuya | power: 2900]
  65. **Sakon y Ukon** (`deep_cut`): Gemelos de los Cuatro del Sonido que comparten un mismo cuerpo. [tags: villain, light_hair | aliases: Sakon | power: 3000]
  66. **Kidomaru** (`deep_cut`): Arquero de seis brazos de los Cuatro del Sonido. [tags: villain, weapon, dark_hair | aliases: Kidomaru | power: 2950]
  67. **Jirobo** (`deep_cut`): Miembro de fuerza bruta de los Cuatro del Sonido. [tags: villain | aliases: Jirobo | power: 2800]
  68. **Anko Mitarashi** (`deep_cut`): Exalumna de Orochimaru y examinadora de los exámenes Chunin. [tags: protag, power_energy, dark_hair, leaf | aliases: Anko | power: 3100]
  69. **Ibiki Morino** (`deep_cut`): Jefe de la División de Tortura e Interrogación de Konoha. [tags: protag, leaf | aliases: Ibiki | power: 2700]
  70. **Teuchi (Señor del Ramen)** (`deep_cut`): Legendario dueño de Ichiraku Ramen, pilar emocional de Naruto. [tags: protag, dark_hair, leaf | aliases: Teuchi, Ichiraku | power: 150]

---

### 2.3. One Piece — `classic` (1999) | Meta: `70 personajes`
* **Sinopsis:** Monkey D. Luffy navega por el Grand Line junto a su tripulación en busca del tesoro legendario para convertirse en el Rey de los Piratas.
* **Personajes (70):**
  1. **Monkey D. Luffy** (`main`): Capitán de los Sombrero de Paja con el poder de la fruta Gomu Gomu / Nika. [tags: protag, power_energy, dark_hair, strawhat, yonko_legend, devil_fruit, conqueror | aliases: Luffy, Sombrero de Paja | power: 6800]
  2. **Roronoa Zoro** (`main`): Espadachín de tres espadas que aspira a ser el mejor del mundo. [tags: protag, weapon, strawhat, conqueror | aliases: Zoro | power: 5800]
  3. **Nami** (`main`): Navegante experta y cartógrafa de la tripulación. [tags: protag, weapon, strawhat, elemental | aliases: Nami | power: 2600]
  4. **Usopp** (`main`): Francotirador ingenioso con sueños de convertirse en un valiente guerrero del mar. [tags: protag, weapon, dark_hair, strawhat | aliases: Usopp, God Usopp | power: 2200]
  5. **Vinsmoke Sanji** (`main`): Cocinero de la tripulación que lucha exclusivamente con patadas. [tags: protag, power_energy, light_hair, strawhat, elemental | aliases: Sanji | power: 5500]
  6. **Tony Tony Chopper** (`main`): Reno médico que comió la fruta Hito Hito. [tags: protag, strawhat, devil_fruit | aliases: Chopper | power: 2900]
  7. **Nico Robin** (`main`): Arqueóloga capaz de leer los Poneglyphs antiguos. [tags: protag, dark_hair, strawhat, devil_fruit | aliases: Robin | power: 4100]
  8. **Franky** (`main`): Carpintero ciborg constructor del Thousand Sunny. [tags: protag, weapon, power_energy, strawhat | aliases: Franky | power: 4000]
  9. **Brook** (`main`): Músico esqueleto revivido gracias a la fruta Yomi Yomi. [tags: protag, weapon, dark_hair, strawhat, devil_fruit, elemental | aliases: Brook, Soul King | power: 3800]
  10. **Jinbe** (`main`): Timonel gyojin y ex-Shichibukai maestro del Karate Gyojin. [tags: protag, power_energy, dark_hair, strawhat, elemental | aliases: Jinbe | power: 4800]
  11. **Shanks** (`secondary`): Uno de los Cuatro Emperadores e ídolo que inspiró a Luffy. [tags: protag, weapon, yonko_legend, conqueror | aliases: Shanks, Pelirrojo | power: 7200]
  12. **Portgas D. Ace** (`secondary`): Hermano adoptivo de Luffy y comandante de los Piratas de Barbablanca. [tags: protag, power_energy, dark_hair, devil_fruit, conqueror, elemental | aliases: Ace | power: 4900]
  13. **Sabo** (`secondary`): Segundo al mando del Ejército Revolucionario y hermano de Luffy y Ace. [tags: protag, weapon, power_energy, light_hair, devil_fruit, elemental | aliases: Sabo | power: 5600]
  14. **Trafalgar D. Water Law** (`secondary`): Capitán de los Piratas Heart y usuario de la fruta Ope Ope. [tags: protag, weapon, power_energy, dark_hair, devil_fruit | aliases: Law, Trafalgar Law | power: 5700]
  15. **Eustass Kid** (`secondary`): Capitán pirata rival de Luffy con poderes magnéticos. [tags: protag, power_energy, devil_fruit, conqueror | aliases: Kid, Kidd | power: 5600]
  16. **Edward Newgate (Barbablanca)** (`secondary`): El hombre más fuerte del mundo y capitán legendario. [tags: protag, weapon, power_energy, light_hair, yonko_legend, devil_fruit, conqueror | aliases: Barbablanca, Whitebeard | power: 7300]
  17. **Gol D. Roger** (`secondary`): El único Rey de los Piratas que conquistó el Grand Line. [tags: protag, weapon, dark_hair, yonko_legend, conqueror | aliases: Roger, Rey de los Piratas | power: 7500]
  18. **Marshall D. Teach (Barbanegra)** (`antagonist`): Emperador pirata capaz de poseer dos frutas del diablo. [tags: villain, power_energy, dark_hair, yonko_legend, devil_fruit | aliases: Barbanegra, Blackbeard, Teach | power: 6900]
  19. **Kaido** (`antagonist`): Capitán de los Piratas Bestia conocido como la criatura más fuerte. [tags: villain, weapon, power_energy, dark_hair, yonko_legend, devil_fruit, conqueror, elemental | aliases: Kaido | power: 7100]
  20. **Charlotte Linlin (Big Mom)** (`antagonist`): Emperatriz de Totto Land manipuladora de almas. [tags: villain, weapon, power_energy, yonko_legend, devil_fruit, conqueror, elemental | aliases: Big Mom | power: 6850]
  21. **Donquixote Doflamingo** (`antagonist`): Ex-Shichibukai y rey tirano de Dressrosa. [tags: villain, power_energy, light_hair, devil_fruit, conqueror | aliases: Doflamingo, Doffy | power: 5100]
  22. **Dracule Mihawk** (`secondary`): El mejor espadachín del mundo y portador de Yoru. [tags: protag, villain, weapon, dark_hair, yonko_legend | aliases: Mihawk, Ojos de Halcón | power: 7000]
  23. **Boa Hancock** (`secondary`): Emperatriz Pirata de Amazon Lily y usuaria de la fruta Mero Mero. [tags: protag, power_energy, dark_hair, devil_fruit, conqueror | aliases: Hancock | power: 4900]
  24. **Sir Crocodile** (`antagonist`): Exlíder de Baroque Works con el poder de la arena. [tags: villain, weapon, power_energy, dark_hair, devil_fruit, elemental | aliases: Crocodile | power: 4700]
  25. **Sakazuki (Akainu)** (`antagonist`): Almirante de la Flota de la Marina con justicia absoluta. [tags: villain, power_energy, dark_hair, marine_wg, devil_fruit, elemental | aliases: Akainu, Sakazuki | power: 6700]
  26. **Kuzan (Aokiji)** (`secondary`): Exalmirante de la Marina usuario del hielo. [tags: protag, villain, power_energy, dark_hair, marine_wg, devil_fruit, elemental | aliases: Aokiji, Kuzan | power: 6500]
  27. **Borsalino (Kizaru)** (`antagonist`): Almirante de la Marina con el poder de la luz. [tags: villain, power_energy, dark_hair, marine_wg, devil_fruit, elemental | aliases: Kizaru, Borsalino | power: 6400]
  28. **Silvers Rayleigh** (`secondary`): Mano derecha de Gol D. Roger y maestro de Haki de Luffy. [tags: protag, weapon, light_hair, yonko_legend, conqueror | aliases: Rayleigh | power: 6300]
  29. **Yamato** (`secondary`): Hija de Kaido que heredó la voluntad de Kozuki Oden. [tags: protag, weapon, power_energy, light_hair, devil_fruit, conqueror, elemental | aliases: Yamato | power: 5750]
  30. **Charlotte Katakuri** (`antagonist`): Comandante dulce de Big Mom con Haki de observación avanzado. [tags: villain, weapon, power_energy, devil_fruit, conqueror | aliases: Katakuri | power: 5550]
  31. **Monkey D. Garp** (`secondary`): Héroe de la Marina y abuelo de Luffy. [tags: protag, light_hair, yonko_legend, marine_wg, conqueror | aliases: Garp | power: 6900]
  32. **Monkey D. Dragon** (`secondary`): Padre de Luffy y líder supremo del Ejército Revolucionario. [tags: protag, power_energy, dark_hair, yonko_legend, conqueror | aliases: Dragon | power: 6950]
  33. **Buggy el Payaso** (`secondary`): Exaprendiz de Roger que escaló por pura suerte a Emperador. [tags: villain, protag, weapon, yonko_legend, devil_fruit | aliases: Buggy | power: 1800]
  34. **Kozuki Oden** (`secondary`): Legendario samurái de Wano que navegó con Barbablanca y Roger. [tags: protag, weapon, dark_hair, yonko_legend, conqueror | aliases: Oden | power: 6400]
  35. **Marco el Fénix** (`secondary`): Primer comandante de Barbablanca con llamas regenerativas. [tags: protag, power_energy, light_hair, devil_fruit, elemental | aliases: Marco | power: 5600]
  36. **Rob Lucci** (`antagonist`): Asesino prodigio del CP9 y CP0 usuario de la fruta Leopardo. [tags: villain, dark_hair, marine_wg, devil_fruit | aliases: Lucci | power: 5200]
  37. **Enel** (`antagonist`): Autoproclamado Dios de Skypiea con el poder del rayo. [tags: villain, weapon, power_energy, light_hair, devil_fruit, elemental | aliases: Eneru | power: 4600]
  38. **Bartholomew Kuma** (`secondary`): Ex-Shichibukai y revolucionario que salvó a los Sombrero de Paja. [tags: protag, power_energy, dark_hair, devil_fruit | aliases: Kuma | power: 5300]
  39. **Issho (Fujitora)** (`secondary`): Almirante ciego de la Marina que manipula la gravedad. [tags: protag, weapon, power_energy, dark_hair, marine_wg, devil_fruit | aliases: Fujitora, Issho | power: 6200]
  40. **Aramaki (Ryokugyu)** (`antagonist`): Almirante de la Marina con el poder del bosque. [tags: villain, power_energy, dark_hair, marine_wg, devil_fruit, elemental | aliases: Ryokugyu, Greenbull | power: 6000]
  41. **Sengoku** (`secondary`): Exalmirante de la Flota con la fruta Buda Dorado. [tags: protag, power_energy, light_hair, yonko_legend, marine_wg, devil_fruit, conqueror | aliases: Sengoku | power: 6500]
  42. **Smoker** (`secondary`): Vicealmirante cazador de Luffy con poderes de humo. [tags: protag, weapon, light_hair, marine_wg, devil_fruit, elemental | aliases: Smoker | power: 3700]
  43. **Koby** (`secondary`): Joven marine discípulo de Garp que sueña con ser Almirante. [tags: protag, marine_wg | aliases: Coby | power: 4100]
  44. **Nefertari Vivi** (`secondary`): Princesa de Alabasta y miembro honoraria de los Sombrero de Paja. [tags: protag, weapon, strawhat | aliases: Vivi | power: 1100]
  45. **Bon Clay (Mr. 2)** (`secondary`): Maestro del Okama Kenpo y amigo incondicional de Luffy en Impel Down. [tags: protag, dark_hair, devil_fruit | aliases: Bon Clay, Bentham | power: 2800]
  46. **Emporio Ivankov** (`secondary`): Comandante revolucionario con la fruta de las hormonas. [tags: protag, power_energy, dark_hair, devil_fruit | aliases: Ivankov, Iva | power: 4400]
  47. **King (Alber)** (`antagonist`): Mano derecha de Kaido y último superviviente de la raza Lunaria. [tags: villain, weapon, power_energy, light_hair, devil_fruit, elemental | aliases: King | power: 5600]
  48. **Queen** (`antagonist`): Científico ciborg de los Piratas Bestia con fruta de Braquiosaurio. [tags: villain, weapon, power_energy, light_hair, devil_fruit | aliases: Queen | power: 5100]
  49. **Killer** (`secondary`): Mano derecha de Eustass Kid conocido como el Soldado Masacre. [tags: protag, weapon, light_hair, devil_fruit | aliases: Killer | power: 4700]
  50. **Benn Beckman** (`deep_cut`): Primer oficial de los Piratas del Pelirrojo. [tags: protag, weapon, light_hair | aliases: Beckman | power: 6100]
  51. **Gecko Moria** (`antagonist`): Ex-Shichibukai manipulador de sombras en Thriller Bark. [tags: villain, power_energy, devil_fruit | aliases: Moria | power: 3600]
  52. **Perona** (`deep_cut`): Princesa Fantasma capaz de deprimir a cualquiera con sus espectros. [tags: protag, villain, power_energy, devil_fruit | aliases: Perona | power: 2500]
  53. **Arlong** (`antagonist`): Pirata gyojin que tiranizó la aldea de Nami. [tags: villain, weapon, dark_hair | aliases: Arlong | power: 2000]
  54. **Caesar Clown** (`antagonist`): Científico loco creador de armas químicas y frutas SMILE. [tags: villain, power_energy, dark_hair, devil_fruit, elemental | aliases: Caesar | power: 3300]
  55. **Bartolomeo** (`deep_cut`): Capitán fanático número uno de los Sombrero de Paja con fruta Barrera. [tags: protag, power_energy, devil_fruit | aliases: Barto | power: 3500]
  56. **Cavendish** (`deep_cut`): Pirata narcisista con una doble personalidad asesina llamada Hakuba. [tags: protag, weapon, light_hair | aliases: Cavendish, Hakuba | power: 3800]
  57. **Carrot** (`deep_cut`): Guerrera Mink con forma Sulong que acompañó a la tripulación. [tags: protag, power_energy, light_hair, elemental | aliases: Carrot | power: 3400]
  58. **Kin'emon** (`secondary`): Líder de las Nueve Vainas Rojas de Wano. [tags: protag, weapon, dark_hair, devil_fruit, elemental | aliases: Kinemon | power: 4200]
  59. **Jewelry Bonney** (`secondary`): Pirata de la Peor Generación capaz de alterar edades. [tags: protag, power_energy, devil_fruit | aliases: Bonney | power: 4300]
  60. **Capone Bege** (`deep_cut`): Mafioso pirata con un castillo entero dentro de su cuerpo. [tags: protag, weapon, dark_hair, devil_fruit | aliases: Bege | power: 3900]
  61. **Magellan** (`antagonist`): Alcaide de Impel Down con el poder letal del veneno. [tags: villain, power_energy, marine_wg, devil_fruit, elemental | aliases: Magellan | power: 5300]
  62. **Shiryu de la Lluvia** (`antagonist`): Excarcelero sádico ahora comandante de Barbanegra. [tags: villain, weapon, dark_hair, devil_fruit | aliases: Shiryu | power: 5500]
  63. **Señor Pink** (`deep_cut`): Oficial de Doflamingo con una de las historias más trágicas de la serie. [tags: villain, devil_fruit | aliases: Señor Pink | power: 3100]
  64. **Donquixote Rosinante (Corazón)** (`secondary`): Hermano de Doflamingo que salvó la vida de Law. [tags: protag, light_hair, marine_wg, devil_fruit | aliases: Corazón, Rosinante | power: 2900]
  65. **Dr. Vegapunk** (`secondary`): El científico más inteligente del mundo adelantado 500 años. [tags: protag, weapon, light_hair, marine_wg, devil_fruit | aliases: Vegapunk | power: 2000]
  66. **Imu** (`antagonist`): Misterioso gobernante secreto sentado en el Trono Vacío. [tags: villain, power_energy, marine_wg | aliases: Im-sama | power: 7800]
  67. **Saint Jaygarcia Saturn** (`antagonist`): Miembro de los Cinco Ancianos del Gobierno Mundial. [tags: villain, power_energy, light_hair, marine_wg, devil_fruit | aliases: Saturn, Gorosei | power: 6600]
  68. **Kaku** (`deep_cut`): Agente del CP9/CP0 usuario de la fruta Jirafa. [tags: villain, weapon, marine_wg, devil_fruit | aliases: Kaku | power: 4400]
  69. **Uta** (`deep_cut`): Diva mundial e hija adoptiva de Shanks. [tags: protag, villain, power_energy, devil_fruit | aliases: Uta | power: 4500]
  70. **Sogeking** (`deep_cut`): Misterioso rey de los francotiradores proveniente de la Isla Sogeki. [tags: protag, weapon, dark_hair, strawhat | aliases: Sogeking | power: 2500]

---

### 2.4. Jujutsu Kaisen — `modern` (2020) | Meta: `55 personajes`
* **Sinopsis:** Hechiceros de jujutsu combaten maldiciones nacidas de emociones humanas negativas en un Japón moderno oculto.
* **Personajes (55):**
  1. **Yuji Itadori** (`main`) [tags: protag, power_energy | aliases: Itadori, Yuji | power: 4800]
  2. **Megumi Fushiguro** (`main`) [tags: protag, power_energy, dark_hair | aliases: Megumi | power: 3800]
  3. **Nobara Kugisaki** (`main`) [tags: protag, weapon, power_energy | aliases: Nobara | power: 2800]
  4. **Satoru Gojo** (`main`) [tags: protag, power_energy, light_hair, elite | aliases: Gojo | power: 6800]
  5. **Ryomen Sukuna** (`antagonist`) [tags: villain, power_energy, elite, elemental | aliases: Sukuna, Rey de las Maldiciones | power: 7000]
  6. **Yuta Okkotsu** (`main`) [tags: protag, weapon, power_energy, dark_hair, elite | aliases: Yuta | power: 5800]
  7. **Maki Zenin** (`secondary`) [tags: protag, weapon, dark_hair | aliases: Maki | power: 5200]
  8. **Toge Inumaki** (`secondary`) [tags: protag, power_energy, light_hair | aliases: Inumaki | power: 3100]
  9. **Panda** (`secondary`) [tags: protag | aliases: Panda | power: 2900]
  10. **Kento Nanami** (`secondary`) [tags: protag, weapon, power_energy, light_hair | aliases: Nanami | power: 3700]
  11. **Suguru Geto** (`antagonist`) [tags: villain, power_energy, dark_hair, elite | aliases: Geto | power: 5300]
  12. **Kenjaku** (`antagonist`) [tags: villain, power_energy, dark_hair, elite | aliases: Kenjaku | power: 5900]
  13. **Toji Fushiguro** (`antagonist`) [tags: villain, weapon, dark_hair | aliases: Toji, Toji Zenin | power: 5300]
  14. **Mahito** (`antagonist`) [tags: villain, power_energy, light_hair, elite | aliases: Mahito | power: 4900]
  15. **Jogo** (`antagonist`) [tags: villain, power_energy, elite, elemental | aliases: Jogo | power: 5100]
  16. **Hanami** (`antagonist`) [tags: villain, power_energy, elite, elemental | aliases: Hanami | power: 4500]
  17. **Choso** (`secondary`) [tags: protag, villain, power_energy, dark_hair | aliases: Choso | power: 4200]
  18. **Aoi Todo** (`secondary`) [tags: protag, power_energy, dark_hair | aliases: Todo | power: 4100]
  19. **Mei Mei** (`secondary`) [tags: protag, weapon, power_energy, light_hair | aliases: Mei Mei | power: 3800]
  20. **Naobito Zenin** (`secondary`) [tags: protag, power_energy, light_hair | aliases: Naobito | power: 4000]
  21. **Naoya Zenin** (`antagonist`) [tags: villain, power_energy, light_hair | aliases: Naoya | power: 4300]
  22. **Kinji Hakari** (`secondary`) [tags: protag, power_energy, light_hair | aliases: Hakari | power: 5100]
  23. **Hajime Kashimo** (`antagonist`) [tags: villain, weapon, power_energy, light_hair, elemental | aliases: Kashimo | power: 5500]
  24. **Hiromi Higuruma** (`secondary`) [tags: protag, weapon, power_energy, dark_hair | aliases: Higuruma | power: 4100]
  25. **Uraume** (`antagonist`) [tags: villain, power_energy, light_hair, elemental | aliases: Uraume | power: 4800]
  26. **Shoko Ieiri** (`secondary`) [tags: protag, power_energy, dark_hair | aliases: Shoko | power: 2000]
  27. **Masamichi Yaga** (`secondary`) [tags: protag, power_energy, dark_hair | aliases: Yaga | power: 3400]
  28. **Yoshinobu Gakuganji** (`secondary`) [tags: protag, weapon, power_energy, light_hair | aliases: Gakuganji | power: 3200]
  29. **Mai Zenin** (`secondary`) [tags: protag, weapon, dark_hair | aliases: Mai | power: 2100]
  30. **Kasumi Miwa** (`secondary`) [tags: protag, weapon, light_hair | aliases: Miwa | power: 1900]
  31. **Yuki Tsukumo** (`secondary`) [tags: protag, power_energy, light_hair, elite | aliases: Yuki | power: 5600]
  32. **Dagon** (`antagonist`) [tags: villain, power_energy, elite, elemental | aliases: Dagon | power: 4400]
  33. **Mechamaru (Kokichi Muta)** (`secondary`) [tags: protag, power_energy, dark_hair | aliases: Mechamaru | power: 3900]
  34. **Noritoshi Kamo** (`secondary`) [tags: protag, weapon, power_energy, dark_hair | aliases: Kamo | power: 3200]
  35. **Momo Nishimiya** (`deep_cut`) [tags: protag, weapon, power_energy, light_hair | aliases: Momo | power: 2200]
  36. **Utahime Iori** (`secondary`) [tags: protag, power_energy, dark_hair | aliases: Utahime | power: 2500]
  37. **Atsuya Kusakabe** (`secondary`) [tags: protag, weapon, dark_hair | aliases: Kusakabe | power: 3900]
  38. **Takuma Ino** (`deep_cut`) [tags: protag, power_energy, dark_hair | aliases: Ino | power: 3000]
  39. **Fumihiko Takaba** (`secondary`) [tags: protag, power_energy, dark_hair | aliases: Takaba | power: 5400]
  40. **Hana Kurusu (Ángel)** (`secondary`) [tags: protag, power_energy, light_hair | aliases: Angel, Hana | power: 4600]
  41. **Ryu Ishigori** (`deep_cut`) [tags: villain, power_energy, dark_hair | aliases: Ryu | power: 4900]
  42. **Takako Uro** (`deep_cut`) [tags: villain, power_energy, light_hair | aliases: Uro | power: 4700]
  43. **Yorozu** (`antagonist`) [tags: villain, power_energy, dark_hair | aliases: Yorozu | power: 5300]
  44. **Kirara Hoshi** (`deep_cut`) [tags: protag, power_energy, dark_hair | aliases: Kirara | power: 2900]
  45. **Ui Ui** (`deep_cut`) [tags: protag, power_energy, light_hair | aliases: Ui Ui | power: 2400]
  46. **Miguel Oduol** (`deep_cut`) [tags: protag, villain, weapon, dark_hair | aliases: Miguel | power: 4300]
  47. **Tengen** (`secondary`) [tags: protag, power_energy, elite | aliases: Tengen | power: 5000]
  48. **Riko Amanai** (`secondary`) [tags: protag, dark_hair | aliases: Riko | power: 300]
  49. **Junpei Yoshino** (`deep_cut`) [tags: villain, power_energy, dark_hair | aliases: Junpei | power: 2000]
  50. **Eso y Kechizu** (`deep_cut`) [tags: villain, power_energy | aliases: Eso | power: 3300]
  51. **Kiyotaka Ijichi** (`deep_cut`) [tags: protag, dark_hair | aliases: Ijichi | power: 700]
  52. **Haruta Shigemo** (`deep_cut`) [tags: villain, weapon, light_hair | aliases: Haruta | power: 2300]
  53. **Reggie Star** (`deep_cut`) [tags: villain, power_energy, dark_hair | aliases: Reggie | power: 3600]
  54. **Charles Bernard** (`deep_cut`) [tags: villain, weapon, power_energy, dark_hair | aliases: Charles | power: 3100]
  55. **Mahoraga** (`antagonist`) [tags: villain, weapon, power_energy, elite | aliases: Mahoraga | power: 6200]

---

### 2.5. Demon Slayer (Kimetsu no Yaiba) — `modern` (2019) | Meta: `50 personajes`
* **Sinopsis:** Un joven vendedor de carbón se convierte en cazador de demonios para vengar a su familia y devolver la humanidad a su hermana.
* **Personajes (50):**
  1. **Tanjiro Kamado** (`main`) [tags: protag, weapon, dark_hair, elemental | aliases: Tanjiro | power: 4200]
  2. **Nezuko Kamado** (`main`) [tags: protag, power_energy, dark_hair, elemental | aliases: Nezuko | power: 3800]
  3. **Zenitsu Agatsuma** (`main`) [tags: protag, weapon, light_hair, elemental | aliases: Zenitsu | power: 3700]
  4. **Inosuke Hashibira** (`main`) [tags: protag, weapon, dark_hair | aliases: Inosuke | power: 3600]
  5. **Kyojuro Rengoku** (`secondary`) [tags: protag, weapon, light_hair, elite, elemental | aliases: Rengoku | power: 4400]
  6. **Giyu Tomioka** (`secondary`) [tags: protag, weapon, dark_hair, elite, elemental | aliases: Giyu, Tomioka | power: 4500]
  7. **Tengen Uzui** (`secondary`) [tags: protag, weapon, light_hair, elite | aliases: Tengen, Uzui | power: 4300]
  8. **Shinobu Kocho** (`secondary`) [tags: protag, weapon, dark_hair, elite | aliases: Shinobu | power: 3900]
  9. **Mitsuri Kanroji** (`secondary`) [tags: protag, weapon, elite | aliases: Mitsuri | power: 4200]
  10. **Muichiro Tokito** (`secondary`) [tags: protag, weapon, dark_hair, elite, elemental | aliases: Muichiro, Tokito | power: 4500]
  11. **Obanai Iguro** (`secondary`) [tags: protag, weapon, dark_hair, elite | aliases: Obanai, Iguro | power: 4450]
  12. **Sanemi Shinazugawa** (`secondary`) [tags: protag, weapon, light_hair, elite, elemental | aliases: Sanemi | power: 4700]
  13. **Gyomei Himejima** (`secondary`) [tags: protag, weapon, dark_hair, elite, elemental | aliases: Gyomei | power: 5000]
  14. **Muzan Kibutsuji** (`antagonist`) [tags: villain, power_energy, dark_hair, elite | aliases: Muzan | power: 5800]
  15. **Akaza** (`antagonist`) [tags: villain, power_energy, elite | aliases: Akaza, Luna Superior 3 | power: 4900]
  16. **Kokushibo** (`antagonist`) [tags: villain, weapon, power_energy, dark_hair, elite | aliases: Kokushibo, Luna Superior 1 | power: 5400]
  17. **Doma** (`antagonist`) [tags: villain, weapon, power_energy, light_hair, elite, elemental | aliases: Doma, Luna Superior 2 | power: 5100]
  18. **Daki** (`antagonist`) [tags: villain, power_energy, light_hair, elite | aliases: Daki | power: 3700]
  19. **Gyutaro** (`antagonist`) [tags: villain, weapon, power_energy, dark_hair, elite | aliases: Gyutaro | power: 4300]
  20. **Rui** (`antagonist`) [tags: villain, power_energy, light_hair | aliases: Rui | power: 3100]
  21. **Enmu** (`antagonist`) [tags: villain, power_energy, dark_hair | aliases: Enmu | power: 3300]
  22. **Kanao Tsuyuri** (`secondary`) [tags: protag, weapon, dark_hair | aliases: Kanao | power: 3900]
  23. **Genya Shinazugawa** (`secondary`) [tags: protag, weapon, dark_hair | aliases: Genya | power: 3500]
  24. **Kagaya Ubuyashiki** (`secondary`) [tags: protag, dark_hair | aliases: Patrón, Ubuyashiki | power: 400]
  25. **Tamayo** (`secondary`) [tags: protag, power_energy, dark_hair | aliases: Tamayo | power: 2800]
  26. **Yushiro** (`secondary`) [tags: protag, power_energy | aliases: Yushiro | power: 2500]
  27. **Yoriichi Tsugikuni** (`secondary`) [tags: protag, weapon, dark_hair, elite, elemental | aliases: Yoriichi | power: 6200]
  28. **Sakonji Urokodaki** (`secondary`) [tags: protag, weapon, elite, elemental | aliases: Urokodaki | power: 3400]
  29. **Sabito** (`secondary`) [tags: protag, weapon, elemental | aliases: Sabito | power: 3000]
  30. **Hotaru Haganezuka** (`secondary`) [tags: protag, weapon, dark_hair | aliases: Haganezuka | power: 1200]
  31. **Hantengu** (`antagonist`) [tags: villain, power_energy, elite, elemental | aliases: Hantengu, Zohakuten | power: 4600]
  32. **Gyokko** (`antagonist`) [tags: villain, power_energy, elite, elemental | aliases: Gyokko | power: 4400]
  33. **Nakime** (`antagonist`) [tags: villain, weapon, power_energy, dark_hair, elite | aliases: Nakime | power: 4100]
  34. **Kaigaku** (`antagonist`) [tags: villain, weapon, power_energy, dark_hair, elite, elemental | aliases: Kaigaku | power: 3800]
  35. **Kanae Kocho** (`deep_cut`) [tags: protag, weapon, dark_hair, elite | aliases: Kanae | power: 4100]
  36. **Jigoro Kuwajima** (`deep_cut`) [tags: protag, weapon, light_hair, elite, elemental | aliases: Jigoro | power: 3300]
  37. **Shinjuro Rengoku** (`deep_cut`) [tags: protag, weapon, light_hair, elite, elemental | aliases: Shinjuro | power: 3500]
  38. **Senjuro Rengoku** (`deep_cut`) [tags: protag, light_hair | aliases: Senjuro | power: 500]
  39. **Aoi Kanzaki** (`secondary`) [tags: protag, dark_hair | aliases: Aoi | power: 1300]
  40. **Murata** (`deep_cut`) [tags: protag, weapon, dark_hair, elemental | aliases: Murata | power: 1900]
  41. **Makomo** (`deep_cut`) [tags: protag, weapon, dark_hair, elemental | aliases: Makomo | power: 2400]
  42. **Susamaru** (`deep_cut`) [tags: villain, power_energy, dark_hair | aliases: Susamaru | power: 2700]
  43. **Yahaba** (`deep_cut`) [tags: villain, power_energy, dark_hair | aliases: Yahaba | power: 2600]
  44. **Kyogai** (`deep_cut`) [tags: villain, power_energy | aliases: Kyogai | power: 2800]
  45. **Kotetsu** (`deep_cut`) [tags: protag | aliases: Kotetsu | power: 300]
  46. **Kozo Kanamori** (`deep_cut`) [tags: protag, weapon | aliases: Kanamori | power: 600]
  47. **Suma** (`deep_cut`) [tags: protag, dark_hair | aliases: Suma | power: 1400]
  48. **Makio** (`deep_cut`) [tags: protag, dark_hair | aliases: Makio | power: 1500]
  49. **Hinatsuru** (`deep_cut`) [tags: protag, dark_hair | aliases: Hinatsuru | power: 1500]
  50. **Amane Ubuyashiki** (`deep_cut`) [tags: protag, light_hair | aliases: Amane | power: 400]

---

### 2.6 a 2.30. Catálogo Extendido de los 25 Animes Restantes (50 a 65+ personajes c/u)

> **Regla de Hidratación para Antigravity:** Al convertir cada fila de esta tabla en objetos `CharacterEntry`, asigna obligatoriamente:
> - `tags`: Rol (`protag`/`villain`) + Combate (`weapon`/`power_energy`) + Apariencia (`dark_hair`/`light_hair`).
> - `aliases`: Primer nombre o apodo popular.
> - `power`: Escala 1–10000 calibrada al nivel de la franquicia (ej. *Attack on Titan*: 800–4500; *Bleach / OPM*: 2000–8500; *Haikyuu / Blue Lock*: 500–2500).

| # | ID | Título | Era | Meta | Roster Extendido (50+ personajes — Principales, Secundarios y Deep Cuts) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 6 | `attack-on-titan` | **Attack on Titan** | `modern` | 50 | Eren Yeager [tags: protag, villain, weapon, power_energy, dark_hair \| power: 5400], Mikasa Ackerman [tags: protag, weapon, dark_hair \| power: 3900], Armin Arlert [tags: protag, power_energy, light_hair \| power: 4400], Levi Ackerman [tags: protag, weapon, dark_hair \| power: 4200], Erwin Smith, Hange Zoë, Reiner Braun, Bertolt Hoover, Annie Leonhart, Zeke Yeager, Jean Kirschtein, Sasha Blouse, Connie Springer, Historia Reiss, Ymir, Pieck Finger, Porco Galliard, Falco Grice, Gabi Braun, Kenny Ackerman, Grisha Yeager, Floch Forster, Yelena, Onyankopon, Dot Pixis, Miche Zacharius, Petra Ral, Theo Magath, Willy Tybur, Ymir Fritz, Eren Kruger, Keith Shadis, Marco Bott, Hannes, Carla Yeager, Dina Fritz, Rod Reiss, Frieda Reiss, Uri Reiss, Kiyomi Azumabito, Niccolo, Colt Grice, Marcel Galliard, Oluo Bozado, Eld Jinn, Gunther Schultz, Nanaba, Moblit Berner, Nile Dok, Darius Zackly. |
| 7 | `bleach` | **Bleach** | `classic` | 60 | Ichigo Kurosaki [tags: protag, weapon, power_energy \| power: 7200], Rukia Kuchiki, Sosuke Aizen [tags: villain, weapon, power_energy, dark_hair \| power: 7100], Kenpachi Zaraki, Byakuya Kuchiki, Toshiro Hitsugaya, Ulquiorra Cifer, Grimmjow, Kisuke Urahara, Yoruichi, Renji Abarai, Orihime Inoue, Uryu Ishida, Chad, Shunsui Kyoraku, Yamamoto, Mayuri, Unohana, Gin Ichimaru, Kaname Tosen, Nelliel, Halibel, Starrk, Barragan, Yhwach [tags: villain, weapon, power_energy, dark_hair \| power: 7800], Haschwalth, Bazz-B, Bambietta, Shinji Hirako, Isshin Kurosaki, Kon, Ikkaku Madarame, Yumichika, Izuru Kira, Shuhei Hisagi, Rangiku Matsumoto, Soi Fon, Sajin Komamura, Jushiro Ukitake, Nemu Kurotsuchi, Yachiru Kusajishi, Momo Hinamori, Hanataro Yamada, Kukaku Shiba, Ganju Shiba, Tsukishima, Ginjo Kugo, Riruka Dokugamine, Askin Nakk Le Vaar, Lille Barro, Gerard Valkyrie, Pernida, Gremmy Thoumeaux, As Nodt, Giselle Gewelle, Candice Catnipp, Mask De Masculine, Szayelaporro, Nnoitra Gilga, Zangetsu (Viejo). |
| 8 | `hunter-x-hunter` | **Hunter x Hunter** | `classic` | 55 | Gon Freecss [tags: protag, power_energy, dark_hair \| power: 4800], Killua Zoldyck [tags: protag, power_energy, light_hair \| power: 4700], Kurapika, Leorio, Hisoka Morow, Chrollo Lucilfer, Meruem [tags: villain, power_energy \| power: 6200], Isaac Netero, Neferpitou, Shaiapouf, Menthuthuyoupi, Illumi Zoldyck, Silva Zoldyck, Zeno Zoldyck, Feitan, Machi, Nobunaga, Uvogin, Kite, Biscuit Krueger, Morel, Knov, Knuckle, Shoot, Komugi, Ging Freecss, Pariston, Alluka, Razor, Genthru, Shalnark, Phinks, Franklin, Shizuku, Pakunoda, Kortopi, Bonolenov, Kalluto Zoldyck, Milluki Zoldyck, Kikyo Zoldyck, Gotoh, Canary, Tsubone, Wing, Zushi, Melody, Basho, Palm Siberia, Ikalgo, Meleoron, Colt, Welfin, Cheetu, Leol, Zazan. |
| 9 | `fullmetal-alchemist` | **Fullmetal Alchemist: Brotherhood** | `classic` | 50 | Edward Elric [tags: protag, weapon, power_energy, light_hair \| power: 4100], Alphonse Elric, Roy Mustang, Riza Hawkeye, Scar, King Bradley (Wrath), Greed, Envy, Lust, Gluttony, Pride, Sloth, Winry Rockbell, Maes Hughes, Alex Louis Armstrong, Olivier Mira Armstrong, Van Hohenheim, Father [tags: villain, power_energy, light_hair \| power: 6400], Izumi Curtis, Ling Yao, Lan Fan, May Chang, Solf J. Kimblee, Shou Tucker, Barry the Chopper, Jean Havoc, Heymans Breda, Maria Ross, Tim Marcoh, Truth, Sig Curtis, Pinako Rockbell, Trisha Elric, Kain Fuery, Vato Falman, Denny Brosh, Miles, Buccaneer, Yoki, Sheska, Darius, Heinkel, Jerso, Zampano, Grumman, Raven, Cornello, Rose Thomas, Nina Tucker, Alexander. |
| 10 | `death-note` | **Death Note** | `classic` | 50 | Light Yagami [tags: villain, protag, dark_hair \| aliases: Kira \| power: 2800], L Lawliet [tags: protag, dark_hair \| aliases: L \| power: 2600], Ryuk, Misa Amane, Near, Mello, Soichiro Yagami, Touta Matsuda, Shuichi Aizawa, Kanzo Mogi, Hideki Ide, Watari, Rem, Teru Mikami, Kiyomi Takada, Naomi Misora, Raye Penber, Kyosuke Higuchi, Reiji Namikawa, Shingo Mido, Eiichi Takahashi, Takeshi Ooi, Suguru Shimura, Aiber, Wedy, Lind L. Tailor, Sachiko Yagami, Sayu Yagami, Sidoh, Gelus, Matt, Halle Lidner, Anthony Rester, Stephen Gevanni, Roger Ruvie, Beyond Birthday, Rod Ross, Jack Neylon, Demegawa, Hirokazu Ukita, Kanichi Takimura, Armonia Justin, Rey Shinigami, Minoru Tanaka, C-Kira, Takuo Shibuimaru, Kurou Otoharada, Kiichiro Osoreda, Ryotaro Sakajo, Sayu. |
| 11 | `my-hero-academia` | **My Hero Academia** | `modern` | 60 | Izuku Midoriya [tags: protag, power_energy, dark_hair \| aliases: Deku \| power: 5400], Katsuki Bakugo, Shoto Todoroki, All Might [tags: protag, light_hair \| power: 5800], Endeavor, Hawks, Shota Aizawa, Tomura Shigaraki, All For One, Dabi, Himiko Toga, Twice, Ochaco Uraraka, Tenya Iida, Tsuyu Asui, Eijiro Kirishima, Denki Kaminari, Momo Yaoyorozu, Fumikage Tokoyami, Mirio Togata, Tamaki Amajiki, Nejire Hado, Mirko, Best Jeanist, Edgeshot, Stain, Overhaul, Lady Nagant, Gentle Criminal, Present Mic, Mina Ashido, Kyoka Jiro, Hanta Sero, Mashirao Ojiro, Mezo Shoji, Minoru Mineta, Toru Hagakure, Yuga Aoyama, Rikido Sato, Koji Koda, Neito Monoma, Itsuka Kendo, Tetsutetsu, Ibara Shiozaki, Hitoshi Shinso, Mei Hatsume, Midnight, Gran Torino, Sir Nighteye, Fat Gum, Gang Orca, Mt. Lady, Kamui Woods, Star and Stripe, Spinner, Mr. Compress, Kurogiri, Gigantomachia, Re-Destro, Eri. |
| 12 | `chainsaw-man` | **Chainsaw Man** | `modern` | 50 | Denji [tags: protag, weapon, light_hair \| aliases: Chainsaw Man \| power: 4600], Power, Aki Hayakawa, Makima [tags: villain, power_energy \| power: 5700], Pochita, Kishibe, Himeno, Kobeni Higashiyama, Hirokazu Arai, Angel Devil, Beam, Violence Fiend, Princi, Quanxi, Reze, Katana Man, Akane Sawatari, Santa Claus, Yoshida Hirofumi, Asa Mitaka, Yoru, Nayuta, Darkness Devil, Gun Devil, Eternity Devil, Bat Devil, Leech Devil, Fox Devil, Future Devil, Tendo, Kurose, Madoka, Aldo, Joey, Tolka, Cosmo, Pingtsi, Tsugihagi, Long, Falling Devil, Fami, Barem Bridge, Fumiko Mifune, Haruka Iseumi, Miri Sugo, Whip Hybrid, Spear Hybrid, Flamethrower Hybrid, Yuko, Buckie. |
| 13 | `one-punch-man` | **One Punch Man** | `modern` | 55 | Saitama [tags: protag \| aliases: Calvo con Capa \| power: 9999], Genos, Tatsumaki, Fubuki, King, Bang, Garou [tags: villain, power_energy, light_hair \| power: 8400], Boros, Sonic Velocidad del Sonido, Mumen Rider, Atomic Samurai, Child Emperor, Metal Knight, Zombieman, Drive Knight, Pig God, Superalloy Darkshine, Watchdog Man, Flashy Flash, Tanktop Master, Metal Bat, Puri-Puri Prisoner, Blast, Sweet Mask, Psykos, Orochi, Black Sperm, Homeless Emperor, Evil Natural Water, Carnage Kabuto, Bomb, Suiryu, Iaian, Okamaitachi, Bushidrill, Eyelashes, Mountain Ape, Stinger, Lightning Max, Snek, Death Gatling, Spring Mustachio, Golden Ball, Blue Fire, Tanktop Vegetarian, Mosquito Girl, Deep Sea King, Vaccine Man, Melzargard, Geryuganshoop, Groribas, Phoenix Man, Fuhrer Ugly, Gums, Overgrown Rover. |
| 14 | `jojos-bizarre-adventure` | **JoJo's Bizarre Adventure** | `classic` | 65 | Jotaro Kujo [tags: protag, power_energy, dark_hair \| power: 5200], Dio Brando [tags: villain, power_energy, light_hair \| aliases: DIO \| power: 5300], Joseph Joestar, Jonathan Joestar, Josuke Higashikata, Giorno Giovanna [tags: protag, power_energy, light_hair \| power: 7500], Jolyne Cujoh, Johnny Joestar, Gyro Zeppeli, Jean Pierre Polnareff, Noriaki Kakyoin, Muhammad Avdol, Iggy, Caesar Zeppeli, Lisa Lisa, Kars, Wamuu, Esidisi, Yoshikage Kira, Rohan Kishibe, Okuyasu Nijimura, Koichi Hirose, Bruno Bucciarati, Guido Mista, Narancia Ghirga, Leone Abbacchio, Diavolo, Enrico Pucci, Weather Report, Funny Valentine, Speedwagon, Will A. Zeppeli, Erina Pendleton, Rudol von Stroheim, Santana, Hol Horse, Vanilla Ice, Pet Shop, Daniel J. D'Arby, Terence T. D'Arby, Mariah, Yukako Yamagishi, Shigechi, Akira Otoishi, Hayato Kawajiri, Trish Una, Pannacotta Fugo, Risotto Nero, Prosciutto, Pesci, Cioccolata, Secco, Doppio, Ermes Costello, Foo Fighters, Emporio Alnino, Narciso Anasui, Diego Brando, Hot Pants, Mountain Tim, Josuke (Part 8), Yasuho Hirose, Tooru, Jodio Joestar, Dragona Joestar. |
| 15 | `neon-genesis-evangelion` | **Neon Genesis Evangelion** | `classic` | 50 | Shinji Ikari, Rei Ayanami, Asuka Langley Soryu, Misato Katsuragi, Gendo Ikari, Kaworu Nagisa, Ritsuko Akagi, Ryoji Kaji, Toji Suzuhara, Kensuke Aida, Hikari Horaki, Kozo Fuyutsuki, Maya Ibuki, Makoto Hyuga, Shigeru Aoba, Yui Ikari, Naoko Akagi, Keel Lorenz, Pen Pen, Mari Makinami, Sachiel, Shamshel, Ramiel, Zeruel, Arael, Tabris, Lilith, Adam, EVA-01, EVA-02, EVA-00, EVA-03, EVA-04, EVA-08, EVA-13, Mass Production EVAs, Gaghiel, Israfel, Sandalphon, Matarael, Sahaquiel, Iruel, Leliel, Bardiel, Armisael, Sakura Suzuhara, Midori Kitakami, Koji Takao, Hideki Tama, Sumire Nagara. |
| 16 | `cowboy-bebop` | **Cowboy Bebop** | `classic` | 50 | Spike Spiegel, Jet Black, Faye Valentine, Edward Wong, Ein, Vicious, Julia, Gren, Mad Pierrot, Andy Von de Oniyate, Punch, Judy, Anastasia, Mao Yenrai, Lin, Shin, Electra Ovirowa, Vincent Volaju, Asimov Solensan, Katerina Solensan, Abdul Hakim, Wen, Chessmaster Hex, Londes, Rocco Bonnaro, Stella Bonnaro, Udai Taxim, Fad, Laughing Bull, Doohan, Antonio, Carlos, Jobim, Whitney Haggis Matsumoto, Gordon, Twinkle Maria Murdock, Decker, Bob, Alisa, Rhint, Appledelhi, Morgan, Coffee, Domino Walker, Teddy Bomber, Piccaro Calvino, Rasheed, Lee Sampson, Shadid, Miles. |
| 17 | `tokyo-ghoul` | **Tokyo Ghoul** | `modern` | 50 | Ken Kaneki [tags: protag, power_energy, light_hair, dark_hair \| power: 4600], Touka Kirishima, Juuzou Suzuya, Kishou Arima, Eto Yoshimura, Kuzen Yoshimura, Rize Kamishiro, Shuu Tsukiyama, Hinami Fueguchi, Nishiki Nishio, Renji Yomo, Uta, Itori, Kotaro Amon, Akira Mado, Kureo Mado, Hideyoshi Nagachika, Jason, Ayato Kirishima, Naki, Tatara, Noro, Seidou Takizawa, Kuki Urie, Ginshi Shirazu, Tooru Mutsuki, Saiko Yonebayashi, Nimura Furuta, Haise Sasaki, Donato Porpora, Yukinori Shinohara, Iwao Kuroiwa, Take Hirako, Mougan Tanakamaru, Kori Ui, Hairu Ihei, Karren von Rosewald, Matsumae, Kanae, Kurona Yasuhisa, Nashiro Yasuhisa, Roma Hoito, Nico, Shachi, Banjou Kazuichi, Koma Enji, Kaya Irimi, Yoriko Kosaka, Chie Hori, Dr. Kanou. |
| 18 | `sword-art-online` | **Sword Art Online** | `modern` | 50 | Kirito [tags: protag, weapon, dark_hair \| power: 4200], Asuna Yuuki, Sinon, Leafa, Alice Zuberg, Eugeo, Klein, Agil, Silica, Lisbeth, Yui, Heathcliff, Yuuki Konno, Oberon, Death Gun, Quinella, Bercouli, Fanatio, Eldrie, Deusolbert, Renly, Sheyta, Iskahn, Gabriel Miller, Vassago, Sachi, Argo, Kikuoka Seijirou, Rinko Koujiro, Mito, Yuna, Eiji, Diavel, Kibaou, Thinker, Yulier, Sasha, Recon, Sakuya, Alicia Rue, Eugene, Grimlock, Kuradeel, Rosalia, Titan's Hand, Cardinal, Selka Zuberg, Ronie Arabel, Tiese Shtolienen, Sortiliena Serlut. |
| 19 | `black-clover` | **Black Clover** | `modern` | 55 | Asta [tags: protag, weapon, power_energy, light_hair \| power: 5500], Yuno, Noelle Silva, Yami Sukehiro, Julius Novachrono, Mereoleona Vermillion, Fuegoleon Vermillion, Nozel Silva, Luck Voltia, Magna Swing, Vanessa Enoteca, Finral Roulacase, Charmy Pappitson, Gauche Adlai, Grey, Gordon Agrippa, Zora Ideale, Henry Legolant, Nacht Faust, Mimosa Vermillion, Klaus Lunettes, William Vangeance, Patolli, Licht, Zagred, Dante Zogratis, Vanica Zogratis, Zenon Zogratis, Liebe, Secre Swallowtail, Charlotte Roselei, Jack the Ripper, Rill Boismortier, Dorothy Unsworth, Kaiser Granvorka, Gueldre Poizot, Langris Vaude, Leopold Vermillion, Solid Silva, Nebra Silva, Kahono, Kiato, Mars, Fana, Vetto, Rhya, Ladros, Witch Queen, Lolopechka, Gaja, Lucifero, Megicula, Lucius Zogratis, Ryuya Ryudo, Ichika Yami. |
| 20 | `mob-psycho-100` | **Mob Psycho 100** | `modern` | 50 | Shigeo Kageyama (Mob) [tags: protag, power_energy, dark_hair \| aliases: Mob \| power: 6800], Arataka Reigen, Dimple, Ritsu Kageyama, Teruki Hanazawa, Sho Suzuki, Toichiro Suzuki, Katsuya Serizawa, Tome Kurata, Tsubomi Takane, Musashi Goda, Mezato Ichi, Shimazaki Ryo, Minegishi, Shibata, Matsuo, Mogami Keiji, Shinra Banshomaru, Kirin Jodo, Haruaki Amakusa, Takenaka, Inukawa, Saruta, Kijibayashi, Kumagawa, Sakurai, Koyama, Mukai, Tsuchiya, Hatori, Onigawara Tenga, Kamuro Shinji, Tokugawa Hikaru, Ishiguro, Miyagawa, Takeuchi, Muraki, Terada, Kagawa, Yusuke Sakurai, Minori Asagiri, Masashi Asagiri, Kenji Mitsuura, Dragger, Kuchisake-onna, Dash Granny, Joseph, Hoshino, Kurosaki, Shiratori. |
| 21 | `solo-leveling` | **Solo Leveling** | `modern` | 50 | Sung Jinwoo [tags: protag, weapon, power_energy, dark_hair \| aliases: Jinwoo, Monarca de las Sombras \| power: 7600], Cha Hae-In, Yoo Jinho, Choi Jong-In, Baek Yoonho, Go Gunhee, Woo Jinchul, Thomas Andre, Liu Zhigang, Christopher Reed, Sung Il-Hwan, Sung Jinah, Lee Joohee, Kang Taeshik, Hwang Dongsoo, Hwang Dongsuk, Igris, Beru, Bellion, Tusk, Tank, Iron, Kaisel, Greed, Kamish, Ashborn, Antares, Baran, Esil Radiru, Min Byung-Gyu, Goto Ryuji, Lennart Niermann, Siddharth Bachchan, Jonas, Norma Selner, Adam White, Laura, Ma Dongwook, Lim Tae-Gyu, Song Chi-Yul, Kim Sangshik, Park Heejin, Han Song-Yi, Ahn Sangmin, Hyun Kichul, Sillad, Rakan, Querehsha, Tarnak, Legia. |
| 22 | `frieren` | **Frieren: Beyond Journey's End** | `modern` | 50 | Frieren [tags: protag, weapon, power_energy, light_hair \| power: 5800], Fern, Stark, Himmel, Heiter, Eisen, Flamme, Serie, Sein, Übel, Land, Denken, Wirbel, Kanne, Lawine, Laufen, Richter, Sense, Genau, Methode, Kraft, Aura la Guillotina, Lügner, Linie, Draht, Qual, Macht, Solitär, Grausam, Rivale, Edel, Ehre, Scharf, Blei, Dunste, Lange, Ton, Lernen, Falsch, Burg, Glück, Voll, Graf Granat, Stolz, Gorila, Hermano de Sein, Revolte, Böse, Tot, Schlacht. |
| 23 | `vinland-saga` | **Vinland Saga** | `modern` | 50 | Thorfinn [tags: protag, weapon, light_hair \| power: 2900], Askeladd, Thors, Canute, Thorkell, Bjorn, Floki, Leif Erikson, Einar, Arnheid, Ketil, Olmar, Thorgil, Snake, Gardar, Sverkel, Pater, Willibald, Ragnar, Halfdan, Sigurd, Gudrid, Hild, Karli, Bug-Eyes, Garm, Baldr, Ylva, Helga, Sweyn, Ari, Atli, Torgrim, Ear, Asgeir, Gunnar, Wulf, Fox, Badger, Lizard, Pulley, Vagn, Vagn's Guard, Cordelia, Ivar, Styrk, Miskwekepu'j, Niskawaji'j, Plmk, Ga'aoqi. |
| 24 | `haikyuu` | **Haikyuu!!** | `modern` | 55 | Shoyo Hinata, Tobio Kageyama, Toru Oikawa, Kenma Kozume, Tetsuro Kuroo, Kotaro Bokuto, Keiji Akaashi, Wakatoshi Ushijima, Satori Tendo, Atsumu Miya, Osamu Miya, Shinsuke Kita, Korai Hoshiumi, Kiyoomi Sakusa, Kei Tsukishima, Tadashi Yamaguchi, Yu Nishinoya, Ryunosuke Tanaka, Daichi Sawamura, Koshi Sugawara, Asahi Azumane, Hajime Iwaizumi, Lev Haiba, Morisuke Yaku, Takanobu Aone, Kenji Futakuchi, Terushima Yuji, Kiyoko Shimizu, Hitoka Yachi, Ittetsu Takeda, Keishin Ukai, Chikara Ennoshita, Hisashi Kinoshita, Kazuhito Narita, Issei Matsukawa, Takahiro Hanamaki, Kentaro Kyotani, Akira Kunimi, Yutaro Kindaichi, Shinji Watari, Shigeru Yahaba, Nobuyuki Kai, Taketora Yamamoto, Shohei Fukunaga, So Inuoka, Tsutomu Goshiki, Kenjiro Shirabu, Reon Ohira, Eita Semi, Rintaro Suna, Aran Ojiro, Motoya Komori, Sachiro Hirugami, Nicollas Romero, Saeko Tanaka. |
| 25 | `blue-lock` | **Blue Lock** | `modern` | 50 | Yoichi Isagi, Meguru Bachira, Rin Itoshi, Sae Itoshi, Seishiro Nagi, Reo Mikage, Shoei Barou, Hyoma Chigiri, Rensuke Kunigami, Jinpachi Ego, Anri Teieri, Tabito Karasu, Eita Otoya, Kenyu Yukimiya, Oliver Aiku, Ryusei Shidou, Michael Kaiser, Alexis Ness, Julian Loki, Noel Noa, Chris Prince, Lavinho, Marc Snuffy, Gagamaru Gin, Ikki Niko, Zantetsu Tsurugi, Jyubei Aryu, Aoshi Tokimitsu, Gurimu Igarashi, Hiori Yo, Nijiro Nanase, Ranze Kurona, Jin Kiyora, Don Lorenzo, Charles Chevalier, Agi, Adam Blake, Dada Silva, Pablo Cavasoz, Leonardo Luna, Shuto Sendo, Gen Fukaku, Kazuma Nio, Miroku Darai, Teppei Neru, Haru Hayate, Okuhito Iemon, Wataru Kuon, Yudai Imamura, Ryosuke Kira. |
| 26 | `code-geass` | **Code Geass** | `classic` | 50 | Lelouch vi Britannia [tags: protag, villain, power_energy, dark_hair \| aliases: Zero, Lelouch \| power: 3600], Suzaku Kururugi, C.C., Kallen Kozuki, Nunnally vi Britannia, Shirley Fenette, Milly Ashford, Rivalz Cardemonde, Nina Einstein, Euphemia li Britannia, Cornelia li Britannia, Schneizel el Britannia, Charles zi Britannia, Jeremiah Gottwald, Villetta Nu, Kaname Ohgi, Shinichiro Tamaki, Diethard Ried, Rakshata Chawla, Todo Kyoshiro, Li Xingke, Rolo Lamperouge, Anya Alstreim, Gino Weinberg, Bismarck Waldstein, Luciano Bradley, Lloyd Asplund, Cecile Croomy, Mao, V.V., Marianne vi Britannia, Clovis la Britannia, Odysseus eu Britannia, Guinevere de Britannia, Carine ne Britannia, Sayoko Shinozaki, Nagisa Chiba, Shogo Asahina, Ryoga Senba, Kosetsu Urabe, Kaguya Sumeragi, Tianzi, Zhou Xianglin, Guilford, Andreas Darlton, Bartley Asprius, Kewell Soresi, Arthur, Monica Kruszewski, Nonette Enneagram. |
| 27 | `saint-seiya` | **Saint Seiya** | `classic` | 55 | Seiya de Pegaso [tags: protag, power_energy, dark_hair \| aliases: Seiya \| power: 8200], Shiryu de Dragón, Hyoga de Cisne, Shun de Andrómeda, Ikki de Fénix, Saori Kido (Athena), Saga de Géminis, Kanon de Géminis, Shaka de Virgo, Mu de Aries, Aldebarán de Tauro, Máscara de Muerte, Aioria de Leo, Dohko de Libra, Milo de Escorpio, Aioros de Sagitario, Shura de Capricornio, Camus de Acuario, Afrodita de Piscis, Shion de Aries, Hades, Poseidón, Radamanthys, Minos, Aiacos, Pandora, Orfeo de Lira, Marin de Águila, Shaina de Ofiuco, Jabu de Unicornio, Nachi de Lobo, Ban de León Menor, Geki de Oso, Ichi de Hidra, June de Camaleón, Misty de Lagarto, Algol de Perseo, Dante de Cerbero, Capella de Auriga, Ptolemy de Flecha, Siegfried de Dubhe, Hagen de Merak, Thor de Phecda, Alberich de Megrez, Fenrir de Alioth, Syd de Mizar, Bud de Alcor, Mime de Benetnasch, Hilda de Polaris, Sorrento de Sirena, Krishna de Crisaor, Isaac de Kraken, Kasa de Lymnades, Thanatos, Hypnos. |
| 28 | `inuyasha` | **Inuyasha** | `classic` | 50 | Inuyasha [tags: protag, weapon, power_energy, light_hair \| power: 4500], Kagome Higurashi, Sesshomaru [tags: protag, villain, weapon, power_energy, light_hair \| power: 5200], Kikyo, Miroku, Sango, Shippo, Kirara, Naraku, Kagura, Kanna, Kohaku, Koga, Rin, Jaken, Totosai, Myoga, Kaede, Bankotsu, Jakotsu, Suikotsu, Renkotsu, Ginkotsu, Kyokotsu, Mukotsu, Hakudoshi, Byakuya, Moryomaru, Izayoi, Toga, Ginta, Hakkaku, Ayame, Hosenki, Midoriko, Onigumo, Magatsuhi, Abi-Hime, Tekkei, Muso, Juromaru, Kageromaru, Goshinki, Ryukotsusei, Menomaru, Takemaru, Sota Higurashi, Hojo, Towa Higurashi, Setsuna. |
| 29 | `yu-gi-oh` | **Yu-Gi-Oh! Duel Monsters** | `classic` | 50 | Yugi Muto, Yami Yugi (Atem), Seto Kaiba, Joey Wheeler, Mai Valentine, Tea Gardner, Tristan Taylor, Maximillion Pegasus, Marik Ishtar, Yami Marik, Ryo Bakura, Yami Bakura, Ishizu Ishtar, Odion, Mokuba Kaiba, Solomon Muto, Duke Devlin, Serenity Wheeler, Weevil Underwood, Rex Raptor, Mako Tsunami, Bandit Keith, Espa Roba, Dartz, Rafael, Valon, Alister, Siegfried von Schroeder, Leon von Schroeder, Shadi, Rebecca Hawkins, Arthur Hawkins, Noah Kaiba, Gozaburo Kaiba, Gansley, Crump, Johnson, Nesbitt, Leichter, PaniK, Para, Dox, Lumis, Umbra, Arkana, Strings, Mahad, Mana, Kisara, Priest Seto. |
| 30 | `pokemon-anime` | **Pokémon (Anime)** | `classic` | 55 | Ash Ketchum [tags: protag, dark_hair \| aliases: Ash, Satoshi \| power: 3200], Pikachu, Misty, Brock, Jessie, James, Meowth, Profesor Oak, Gary Oak, Tracey Sketchit, May, Max, Dawn, Iris, Cilan, Serena, Clemont, Bonnie, Lillie, Kiawe, Lana, Mallow, Sophocles, Goh, Chloe, Liko, Roy, Friede, Capitán Pikachu, Cynthia, Leon, Paul, Alain, Tobias, Ritchie, Drew, Harley, Zoey, Barry, Trip, Sawyer, Gladion, Kukui, Burnet, Delia Ketchum, Giovanni, Butch, Cassidy, Oficial Jenny, Enfermera Joy, Wobbuffet, Charizard de Ash, Greninja de Ash, Lucario de Ash, Dot. |

---

## 3. Catálogo Maestro de Videojuegos (30 Franquicias — 50 a 70+ Personajes c/u)

> **Nota de Tags para Videojuegos:** Todos los personajes de videojuegos llevan obligatoriamente tags de **Rol** (`protag`/`villain`), **Combate** (`weapon`/`power_energy`) y **Época** (`classic` pre-2010 / `modern` 2010+), más `power` (1–10000).

### 3.1. League of Legends — `modern` (2009) | Meta: `70+ personajes (Riot Data Dragon)`
* **Personajes (70 destacados):**
  1. **Yasuo** (`main`): Espadachín jonio que domina el viento. [tags: protag, weapon, power_energy, modern | aliases: Yasuo | power: 3600]
  2. **Jinx** (`main`): Criminal caótica de Zaun obsesionada con explosivos. [tags: villain, protag, weapon, modern | aliases: Powder, Jinx | power: 2800]
  3. **Ahri** (`main`): Vastaya de nueve colas que manipula esencias mágicas. [tags: protag, power_energy, modern | aliases: Ahri | power: 3900]
  4. **Lee Sin** (`main`): Monje ciego de Jonia maestro del espíritu del dragón. [tags: protag, power_energy, modern | aliases: Lee Sin | power: 3800]
  5. **Zed** (`main`): Maestro de la Orden de la Sombra. [tags: villain, protag, weapon, power_energy, modern | aliases: Zed | power: 4100]
  6. **Lux** (`main`): Maga de luz de Demacia. [tags: protag, weapon, power_energy, modern | aliases: Luxanna | power: 3500]
  7. **Darius** (`main`): La Mano de Noxus, comandante implacable. [tags: villain, protag, weapon, modern | aliases: Darius | power: 3700]
  8. **Garen** (`main`): El Poder de Demacia, líder de la Vanguardia Valerosa. [tags: protag, weapon, classic, modern | aliases: Garen | power: 3600]
  9. **Thresh** (`main`): Espectro sádico coleccionista de almas de las Islas de la Sombra. [tags: villain, weapon, power_energy, modern | aliases: Thresh | power: 4300]
  10. **Vi** (`main`): Agente de Piltover con guanteletes hextech. [tags: protag, weapon, modern | aliases: Violet, Vi | power: 3100]
  11. **Caitlyn** (`main`): Sheriff y francotiradora de Piltover. [tags: protag, weapon, modern | aliases: Caitlyn | power: 2600]
  12. **Ekko** (`main`): Genio de Zaun que manipula el tiempo con su dispositivo Z. [tags: protag, weapon, power_energy, modern | aliases: Ekko | power: 3500]
  13. **Viego** (`antagonist`): El Rey Arruinado causante de la Ruina. [tags: villain, weapon, power_energy, modern | aliases: Rey Arruinado | power: 5800]
  14. **Aatrox** (`antagonist`): Darkin inmortal conocido como el Asesino de Dioses. [tags: villain, weapon, power_energy, modern | aliases: Aatrox | power: 6800]
  15. **Mordekaiser** (`antagonist`): Señor de la muerte que gobierna el Reino de los Muertos. [tags: villain, weapon, power_energy, modern | aliases: Mordekaiser | power: 6600]
  16. **Aurelion Sol** (`secondary`): Forjador de Estrellas celestial. [tags: protag, villain, power_energy, modern | aliases: Aurelion | power: 9200]
  *(Resto del roster de 70 campeones: Katarina, Akali, Ezreal, Kai'Sa, Sylas, Viktor, Jayce, Irelia, Riven, Pyke, Jhin, Teemo, Leona, Diana, Azir, Yone, Kayn, Vayne, Draven, Lucian, Senna, Miss Fortune, Ashe, Tryndamere, Braum, Volibear, Ornn, Pantheon, Morgana, Kayle, Swain, LeBlanc, Vladimir, Sion, Urgot, Warwick, Singed, Blitzcrank, Nautilus, Gangplank, Graves, Twisted Fate, Fiddlesticks, Nocturne, Shaco, Evelynn, Kindred, Kha'Zix, Rengar, Jax, Master Yi, Sett, Samira, Ambessa — hidratar con Riot Data Dragon + tags `modern`, `protag`/`villain`, `weapon`/`power_energy` y `power` 2500–7500).*

### 3.2. Valorant — `modern` (2020) | Meta: `50 personajes (Agentes + Lore)`
* **Personajes (Muestra con metadatos completos — aplicar igual al resto de la API):**
  1. **Jett** (`main`): Duelista surcoreana con agilidad y dagas de viento. [tags: protag, weapon, power_energy, modern | aliases: Jett | power: 2600]
  2. **Reyna** (`main`): Duelista mexicana que absorbe almas tras eliminar enemigos. [tags: protag, villain, weapon, power_energy, modern | aliases: Reyna | power: 2800]
  3. **Phoenix** (`main`): Duelista británico con poderes de fuego regenerativo. [tags: protag, weapon, power_energy, modern | aliases: Phoenix | power: 2500]
  4. **Omen** (`main`): Espectro de las sombras capaz de teletransportarse. [tags: protag, weapon, power_energy, modern | aliases: Omen | power: 2900]
  5. **Sage** (`main`): Centinela china capaz de curar y revivir aliados con radianita. [tags: protag, weapon, power_energy, modern | aliases: Sage | power: 2700]
  6. **Viper** (`main`): Química estadounidense que controla el campo con toxinas. [tags: protag, villain, weapon, modern | aliases: Sabine, Viper | power: 2400]
  7. **Sova** (`main`): Rastreador ruso con arco de reconocimiento. [tags: protag, weapon, modern | aliases: Sova | power: 2400]
  8. **Chamber** (`main`): Diseñador de armas francés con arsenal personalizado. [tags: protag, weapon, modern | aliases: Chamber | power: 2500]
  *(Completar con los 42 agentes/lore restantes: Raze, Yoru, Neon, Iso, Waylay, Breach, Skye, KAY/O, Fade, Gekko, Tejo, Brimstone, Astra, Harbor, Clove, Cypher, Killjoy, Deadlock, Vyse, Wingman, Dizzy, Thrash, Mosh, Boom Bot, Max Bot, Tactibear, Nora, Lucia, Dr. Sabine Callas, Liam Byrne, Agente 8, Omega Jett, Omega Phoenix, Omega Viper, Omega Killjoy, Omega Chamber, Kingdom Corp CEO, Scions of Hourglass, Atlas, Varun Batra, Klara Böhringer, Tariq).*

### 3.3. Resident Evil — `classic` (1996) | Meta: `55 personajes`
* **Personajes (Muestra con metadatos completos — aplicar igual a los 55):**
  1. **Leon S. Kennedy** (`main`): Agente gubernamental sobreviviente de Raccoon City. [tags: protag, weapon, classic, modern | aliases: Leon | power: 2400]
  2. **Jill Valentine** (`main`): Exmiembro de S.T.A.R.S. y especialista en armas bio-orgánicas. [tags: protag, weapon, classic, modern | aliases: Jill | power: 2350]
  3. **Chris Redfield** (`main`): Veterano de la BSAA con fuerza física legendaria. [tags: protag, weapon, classic, modern | aliases: Chris | power: 2500]
  4. **Claire Redfield** (`main`): Hermana de Chris y sobreviviente experta en combate. [tags: protag, weapon, classic, modern | aliases: Claire | power: 2100]
  5. **Albert Wesker** (`antagonist`): Excapitán de S.T.A.R.S. infectado con virus prototipo. [tags: villain, weapon, power_energy, classic, modern | aliases: Wesker | power: 3800]
  6. **Ada Wong** (`secondary`): Espía misteriosa que opera en las sombras. [tags: protag, villain, weapon, classic, modern | aliases: Ada | power: 2300]
  7. **Ethan Winters** (`main`): Civil atrapado en Luisiana y la aldea de Mother Miranda. [tags: protag, weapon, modern | aliases: Ethan | power: 2200]
  8. **Nemesis** (`antagonist`): Arma bio-orgánica implacable programada para cazar a S.T.A.R.S. [tags: villain, weapon, classic, modern | aliases: Nemesis | power: 3600]
  9. **Lady Dimitrescu** (`antagonist`): Condesa mutante gigante de la aldea europea. [tags: villain, modern | aliases: Alcina Dimitrescu, Dimitrescu | power: 3200]
  10. **Mr. X (Tyrant T-103)** (`antagonist`): Tyrant silencioso enviado a Raccoon City. [tags: villain, classic, modern | aliases: Mr. X, Tyrant | power: 3100]
  *(Completar con los 45 personajes restantes: Rebecca Chambers, Barry Burton, HUNK, Sherry Birkin, William Birkin, Jack Krauser, Luis Serra, Osmund Saddler, Ramon Salazar, Sheva Alomar, Carlos Oliveira, Mia Winters, Jack Baker, Karl Heisenberg, Mother Miranda, Ashley Graham, Billy Coen, Jake Muller, Piers Nivans, El Buhonero, Rosemary Winters, The Duke, Donna Beneviento, Salvatore Moreau, Hijas Dimitrescu, Marguerite Baker, Lucas Baker, Zoe Baker, Joe Baker, Eveline, Bitores Méndez, Ingrid Hunnigan, Marvin Branagh, Robert Kendo, Annette Birkin, Chief Brian Irons, Nikolai Zinoviev, Mikhail Viktor, Oswell E. Spencer, James Marcus, Alexia Ashford, Alfred Ashford, Steve Burnside, Helena Harper, Tofu).*

### 3.4 a 3.30. Catálogo Extendido de los 27 Videojuegos Restantes (50 a 60+ personajes c/u)

| # | ID | Título | Era | Meta | Roster Extendido (con ejemplos de `[tags \| power]` para hidratación) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 4 | `god-of-war` | **God of War (Saga)** | `classic` | 50 | Kratos [tags: protag, weapon, power_energy, classic, modern \| power: 7800], Atreus, Zeus, Ares, Poseidón, Hades, Athena, Freya, Baldur, Thor, Odín, Mimir, Brok, Sindri, Tyr, Heimdall, Sigrun, Gná, Angrboda, Fenrir, Jörmungandr, Hércules, Cronos, Gaia, Pandora, Deimos, Faye, Surtr, Magni, Modi, Thrúd, Sif, Durlin, Ratatoskr, Nidhogg, Hræsvelgr, Gryla, Skjöldr, Freyr, Birgir, Lúnda, Hrist y Mist, Hermes, Helios, Hefesto, Hera, Perséfone, Tánatos, Atlas, Orkos. |
| 5 | `grand-theft-auto` | **Grand Theft Auto** | `classic` | 55 | CJ (Carl Johnson) [tags: protag, weapon, classic \| aliases: CJ \| power: 1600], Tommy Vercetti, Niko Bellic, Michael De Santa, Franklin Clinton, Trevor Philips, Big Smoke, Ryder, Sweet Johnson, Cesar Vialpando, Officer Tenpenny, Lance Vance, Sonny Forelli, Ken Rosenberg, Roman Bellic, Little Jacob, Brucie Kibbutz, Packie McReary, Luis Lopez, Johnny Klebitz, Lester Crest, Lamar Davis, Devin Weston, Steve Haines, Claude Speed, Catalina, Wu Zi Mu, The Truth, Yusuf Amir, Gay Tony, Dimitri Rascalov, Mikhail Faustin, Vlad Glebov, Elizabeta Torres, Manny Escuela, Playboy X, Dwayne Forge, Bernie Crane, Jimmy De Santa, Tracey De Santa, Amanda De Santa, Dave Norton, Ron Jakowski, Wade Hebert, Chop, Pavel, El Rubio, Madd Dogg, OG Loc, Mike Toreno, Ricardo Diaz, Avery Carrington, Umberto Robina, Lucia, Jason. |
| 6 | `the-witcher` | **The Witcher (Saga)** | `modern` | 50 | Geralt de Rivia [tags: protag, weapon, power_energy, classic, modern \| aliases: Geralt \| power: 3600], Ciri, Yennefer, Triss Merigold, Jaskier, Vesemir, Eskel, Lambert, Zoltan Chivay, Emhyr var Emreis, Eredin, Imlerith, Caranthir, Gaunter O'Dimm, Olgierd von Everec, Regis, Dettlaff, Syanna, Anna Henrietta, Philippa Eilhart, Keira Metz, Shani, Vernon Roche, Ves, Dijkstra, Avallac'h, Letho de Gulet, Foltest, Radovid V, Bloody Baron, Cerys an Craite, Hjalmar an Craite, Crach an Craite, Ermion, Uma, Johnny, Sarah, Las Moiras, Whoreson Junior, Priscilla, Caleb Menge, Fringilla Vigo, Margarita Laux-Antille, Sheala de Tancarville, Iorveth, Saskia, Orianna, Damien de la Tour, Iris von Everec, Sardinilla. |
| 7 | `elden-ring` | **Elden Ring** | `modern` | 55 | Tarnished, Malenia [tags: villain, weapon, power_energy, modern \| power: 6800], Radahn, Ranni la Bruja, Melina, Blaidd, Godfrey, Morgott, Mohg, Rykard, Godrick, Maliketh, Radagon, Marika, Messmer, Miquella, Alexander Puño de Hierro, Fia, D, Rogier, Millicent, Nepheli Loux, Gideon Ofnir, Placidusax, Bayle, Rennala, Seluvis, Iji, Patches, Dung Eater, Varré, Roderika, Hewg, Enia, Goldmask, Corhyn, Diallos, Kenneth Haight, Gostoc, Boc, Boggart, Rya, Tanith, Bernahl, Shabriri, Hyetta, Yura, Eleonora, Igon, Leda, Ansbach, Thiollier, Freyja, Hornsent, Midra. |
| 8 | `red-dead-redemption` | **Red Dead Redemption** | `modern` | 50 | Arthur Morgan [tags: protag, weapon, modern \| power: 1900], John Marston, Dutch van der Linde, Sadie Adler, Charles Smith, Hosea Matthews, Micah Bell, Javier Escuella, Bill Williamson, Abigail Roberts, Jack Marston, Uncle, Lenny Summers, Sean MacGuire, Karen Jones, Tilly Jackson, Mary-Beth, Pearson, Strauss, Reverend Swanson, Josiah Trelawny, Kieran Duffy, Rains Fall, Eagle Flies, Colm O'Driscoll, Andrew Milton, Edgar Ross, Landon Ricketts, Bonnie MacFarlane, Seth Briars, Nigel West Dickens, Irish, Abraham Reyes, Coronel Allende, Vicente De Santa, Leigh Johnson, Drew MacFarlane, Angelo Bronte, Leviticus Cornwall, Catherine Braithwaite, Tavish Gray, Mary Linton, Charlotte Balfour, Hamish Sinclair, Albert Mason, Sister Calderón, Gavin's Friend, Strange Man, Cleet, Joe. |
| 9 | `the-legend-of-zelda` | **The Legend of Zelda** | `classic` | 55 | Link [tags: protag, weapon, power_energy, classic, modern \| power: 4800], Princesa Zelda, Ganondorf [tags: villain, weapon, power_energy, classic, modern \| power: 5800], Impa, Midna, Navi, Fi, Sidon, Mipha, Urbosa, Revali, Daruk, Tulin, Riju, Yunobo, Rauru, Sonia, Maestro Kohga, Tingle, Epona, Skull Kid, Majora, Vaati, Ghirahim, Demise, Linebeck, Tetra, Beedle, Gran Árbol Deku, Sheik, Purah, Robbie, Paya, Hestu, Kilton, Hudson, Bolson, Groose, Zant, Agahnim, Yuga, Hilda, Ravio, Marin, Malon, Saria, Ruto, Nabooru, Medli, Makar, King Daphnes, Happy Mask Salesman, Kass, Penn, Mineru. |
| 10 | `super-mario` | **Super Mario** | `classic` | 55 | Mario [tags: protag, power_energy, classic, modern \| power: 4500], Luigi, Princesa Peach, Bowser, Yoshi, Toad, Bowser Jr., Rosalina, Daisy, Wario, Waluigi, Donkey Kong, Diddy Kong, Pauline, Kamek, Shy Guy, Boo, King Boo, Birdo, Toadette, Professor E. Gadd, Petey Piranha, Koopa Troopa, Goomba, Dry Bones, Lakitu, Chain Chomp, Luma, Cappy, Geno, Mallow, Fawful, Count Bleck, Dimentio, Vivian, Goombella, Koops, Admiral Bobbery, Larry Koopa, Morton Koopa, Wendy O. Koopa, Iggy Koopa, Roy Koopa, Lemmy Koopa, Ludwig von Koopa, Wart, Tatanga, Cranky Kong, Funky Kong, Dixie Kong, King K. Rool, Nabbit, Monty Mole, Bob-omb, King Bob-omb. |
| 11 | `street-fighter` | **Street Fighter** | `classic` | 60 | Ryu [tags: protag, power_energy, classic, modern \| power: 3600], Ken Masters, Chun-Li, Guile, Akuma, M. Bison, Cammy White, Zangief, Dhalsim, Blanka, E. Honda, Sagat, Vega, Balrog, Juri Han, Luke, Kimberly, Jamie, Marisa, Manon, JP, Rashid, Sakura Kasugano, Ibuki, Cody, Guy, Charlie Nash, Rose, Oro, Dan Hibiki, Alex, Yun, Yang, Dudley, Makoto, Elena, Q, Twelve, Urien, Gill, C. Viper, Abel, Rufus, El Fuerte, Seth, Gouken, Hakan, Poison, Hugo, Rolento, Karin Kanzuki, R. Mika, Laura, Necalli, F.A.N.G., Menat, G, Kage, Ed, A.K.I. |
| 12 | `mortal-kombat` | **Mortal Kombat** | `classic` | 60 | Scorpion [tags: protag, villain, weapon, power_energy, classic, modern \| aliases: Hanzo Hasashi \| power: 3800], Sub-Zero, Liu Kang, Raiden, Johnny Cage, Sonya Blade, Kitana, Mileena, Kung Lao, Shang Tsung, Shao Kahn, Goro, Jax Briggs, Kano, Reptile, Ermac, Noob Saibot, Smoke, Cyrax, Sektor, Nightwolf, Kabal, Sindel, Jade, Kenshi, Takeda, Cassie Cage, Quan Chi, Shinnok, Baraka, Rain, Fujin, Sheeva, Kintaro, Motaro, Stryker, Tanya, Bo' Rai Cho, Li Mei, Havik, Nitara, Ashrah, Reiko, Onaga, Skarlet, Erron Black, Kotal Kahn, D'Vorah, Ferra/Torr, Jacqui Briggs, Kung Jin, Geras, Cetrion, Kollector, Kronika, Tremor, Frost, Sareena, Meat, Mokap. |
| 13 | `tekken` | **Tekken** | `classic` | 55 | Jin Kazama [tags: protag, power_energy, classic, modern \| power: 4200], Kazuya Mishima, Heihachi Mishima, Paul Phoenix, Marshall Law, King, Nina Williams, Yoshimitsu, Hwoarang, Xiaoyu, Bryan Fury, Eddy Gordo, Lee Chaolan, Asuka Kazama, Lili, Lars Alexandersson, Alisa Bosconovitch, Jun Kazama, Reina, Devil Jin, Armor King, Steve Fox, Feng Wei, Dragunov, Leroy Smith, Jack-8, Kuma, Panda, Raven, Zafina, Anna Williams, Lei Wulong, Julia Chang, Michelle Chang, Baek Doo San, Bruce Irvin, Christie Monteiro, Marduk, Bob, Miguel, Leo, Azucena, Victor Chevalier, Claudio Serafino, Shaheen, Josie Rizal, Fahkumram, Lidia Sobieska, Kunimitsu, Eliza, Jinpachi, Ogre, Unknown, Mokujin, Gon. |
| 14 | `overwatch` | **Overwatch 2** | `modern` | 50 | Tracer [tags: protag, weapon, power_energy, modern \| power: 2600], Genji, Hanzo, Mercy, Reinhardt, D.Va, Soldier: 76, Reaper, Widowmaker, Ana, Cassidy, Ashe, Lúcio, Zenyatta, Winston, Doomfist, Sombra, Mei, Pharah, Junkrat, Roadhog, Kiriko, Junker Queen, Sojourn, Ramattra, Sigma, Moira, Brigitte, Baptiste, Zarya, Orisa, Wrecking Ball, Echo, Symmetra, Torbjörn, Bastion, Lifeweaver, Illari, Mauga, Venture, Juno, Hazard, B.O.B., Snowball, Ganymede, Maximilien, Sanjay, Mondatta, Emily, Dr. Harold Winston. |
| 15 | `cyberpunk-2077` | **Cyberpunk 2077** | `modern` | 50 | V [tags: protag, weapon, modern \| power: 2900], Johnny Silverhand, Judy Alvarez, Panam Palmer, Jackie Welles, Rogue Amendiares, Takemura, Adam Smasher [tags: villain, weapon, modern \| power: 3400], Songbird, Solomon Reed, Alt Cunningham, Kerry Eurodyne, River Ward, Viktor Vektor, Misty Olszewski, Evelyn Parker, T-Bug, Dexter DeShawn, Saburo Arasaka, Yorinobu Arasaka, Hanako Arasaka, Wakako Okada, Padre, Regina Jones, El Capitán, Mr. Hands, Delamain, Meredith Stout, Placide, Lizzy Wizzy, Rosalind Myers, Kurt Hansen, Alex, Aurore Cassel, Aymeric Cassel, Saul Bright, Mitch Anderson, Scorpion, Claire Russell, Fingers, Woodman, Maiko Maeda, Royce, Brick, Dum Dum, Sasquatch, Oda, Anders Hellman, Skippy, Brendan. |
| 16 | `final-fantasy` | **Final Fantasy (Saga)** | `classic` | 60 | Cloud Strife [tags: protag, weapon, power_energy, classic, modern \| power: 5600], Sephiroth [tags: villain, weapon, power_energy, classic, modern \| power: 6800], Tifa Lockhart, Aerith Gainsborough, Barret Wallace, Zack Fair, Vincent Valentine, Yuffie Kisaragi, Red XIII, Cid Highwind, Cait Sith, Rufus Shinra, Reno, Rude, Tidus, Yuna, Auron, Wakka, Lulu, Rikku, Kimahri, Seymour Guado, Jecht, Clive Rosfield, Jill Warrick, Joshua Rosfield, Cidolfus Telamon, Dion Lesage, Benedikta Harman, Barnabas Tharmr, Squall Leonhart, Rinoa Heartilly, Seifer, Zidane Tribal, Vivi Ornitier, Garnet, Steiner, Terra Branford, Kefka Palazzo, Locke Cole, Celes Chere, Noctis Lucis Caelum, Ignis, Gladiolus, Prompto, Ardyn Izunia, Lightning, Snow, Fang, Vanille, Cecil Harvey, Kain Highwind, Golbez, Warrior of Light, Balthier, Fran, Vaan, Ashe, Emet-Selch, Y'shtola. |
| 17 | `halo` | **Halo (Saga)** | `classic` | 50 | Master Chief [tags: protag, weapon, classic, modern \| aliases: John-117 \| power: 3800], Cortana, The Arbiter, Sgt. Avery Johnson, Jacob Keyes, Miranda Keyes, Dr. Catherine Halsey, Noble Six, Emile, Jorge, Kat, Carter, Jun, Spartan Locke, Edward Buck, Tartarus, Prophet of Truth, Gravemind, 343 Guilty Spark, Atriox, Escharum, The Weapon, Fernando Esparza, Didact, Warden Eternal, Kelly-087, Fred-104, Linda-058, Sarah Palmer, Thomas Lasky, Veronica Dare, Dutch, Mickey, Romeo, Rookie, Prophet of Regret, Prophet of Mercy, Rtas 'Vadum, Jul 'Mdama, Jega 'Rdomnai, Chak 'Lok, Tremonius, Bassus, Harbinger, Lord Hood, Roland, Serina, Captain Cutter, Jerome-092, Chips Dubbo. |
| 18 | `metal-gear` | **Metal Gear Solid** | `classic` | 50 | Solid Snake [tags: protag, weapon, classic, modern \| power: 3100], Big Boss, Raiden, Revolver Ocelot, Otacon, Liquid Snake, Solidus Snake, Venom Snake, The Boss, Kazuhira Miller, Quiet, Gray Fox, Sniper Wolf, Psycho Mantis, Vulcan Raven, Decoy Octopus, Meryl Silverburgh, Naomi Hunter, Roy Campbell, Eva, Volgin, The End, The Sorrow, The Fear, The Fury, The Pain, Senator Armstrong, Jetstream Sam, Sundowner, Vamp, Fortune, Fatman, Olga Gurlukovich, Rosemary, Sunny, Drebin 893, Johnny Sasaki, Mei Ling, Para-Medic, Sigint, Major Zero, Skull Face, Huey Emmerich, Code Talker, Eli, Paz Ortega, Chico, Strangelove, Monsoon, Mistral. |
| 19 | `the-last-of-us` | **The Last of Us** | `modern` | 50 | Joel Miller [tags: protag, weapon, modern \| power: 1800], Ellie Williams, Abby Anderson, Tommy Miller, Tess, Marlene, Bill, Henry, Sam, David, Riley Abel, Dina, Jesse, Lev, Yara, Owen Moore, Mel, Manny, Nora, Isaac Dixon, Maria, Sarah Miller, Frank, Seth, Jerry Anderson, Robert, James, Jordan, Leah, Nick, Whitney, Alice, Shimmer, Callus, Eugene, Boris Legasov, Ish, Danny, Fat Geralt, Emily, Prophet, Runner, Stalker, Clicker, Bloater, Shambler, Rat King, FEDRA Officer, Firefly Soldier, WLF Soldier. |
| 20 | `genshin-impact` | **Genshin Impact** | `modern` | 65 | Aether, Lumine, Paimon, Zhongli [tags: protag, weapon, power_energy, modern \| power: 6200], Raiden Shogun, Venti, Nahida, Furina, Neuvillette, Arlecchino, Hu Tao, Xiao, Ganyu, Keqing, Diluc, Kaeya, Jean, Klee, Tartaglia, Scaramouche, Alhaitham, Kaveh, Cyno, Tighnari, Ayaka, Ayato, Yoimiya, Kazuha, Yelan, Navia, Clorinde, Wriothesley, Lyney, Lynette, Freminet, Shenhe, Yae Miko, Kokomi, Itto, Gorou, Nilou, Dehya, Candace, Eula, Albedo, Mona, Fischl, Bennett, Xingqiu, Xiangling, Chongyun, Ningguang, Beidou, Rosaria, Sucrose, Razor, Noelle, Barbara, Amber, Lisa, Mavuika, Kinich, Mualani, Xilonen, Il Capitano. |
| 21 | `apex-legends` | **Apex Legends** | `modern` | 50 | Wraith [tags: protag, weapon, power_energy, modern \| power: 2600], Bloodhound, Pathfinder, Octane, Lifeline, Bangalore, Gibraltar, Mirage, Caustic, Wattson, Crypto, Revenant, Loba, Rampart, Horizon, Fuse, Valkyrie, Seer, Ash, Mad Maggie, Newcastle, Vantage, Catalyst, Ballistic, Conduit, Alter, Kuben Blisk, Forge, D.O.C., Hack, NEWT, Echo, Artur, Sheila, Jack Cooper, BT-7274, Viper, Eduardo Silva, Duardo, Mila Alexander, Jamie Mendoza, Big Sister, Dr. Reid, Hammond Robotics, MRVN, Nessie, Prowler, Flyer, Goliath, Leviathan. |
| 22 | `devil-may-cry` | **Devil May Cry** | `classic` | 50 | Dante [tags: protag, weapon, power_energy, classic, modern \| power: 7200], Vergil [tags: villain, protag, weapon, power_energy, classic, modern \| power: 7250], Nero, Trish, Lady, V, Sparda, Mundus, Nico, Kyrie, Credo, Agnus, Sanctus, Arkham, Jester, Lucia, Arius, Urizen, Griffon, Shadow, Nightmare, Cavaliere Angelo, Malphas, King Cerberus, Goliath, Artemis, Eva, Patty Lowell, Morrison, Enzo, Matier, Bolverk, Phantom, Nelo Angelo, Beowulf, Agni y Rudra, Nevan, Berial, Bael, Echidna, Elder Geryon, Nidhogg, Gilgamesh, Empusa Queen, Fury, Proto Angelo, Kat, Phineas, Bob Barbas, Lilith. |
| 23 | `persona` | **Persona (3, 4 y 5)** | `modern` | 55 | Joker (Ren Amamiya) [tags: protag, weapon, power_energy, modern \| power: 6500], Makoto Yuki, Yu Narukami, Morgana, Ryuji Sakamoto, Ann Takamaki, Yusuke Kitagawa, Makoto Niijima, Futaba Sakura, Haru Okumura, Goro Akechi, Kasumi Yoshizawa, Takuto Maruki, Aigis, Mitsuru Kirijo, Akihiko Sanada, Yukari Takeba, Junpei Iori, Shinjiro Aragaki, Koromaru, Teddie, Yosuke Hanamura, Chie Satonaka, Yukiko Amagi, Kanji Tatsumi, Rise Kujikawa, Naoto Shirogane, Tohru Adachi, Igor, Elizabeth, Margaret, Caroline, Justine, Lavenza, Sojiro Sakura, Sae Niijima, Tae Takemi, Sadayo Kawakami, Hifumi Togo, Toranosuke Yoshida, Munehisa Iwai, Ichiko Ohya, Chihaya Mifune, Shinya Oda, Dojima Ryotaro, Nanako Dojima, Marie, Fuuka Yamagishi, Ken Amada, Metis, Sophia, Zenkichi Hasegawa, Erina, Toshiro Kasukabe, Kotone Shiomi. |
| 24 | `silent-hill` | **Silent Hill (Saga)** | `classic` | 50 | James Sunderland, Harry Mason, Heather Mason, Pyramid Head [tags: villain, weapon, classic, modern \| power: 3900], Maria, Mary Shepherd-Sunderland, Angela Orosco, Eddie Dombrowski, Laura, Cybil Bennett, Dahlia Gillespie, Alessa Gillespie, Lisa Garland, Dr. Michael Kaufmann, Claudia Wolf, Vincent Smith, Douglas Cartland, Henry Townshend, Eileen Galvin, Walter Sullivan, Murphy Pendleton, Alex Shepherd, Travis Grady, Bubble Head Nurse, Robbie the Rabbit, Valtiel, Leonard Wolf, Mira, God, Joseph Schreiber, Cynthia Velasquez, Jasper Gein, Andrew DeSalvo, Richard Braintree, Frank Sunderland, Joshua Shepherd, Elle Holloway, Judge Holloway, Wheeler, Curtis Ackers, Anne Cunningham, Howard Blackwood, DJ Bobby Ricks, Sewell, Bogeyman, Abstract Daddy, Flesh Lips, Missionary, Split Head, Incubus. |
| 25 | `assassins-creed` | **Assassin's Creed** | `classic` | 55 | Ezio Auditore [tags: protag, weapon, classic, modern \| aliases: Ezio \| power: 2600], Altaïr Ibn-La'Ahad, Connor Kenway, Edward Kenway, Bayek de Siwa, Kassandra, Alexios, Eivor, Basim Ibn Ishaq, Desmond Miles, Shay Cormac, Arno Dorian, Elise de la Serre, Jacob Frye, Evie Frye, Haytham Kenway, Leonardo da Vinci, Mario Auditore, Caterina Sforza, Cesare Borgia, Rodrigo Borgia, Al Mualim, Blackbeard, Adewale, Aya de Alejandría, Shaun Hastings, Rebecca Crane, William Miles, Warren Vidic, Layla Hassan, Yusuf Tazim, Sofia Sartor, Claudia Auditore, Federico Auditore, Malik Al-Sayf, Maria Thorpe, Achilles Davenport, Charles Lee, Benjamin Hornigold, Mary Read, Anne Bonny, Stede Bonnet, Henry Green, Crawford Starrick, Pierre Bellec, François-Thomas Germain, Cleopatra, Julio César, Sócrates, Barnabás, Sigurd, Hytham, Roshan, Naoe, Yasuke. |
| 26 | `dark-souls` | **Dark Souls (Trilogía)** | `modern` | 55 | Chosen Undead, Ashen One, Solaire de Astora [tags: protag, weapon, power_energy, modern \| aliases: Solaire \| power: 4200], Artorias, Ornstein, Smough, Gwyn, Siegmeyer de Catarina, Siegward de Catarina, Patches, Andre de Astora, Fire Keeper, Slave Knight Gael, Nameless King, Darkeater Midir, Sister Friede, Pontiff Sulyvahn, Aldrich, Abyss Watchers, Yhorm el Gigante, Lothric, Lorian, Priscilla, Gwyndolin, Quelaag, Nito, Seath, Manus, Havel la Roca, Lautrec de Carim, Big Hat Logan, Griggs, Laurentius, Quelana, Oswald, Crestfallen Warrior, Lucatiel de Mirrah, Benhart de Jugo, Emerald Herald, Vendrick, Nashandra, Fume Knight, Sir Alonne, Ivory King, Looking Glass Knight, Pursuer, Anri de Astora, Horace, Sirris, Greirat, Yoel de Londor, Yuria de Londor, Vilhelm, Shira, Giant Blacksmith. |
| 27 | `pokemon-games` | **Pokémon (Juegos)** | `classic` | 60 | Red [tags: protag, classic, modern \| power: 4500], Blue, Cynthia, Leon, N, Steven Stone, Lance, Giovanni, Lusamine, Guzma, Arven, Nemona, Penny, Volo, Adaman, Irida, Professor Oak, Professor Sycamore, Professor Kukui, Marnie, Piers, Raihan, Sonia, Hop, Wally, Silver, Ethan, May, Dawn, Hilda, Hilbert, Rosa, Nate, Calem, Serena, Brendan, Lucas, Leaf, Kris, Lyra, Cyrus, Ghetsis, Archie, Maxie, Lysandre, Chairman Rose, Professor Sada, Professor Turo, Kieran, Carmine, Larry, Rika, Iono, Grusha, Geeta, Mustard, Peony, Ball Guy, Looker, Colress. |
| 28 | `sonic` | **Sonic the Hedgehog** | `classic` | 50 | Sonic [tags: protag, power_energy, classic, modern \| power: 6500], Tails, Knuckles, Shadow, Dr. Eggman, Amy Rose, Rouge the Bat, Silver, Blaze the Cat, Metal Sonic, Cream the Rabbit, Big the Cat, Vector, Espio, Charmy Bee, E-123 Omega, Chao, Tikal, Chaos, Maria Robotnik, Gerald Robotnik, Sage, Infinite, Zavok, Jet the Hawk, Wave, Storm, Mighty, Ray, Orbot, Cubot, Cheese, Vanilla, E-102 Gamma, Emerl, Gemerl, Marine the Raccoon, Chip, Dark Gaia, Mephiles the Dark, Iblis, Black Doom, Fang the Hunter, Bark, Bean, Trip, Tangle, Whisper, Surge, Dr. Starline. |
| 29 | `hollow-knight` | **Hollow Knight** | `modern` | 50 | The Knight [tags: protag, weapon, power_energy, modern \| power: 4800], Hornet, The Hollow Knight, Radiance, Grimm, Quirrel, Zote, Cloth, Cornifer, Iselda, Sly, Bretta, Tiso, Pale King, White Lady, Ogrim, Ze'mer, Dryya, Isma, Hegemol, Herrah, Monomon, Lurien, Mantis Lords, Nosk, The Collector, Godseeker, Pure Vessel, Nightmare King Grimm, Myla, Elderbug, Nailsmith, Sheo, Oro, Mato, Lemm, Salubra, Leg Eater, Divine, Brumm, Nymm, Seer, Snail Shaman, Confessor Jiji, Steel Soul Jinn, Tuk, Bardoon, Mask Maker, Midwife, Traitor Lord. |
| 30 | `undertale` | **Undertale / Deltarune** | `modern` | 50 | Frisk, Sans [tags: protag, villain, power_energy, modern \| power: 5200], Papyrus, Toriel, Asgore Dreemurr, Undyne, Alphys, Mettaton, Flowey, Asriel Dreemurr, Chara, Napstablook, Muffet, Temmie, Monster Kid, W.D. Gaster, Grillby, Burgerpants, Mad Dummy, Kris, Susie, Ralsei, Lancer, King, Queen, Spamton, Jevil, Noelle Holiday, Berdly, Rouxls Kaard, Seam, Clover, Rudinn, Hathy, K. Round, Sweet, Cap'n, K_K, Tasque Manager, Swatch, Virovirokun, Catti, Jockington, Rudy Holiday, Mayor Holiday, Dess, Annoying Dog, Lesser Dog, Greater Dog, Dogamy y Dogaressa. |