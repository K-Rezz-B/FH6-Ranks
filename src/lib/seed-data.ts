import type { ActivityType } from "@/db/schema";

// Liste des PR Stunts de Forza Horizon 6 (Japon).
// Les noms français sont des traductions de départ : chacun peut les corriger
// dans l'app pour coller exactement au jeu.
type Seed = [type: ActivityType, en: string, fr: string, region: string];

export const REGIONS = [
  "Tokyo City",
  "Ohtani",
  "Minamino",
  "Shimanoyama",
  "Sotoyama",
  "Takashiro",
  "Hokubu",
  "Ito",
  "Nangan",
  "Legend Island",
] as const;

export const SEED_ACTIVITIES: Seed[] = [
  // Zones de drift
  ["drift", "Bandai Azuma Skyline", "Route panoramique de Bandai Azuma", "Shimanoyama"],
  ["drift", "Inner City Run", "Course du centre-ville", "Tokyo City"],
  ["drift", "Kawazu Nanadaru Loop Bridge", "Pont circulaire de Kawazu Nanadaru", "Nangan"],
  ["drift", "Red Road", "Route rouge", "Shimanoyama"],
  ["drift", "Minamino Horseshoe", "Fer à cheval de Minamino", "Minamino"],
  ["drift", "Nukabira Turn", "Virage de Nukabira", "Sotoyama"],
  ["drift", "Shiro Switch", "Lacets de Shiro", "Sotoyama"],
  ["drift", "Thunderbird", "Thunderbird", "Takashiro"],
  ["drift", "Cedar Grove", "Bosquet de cèdres", "Hokubu"],
  ["drift", "Hakone Nanamagari", "Hakone Nanamagari", "Nangan"],
  ["drift", "Seaside Trail", "Sentier du bord de mer", "Ito"],
  ["drift", "Shirakawa Curves", "Courbes de Shirakawa", "Minamino"],
  ["drift", "Turbine Trail", "Sentier des éoliennes", "Ito"],
  ["drift", "Mt. Haruna", "Mont Haruna", "Takashiro"],
  ["drift", "Hairpin", "Virage en épingle", "Shimanoyama"],
  ["drift", "River Run", "Course de la rivière", "Ohtani"],
  ["drift", "Kodachi Run", "Course de Kodachi", "Ito"],
  ["drift", "Tokyo City Docks", "Docks de Tokyo", "Tokyo City"],
  ["drift", "Sunflower Fields", "Champs de tournesols", "Ito"],
  ["drift", "Meoto Iwa Turn", "Virage de Meoto Iwa", "Legend Island"],

  // Panneaux de danger
  ["danger_sign", "Festival Leap", "Saut du festival", "Ohtani"],
  ["danger_sign", "Mt. Fuji View", "Vue sur le mont Fuji", "Ohtani"],
  ["danger_sign", "Rollercoaster Leap", "Saut des montagnes russes", "Minamino"],
  ["danger_sign", "Stadium Jump", "Saut du stade", "Shimanoyama"],
  ["danger_sign", "Highway Jump", "Saut de l'autoroute", "Shimanoyama"],
  ["danger_sign", "Clifftop Crest", "Crête de la falaise", "Sotoyama"],
  ["danger_sign", "Alpine Heights", "Hauteurs alpines", "Sotoyama"],
  ["danger_sign", "Highlands", "Hautes terres", "Takashiro"],
  ["danger_sign", "Circuit Leap", "Saut du circuit", "Hokubu"],
  ["danger_sign", "Airfield Take-Off", "Décollage de l'aérodrome", "Ito"],
  ["danger_sign", "Seaside Heights", "Hauteurs du bord de mer", "Ito"],
  ["danger_sign", "Tanbo Launch", "Tremplin de Tanbo", "Ito"],
  ["danger_sign", "Shirakawa-go", "Shirakawa-go", "Minamino"],
  ["danger_sign", "Azure Drive", "Route azur", "Ito"],
  ["danger_sign", "Farmland Falls", "Chute des terres agricoles", "Takashiro"],
  ["danger_sign", "Irokawa Launch", "Tremplin d'Irokawa", "Nangan"],
  ["danger_sign", "Nangan Heights", "Hauteurs de Nangan", "Nangan"],
  ["danger_sign", "Tokyo City Lookout", "Belvédère de Tokyo", "Shimanoyama"],
  ["danger_sign", "Tokyo City Dockside", "Quai de Tokyo", "Tokyo City"],
  ["danger_sign", "Railway Bridge", "Pont ferroviaire", "Hokubu"],

  // Radars
  ["speed_trap", "River Split", "Bras de rivière", "Minamino"],
  ["speed_trap", "Lakeside Valley", "Vallée du lac", "Shimanoyama"],
  ["speed_trap", "Rainbow Run", "Course de l'arc-en-ciel", "Tokyo City"],
  ["speed_trap", "Ito Straight", "Ligne droite d'Ito", "Ito"],
  ["speed_trap", "Tokyo City Run-Up", "Élan vers Tokyo", "Ohtani"],
  ["speed_trap", "Festival Line", "Ligne du festival", "Ohtani"],
  ["speed_trap", "Flower Run", "Course des fleurs", "Hokubu"],
  ["speed_trap", "Crossover", "Croisement", "Takashiro"],
  ["speed_trap", "Hirosaki Castle", "Château de Hirosaki", "Takashiro"],
  ["speed_trap", "Highland Road", "Route des hautes terres", "Takashiro"],
  ["speed_trap", "Takashiro Bridge", "Pont de Takashiro", "Takashiro"],
  ["speed_trap", "Irabu Ohashi Bridge", "Pont Irabu Ohashi", "Hokubu"],
  ["speed_trap", "Shirakawa-go Straight", "Ligne droite de Shirakawa-go", "Minamino"],
  ["speed_trap", "Akihabara Straight", "Ligne droite d'Akihabara", "Tokyo City"],
  ["speed_trap", "Nangan Turn", "Virage de Nangan", "Nangan"],
  ["speed_trap", "Lake Viewing", "Vue sur le lac", "Shimanoyama"],
  ["speed_trap", "Airfield Runway", "Piste de l'aérodrome", "Ito"],
  ["speed_trap", "Ine Beach", "Plage d'Ine", "Ito"],
  ["speed_trap", "Bamboo Hilltop", "Colline des bambous", "Hokubu"],
  ["speed_trap", "Crop Fields", "Champs cultivés", "Takashiro"],
  ["speed_trap", "Daikoku Parking Area", "Parking de Daikoku", "Tokyo City"],
  ["speed_trap", "Jodogahama Grove", "Bosquet de Jodogahama", "Nangan"],
  ["speed_trap", "Izu Skyline", "Izu Skyline", "Nangan"],
  ["speed_trap", "Stadium Back Road", "Route derrière le stade", "Shimanoyama"],
  ["speed_trap", "Main Street", "Rue principale", "Shimanoyama"],
  ["speed_trap", "Riverside", "Bord de rivière", "Ohtani"],
  ["speed_trap", "Cedar Woodland", "Forêt de cèdres", "Minamino"],
  ["speed_trap", "Shibuya Crossing", "Carrefour de Shibuya", "Tokyo City"],
  ["speed_trap", "Snowbank", "Congère", "Sotoyama"],
  ["speed_trap", "Island Road", "Route de l'île", "Legend Island"],

  // Zones de vitesse
  ["speed_zone", "Highway View", "Vue sur l'autoroute", "Ito"],
  ["speed_zone", "Festival Loop", "Boucle du festival", "Ohtani"],
  ["speed_zone", "Pylons", "Pylônes", "Ohtani"],
  ["speed_zone", "Yahikoyama Curve", "Courbe de Yahikoyama", "Ito"],
  ["speed_zone", "Fuji Shibazakura", "Fuji Shibazakura", "Shimanoyama"],
  ["speed_zone", "Mountain Pass", "Col de montagne", "Shimanoyama"],
  ["speed_zone", "Kōzokudō", "Kōzokudō", "Hokubu"],
  ["speed_zone", "Temple Run-Up", "Montée du temple", "Takashiro"],
  ["speed_zone", "Snow Slopes", "Pentes enneigées", "Sotoyama"],
  ["speed_zone", "Tateyama Kurobe Alpine Route", "Route alpine Tateyama Kurobe", "Sotoyama"],
  ["speed_zone", "Hirosaki Tangle", "Enchevêtrement de Hirosaki", "Takashiro"],
  ["speed_zone", "Tea Farm", "Plantation de thé", "Takashiro"],
  ["speed_zone", "Okishinaimura", "Okishinaimura", "Hokubu"],
  ["speed_zone", "Yama Trail", "Sentier de Yama", "Ohtani"],
  ["speed_zone", "Farmland Curve", "Courbe des terres agricoles", "Minamino"],
  ["speed_zone", "Ocean Highway", "Autoroute de l'océan", "Tokyo City"],
  ["speed_zone", "Seaside Park", "Parc du bord de mer", "Ito"],
  ["speed_zone", "Hanado", "Hanado", "Minamino"],
  ["speed_zone", "Arashiyama Run", "Course d'Arashiyama", "Ito"],
  ["speed_zone", "Minamino Curve", "Courbe de Minamino", "Minamino"],
  ["speed_zone", "Tall Trees", "Grands arbres", "Hokubu"],
  ["speed_zone", "Deep Forest", "Forêt profonde", "Takashiro"],
  ["speed_zone", "Hakone Turns", "Virages de Hakone", "Nangan"],
  ["speed_zone", "Matsumi Curve", "Courbe de Matsumi", "Ohtani"],
  ["speed_zone", "Airfield Grove", "Bosquet de l'aérodrome", "Ito"],
  ["speed_zone", "Forest Straight", "Ligne droite de la forêt", "Ito"],
  ["speed_zone", "City Sights", "Vues sur la ville", "Tokyo City"],
  ["speed_zone", "Underground Tunnel", "Tunnel souterrain", "Tokyo City"],
  ["speed_zone", "Ine Backstreet", "Ruelle d'Ine", "Ito"],
  ["speed_zone", "Coastal Cliffside", "Falaise côtière", "Legend Island"],

  // Trailblazers
  ["trailblazer", "Bridge Underpasses", "Sous les ponts", "Ohtani"],
  ["trailblazer", "Kodachi Descent", "Descente de Kodachi", "Shimanoyama"],
  ["trailblazer", "Nachi Falls", "Chutes de Nachi", "Sotoyama"],
  ["trailblazer", "Mountain Descent", "Descente de la montagne", "Takashiro"],
  ["trailblazer", "Forest Cut-Through", "Raccourci forestier", "Hokubu"],
  ["trailblazer", "Coastal Descent", "Descente côtière", "Nangan"],
  ["trailblazer", "Ropeway Run", "Course du téléphérique", "Ito"],
  ["trailblazer", "Kudarizaka", "Kudarizaka", "Ohtani"],
  ["trailblazer", "On Par", "Dans le par", "Minamino"],
  ["trailblazer", "Sekibe Kaijo", "Sekibe Kaijo", "Ito"],
  ["trailblazer", "Horizon Kaido", "Horizon Kaido", "Sotoyama"],
];

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
