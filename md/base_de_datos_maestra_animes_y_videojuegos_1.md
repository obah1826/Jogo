# Especificación de Base de Datos Maestra — Edición Extendida Friki (AI-Readable Seed & Schema)

> **INSTRUCCIÓN PARA EL AGENTE DE IA (ANTIGRAVITY):**
> Este documento contiene el catálogo maestro extendido de **30 Animes** y **30 Videojuegos** (clásicos y modernos) diseñado para jugadores casuales y **frikis expertos** que conocen personajes secundarios, de relleno icónico, villanos menores y lore profundo.
>
> 1. Utiliza el **Esquema TypeScript** definido en la Sección 1 para tipar la base de datos local (`src/data/catalog/`).
>
> 2. Genera los archivos JSON estáticos a partir de los catálogos de la Sección 2 (Animes) y Sección 3 (Videojuegos).
>
> 3. **Regla de Expansión Masiva (50 a 70+ personajes):** Para cada franquicia listada aquí, garantiza un mínimo de **50 personajes** (y **60 a 70+** en universos masivos como *One Piece*, *Naruto*, *Dragon Ball*, *League of Legends*, *Pokémon*, *Bleach*, *Mortal Kombat*, *Street Fighter*, *Genshin Impact*, etc.). Incluye el campo `tier` (`main` | `secondary` | `antagonist` | `deep_cut`) para que en el Lobby los jugadores puedan activar un switch opcional de **"Modo Friki (Incluir personajes rebuscados)"**.

## 1. Esquema de Datos (TypeScript Interface)

```typescript
export type CategoryType = 'anime' | 'videogame';
export type EraType = 'classic' | 'modern';
export type CharacterRole = 'main' | 'secondary' | 'antagonist' | 'deep_cut';

export interface CharacterEntry {
  id: string;                 // Slug único: ej. "naruto-uzumaki"
  name: string;               // Nombre completo
  role: CharacterRole;        // "main" | "secondary" | "antagonist" | "deep_cut" (rebuscado)
  description: string;        // Descripción corta (1 línea)
  imageUrl?: string | null;   // URL de retrato (se hidrata vía API o fallback minimalista)
}

export interface FranchiseEntry {
  id: string;                 // Slug único: ej. "naruto"
  title: string;              // Nombre oficial de la obra
  category: CategoryType;     // "anime" | "videogame"
  era: EraType;               // "classic" | "modern"
  releaseYear: number;
  synopsis: string;           // Descripción corta de la franquicia
  targetCount: number;        // Meta de personajes (50, 60 o 70+)
  characters: CharacterEntry[];
}
```

---

## 2. Catálogo Maestro de Animes (30 Franquicias — 50 a 70+ Personajes c/u)

### 2.1. Dragon Ball (Clásico / Z / Super / GT) — `classic` (1989) | Meta: `70 personajes`
* **Sinopsis:** Guerreros saiyajin y defensores de la Tierra protegen el multiverso de amenazas cósmicas mediante artes marciales y las Esferas del Dragón.
* **Personajes (70):**
  1. **Son Goku** (`main`): Saiyajin criado en la Tierra que busca superar constantemente sus límites.
  2. **Vegeta** (`main`): Orgulloso príncipe de los saiyajin y eterno rival de Goku.
  3. **Son Gohan** (`main`): Hijo mayor de Goku con un potencial oculto devastador.
  4. **Piccolo** (`main`): Guerrero namekiano, antiguo enemigo y mentor de Gohan.
  5. **Trunks del Futuro** (`main`): Espadachín viajero del tiempo hijo de Vegeta y Bulma.
  6. **Bulma** (`secondary`): Genio científica y creadora del Radar del Dragón.
  7. **Krillin** (`secondary`): El humano más fuerte y mejor amigo de la infancia de Goku.
  8. **Freezer** (`antagonist`): Emperador galáctico responsable de la destrucción del planeta Vegeta.
  9. **Cell** (`antagonist`): Bioandroide creado por el Dr. Gero que busca la perfección absoluta.
  10. **Majin Buu** (`antagonist`): Entidad mágica ancestral de poder destructivo incalculable.
  11. **Androide 18** (`secondary`): Ciborg de energía ilimitada y esposa de Krillin.
  12. **Androide 17** (`secondary`): Hermano gemelo de 18, guardabosques y ganador del Torneo del Poder.
  13. **Maestro Roshi** (`secondary`): Legendario artista marcial creador del Kamehameha.
  14. **Tenshinhan** (`secondary`): Disciplinado guerrero de tres ojos maestro del Kikoho.
  15. **Yamcha** (`secondary`): Exbandido del desierto y usuario del Rouga Fufuken.
  16. **Son Goten** (`secondary`): Hijo menor de Goku y mejor amigo de Trunks.
  17. **Bills (Beerus)** (`secondary`): Dios de la Destrucción del Universo 7.
  18. **Whis** (`secondary`): Ángel guía y maestro de artes marciales de Bills.
  19. **Broly** (`antagonist`): Saiyajin legendario con un poder que crece sin control al combatir.
  20. **Jiren** (`antagonist`): El guerrero más poderoso de las Tropas del Orgullo del Universo 11.
  21. **Hit** (`secondary`): Sicario legendario del Universo 6 capaz de saltar en el tiempo.
  22. **Goku Black** (`antagonist`): Zamasu en el cuerpo robado de Goku buscando erradicar a los mortales.
  23. **Videl** (`secondary`): Artista marcial hija de Mr. Satán y esposa de Gohan.
  24. **Mr. Satán** (`secondary`): Campeón mundial de artes marciales considerado salvador por la humanidad.
  25. **Bardock** (`secondary`): Padre biológico de Goku que enfrentó solo a Freezer.
  26. **Raditz** (`antagonist`): Hermano mayor de Goku que reveló el origen saiyajin.
  27. **Nappa** (`antagonist`): General saiyajin que acompañó a Vegeta a la Tierra.
  28. **Capitán Ginyu** (`antagonist`): Líder de las Fuerzas Especiales Ginyu capaz de cambiar de cuerpo.
  29. **Dabura** (`antagonist`): Rey del Reino de los Demonios controlado por Babidi.
  30. **Pan** (`secondary`): Nieta de Goku e hija de Gohan y Videl con gran espíritu de lucha.
  31. **Chaoz** (`secondary`): Fiel compañero de Tenshinhan con poderes telequinéticos.
  32. **Milk (Chi-Chi)** (`secondary`): Esposa de Goku, princesa del Monte Frypan y artista marcial.
  33. **Androide 16** (`secondary`): Androide pacífico amante de la naturaleza cuya muerte despertó a Gohan.
  34. **Dr. Gero (Androide 20)** (`antagonist`): Científico de la Patrulla Roja creador de los androides y Cell.
  35. **Androide 19** (`antagonist`): Androide absorbente de energía compañero de Gero.
  36. **Zamasu** (`antagonist`): Aprendiz de Kaioshin del Universo 10 obsesionado con el Plan Cero Mortales.
  37. **Toppo** (`antagonist`): Líder de las Tropas del Orgullo y candidato a Dios de la Destrucción.
  38. **Dyspo** (`antagonist`): Guerrero supersónico del Universo 11.
  39. **Caulifla** (`secondary`): Saiyajin prodigio del Universo 6.
  40. **Kale** (`secondary`): Saiyajin tímida del Universo 6 con poder berserker.
  41. **Cabba** (`secondary`): Joven saiyajin del Universo 6 discípulo de Vegeta.
  42. **Zeno-Sama** (`secondary`): Rey de Todo y gobernante absoluto del multiverso.
  43. **Daishinkan** (`secondary`): Gran Sacerdote y padre de todos los ángeles.
  44. **Champa** (`secondary`): Dios de la Destrucción del Universo 6 y hermano gemelo de Bills.
  45. **Vados** (`secondary`): Ángel guía de Champa y hermana mayor de Whis.
  46. **Shin (Kaioshin del Este)** (`secondary`): Deidad suprema del Universo 7.
  47. **Kibito** (`deep_cut`): Asistente del Kaioshin con habilidad de curación y teletransportación.
  48. **Babidi** (`antagonist`): Hechicero que despertó a Majin Buu.
  49. **Zarbon** (`antagonist`): Elegante mano derecha de Freezer con transformación monstruosa.
  50. **Dodoria** (`antagonist`): Brutal guardaespaldas de Freezer en Namek.
  51. **Recoome** (`antagonist`): Miembro más resistente y teatral de las Fuerzas Ginyu.
  52. **Burter** (`antagonist`): Autoproclamado el ser más rápido del universo en las Fuerzas Ginyu.
  53. **Jeice** (`antagonist`): Miembro rojo de las Fuerzas Ginyu experto en ataques de energía.
  54. **Guldo** (`deep_cut`): Miembro de las Fuerzas Ginyu capaz de detener el tiempo aguantando la respiración.
  55. **Nail** (`deep_cut`): Guerrero namekiano guardián del Gran Patriarca que se fusionó con Piccolo.
  56. **Dende** (`secondary`): Namekiano sanador y actual Kami-sama de la Tierra.
  57. **Mr. Popo** (`deep_cut`): Guardián milenario del Templo Sagrado de Kami.
  58. **Maestro Karin** (`deep_cut`): Gato ermitaño cultivador de las Semillas del Ermitaño.
  59. **Yajirobe** (`deep_cut`): Samurái glotón que cortó la cola de Vegeta Ozaru.
  60. **Tao Pai Pai** (`antagonist`): Legendario asesino a sueldo hermano del Maestro Tsuru.
  61. **Piccolo Daimaoh** (`antagonist`): Mitad malvada original de Kami-sama y primer gran tirano.
  62. **Pilaf** (`deep_cut`): Pequeño villano obsesionado con dominar el mundo con las Esferas del Dragón.
  63. **Lunch** (`deep_cut`): Joven que cambia de personalidad y color de cabello al estornudar.
  64. **Uub** (`deep_cut`): Reencarnación humana buena de Kid Buu y discípulo de Goku.
  65. **Cooler** (`antagonist`): Hermano mayor de Freezer con una quinta transformación.
  66. **Janemba** (`antagonist`): Demonio nacido de la maldad acumulada en el Otro Mundo.
  67. **Tapion** (`deep_cut`): Héroe del planeta Konats que le regaló su espada a Trunks.
  68. **Baby Vegeta** (`antagonist`): Parásito Tsufuru de GT que poseyó el cuerpo de Vegeta.
  69. **Omega Shenron** (`antagonist`): Dragón maligno definitivo nacido de la energía negativa de las esferas.
  70. **Granolah** (`secondary`): Último superviviente cerealiano que pidió ser el más fuerte del universo.

---

### 2.2. Naruto / Naruto Shippuden — `classic` (2002) | Meta: `70 personajes`
* **Sinopsis:** Un joven ninja marginado con un zorro demonio sellado en su interior lucha por ser reconocido y convertirse en Hokage.
* **Personajes (70):**
  1. **Naruto Uzumaki** (`main`): Jinchuriki del Nueve Colas con el sueño de ser Hokage.
  2. **Sasuke Uchiha** (`main`): Último sobreviviente del clan Uchiha en busca de venganza y redención.
  3. **Sakura Haruno** (`main`): Kunoichi médica discípula de Tsunade con fuerza sobrehumana.
  4. **Kakashi Hatake** (`main`): Líder del Equipo 7 conocido como el Ninja que Copia.
  5. **Itachi Uchiha** (`secondary`): Prodigio de los Uchiha que sacrificó su honor para proteger Konoha.
  6. **Madara Uchiha** (`antagonist`): Cofundador de Konoha y leyenda absoluta del clan Uchiha.
  7. **Obito Uchiha** (`antagonist`): Antiguo compañero de Kakashi que inició la Cuarta Guerra Ninja.
  8. **Pain (Nagato)** (`antagonist`): Líder de Akatsuki portador del Rinnegan que busca la paz mediante el dolor.
  9. **Jiraiya** (`secondary`): Uno de los Tres Sannin Legendarios y padrino de Naruto.
  10. **Tsunade Senju** (`secondary`): Quinta Hokage y la mejor ninja médico del mundo.
  11. **Orochimaru** (`antagonist`): Sannin obsesionado con la inmortalidad y los jutsus prohibidos.
  12. **Minato Namikaze** (`secondary`): Cuarto Hokage, padre de Naruto y Relámpago Amarillo.
  13. **Gaara** (`secondary`): Jinchuriki del Una Cola y Quinto Kazekage de la Arena.
  14. **Rock Lee** (`secondary`): Especialista puro en taijutsu incapaz de usar ninjutsu o genjutsu.
  15. **Neji Hyuga** (`secondary`): Genio de la rama secundaria del clan Hyuga y maestro del Byakugan.
  16. **Hinata Hyuga** (`secondary`): Heredera del clan Hyuga admiradora incondicional de Naruto.
  17. **Shikamaru Nara** (`secondary`): Estratega brillante con un coeficiente intelectual superior a 200.
  18. **Might Guy** (`secondary`): Maestro de taijutsu capaz de abrir las Ocho Puertas Internas.
  19. **Hashirama Senju** (`secondary`): Primer Hokage y conocido como el Dios de los Shinobi.
  20. **Tobirama Senju** (`secondary`): Segundo Hokage y creador de múltiples jutsus fundamentales.
  21. **Hiruzen Sarutobi** (`secondary`): Tercer Hokage y maestro de los Tres Sannin.
  22. **Killer Bee** (`secondary`): Jinchuriki del Ocho Colas y rapero de Kumogakure.
  23. **Deidara** (`antagonist`): Miembro de Akatsuki que utiliza arcilla explosiva como arte.
  24. **Sasori** (`antagonist`): Maestro marionetista de Akatsuki que convirtió su propio cuerpo en marioneta.
  25. **Kisame Hoshigaki** (`antagonist`): Espadachín de la Niebla portador de Samehada y compañero de Itachi.
  26. **Konan** (`secondary`): Cofundadora de Akatsuki que domina el ninjutsu de papel.
  27. **Hidan** (`antagonist`): Miembro inmortal de Akatsuki devoto del dios Jashin.
  28. **Kakuzu** (`antagonist`): Tesorero de Akatsuki con cinco corazones robados.
  29. **Kabuto Yakushi** (`antagonist`): Espía y mano derecha de Orochimaru que perfeccionó el Edo Tensei.
  30. **Kaguya Otsutsuki** (`antagonist`): Progenitora del chakra y amenaza final de la guerra.
  31. **Ino Yamanaka** (`secondary`): Kunoichi especialista en jutsus de transferencia mental.
  32. **Choji Akimichi** (`secondary`): Ninja capaz de expandir su tamaño corporal y convertir calorías en chakra.
  33. **Kiba Inuzuka** (`secondary`): Rastreador salvaje que combate junto a su perro ninja Akamaru.
  34. **Shino Aburame** (`secondary`): Ninja reservado que alberga insectos destructores en su cuerpo.
  35. **Tenten** (`secondary`): Especialista en invocación y manejo de todo tipo de armas ninja.
  36. **Asuma Sarutobi** (`secondary`): Líder del Equipo 10 y maestro de cuchillas de chakra de viento.
  37. **Kurenai Yuhi** (`secondary`): Líder del Equipo 8 y especialista en genjutsu.
  38. **Temari** (`secondary`): Kunoichi de la Arena experta en abanico gigante y estilo viento.
  39. **Kankuro** (`secondary`): Maestro marionetista de la Arena hermano de Gaara.
  40. **Sai** (`secondary`): Exmiembro de Raíz que da vida a sus dibujos con tinta.
  41. **Yamato (Tenzo)** (`secondary`): Ninja de Konoha capaz de usar el Elemento Madera de Hashirama.
  42. **Zabuza Momochi** (`antagonist`): Demonio de la Niebla Oculta y primer gran rival del Equipo 7.
  43. **Haku** (`antagonist`): Prodigio del Elemento Hielo devoto a Zabuza.
  44. **Shisui Uchiha** (`deep_cut`): Mejor amigo de Itachi y usuario del genjutsu definitivo Kotoamatsukami.
  45. **Danzo Shimura** (`antagonist`): Líder extremista de Raíz con un brazo lleno de Sharingan.
  46. **Kushina Uzumaki** (`secondary`): Madre de Naruto y anterior Jinchuriki de Kurama.
  47. **Iruka Umino** (`secondary`): Maestro de la academia y primera figura paterna de Naruto.
  48. **Konohamaru Sarutobi** (`secondary`): Nieto del Tercer Hokage y discípulo de Naruto.
  49. **Suigetsu Hozuki** (`secondary`): Espadachín del equipo Taka capaz de licuar su cuerpo.
  50. **Karin Uzumaki** (`secondary`): Ninja sensorial y sanadora obsesionada con Sasuke.
  51. **Jugo** (`secondary`): Origen del Sello Maldito capaz de absorber energía natural.
  52. **Kimimaro** (`antagonist`): Último del clan Kaguya capaz de manipular sus propios huesos como armas.
  53. **A (Cuarto Raikage)** (`secondary`): Líder de Kumogakure con armadura de rayo ultrarrápida.
  54. **Onoki (Tercer Tsuchikage)** (`secondary`): Anciano líder de Iwagakure usuario del Elemento Polvo.
  55. **Mei Terumi (Quinta Mizukage)** (`secondary`): Líder de Kirigakure con dos Kekkei Genkai (Lava y Vapor).
  56. **Darui** (`deep_cut`): Mano derecha del Raikage usuario del Rayo Negro y Elemento Tormenta.
  57. **Mifune** (`deep_cut`): General samurái del País del Hierro inmune a sellos manuales por su velocidad.
  58. **Hanzo de la Salamandra** (`deep_cut`): Leyenda de la Aldea de la Lluvia que bautizó a los Tres Sannin.
  59. **Chiyo** (`deep_cut`): Anciana maestra marionetista de la Arena que venció a Sasori.
  60. **Zetsu Negro** (`antagonist`): Manifestación de la voluntad de Kaguya que manipuló la historia ninja.
  61. **Utakata** (`deep_cut`): Jinchuriki del Seis Colas que combate con burbujas explosivas.
  62. **Yugito Nii** (`deep_cut`): Jinchuriki del Dos Colas de Kumogakure.
  63. **Roshi** (`deep_cut`): Jinchuriki del Cuatro Colas usuario del Elemento Lava.
  64. **Tayuya** (`deep_cut`): Miembro de los Cuatro del Sonido que usa genjutsu con flauta.
  65. **Sakon y Ukon** (`deep_cut`): Gemelos de los Cuatro del Sonido que comparten un mismo cuerpo.
  66. **Kidomaru** (`deep_cut`): Arquero de seis brazos de los Cuatro del Sonido.
  67. **Jirobo** (`deep_cut`): Miembro de fuerza bruta de los Cuatro del Sonido.
  68. **Anko Mitarashi** (`deep_cut`): Exalumna de Orochimaru y examinadora de los exámenes Chunin.
  69. **Ibiki Morino** (`deep_cut`): Jefe de la División de Tortura e Interrogación de Konoha.
  70. **Teuchi (Señor del Ramen)** (`deep_cut`): Legendario dueño de Ichiraku Ramen, pilar emocional de Naruto.

---

### 2.3. One Piece — `classic` (1999) | Meta: `70 personajes`
* **Sinopsis:** Monkey D. Luffy navega por el Grand Line junto a su tripulación en busca del tesoro legendario para convertirse en el Rey de los Piratas.
* **Personajes (70):**
  1. **Monkey D. Luffy** (`main`): Capitán de los Sombrero de Paja con el poder de la fruta Gomu Gomu / Nika.
  2. **Roronoa Zoro** (`main`): Espadachín de tres espadas que aspira a ser el mejor del mundo.
  3. **Nami** (`main`): Navegante experta y cartógrafa de la tripulación.
  4. **Usopp** (`main`): Francotirador ingenioso con sueños de convertirse en un valiente guerrero del mar.
  5. **Vinsmoke Sanji** (`main`): Cocinero de la tripulación que lucha exclusivamente con patadas.
  6. **Tony Tony Chopper** (`main`): Reno médico que comió la fruta Hito Hito.
  7. **Nico Robin** (`main`): Arqueóloga capaz de leer los Poneglyphs antiguos.
  8. **Franky** (`main`): Carpintero ciborg constructor del Thousand Sunny.
  9. **Brook** (`main`): Músico esqueleto revivido gracias a la fruta Yomi Yomi.
  10. **Jinbe** (`main`): Timonel gyojin y ex-Shichibukai maestro del Karate Gyojin.
  11. **Shanks** (`secondary`): Uno de los Cuatro Emperadores e ídolo que inspiró a Luffy.
  12. **Portgas D. Ace** (`secondary`): Hermano adoptivo de Luffy y comandante de los Piratas de Barbablanca.
  13. **Sabo** (`secondary`): Segundo al mando del Ejército Revolucionario y hermano de Luffy y Ace.
  14. **Trafalgar D. Water Law** (`secondary`): Capitán de los Piratas Heart y usuario de la fruta Ope Ope.
  15. **Eustass Kid** (`secondary`): Capitán pirata rival de Luffy con poderes magnéticos.
  16. **Edward Newgate (Barbablanca)** (`secondary`): El hombre más fuerte del mundo y capitán legendario.
  17. **Gol D. Roger** (`secondary`): El único Rey de los Piratas que conquistó el Grand Line.
  18. **Marshall D. Teach (Barbanegra)** (`antagonist`): Emperador pirata capaz de poseer dos frutas del diablo.
  19. **Kaido** (`antagonist`): Capitán de los Piratas Bestia conocido como la criatura más fuerte.
  20. **Charlotte Linlin (Big Mom)** (`antagonist`): Emperatriz de Totto Land manipuladora de almas.
  21. **Donquixote Doflamingo** (`antagonist`): Ex-Shichibukai y rey tirano de Dressrosa.
  22. **Dracule Mihawk** (`secondary`): El mejor espadachín del mundo y portador de Yoru.
  23. **Boa Hancock** (`secondary`): Emperatriz Pirata de Amazon Lily y usuaria de la fruta Mero Mero.
  24. **Sir Crocodile** (`antagonist`): Exlíder de Baroque Works con el poder de la arena.
  25. **Sakazuki (Akainu)** (`antagonist`): Almirante de la Flota de la Marina con justicia absoluta.
  26. **Kuzan (Aokiji)** (`secondary`): Exalmirante de la Marina usuario del hielo.
  27. **Borsalino (Kizaru)** (`antagonist`): Almirante de la Marina con el poder de la luz.
  28. **Silvers Rayleigh** (`secondary`): Mano derecha de Gol D. Roger y maestro de Haki de Luffy.
  29. **Yamato** (`secondary`): Hija de Kaido que heredó la voluntad de Kozuki Oden.
  30. **Charlotte Katakuri** (`antagonist`): Comandante dulce de Big Mom con Haki de observación avanzado.
  31. **Monkey D. Garp** (`secondary`): Héroe de la Marina y abuelo de Luffy.
  32. **Monkey D. Dragon** (`secondary`): Padre de Luffy y líder supremo del Ejército Revolucionario.
  33. **Buggy el Payaso** (`secondary`): Exaprendiz de Roger que escaló por pura suerte a Emperador.
  34. **Kozuki Oden** (`secondary`): Legendario samurái de Wano que navegó con Barbablanca y Roger.
  35. **Marco el Fénix** (`secondary`): Primer comandante de Barbablanca con llamas regenerativas.
  36. **Rob Lucci** (`antagonist`): Asesino prodigio del CP9 y CP0 usuario de la fruta Leopardo.
  37. **Enel** (`antagonist`): Autoproclamado Dios de Skypiea con el poder del rayo.
  38. **Bartholomew Kuma** (`secondary`): Ex-Shichibukai y revolucionario que salvó a los Sombrero de Paja.
  39. **Issho (Fujitora)** (`secondary`): Almirante ciego de la Marina que manipula la gravedad.
  40. **Aramaki (Ryokugyu)** (`antagonist`): Almirante de la Marina con el poder del bosque.
  41. **Sengoku** (`secondary`): Exalmirante de la Flota con la fruta Buda Dorado.
  42. **Smoker** (`secondary`): Vicealmirante cazador de Luffy con poderes de humo.
  43. **Koby** (`secondary`): Joven marine discípulo de Garp que sueña con ser Almirante.
  44. **Nefertari Vivi** (`secondary`): Princesa de Alabasta y miembro honoraria de los Sombrero de Paja.
  45. **Bon Clay (Mr. 2)** (`secondary`): Maestro del Okama Kenpo y amigo incondicional de Luffy en Impel Down.
  46. **Emporio Ivankov** (`secondary`): Comandante revolucionario con la fruta de las hormonas.
  47. **King (Alber)** (`antagonist`): Mano derecha de Kaido y último superviviente de la raza Lunaria.
  48. **Queen** (`antagonist`): Científico ciborg de los Piratas Bestia con fruta de Braquiosaurio.
  49. **Killer** (`secondary`): Mano derecha de Eustass Kid conocido como el Soldado Masacre.
  50. **Benn Beckman** (`deep_cut`): Primer oficial de los Piratas del Pelirrojo.
  51. **Gecko Moria** (`antagonist`): Ex-Shichibukai manipulador de sombras en Thriller Bark.
  52. **Perona** (`deep_cut`): Princesa Fantasma capaz de deprimir a cualquiera con sus espectros.
  53. **Arlong** (`antagonist`): Pirata gyojin que tiranizó la aldea de Nami.
  54. **Caesar Clown** (`antagonist`): Científico loco creador de armas químicas y frutas SMILE.
  55. **Bartolomeo** (`deep_cut`): Capitán fanático número uno de los Sombrero de Paja con fruta Barrera.
  56. **Cavendish** (`deep_cut`): Pirata narcisista con una doble personalidad asesina llamada Hakuba.
  57. **Carrot** (`deep_cut`): Guerrera Mink con forma Sulong que acompañó a la tripulación.
  58. **Kin'emon** (`secondary`): Líder de las Nueve Vainas Rojas de Wano.
  59. **Jewelry Bonney** (`secondary`): Pirata de la Peor Generación capaz de alterar edades.
  60. **Capone Bege** (`deep_cut`): Mafioso pirata con un castillo entero dentro de su cuerpo.
  61. **Magellan** (`antagonist`): Alcaide de Impel Down con el poder letal del veneno.
  62. **Shiryu de la Lluvia** (`antagonist`): Excarcelero sádico ahora comandante de Barbanegra.
  63. **Señor Pink** (`deep_cut`): Oficial de Doflamingo con una de las historias más trágicas de la serie.
  64. **Donquixote Rosinante (Corazón)** (`secondary`): Hermano de Doflamingo que salvó la vida de Law.
  65. **Dr. Vegapunk** (`secondary`): El científico más inteligente del mundo adelantado 500 años.
  66. **Imu** (`antagonist`): Misterioso gobernante secreto sentado en el Trono Vacío.
  67. **Saint Jaygarcia Saturn** (`antagonist`): Miembro de los Cinco Ancianos del Gobierno Mundial.
  68. **Kaku** (`deep_cut`): Agente del CP9/CP0 usuario de la fruta Jirafa.
  69. **Uta** (`deep_cut`): Diva mundial e hija adoptiva de Shanks.
  70. **Sogeking** (`deep_cut`): Misterioso rey de los francotiradores proveniente de la Isla Sogeki.

---

### 2.4. Jujutsu Kaisen — `modern` (2020) | Meta: `55 personajes`
* **Sinopsis:** Hechiceros de jujutsu combaten maldiciones nacidas de emociones humanas negativas en un Japón moderno oculto.
* **Personajes (55):**
  1. **Yuji Itadori** (`main`) | 2. **Megumi Fushiguro** (`main`) | 3. **Nobara Kugisaki** (`main`) | 4. **Satoru Gojo** (`main`) | 5. **Ryomen Sukuna** (`antagonist`) | 6. **Yuta Okkotsu** (`main`) | 7. **Maki Zenin** (`secondary`) | 8. **Toge Inumaki** (`secondary`) | 9. **Panda** (`secondary`) | 10. **Kento Nanami** (`secondary`) | 11. **Suguru Geto** (`antagonist`) | 12. **Kenjaku** (`antagonist`) | 13. **Toji Fushiguro** (`antagonist`) | 14. **Mahito** (`antagonist`) | 15. **Jogo** (`antagonist`) | 16. **Hanami** (`antagonist`) | 17. **Choso** (`secondary`) | 18. **Aoi Todo** (`secondary`) | 19. **Mei Mei** (`secondary`) | 20. **Naobito Zenin** (`secondary`) | 21. **Naoya Zenin** (`antagonist`) | 22. **Kinji Hakari** (`secondary`) | 23. **Hajime Kashimo** (`antagonist`) | 24. **Hiromi Higuruma** (`secondary`) | 25. **Uraume** (`antagonist`) | 26. **Shoko Ieiri** (`secondary`) | 27. **Masamichi Yaga** (`secondary`) | 28. **Yoshinobu Gakuganji** (`secondary`) | 29. **Mai Zenin** (`secondary`) | 30. **Kasumi Miwa** (`secondary`) | 31. **Yuki Tsukumo** (`secondary`): Hechicera de grado especial que manipula masa virtual | 32. **Dagon** (`antagonist`): Maldición de grado especial nacida del miedo al océano | 33. **Mechamaru (Kokichi Muta)** (`secondary`): Usuario de marionetas con restricción celestial | 34. **Noritoshi Kamo** (`secondary`): Heredero del clan Kamo usuario de Manipulación de Sangre | 35. **Momo Nishimiya** (`deep_cut`): Hechicera de Kioto que vuela en escoba | 36. **Utahime Iori** (`secondary`): Maestra de Kioto que potencia la energía maldita de aliados | 37. **Atsuya Kusakabe** (`secondary`): El hechicero de primer grado más fuerte sin técnica innata | 38. **Takuma Ino** (`deep_cut`): Hechicero leal admirador de Nanami | 39. **Fumihiko Takaba** (`secondary`): Comediante cuya técnica altera la realidad si algo le da risa | 40. **Hana Kurusu (Ángel)** (`secondary`): Recipiente del hechicero capaz de anular técnicas malditas | 41. **Ryu Ishigori** (`deep_cut`): Hechicero reencarnado con la mayor descarga de energía maldita | 42. **Takako Uro** (`deep_cut`): Asesina antigua capaz de manipular el cielo como tela | 43. **Yorozu** (`antagonist`): Hechicera de la era Heian obsesionada con casarse con Sukuna | 44. **Kirara Hoshi** (`deep_cut`): Compañera de Hakari con técnica basada en constelaciones | 45. **Ui Ui** (`deep_cut`): Hermano menor de Mei Mei capaz de teletransportar almas y cuerpos | 46. **Miguel Oduol** (`deep_cut`): Hechicero extranjero que resistió a Gojo con la Cuerda Negra | 47. **Tengen** (`secondary`): Hechicero inmortal que mantiene las barreras de Japón | 48. **Riko Amanai** (`secondary`): Recipiente de Plasma Estelar escoltada por Gojo y Geto | 49. **Junpei Yoshino** (`deep_cut`): Estudiante manipulado trágicamente por Mahito | 50. **Eso y Kechizu** (`deep_cut`): Hermanos menores de Choso, úteros malditos | 51. **Kiyotaka Ijichi** (`deep_cut`): Director asistente y conductor nervioso de la escuela | 52. **Haruta Shigemo** (`deep_cut`): Usuario de maldiciones con técnica de milagros | 53. **Reggie Star** (`deep_cut`): Hechicero que materializa objetos a partir de recibos de compra | 54. **Charles Bernard** (`deep_cut`): Mangaka que predice el futuro con su pluma | 55. **Mahoraga** (`antagonist`): General divino de las Diez Sombras capaz de adaptarse a cualquier fenómeno.

---

### 2.5. Attack on Titan (Shingeki no Kyojin) — `modern` (2013) | Meta: `50 personajes`
* **Sinopsis:** La humanidad vive tras murallas gigantes para protegerse de titanes devoradores hasta que descubre la verdad del mundo exterior.
* **Personajes (50):**
  1. **Eren Yeager** | 2. **Mikasa Ackerman** | 3. **Armin Arlert** | 4. **Levi Ackerman** | 5. **Erwin Smith** | 6. **Hange Zoë** | 7. **Reiner Braun** | 8. **Bertolt Hoover** | 9. **Annie Leonhart** | 10. **Zeke Yeager** | 11. **Jean Kirschtein** | 12. **Sasha Blouse** | 13. **Connie Springer** | 14. **Historia Reiss** | 15. **Ymir** | 16. **Pieck Finger** | 17. **Porco Galliard** | 18. **Falco Grice** | 19. **Gabi Braun** | 20. **Kenny Ackerman** | 21. **Grisha Yeager** | 22. **Floch Forster** | 23. **Yelena** | 24. **Onyankopon** | 25. **Dot Pixis** | 26. **Miche Zacharius** | 27. **Petra Ral** | 28. **Theo Magath** | 29. **Willy Tybur** | 30. **Ymir Fritz** | 31. **Eren Kruger (El Búho)** (`deep_cut`) | 32. **Keith Shadis** (`deep_cut`) | 33. **Marco Bott** (`deep_cut`) | 34. **Hannes** (`secondary`) | 35. **Carla Yeager** (`secondary`) | 36. **Dina Fritz** (`deep_cut`) | 37. **Rod Reiss** (`antagonist`) | 38. **Frieda Reiss** (`deep_cut`) | 39. **Uri Reiss** (`deep_cut`) | 40. **Kiyomi Azumabito** (`deep_cut`) | 41. **Niccolo** (`deep_cut`) | 42. **Colt Grice** (`deep_cut`) | 43. **Marcel Galliard** (`deep_cut`) | 44. **Oluo Bozado** (`deep_cut`) | 45. **Eld Jinn** (`deep_cut`) | 46. **Gunther Schultz** (`deep_cut`) | 47. **Nanaba** (`deep_cut`) | 48. **Moblit Berner** (`deep_cut`) | 49. **Nile Dok** (`deep_cut`) | 50. **Darius Zackly** (`deep_cut`).

---

### 2.6. Demon Slayer (Kimetsu no Yaiba) — `modern` (2019) | Meta: `50 personajes`
* **Sinopsis:** Un joven vendedor de carbón se convierte en cazador de demonios para vengar a su familia y devolver la humanidad a su hermana.
* **Personajes (50):**
  1. **Tanjiro Kamado** | 2. **Nezuko Kamado** | 3. **Zenitsu Agatsuma** | 4. **Inosuke Hashibira** | 5. **Kyojuro Rengoku** | 6. **Giyu Tomioka** | 7. **Tengen Uzui** | 8. **Shinobu Kocho** | 9. **Mitsuri Kanroji** | 10. **Muichiro Tokito** | 11. **Obanai Iguro** | 12. **Sanemi Shinazugawa** | 13. **Gyomei Himejima** | 14. **Muzan Kibutsuji** | 15. **Akaza** | 16. **Kokushibo** | 17. **Doma** | 18. **Daki** | 19. **Gyutaro** | 20. **Rui** | 21. **Enmu** | 22. **Kanao Tsuyuri** | 23. **Genya Shinazugawa** | 24. **Kagaya Ubuyashiki** | 25. **Tamayo** | 26. **Yushiro** | 27. **Yoriichi Tsugikuni** | 28. **Sakonji Urokodaki** | 29. **Sabito** | 30. **Hotaru Haganezuka** | 31. **Hantengu** (`antagonist`) | 32. **Gyokko** (`antagonist`) | 33. **Nakime** (`antagonist`) | 34. **Kaigaku** (`antagonist`) | 35. **Kanae Kocho** (`deep_cut`) | 36. **Jigoro Kuwajima** (`deep_cut`) | 37. **Shinjuro Rengoku** (`deep_cut`) | 38. **Senjuro Rengoku** (`deep_cut`) | 39. **Aoi Kanzaki** (`secondary`) | 40. **Murata** (`deep_cut`) | 41. **Makomo** (`deep_cut`) | 42. **Susamaru** (`deep_cut`) | 43. **Yahaba** (`deep_cut`) | 44. **Kyogai** (`deep_cut`) | 45. **Kotetsu** (`deep_cut`) | 46. **Kozo Kanamori** (`deep_cut`) | 47. **Suma** (`deep_cut`) | 48. **Makio** (`deep_cut`) | 49. **Hinatsuru** (`deep_cut`) | 50. **Amane Ubuyashiki** (`deep_cut`).

---

### 2.7 a 2.30. Catálogo Extendido de los 24 Animes Restantes (50 a 60+ personajes c/u)

> **Nota para Antigravity:** Cada entrada incluye una semilla de 50 personajes (principales + secundarios + *deep cuts*). Genera una descripción breve de 1 línea para cada uno al construir el JSON final.

| # | ID | Título | Era | Meta | Roster Extendido (50+ personajes — Principales, Secundarios y Friki/Deep Cuts) |
|---|---|---|---|---|---|
| 7 | `bleach` | **Bleach** | `classic` | 60 | Ichigo Kurosaki, Rukia Kuchiki, Sosuke Aizen, Kenpachi Zaraki, Byakuya Kuchiki, Toshiro Hitsugaya, Ulquiorra Cifer, Grimmjow, Kisuke Urahara, Yoruichi, Renji Abarai, Orihime Inoue, Uryu Ishida, Chad, Shunsui Kyoraku, Yamamoto, Mayuri, Unohana, Gin Ichimaru, Kaname Tosen, Nelliel, Halibel, Starrk, Barragan, Yhwach, Haschwalth, Bazz-B, Bambietta, Shinji Hirako, Isshin Kurosaki, Kon, Ikkaku Madarame, Yumichika, Izuru Kira, Shuhei Hisagi, Rangiku Matsumoto, Soi Fon, Sajin Komamura, Jushiro Ukitake, Nemu Kurotsuchi, Yachiru Kusajishi, Momo Hinamori, Hanataro Yamada, Kukaku Shiba, Ganju Shiba, Tsukishima, Ginjo Kugo, Riruka Dokugamine, Askin Nakk Le Vaar, Lille Barro, Gerard Valkyrie, Pernida, Gremmy Thoumeaux, As Nodt, Giselle Gewelle, Candice Catnipp, Mask De Masculine, Szayelaporro, Nnoitra Gilga, Zangetsu (Viejo). |
| 8 | `hunter-x-hunter` | **Hunter x Hunter** | `classic` | 55 | Gon Freecss, Killua Zoldyck, Kurapika, Leorio, Hisoka Morow, Chrollo Lucilfer, Meruem, Isaac Netero, Neferpitou, Shaiapouf, Menthuthuyoupi, Illumi Zoldyck, Silva Zoldyck, Zeno Zoldyck, Feitan, Machi, Nobunaga, Uvogin, Kite, Biscuit Krueger, Morel, Knov, Knuckle, Shoot, Komugi, Ging Freecss, Pariston, Alluka, Razor, Genthru, Shalnark, Phinks, Franklin, Shizuku, Pakunoda, Kortopi, Bonolenov, Kalluto Zoldyck, Milluki Zoldyck, Kikyo Zoldyck, Gotoh, Canary, Tsubone, Wing, Zushi, Melody, Basho, Palm Siberia, Ikalgo, Meleoron, Colt, Welfin, Cheetu, Leol, Zazan. |
| 9 | `fullmetal-alchemist` | **Fullmetal Alchemist: Brotherhood** | `classic` | 50 | Edward Elric, Alphonse Elric, Roy Mustang, Riza Hawkeye, Scar, King Bradley (Wrath), Greed, Envy, Lust, Gluttony, Pride, Sloth, Winry Rockbell, Maes Hughes, Alex Louis Armstrong, Olivier Mira Armstrong, Van Hohenheim, Father, Izumi Curtis, Ling Yao, Lan Fan, May Chang, Solf J. Kimblee, Shou Tucker, Barry the Chopper, Jean Havoc, Heymans Breda, Maria Ross, Tim Marcoh, Truth, Sig Curtis, Pinako Rockbell, Trisha Elric, Kain Fuery, Vato Falman, Denny Brosh, Miles, Buccaneer, Yoki, Sheska, Darius, Heinkel, Jerso, Zampano, Grumman, Raven, Cornello, Rose Thomas, Nina Tucker, Alexander. |
| 10 | `death-note` | **Death Note** | `classic` | 50 | Light Yagami, L Lawliet, Ryuk, Misa Amane, Near, Mello, Soichiro Yagami, Touta Matsuda, Shuichi Aizawa, Kanzo Mogi, Hideki Ide, Watari, Rem, Teru Mikami, Kiyomi Takada, Naomi Misora, Raye Penber, Kyosuke Higuchi, Reiji Namikawa, Shingo Mido, Eiichi Takahashi, Takeshi Ooi, Suguru Shimura, Aiber, Wedy, Lind L. Tailor, Sachiko Yagami, Sayu Yagami, Sidoh, Gelus, Matt (Mail Jeevas), Halle Lidner, Anthony Rester, Stephen Gevanni, Roger Ruvie, Beyond Birthday, Rod Ross, Jack Neylon, Demegawa, Hirokazu Ukita, Kanichi Takimura, Armonia Justin, Rey Shinigami, Minoru Tanaka, C-Kira, Shuichi Aizawa (Hija), Takuo Shibuimaru, Kurou Otoharada, Kiichiro Osoreda, Ryotaro Sakajo. |
| 11 | `my-hero-academia` | **My Hero Academia** | `modern` | 60 | Izuku Midoriya, Katsuki Bakugo, Shoto Todoroki, All Might, Endeavor, Hawks, Shota Aizawa, Tomura Shigaraki, All For One, Dabi, Himiko Toga, Twice, Ochaco Uraraka, Tenya Iida, Tsuyu Asui, Eijiro Kirishima, Denki Kaminari, Momo Yaoyorozu, Fumikage Tokoyami, Mirio Togata, Tamaki Amajiki, Nejire Hado, Mirko, Best Jeanist, Edgeshot, Stain, Overhaul, Lady Nagant, Gentle Criminal, Present Mic, Mina Ashido, Kyoka Jiro, Hanta Sero, Mashirao Ojiro, Mezo Shoji, Minoru Mineta, Toru Hagakure, Yuga Aoyama, Rikido Sato, Koji Koda, Neito Monoma, Itsuka Kendo, Tetsutetsu, Ibara Shiozaki, Hitoshi Shinso, Mei Hatsume, Midnight, Gran Torino, Sir Nighteye, Fat Gum, Gang Orca, Mt. Lady, Kamui Woods, Star and Stripe, Spinner, Mr. Compress, Kurogiri, Gigantomachia, Re-Destro, Eri. |
| 12 | `chainsaw-man` | **Chainsaw Man** | `modern` | 50 | Denji, Power, Aki Hayakawa, Makima, Pochita, Kishibe, Himeno, Kobeni Higashiyama, Hirokazu Arai, Angel Devil, Beam, Violence Fiend, Princi, Quanxi, Reze, Katana Man, Akane Sawatari, Santa Claus, Yoshida Hirofumi, Asa Mitaka, Yoru, Nayuta, Darkness Devil, Gun Devil, Eternity Devil, Bat Devil, Leech Devil, Fox Devil, Future Devil, Tendo, Kurose, Madoka, Aldo, Joey, Tolka, Cosmo, Pingtsi, Tsugihagi, Long, Falling Devil, Fami (Famine), Barem Bridge, Fumiko Mifune, Haruka Iseumi, Miri Sugo, Whip Hybrid, Spear Hybrid, Flamethrower Hybrid, Yuko, Buckie. |
| 13 | `one-punch-man` | **One Punch Man** | `modern` | 55 | Saitama, Genos, Tatsumaki, Fubuki, King, Bang (Silver Fang), Garou, Boros, Sonic Velocidad del Sonido, Mumen Rider, Atomic Samurai, Child Emperor, Metal Knight, Zombieman, Drive Knight, Pig God, Superalloy Darkshine, Watchdog Man, Flashy Flash, Tanktop Master, Metal Bat, Puri-Puri Prisoner, Blast, Sweet Mask, Psykos, Orochi, Black Sperm, Homeless Emperor, Evil Natural Water, Carnage Kabuto, Bomb, Suiryu, Iaian, Okamaitachi, Bushidrill, Fubuki Group (Eyelashes), Mountain Ape, Stinger, Lightning Max, Snek, Death Gatling, Spring Mustachio, Golden Ball, Blue Fire, Tanktop Vegetarian, Mosquito Girl, Deep Sea King, Vaccine Man, Melzargard, Geryuganshoop, Groribas, Phoenix Man, Fuhrer Ugly, Gums, Overgrown Rover. |
| 14 | `jojos-bizarre-adventure` | **JoJo's Bizarre Adventure** | `classic` | 65 | Jotaro Kujo, Dio Brando, Joseph Joestar, Jonathan Joestar, Josuke Higashikata, Giorno Giovanna, Jolyne Cujoh, Johnny Joestar, Gyro Zeppeli, Jean Pierre Polnareff, Noriaki Kakyoin, Muhammad Avdol, Iggy, Caesar Zeppeli, Lisa Lisa, Kars, Wamuu, Esidisi, Yoshikage Kira, Rohan Kishibe, Okuyasu Nijimura, Koichi Hirose, Bruno Bucciarati, Guido Mista, Narancia Ghirga, Leone Abbacchio, Diavolo, Enrico Pucci, Weather Report, Funny Valentine, Robert E.O. Speedwagon, Will A. Zeppeli, Erina Pendleton, Rudol von Stroheim, Santana, Hol Horse, Vanilla Ice, Pet Shop, Daniel J. D'Arby, Terence T. D'Arby, Mariah, Yukako Yamagishi, Shigekiyo Yangu, Akira Otoishi, Hayato Kawajiri, Trish Una, Pannacotta Fugo, Risotto Nero, Prosciutto, Pesci, Cioccolata, Secco, Doppio, Ermes Costello, Foo Fighters, Emporio Alnino, Narciso Anasui, Diego Brando, Hot Pants, Mountain Tim, Josuke Higashikata (Part 8), Yasuho Hirose, Tooru, Jodio Joestar, Dragona Joestar. |
| 15 | `neon-genesis-evangelion` | **Neon Genesis Evangelion** | `classic` | 50 | Shinji Ikari, Rei Ayanami, Asuka Langley Soryu, Misato Katsuragi, Gendo Ikari, Kaworu Nagisa, Ritsuko Akagi, Ryoji Kaji, Toji Suzuhara, Kensuke Aida, Hikari Horaki, Kozo Fuyutsuki, Maya Ibuki, Makoto Hyuga, Shigeru Aoba, Yui Ikari, Naoko Akagi, Keel Lorenz, Pen Pen, Mari Makinami, Sachiel, Shamshel, Ramiel, Zeruel, Arael, Tabris, Lilith, Adam, EVA-01, EVA-02, EVA-00, EVA-03, EVA-04, EVA-08, EVA-13, Mass Production EVAs, Gaghiel, Israfel, Sandalphon, Matarael, Sahaquiel, Iruel, Leliel, Bardiel, Armisael, Sakura Suzuhara, Midori Kitakami, Koji Takao, Hideki Tama, Sumire Nagara. |
| 16 | `cowboy-bebop` | **Cowboy Bebop** | `classic` | 50 | Spike Spiegel, Jet Black, Faye Valentine, Edward Wong, Ein, Vicious, Julia, Gren, Mad Pierrot, Andy Von de Oniyate, Punch, Judy, Anastasia, Mao Yenrai, Lin, Shin, Electra Ovirowa, Vincent Volaju, Asimov Solensan, Katerina Solensan, Abdul Hakim, Wen, Chessmaster Hex, Londes, Rocco Bonnaro, Stella Bonnaro, Udai Taxim, Fad, Laughing Bull, Doohan, Antonio, Carlos, Jobim, Whitney Haggis Matsumoto, Gordon, Twinkle Maria Murdock, Decker, Bob, Alisa, Rhint, Appledelhi Siniz Hesap Lutfen, Morgan, Coffee, Domino Walker, Teddy Bomber, Piccaro Calvino, Rasheed, Lee Sampson, Shadid, Miles. |
| 17 | `tokyo-ghoul` | **Tokyo Ghoul** | `modern` | 50 | Ken Kaneki, Touka Kirishima, Juuzou Suzuya, Kishou Arima, Eto Yoshimura, Kuzen Yoshimura, Rize Kamishiro, Shuu Tsukiyama, Hinami Fueguchi, Nishiki Nishio, Renji Yomo, Uta, Itori, Kotaro Amon, Akira Mado, Kureo Mado, Hideyoshi Nagachika, Yakumo Oomori (Jason), Ayato Kirishima, Naki, Tatara, Noro, Seidou Takizawa, Kuki Urie, Ginshi Shirazu, Tooru Mutsuki, Saiko Yonebayashi, Nimura Furuta, Haise Sasaki, Donato Porpora, Yukinori Shinohara, Iwao Kuroiwa, Take Hirako, Mougan Tanakamaru, Kori Ui, Hairu Ihei, Karren von Rosewald, Matsumae, Kanae, Kurona Yasuhisa, Nashiro Yasuhisa, Roma Hoito, Nico, Matasaka Kamishiro (Shachi), Banjou Kazuichi, Koma Enji, Kaya Irimi, Yoriko Kosaka, Chie Hori, Dr. Kanou. |
| 18 | `sword-art-online` | **Sword Art Online** | `modern` | 50 | Kirito, Asuna Yuuki, Sinon, Leafa, Alice Zuberg, Eugeo, Klein, Agil, Silica, Lisbeth, Yui, Heathcliff (Akihiko Kayaba), Yuuki Konno, Oberon (Sugou), Death Gun, Quinella, Bercouli, Fanatio, Eldrie, Deusolbert, Renly, Sheyta, Iskahn, Gabriel Miller, Vassago, Sachi, Argo, Kikuoka Seijirou, Rinko Koujiro, Mito, Yuna, Eiji, Diavel, Kibaou, Thinker, Yulier, Sasha, Recon, Sakuya, Alicia Rue, Eugene, Grimlock, Kuradeel, Rosalia, Titan's Hand, Cardinal, Selka Zuberg, Ronie Arabel, Tiese Shtolienen, Sortiliena Serlut. |
| 19 | `black-clover` | **Black Clover** | `modern` | 55 | Asta, Yuno, Noelle Silva, Yami Sukehiro, Julius Novachrono, Mereoleona Vermillion, Fuegoleon Vermillion, Nozel Silva, Luck Voltia, Magna Swing, Vanessa Enoteca, Finral Roulacase, Charmy Pappitson, Gauche Adlai, Grey, Gordon Agrippa, Zora Ideale, Henry Legolant, Nacht Faust, Mimosa Vermillion, Klaus Lunettes, William Vangeance, Patolli, Licht, Zagred, Dante Zogratis, Vanica Zogratis, Zenon Zogratis, Liebe, Secre Swallowtail, Charlotte Roselei, Jack the Ripper, Rill Boismortier, Dorothy Unsworth, Kaiser Granvorka, Gueldre Poizot, Langris Vaude, Leopold Vermillion, Solid Silva, Nebra Silva, Kahono, Kiato, Mars, Fana, Vetto, Rhya, Ladros, Witch Queen, Lolopechka, Gaja, Lucifero, Megicula, Lucius Zogratis, Ryuya Ryudo, Ichika Yami. |
| 20 | `mob-psycho-100` | **Mob Psycho 100** | `modern` | 50 | Shigeo Kageyama (Mob), Arataka Reigen, Dimple (Hoyuelo), Ritsu Kageyama, Teruki Hanazawa, Sho Suzuki, Toichiro Suzuki, Katsuya Serizawa, Tome Kurata, Tsubomi Takane, Musashi Goda, Mezato Ichi, Shimazaki Ryo, Minegishi, Shibata, Matsuo, Mogami Keiji, Shinra Banshomaru, Kirin Jodo, Haruaki Amakusa, Takenaka, Inukawa, Saruta, Kijibayashi, Kumagawa, Sakurai, Koyama, Mukai, Tsuchiya, Hatori, Onigawara Tenga, Kamuro Shinji, Tokugawa Hikaru, Ishiguro, Miyagawa, Takeuchi, Muraki, Terada, Kagawa, Yusuke Sakurai, Minori Asagiri, Masashi Asagiri, Kenji Mitsuura, Dragger, Kuchisake-onna, Dash Granny, Joseph, Hoshino, Kurosaki, Shiratori. |
| 21 | `solo-leveling` | **Solo Leveling** | `modern` | 50 | Sung Jinwoo, Cha Hae-In, Yoo Jinho, Choi Jong-In, Baek Yoonho, Go Gunhee, Woo Jinchul, Thomas Andre, Liu Zhigang, Christopher Reed, Sung Il-Hwan, Sung Jinah, Lee Joohee, Kang Taeshik, Hwang Dongsoo, Hwang Dongsuk, Igris, Beru, Bellion, Tusk, Tank, Iron, Kaisel, Greed, Kamish, Ashborn, Antares, Baran, Esil Radiru, Min Byung-Gyu, Goto Ryuji, Lennart Niermann, Siddharth Bachchan, Jonas, Norma Selner, Adam White, Laura, Ma Dongwook, Lim Tae-Gyu, Song Chi-Yul, Kim Sangshik, Park Heejin, Han Song-Yi, Ahn Sangmin, Hyun Kichul, Sillad (Frost Monarch), Rakan (Beast Monarch), Querehsha (Plague Monarch), Tarnak, Legia. |
| 22 | `frieren` | **Frieren: Beyond Journey's End** | `modern` | 50 | Frieren, Fern, Stark, Himmel, Heiter, Eisen, Flamme, Serie, Sein, Übel, Land, Denken, Wirbel, Kanne, Lawine, Laufen, Richter, Sense, Genau, Methode, Kraft, Aura la Guillotina, Lügner, Linie, Draht, Qual, Macht, Solitär, Grausam, Rivale, Edel, Ehre, Scharf, Blei, Dunste, Lange, Ton, Lernen, Falsch, Burg, Glück, Voll, Graf Granat, Stolz, Gorila (Amigo de Sein), Hermano de Sein, Revolte, Böse, Tot, Schlacht. |
| 23 | `vinland-saga` | **Vinland Saga** | `modern` | 50 | Thorfinn, Askeladd, Thors, Canute, Thorkell, Bjorn, Floki, Leif Erikson, Einar, Arnheid, Ketil, Olmar, Thorgil, Snake, Gardar, Sverkel, Pater, Willibald, Ragnar, Halfdan, Sigurd, Gudrid, Hild, Karli, Bug-Eyes, Garm, Baldr, Ylva, Helga, Sweyn, Ari, Atli, Torgrim, Ear, Asgeir, Gunnar, Wulf, Fox, Badger, Lizard, Pulley, Vagn, Vagn's Guard, Cordelia, Ivar, Styrk, Miskwekepu'j, Niskawaji'j, Plmk, Ga'aoqi. |
| 24 | `haikyuu` | **Haikyuu!!** | `modern` | 55 | Shoyo Hinata, Tobio Kageyama, Toru Oikawa, Kenma Kozume, Tetsuro Kuroo, Kotaro Bokuto, Keiji Akaashi, Wakatoshi Ushijima, Satori Tendo, Atsumu Miya, Osamu Miya, Shinsuke Kita, Korai Hoshiumi, Kiyoomi Sakusa, Kei Tsukishima, Tadashi Yamaguchi, Yu Nishinoya, Ryunosuke Tanaka, Daichi Sawamura, Koshi Sugawara, Asahi Azumane, Hajime Iwaizumi, Lev Haiba, Morisuke Yaku, Takanobu Aone, Kenji Futakuchi, Terushima Yuji, Kiyoko Shimizu, Hitoka Yachi, Ittetsu Takeda, Keishin Ukai, Chikara Ennoshita, Hisashi Kinoshita, Kazuhito Narita, Issei Matsukawa, Takahiro Hanamaki, Kentaro Kyotani, Akira Kunimi, Yutaro Kindaichi, Shinji Watari, Shigeru Yahaba, Nobuyuki Kai, Taketora Yamamoto, Shohei Fukunaga, So Inuoka, Tsutomu Goshiki, Kenjiro Shirabu, Reon Ohira, Eita Semi, Rintaro Suna, Aran Ojiro, Motoya Komori, Sachiro Hirugami, Nicollas Romero, Saeko Tanaka. |
| 25 | `blue-lock` | **Blue Lock** | `modern` | 50 | Yoichi Isagi, Meguru Bachira, Rin Itoshi, Sae Itoshi, Seishiro Nagi, Reo Mikage, Shoei Barou, Hyoma Chigiri, Rensuke Kunigami, Jinpachi Ego, Anri Teieri, Tabito Karasu, Eita Otoya, Kenyu Yukimiya, Oliver Aiku, Ryusei Shidou, Michael Kaiser, Alexis Ness, Julian Loki, Noel Noa, Chris Prince, Lavinho, Marc Snuffy, Gagamaru Gin, Ikki Niko, Zantetsu Tsurugi, Jyubei Aryu, Aoshi Tokimitsu, Gurimu Igarashi, Hiori Yo, Nijiro Nanase, Ranze Kurona, Jin Kiyora, Don Lorenzo, Charles Chevalier, Agi, Adam Blake, Dada Silva, Pablo Cavasoz, Leonardo Luna, Shuto Sendo, Gen Fukaku, Kazuma Nio, Miroku Darai, Teppei Neru, Haru Hayate, Okuhito Iemon, Wataru Kuon, Yudai Imamura, Ryosuke Kira. |
| 26 | `code-geass` | **Code Geass** | `classic` | 50 | Lelouch vi Britannia, Suzaku Kururugi, C.C., Kallen Kozuki, Nunnally vi Britannia, Shirley Fenette, Milly Ashford, Rivalz Cardemonde, Nina Einstein, Euphemia li Britannia, Cornelia li Britannia, Schneizel el Britannia, Charles zi Britannia, Jeremiah Gottwald, Villetta Nu, Kaname Ohgi, Shinichiro Tamaki, Diethard Ried, Rakshata Chawla, Todo Kyoshiro, Li Xingke, Rolo Lamperouge, Anya Alstreim, Gino Weinberg, Bismarck Waldstein, Luciano Bradley, Lloyd Asplund, Cecile Croomy, Mao, V.V., Marianne vi Britannia, Clovis la Britannia, Odysseus eu Britannia, Guinevere de Britannia, Carine ne Britannia, Sayoko Shinozaki, Nagisa Chiba, Shogo Asahina, Ryoga Senba, Kosetsu Urabe, Kaguya Sumeragi, Tianzi, Zhou Xianglin, Guilford, Andreas Darlton, Bartley Asprius, Kewell Soresi, Arthur (el gato), Monica Kruszewski, Nonette Enneagram. |
| 27 | `saint-seiya` | **Saint Seiya** | `classic` | 55 | Seiya de Pegaso, Shiryu de Dragón, Hyoga de Cisne, Shun de Andrómeda, Ikki de Fénix, Saori Kido (Athena), Saga de Géminis, Kanon de Géminis, Shaka de Virgo, Mu de Aries, Aldebarán de Tauro, Máscara de Muerte de Cáncer, Aioria de Leo, Dohko de Libra, Milo de Escorpio, Aioros de Sagitario, Shura de Capricornio, Camus de Acuario, Afrodita de Piscis, Shion de Aries, Hades, Poseidón, Radamanthys, Minos, Aiacos, Pandora, Orfeo de Lira, Marin de Águila, Shaina de Ofiuco, Jabu de Unicornio, Nachi de Lobo, Ban de León Menor, Geki de Oso, Ichi de Hidra, June de Camaleón, Misty de Lagarto, Algol de Perseo, Dante de Cerbero, Capella de Auriga, Ptolemy de Flecha, Siegfried de Dubhe, Hagen de Merak, Thor de Phecda, Alberich de Megrez, Fenrir de Alioth, Syd de Mizar, Bud de Alcor, Mime de Benetnasch, Hilda de Polaris, Sorrento de Sirena, Krishna de Crisaor, Isaac de Kraken, Kasa de Lymnades, Thanatos, Hypnos. |
| 28 | `inuyasha` | **Inuyasha** | `classic` | 50 | Inuyasha, Kagome Higurashi, Sesshomaru, Kikyo, Miroku, Sango, Shippo, Kirara, Naraku, Kagura, Kanna, Kohaku, Koga, Rin, Jaken, Totosai, Myoga, Kaede, Bankotsu, Jakotsu, Suikotsu, Renkotsu, Ginkotsu, Kyokotsu, Mukotsu, Hakudoshi, Byakuya, Moryomaru, Izayoi, Toga, Ginta, Hakkaku, Ayame, Hosenki, Midoriko, Onigumo, Magatsuhi, Abi-Hime, Tekkei, Muso, Juromaru, Kageromaru, Goshinki, Ryukotsusei, Menomaru, Takemaru, Sota Higurashi, Hojo, Towa Higurashi, Setsuna. |
| 29 | `yu-gi-oh` | **Yu-Gi-Oh! Duel Monsters** | `classic` | 50 | Yugi Muto, Yami Yugi (Atem), Seto Kaiba, Joey Wheeler, Mai Valentine, Tea Gardner, Tristan Taylor, Maximillion Pegasus, Marik Ishtar, Yami Marik, Ryo Bakura, Yami Bakura, Ishizu Ishtar, Odion, Mokuba Kaiba, Solomon Muto, Duke Devlin, Serenity Wheeler, Weevil Underwood, Rex Raptor, Mako Tsunami, Bandit Keith, Espa Roba, Dartz, Rafael, Valon, Alister, Siegfried von Schroeder, Leon von Schroeder, Shadi, Rebecca Hawkins, Arthur Hawkins, Noah Kaiba, Gozaburo Kaiba, Gansley, Crump, Johnson, Nesbitt, Leichter, PaniK, Para, Dox, Lumis, Umbra, Arkana, Strings, Mahad, Mana, Kisara, Priest Seto. |
| 30 | `pokemon-anime` | **Pokémon (Anime)** | `classic` | 55 | Ash Ketchum, Pikachu, Misty, Brock, Jessie, James, Meowth, Profesor Oak, Gary Oak, Tracey Sketchit, May, Max, Dawn, Iris, Cilan, Serena, Clemont, Bonnie, Lillie, Kiawe, Lana, Mallow, Sophocles, Goh, Chloe, Liko, Roy, Friede, Capitán Pikachu, Cynthia, Leon, Paul, Alain, Tobias, Ritchie, Drew, Harley, Zoey, Barry, Trip, Sawyer, Gladion, Kukui, Burnet, Delia Ketchum, Giovanni, Butch, Cassidy, Oficial Jenny, Enfermera Joy, Wobbuffet, Charizard de Ash, Greninja de Ash, Lucario de Ash, Dot (Nidothing). |

---

## 3. Catálogo Maestro de Videojuegos (30 Franquicias — 50 a 70+ Personajes c/u)

### 3.1. League of Legends — `modern` (2009) | Meta: `70+ personajes (Riot Data Dragon)`
* **Sinopsis:** MOBA competitivo ambientado en el universo de Runaterra donde campeones de diversas regiones combaten en la Grieta del Invocador.
* **Nota:** La API oficial de Riot Data Dragon provee **165+ campeones**. Esta semilla prioriza los 70 más icónicos y populares:
  1. **Yasuo** | 2. **Jinx** | 3. **Ahri** | 4. **Lee Sin** | 5. **Zed** | 6. **Lux** | 7. **Darius** | 8. **Garen** | 9. **Thresh** | 10. **Vi** | 11. **Caitlyn** | 12. **Ekko** | 13. **Viego** | 14. **Aatrox** | 15. **Mordekaiser** | 16. **Katarina** | 17. **Akali** | 18. **Ezreal** | 19. **Kai'Sa** | 20. **Sylas** | 21. **Viktor** | 22. **Jayce** | 23. **Irelia** | 24. **Riven** | 25. **Pyke** | 26. **Jhin** | 27. **Teemo** | 28. **Leona** | 29. **Diana** | 30. **Azir** | 31. **Yone** | 32. **Kayn** | 33. **Vayne** | 34. **Draven** | 35. **Lucian** | 36. **Senna** | 37. **Miss Fortune** | 38. **Ashe** | 39. **Tryndamere** | 40. **Braum** | 41. **Volibear** | 42. **Ornn** | 43. **Aurelion Sol** | 44. **Pantheon** | 45. **Morgana** | 46. **Kayle** | 47. **Swain** | 48. **LeBlanc** | 49. **Vladimir** | 50. **Sion** | 51. **Urgot** | 52. **Warwick** | 53. **Singed** | 54. **Blitzcrank** | 55. **Nautilus** | 56. **Gangplank** | 57. **Graves** | 58. **Twisted Fate** | 59. **Fiddlesticks** | 60. **Nocturne** | 61. **Shaco** | 62. **Evelynn** | 63. **Kindred** | 64. **Kha'Zix** | 65. **Rengar** | 66. **Jax** | 67. **Master Yi** | 68. **Sett** | 69. **Samira** | 70. **Ambessa**.

---

### 3.2. Valorant — `modern` (2020) | Meta: `Todos los Agentes + Lore`
* **Sinopsis:** Shooter táctico 5v5 donde agentes de todo el mundo combinan puntería precisa con habilidades radiantes y tecnológicas.
* **Personajes (Consumir 100% de `valorant-api.com/v1/agents` + personajes de lore):**
  1. **Jett** | 2. **Reyna** | 3. **Phoenix** | 4. **Raze** | 5. **Yoru** | 6. **Neon** | 7. **Iso** | 8. **Waylay** | 9. **Sova** | 10. **Breach** | 11. **Skye** | 12. **KAY/O** | 13. **Fade** | 14. **Gekko** | 15. **Tejo** | 16. **Omen** | 17. **Brimstone** | 18. **Viper** | 19. **Astra** | 20. **Harbor** | 21. **Clove** | 22. **Sage** | 23. **Cypher** | 24. **Killjoy** | 25. **Chamber** | 26. **Deadlock** | 27. **Vyse** | 28. **Wingman (Gekko)** (`deep_cut`) | 29. **Dizzy (Gekko)** (`deep_cut`) | 30. **Thrash (Gekko)** (`deep_cut`) | 31. **Mosh (Gekko)** (`deep_cut`) | 32. **Boom Bot (Raze)** (`deep_cut`) | 33. **Max Bot** (`deep_cut`) | 34. **Tactibear** (`deep_cut`) | 35. **Nora (Esposa de Cypher)** (`deep_cut`) | 36. **Lucia (Hermana de Reyna)** (`deep_cut`) | 37. **Dr. Sabine Callas (Viper Lore)** (`deep_cut`) | 38. **Liam Byrne (Brimstone Lore)** (`deep_cut`) | 39. **Agente 8 (Desconocido)** (`deep_cut`) | 40. **Omega Jett** (`deep_cut`) | 41. **Omega Phoenix** (`deep_cut`) | 42. **Omega Viper** (`deep_cut`) | 43. **Omega Killjoy** (`deep_cut`) | 44. **Omega Chamber** (`deep_cut`) | 45. **Kingdom Corp CEO** (`deep_cut`) | 46. **Scions of Hourglass** (`deep_cut`) | 47. **Atlas (Legión Omega)** (`deep_cut`) | 48. **Varun Batra (Harbor Lore)** (`deep_cut`) | 49. **Klara Böhringer (Killjoy Lore)** (`deep_cut`) | 50. **Tariq (Amigo de Brimstone)** (`deep_cut`).

---

### 3.3. Resident Evil — `classic` (1996) | Meta: `55 personajes`
* **Sinopsis:** Supervivencia y terror biológico frente a corporaciones farmacéuticas corruptas, armas bio-orgánicas y brotes zombis.
* **Personajes (55):**
  1. **Leon S. Kennedy** | 2. **Jill Valentine** | 3. **Chris Redfield** | 4. **Claire Redfield** | 5. **Albert Wesker** | 6. **Ada Wong** | 7. **Ethan Winters** | 8. **Nemesis** | 9. **Lady Dimitrescu** | 10. **Mr. X (Tyrant T-103)** | 11. **Rebecca Chambers** | 12. **Barry Burton** | 13. **HUNK** | 14. **Sherry Birkin** | 15. **William Birkin** | 16. **Jack Krauser** | 17. **Luis Serra** | 18. **Osmund Saddler** | 19. **Ramon Salazar** | 20. **Sheva Alomar** | 21. **Carlos Oliveira** | 22. **Mia Winters** | 23. **Jack Baker** | 24. **Karl Heisenberg** | 25. **Mother Miranda** | 26. **Ashley Graham** | 27. **Billy Coen** | 28. **Jake Muller** | 29. **Piers Nivans** | 30. **El Buhonero (The Merchant)** | 31. **Rosemary Winters** (`secondary`) | 32. **The Duke** (`secondary`) | 33. **Donna Beneviento** (`antagonist`) | 34. **Salvatore Moreau** (`antagonist`) | 35. **Bela, Cassandra y Daniela Dimitrescu** (`antagonist`) | 36. **Marguerite Baker** (`antagonist`) | 37. **Lucas Baker** (`antagonist`) | 38. **Zoe Baker** (`secondary`) | 39. **Joe Baker** (`deep_cut`) | 40. **Eveline** (`antagonist`) | 41. **Bitores Méndez** (`antagonist`) | 42. **Ingrid Hunnigan** (`secondary`) | 43. **Marvin Branagh** (`secondary`) | 44. **Robert Kendo** (`deep_cut`) | 45. **Annette Birkin** (`deep_cut`) | 46. **Chief Brian Irons** (`antagonist`) | 47. **Nikolai Zinoviev** (`antagonist`) | 48. **Mikhail Viktor** (`deep_cut`) | 49. **Oswell E. Spencer** (`antagonist`) | 50. **James Marcus** (`antagonist`) | 51. **Alexia Ashford** (`antagonist`) | 52. **Alfred Ashford** (`antagonist`) | 53. **Steve Burnside** (`deep_cut`) | 54. **Helena Harper** (`secondary`) | 55. **Tofu** (`deep_cut`).

---

### 3.4 a 3.30. Catálogo Extendido de los 27 Videojuegos Restantes (50 a 60+ personajes c/u)

| # | ID | Título | Era | Meta | Roster Extendido (50+ personajes — Principales, Secundarios y Friki/Deep Cuts) |
|---|---|---|---|---|---|
| 4 | `god-of-war` | **God of War (Saga)** | `classic` | 50 | Kratos, Atreus, Zeus, Ares, Poseidón, Hades, Athena, Freya, Baldur, Thor, Odín, Mimir, Brok, Sindri, Tyr, Heimdall, Sigrun, Gná, Angrboda, Fenrir, Jörmungandr, Hércules, Cronos, Gaia, Pandora, Deimos, Faye, Surtr, Magni, Modi, Thrúd, Sif, Durlin, Ratatoskr, Nidhogg, Hræsvelgr, Gryla, Skjöldr, Freyr, Birgir, Lúnda, Hrist y Mist, Hermes, Helios, Hefesto, Hera, Perséfone, Tánatos, Atlas, Orkos. |
| 5 | `grand-theft-auto` | **Grand Theft Auto** | `classic` | 55 | CJ (Carl Johnson), Tommy Vercetti, Niko Bellic, Michael De Santa, Franklin Clinton, Trevor Philips, Big Smoke, Ryder, Sweet Johnson, Cesar Vialpando, Officer Tenpenny, Lance Vance, Sonny Forelli, Ken Rosenberg, Roman Bellic, Little Jacob, Brucie Kibbutz, Packie McReary, Luis Lopez, Johnny Klebitz, Lester Crest, Lamar Davis, Devin Weston, Steve Haines, Claude Speed, Catalina, Wu Zi Mu, The Truth, Yusuf Amir, Gay Tony, Dimitri Rascalov, Mikhail Faustin, Vlad Glebov, Elizabeta Torres, Manny Escuela, Playboy X, Dwayne Forge, Bernie Crane, Jimmy De Santa, Tracey De Santa, Amanda De Santa, Dave Norton, Ron Jakowski, Wade Hebert, Chop, Pavel, El Rubio, Madd Dogg, OG Loc, Mike Toreno, Ricardo Diaz, Avery Carrington, Umberto Robina, Lucia (GTA VI), Jason (GTA VI). |
| 6 | `the-witcher` | **The Witcher (Saga)** | `modern` | 50 | Geralt de Rivia, Ciri, Yennefer, Triss Merigold, Jaskier (Dandelion), Vesemir, Eskel, Lambert, Zoltan Chivay, Emhyr var Emreis, Eredin, Imlerith, Caranthir, Gaunter O'Dimm, Olgierd von Everec, Regis, Dettlaff, Syanna, Anna Henrietta, Philippa Eilhart, Keira Metz, Shani, Vernon Roche, Ves, Dijkstra, Avallac'h, Letho de Gulet, Foltest, Radovid V, Bloody Baron, Cerys an Craite, Hjalmar an Craite, Crach an Craite, Ermion, Uma, Johnny (Godling), Sarah, Las Moiras (Crones), Whoreson Junior, Priscilla, Caleb Menge, Fringilla Vigo, Margarita Laux-Antille, Sheala de Tancarville, Iorveth, Saskia, Orianna, Damien de la Tour, Iris von Everec, Sardinilla (Roach). |
| 7 | `elden-ring` | **Elden Ring** | `modern` | 55 | Tarnished (Sinluz), Malenia, Radahn, Ranni la Bruja, Melina, Blaidd, Godfrey, Morgott, Mohg, Rykard, Godrick, Maliketh, Radagon, Marika, Messmer, Miquella, Alexander Puño de Hierro, Fia, D, Rogier, Millicent, Nepheli Loux, Gideon Ofnir, Placidusax, Bayle, Rennala, Seluvis, Iji, Patches, Dung Eater, Varré, Roderika, Hewg, Enia, Goldmask, Corhyn, Diallos, Kenneth Haight, Gostoc, Boc, Boggart, Rya (Zorayas), Tanith, Bernahl, Shabriri, Hyetta, Yura, Eleonora, Igon, Leda, Ansbach, Thiollier, Freyja, Hornsent, Midra. |
| 8 | `red-dead-redemption` | **Red Dead Redemption** | `modern` | 50 | Arthur Morgan, John Marston, Dutch van der Linde, Sadie Adler, Charles Smith, Hosea Matthews, Micah Bell, Javier Escuella, Bill Williamson, Abigail Roberts, Jack Marston, Uncle, Lenny Summers, Sean MacGuire, Karen Jones, Tilly Jackson, Mary-Beth, Pearson, Strauss, Reverend Swanson, Josiah Trelawny, Kieran Duffy, Rains Fall, Eagle Flies, Colm O'Driscoll, Andrew Milton, Edgar Ross, Landon Ricketts, Bonnie MacFarlane, Seth Briars, Nigel West Dickens, Irish, Abraham Reyes, Coronel Allende, Vicente De Santa, Leigh Johnson, Drew MacFarlane, Angelo Bronte, Leviticus Cornwall, Catherine Braithwaite, Tavish Gray, Mary Linton, Charlotte Balfour, Hamish Sinclair, Albert Mason, Sister Calderón, Gavin's Friend, Strange Man, Cleet, Joe. |
| 9 | `the-legend-of-zelda` | **The Legend of Zelda** | `classic` | 55 | Link, Princesa Zelda, Ganondorf, Impa, Midna, Navi, Fi, Sidon, Mipha, Urbosa, Revali, Daruk, Tulin, Riju, Yunobo, Rauru, Sonia, Maestro Kohga, Tingle, Epona, Skull Kid, Majora, Vaati, Ghirahim, Demise, Linebeck, Tetra, Beedle, Gran Árbol Deku, Sheik, Purah, Robbie, Paya, Hestu, Kilton, Hudson, Bolson, Groose, Zant, Agahnim, Yuga, Hilda, Ravio, Marin, Malon, Saria, Ruto, Nabooru, Medli, Makar, King Daphnes, Happy Mask Salesman, Kass, Penn, Mineru. |
| 10 | `super-mario` | **Super Mario** | `classic` | 55 | Mario, Luigi, Princesa Peach, Bowser, Yoshi, Toad, Bowser Jr., Rosalina, Daisy, Wario, Waluigi, Donkey Kong, Diddy Kong, Pauline, Kamek, Shy Guy, Boo, King Boo, Birdo, Toadette, Professor E. Gadd, Petey Piranha, Koopa Troopa, Goomba, Dry Bones, Lakitu, Chain Chomp, Luma, Cappy, Geno, Mallow, Fawful, Count Bleck, Dimentio, Vivian, Goombella, Koops, Admiral Bobbery, Larry Koopa, Morton Koopa, Wendy O. Koopa, Iggy Koopa, Roy Koopa, Lemmy Koopa, Ludwig von Koopa, Wart, Tatanga, Cranky Kong, Funky Kong, Dixie Kong, King K. Rool, Nabbit, Monty Mole, Bob-omb, King Bob-omb. |
| 11 | `street-fighter` | **Street Fighter** | `classic` | 60 | Ryu, Ken Masters, Chun-Li, Guile, Akuma, M. Bison, Cammy White, Zangief, Dhalsim, Blanka, E. Honda, Sagat, Vega, Balrog, Juri Han, Luke, Kimberly, Jamie, Marisa, Manon, JP, Rashid, Sakura Kasugano, Ibuki, Cody, Guy, Charlie Nash, Rose, Oro, Dan Hibiki, Alex, Yun, Yang, Dudley, Makoto, Elena, Q, Twelve, Urien, Gill, C. Viper, Abel, Rufus, El Fuerte, Seth, Gouken, Hakan, Poison, Hugo, Rolento, Karin Kanzuki, R. Mika, Laura, Necalli, F.A.N.G., Menat, G, Kage, Ed, A.K.I. |
| 12 | `mortal-kombat` | **Mortal Kombat** | `classic` | 60 | Scorpion, Sub-Zero, Liu Kang, Raiden, Johnny Cage, Sonya Blade, Kitana, Mileena, Kung Lao, Shang Tsung, Shao Kahn, Goro, Jax Briggs, Kano, Reptile, Ermac, Noob Saibot, Smoke, Cyrax, Sektor, Nightwolf, Kabal, Sindel, Jade, Kenshi, Takeda, Cassie Cage, Quan Chi, Shinnok, Baraka, Rain, Fujin, Sheeva, Kintaro, Motaro, Stryker, Tanya, Bo' Rai Cho, Li Mei, Havik, Nitara, Ashrah, Reiko, Onaga, Skarlet, Erron Black, Kotal Kahn, D'Vorah, Ferra/Torr, Jacqui Briggs, Kung Jin, Geras, Cetrion, Kollector, Kronika, Tremor, Frost, Sareena, Meat, Mokap. |
| 13 | `tekken` | **Tekken** | `classic` | 55 | Jin Kazama, Kazuya Mishima, Heihachi Mishima, Paul Phoenix, Marshall Law, King, Nina Williams, Yoshimitsu, Hwoarang, Xiaoyu, Bryan Fury, Eddy Gordo, Lee Chaolan, Asuka Kazama, Lili, Lars Alexandersson, Alisa Bosconovitch, Jun Kazama, Reina, Devil Jin, Armor King, Steve Fox, Feng Wei, Dragunov, Leroy Smith, Jack-8, Kuma, Panda, Raven, Zafina, Anna Williams, Lei Wulong, Julia Chang, Michelle Chang, Baek Doo San, Bruce Irvin, Christie Monteiro, Marduk, Bob, Miguel, Leo, Azucena, Victor Chevalier, Claudio Serafino, Shaheen, Josie Rizal, Fahkumram, Lidia Sobieska, Kunimitsu, Eliza, Jinpachi, Ogre, Unknown, Mokujin, Gon. |
| 14 | `overwatch` | **Overwatch 2** | `modern` | 50 | Tracer, Genji, Hanzo, Mercy, Reinhardt, D.Va, Soldier: 76, Reaper, Widowmaker, Ana, Cassidy, Ashe, Lúcio, Zenyatta, Winston, Doomfist, Sombra, Mei, Pharah, Junkrat, Roadhog, Kiriko, Junker Queen, Sojourn, Ramattra, Sigma, Moira, Brigitte, Baptiste, Zarya, Orisa, Wrecking Ball, Echo, Symmetra, Torbjörn, Bastion, Lifeweaver, Illari, Mauga, Venture, Juno, Hazard, B.O.B., Snowball, Ganymede, Maximilien, Sanjay, Mondatta, Emily, Dr. Harold Winston. |
| 15 | `cyberpunk-2077` | **Cyberpunk 2077** | `modern` | 50 | V, Johnny Silverhand, Judy Alvarez, Panam Palmer, Jackie Welles, Rogue Amendiares, Takemura, Adam Smasher, Songbird, Solomon Reed, Alt Cunningham, Kerry Eurodyne, River Ward, Viktor Vektor, Misty Olszewski, Evelyn Parker, T-Bug, Dexter DeShawn, Saburo Arasaka, Yorinobu Arasaka, Hanako Arasaka, Wakako Okada, Padre, Regina Jones, El Capitán, Mr. Hands, Delamain, Meredith Stout, Placide, Lizzy Wizzy, Rosalind Myers, Kurt Hansen, Alex, Aurore Cassel, Aymeric Cassel, Saul Bright, Mitch Anderson, Scorpion, Claire Russell, Fingers, Woodman, Maiko Maeda, Royce, Brick, Dum Dum, Sasquatch, Oda, Anders Hellman, Skippy, Brendan. |
| 16 | `final-fantasy` | **Final Fantasy (Saga)** | `classic` | 60 | Cloud Strife, Sephiroth, Tifa Lockhart, Aerith Gainsborough, Barret Wallace, Zack Fair, Vincent Valentine, Yuffie Kisaragi, Red XIII, Cid Highwind, Cait Sith, Rufus Shinra, Reno, Rude, Tidus, Yuna, Auron, Wakka, Lulu, Rikku, Kimahri, Seymour Guado, Jecht, Clive Rosfield, Jill Warrick, Joshua Rosfield, Cidolfus Telamon, Dion Lesage, Benedikta Harman, Barnabas Tharmr, Squall Leonhart, Rinoa Heartilly, Seifer, Zidane Tribal, Vivi Ornitier, Garnet, Steiner, Terra Branford, Kefka Palazzo, Locke Cole, Celes Chere, Noctis Lucis Caelum, Ignis, Gladiolus, Prompto, Ardyn Izunia, Lightning, Snow, Fang, Vanille, Cecil Harvey, Kain Highwind, Golbez, Warrior of Light, Balthier, Fran, Vaan, Ashe, Emet-Selch, Y'shtola. |
| 17 | `halo` | **Halo (Saga)** | `classic` | 50 | Master Chief, Cortana, The Arbiter, Sgt. Avery Johnson, Jacob Keyes, Miranda Keyes, Dr. Catherine Halsey, Noble Six, Emile, Jorge, Kat, Carter, Jun, Spartan Locke, Edward Buck, Tartarus, Prophet of Truth, Gravemind, 343 Guilty Spark, Atriox, Escharum, The Weapon, Fernando Esparza, Didact, Warden Eternal, Kelly-087, Fred-104, Linda-058, Sarah Palmer, Thomas Lasky, Veronica Dare, Dutch, Mickey, Romeo, Rookie, Prophet of Regret, Prophet of Mercy, Rtas 'Vadum, Jul 'Mdama, Jega 'Rdomnai, Chak 'Lok, Tremonius, Bassus, Harbinger, Lord Hood, Roland, Serina, Captain Cutter, Jerome-092, Chips Dubbo. |
| 18 | `metal-gear` | **Metal Gear Solid** | `classic` | 50 | Solid Snake, Big Boss, Raiden, Revolver Ocelot, Otacon, Liquid Snake, Solidus Snake, Venom Snake, The Boss, Kazuhira Miller, Quiet, Gray Fox, Sniper Wolf, Psycho Mantis, Vulcan Raven, Decoy Octopus, Meryl Silverburgh, Naomi Hunter, Roy Campbell, Eva, Volgin, The End, The Sorrow, The Fear, The Fury, The Pain, Senator Armstrong, Jetstream Sam, Sundowner, Vamp, Fortune, Fatman, Olga Gurlukovich, Rosemary, Sunny, Drebin 893, Johnny Sasaki (Akiba), Mei Ling, Para-Medic, Sigint, Major Zero, Skull Face, Huey Emmerich, Code Talker, Eli, Paz Ortega, Chico, Strangelove, Monsoon, Mistral. |
| 19 | `the-last-of-us` | **The Last of Us** | `modern` | 50 | Joel Miller, Ellie Williams, Abby Anderson, Tommy Miller, Tess, Marlene, Bill, Henry, Sam, David, Riley Abel, Dina, Jesse, Lev, Yara, Owen Moore, Mel, Manny, Nora, Isaac Dixon, Maria, Sarah Miller, Frank, Seth, Jerry Anderson, Robert, James, Jordan, Leah, Nick, Whitney, Alice (el perro), Shimmer, Callus, Eugene, Boris Legasov, Ish, Danny, Fat Geralt, Emily, Prophet (Seraphites), Runner, Stalker, Clicker, Bloater, Shambler, Rat King, FEDRA Officer, Firefly Soldier, WLF Soldier. |
| 20 | `genshin-impact` | **Genshin Impact** | `modern` | 65 | Aether, Lumine, Paimon, Zhongli, Raiden Shogun, Venti, Nahida, Furina, Neuvillette, Arlecchino, Hu Tao, Xiao, Ganyu, Keqing, Diluc, Kaeya, Jean, Klee, Tartaglia (Childe), Scaramouche (Wanderer), Alhaitham, Kaveh, Cyno, Tighnari, Ayaka, Ayato, Yoimiya, Kazuha, Yelan, Navia, Clorinde, Wriothesley, Lyney, Lynette, Freminet, Shenhe, Yae Miko, Kokomi, Itto, Gorou, Nilou, Dehya, Candace, Eula, Albedo, Mona, Fischl, Bennett, Xingqiu, Xiangling, Chongyun, Ningguang, Beidou, Rosaria, Sucrose, Razor, Noelle, Barbara, Amber, Lisa, Mavuika, Kinich, Mualani, Xilonen, Il Capitano. |
| 21 | `apex-legends` | **Apex Legends** | `modern` | 50 | Wraith, Bloodhound, Pathfinder, Octane, Lifeline, Bangalore, Gibraltar, Mirage, Caustic, Wattson, Crypto, Revenant, Loba, Rampart, Horizon, Fuse, Valkyrie, Seer, Ash, Mad Maggie, Newcastle, Vantage, Catalyst, Ballistic, Conduit, Alter, Kuben Blisk, Forge, D.O.C., Hack (Dron de Crypto), NEWT, Echo (Murciélago de Vantage), Artur (Cuervo), Sheila, Jack Cooper, BT-7274, Viper (Padre de Valkyrie), Eduardo Silva, Duardo, Mila Alexander, Jamie Mendoza, Big Sister, Dr. Reid, Hammond Robotics, MRVN, Nessie, Prowler, Flyer, Goliath, Leviathan. |
| 22 | `devil-may-cry` | **Devil May Cry** | `classic` | 50 | Dante, Vergil, Nero, Trish, Lady, V, Sparda, Mundus, Nico, Kyrie, Credo, Agnus, Sanctus, Arkham, Jester, Lucia, Arius, Urizen, Griffon, Shadow, Nightmare, Cavaliere Angelo, Malphas, King Cerberus, Goliath, Artemis, Eva, Patty Lowell, Morrison, Enzo, Matier, Bolverk, Phantom, Nelo Angelo, Beowulf, Agni y Rudra, Nevan, Berial, Bael, Echidna, Elder Geryon, Nidhogg, Gilgamesh, Empusa Queen, Fury, Proto Angelo, Kat (DmC), Phineas, Bob Barbas, Lilith. |
| 23 | `persona` | **Persona (3, 4 y 5)** | `modern` | 55 | Joker (Ren Amamiya), Makoto Yuki, Yu Narukami, Morgana, Ryuji Sakamoto, Ann Takamaki, Yusuke Kitagawa, Makoto Niijima, Futaba Sakura, Haru Okumura, Goro Akechi, Kasumi Yoshizawa, Takuto Maruki, Aigis, Mitsuru Kirijo, Akihiko Sanada, Yukari Takeba, Junpei Iori, Shinjiro Aragaki, Koromaru, Teddie, Yosuke Hanamura, Chie Satonaka, Yukiko Amagi, Kanji Tatsumi, Rise Kujikawa, Naoto Shirogane, Tohru Adachi, Igor, Elizabeth, Margaret, Caroline, Justine, Lavenza, Sojiro Sakura, Sae Niijima, Tae Takemi, Sadayo Kawakami, Hifumi Togo, Toranosuke Yoshida, Munehisa Iwai, Ichiko Ohya, Chihaya Mifune, Shinya Oda, Dojima Ryotaro, Nanako Dojima, Marie, Fuuka Yamagishi, Ken Amada, Metis, Sophia, Zenkichi Hasegawa, Erina, Toshiro Kasukabe, Kotone Shiomi. |
| 24 | `silent-hill` | **Silent Hill (Saga)** | `classic` | 50 | James Sunderland, Harry Mason, Heather Mason, Pyramid Head, Maria, Mary Shepherd-Sunderland, Angela Orosco, Eddie Dombrowski, Laura, Cybil Bennett, Dahlia Gillespie, Alessa Gillespie, Lisa Garland, Dr. Michael Kaufmann, Claudia Wolf, Vincent Smith, Douglas Cartland, Henry Townshend, Eileen Galvin, Walter Sullivan, Murphy Pendleton, Alex Shepherd, Travis Grady, Bubble Head Nurse, Robbie the Rabbit, Valtiel, Leonard Wolf, Mira (Shiba Inu), God, Joseph Schreiber, Cynthia Velasquez, Jasper Gein, Andrew DeSalvo, Richard Braintree, Frank Sunderland, Joshua Shepherd, Elle Holloway, Judge Holloway, Wheeler, Curtis Ackers, Anne Cunningham, Howard Blackwood, DJ Bobby Ricks, Sewell, Bogeyman, Abstract Daddy, Flesh Lips, Missionary, Split Head, Incubus. |
| 25 | `assassins-creed` | **Assassin's Creed** | `classic` | 55 | Ezio Auditore, Altaïr Ibn-La'Ahad, Connor Kenway, Edward Kenway, Bayek de Siwa, Kassandra, Alexios, Eivor, Basim Ibn Ishaq, Desmond Miles, Shay Cormac, Arno Dorian, Elise de la Serre, Jacob Frye, Evie Frye, Haytham Kenway, Leonardo da Vinci, Mario Auditore, Caterina Sforza, Cesare Borgia, Rodrigo Borgia, Al Mualim, Blackbeard, Adewale, Aya de Alejandría, Shaun Hastings, Rebecca Crane, William Miles, Warren Vidic, Layla Hassan, Yusuf Tazim, Sofia Sartor, Claudia Auditore, Federico Auditore, Malik Al-Sayf, Maria Thorpe, Achilles Davenport, Charles Lee, Benjamin Hornigold, Mary Read, Anne Bonny, Stede Bonnet, Henry Green, Crawford Starrick, Pierre Bellec, François-Thomas Germain, Cleopatra, Julio César, Sócrates, Barnabás, Sigurd, Hytham, Roshan, Naoe, Yasuke. |
| 26 | `dark-souls` | **Dark Souls (Trilogía)** | `modern` | 55 | Chosen Undead, Ashen One, Solaire de Astora, Artorias, Ornstein, Smough, Gwyn, Siegmeyer de Catarina, Siegward de Catarina, Patches, Andre de Astora, Fire Keeper, Slave Knight Gael, Nameless King, Darkeater Midir, Sister Friede, Pontiff Sulyvahn, Aldrich, Abyss Watchers, Yhorm el Gigante, Lothric, Lorian, Priscilla, Gwyndolin, Quelaag, Nito, Seath, Manus, Havel la Roca, Lautrec de Carim, Big Hat Logan, Griggs, Laurentius, Quelana, Oswald, Crestfallen Warrior, Lucatiel de Mirrah, Benhart de Jugo, Emerald Herald, Vendrick, Nashandra, Fume Knight, Sir Alonne, Ivory King, Looking Glass Knight, Pursuer, Anri de Astora, Horace, Sirris, Greirat, Yoel de Londor, Yuria de Londor, Vilhelm, Shira, Giant Blacksmith. |
| 27 | `pokemon-games` | **Pokémon (Juegos)** | `classic` | 60 | Red, Blue, Cynthia, Leon, N, Steven Stone, Lance, Giovanni, Lusamine, Guzma, Arven, Nemona, Penny, Volo, Adaman, Irida, Professor Oak, Professor Sycamore, Professor Kukui, Marnie, Piers, Raihan, Sonia, Hop, Wally, Silver, Ethan (Gold), May, Dawn, Hilda, Hilbert, Rosa, Nate, Calem, Serena, Brendan, Lucas, Leaf, Kris, Lyra, Cyrus, Ghetsis, Archie, Maxie, Lysandre, Chairman Rose, Professor Sada, Professor Turo, Kieran, Carmine, Larry, Rika, Iono, Grusha, Geeta, Mustard, Peony, Ball Guy, Looker, Colress. |
| 28 | `sonic` | **Sonic the Hedgehog** | `classic` | 50 | Sonic, Tails, Knuckles, Shadow, Dr. Eggman, Amy Rose, Rouge the Bat, Silver, Blaze the Cat, Metal Sonic, Cream the Rabbit, Big the Cat, Vector, Espio, Charmy Bee, E-123 Omega, Chao, Tikal, Chaos, Maria Robotnik, Gerald Robotnik, Sage, Infinite, Zavok, Jet the Hawk, Wave, Storm, Mighty, Ray, Orbot, Cubot, Cheese, Vanilla, E-102 Gamma, Emerl, Gemerl, Marine the Raccoon, Chip (Light Gaia), Dark Gaia, Mephiles the Dark, Iblis, Black Doom, Fang the Hunter, Bark, Bean, Trip, Tangle, Whisper, Surge, Dr. Starline. |
| 29 | `hollow-knight` | **Hollow Knight** | `modern` | 50 | The Knight, Hornet, The Hollow Knight, Radiance, Grimm, Quirrel, Zote, Cloth, Cornifer, Iselda, Sly, Bretta, Tiso, Pale King, White Lady, Ogrim (Dung Defender), Ze'mer, Dryya, Isma, Hegemol, Herrah, Monomon, Lurien, Mantis Lords, Nosk, The Collector, Godseeker, Pure Vessel, Nightmare King Grimm, Myla, Elderbug, Nailsmith, Sheo, Oro, Mato, Lemm, Salubra, Leg Eater, Divine, Brumm, Nymm, Seer, Snail Shaman, Confessor Jiji, Steel Soul Jinn, Tuk, Bardoon, Mask Maker, Midwife, Traitor Lord. |
| 30 | `undertale` | **Undertale / Deltarune** | `modern` | 50 | Frisk, Sans, Papyrus, Toriel, Asgore Dreemurr, Undyne, Alphys, Mettaton, Flowey, Asriel Dreemurr, Chara, Napstablook, Muffet, Temmie, Monster Kid, W.D. Gaster, Grillby, Burgerpants, Mad Dummy, Kris, Susie, Ralsei, Lancer, King, Queen, Spamton, Jevil, Noelle Holiday, Berdly, Rouxls Kaard, Seam, Clover, Rudinn, Hathy, K. Round, Sweet, Cap'n, K_K, Tasque Manager, Swatch, Virovirokun, Catti, Jockington, Rudy Holiday, Mayor Holiday, Dess, Annoying Dog, Lesser Dog, Greater Dog, Dogamy y Dogaressa. |

---

## 4. Instrucciones de Generación y Consumo para la App

1. **Archivos Modulares:** Divide el catálogo en `src/data/catalog/animes.ts` y `src/data/catalog/videogames.ts` (o archivos JSON individuales por franquicia si supera el tamaño óptimo de bundle, cargándolos dinámicamente con `import()`).
2. **Filtro "Modo Friki" en el Lobby:**
   * Agrega un toggle limpio en el Lobby minimalista: **"Incluir personajes secundarios y rebuscados (Modo Friki)"**.
   * Si está desactivado, filtra el pool a los primeros 20-25 personajes (`main`, `antagonist`, `secondary`).
   * Si está activado, abre el pool completo de **50 a 70+ personajes** (`deep_cut` incluidos) para que los más expertos demuestren su conocimiento.
3. **Hidratación de Imágenes Inteligente:**
   * Usa **Riot Data Dragon** para League of Legends y **Valorant-API** para Valorant.
   * Usa **Jikan API v4** con caché en `localStorage` para los animes.
   * Para personajes *deep cut* sin imagen disponible, aplica siempre la **tarjeta minimalista clara** con iniciales tipográficas en gris carbón sobre fondo `#F4F4F5` y etiqueta de franquicia.