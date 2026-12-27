/** Real towns, approximate coordinates. All displacement figures in this project are synthetic. */
export const TOWNS = [
  { code: "BGF", name: "Bangui", admin1: "Bangui", lat: 4.395, lon: 18.558 },
  { code: "BBR", name: "Bambari", admin1: "Ouaka", lat: 5.768, lon: 20.676 },
  { code: "BRI", name: "Bria", admin1: "Haute-Kotto", lat: 6.542, lon: 21.986 },
  { code: "KGB", name: "Kaga-Bandoro", admin1: "Nana-Gribizi", lat: 6.99, lon: 19.187 },
  { code: "BTG", name: "Batangafo", admin1: "Ouham", lat: 7.301, lon: 18.283 },
  { code: "BGS", name: "Bossangoa", admin1: "Ouham", lat: 6.493, lon: 17.455 },
  { code: "BSU", name: "Bangassou", admin1: "Mbomou", lat: 4.741, lon: 22.818 },
  { code: "ZEM", name: "Zemio", admin1: "Haut-Mbomou", lat: 5.031, lon: 25.136 },
  { code: "BIR", name: "Birao", admin1: "Vakaga", lat: 10.285, lon: 22.788 },
  { code: "NDL", name: "Ndélé", admin1: "Bamingui-Bangoran", lat: 8.409, lon: 20.653 },
  { code: "PAO", name: "Paoua", admin1: "Ouham-Pendé", lat: 7.243, lon: 16.441 },
  { code: "BOU", name: "Bouar", admin1: "Nana-Mambéré", lat: 5.934, lon: 15.596 },
] as const;

/** Bounding box around the Central African Republic: a coarse check for swapped or mistyped GPS. */
export const COUNTRY_BOX = { minLat: 2.2, maxLat: 11.1, minLon: 14.4, maxLon: 27.5 };
