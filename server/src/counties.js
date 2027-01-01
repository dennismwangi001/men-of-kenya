'use strict';

// The 47 counties of Kenya — shared by the API, the seeder and validation.
const COUNTIES = [
  'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa', 'Homa Bay',
  'Isiolo', 'Kajiado', 'Kakamega', 'Kericho', 'Kiambu', 'Kilifi', 'Kirinyaga', 'Kisii',
  'Kisumu', 'Kitui', 'Kwale', 'Laikipia', 'Lamu', 'Machakos', 'Makueni', 'Mandera',
  'Marsabit', 'Meru', 'Migori', 'Mombasa', 'Murang\u2019a', 'Nairobi', 'Nakuru', 'Nandi',
  'Narok', 'Nyamira', 'Nyandarua', 'Nyeri', 'Samburu', 'Siaya', 'Taita-Taveta', 'Tana River',
  'Tharaka-Nithi', 'Trans Nzoia', 'Turkana', 'Uasin Gishu', 'Vihiga', 'Wajir', 'West Pokot'
];

// Sub-county towns / landmark centres for every county — used for the area chat
// rooms and the sign-up "sub-region" picker. Each list holds a handful of places
// local people know and can reach easily. Keys must stay EXACTLY in sync with
// client/src/constants.js SUB_REGIONS (key strings must match COUNTIES above).
const SUB_REGIONS = {
  'Baringo': ['Kabarnet', 'Eldama Ravine', 'Marigat', 'Mogotio', 'Kabartonjo', 'Tiaty'],
  'Bomet': ['Bomet Town', 'Sotik', 'Silibwet', 'Longisa', 'Tenwek', 'Chepalungu'],
  'Bungoma': ['Bungoma Town', 'Webuye', 'Kimilili', 'Chwele', 'Tongaren', 'Sirisia'],
  'Busia': ['Busia Town', 'Malaba', 'Nambale', 'Butula', 'Funyula', 'Port Victoria'],
  'Elgeyo-Marakwet': ['Iten', 'Kapsowar', 'Tambach', 'Chepkorio', 'Kapcherop', 'Kerio Valley'],
  'Embu': ['Embu Town', 'Runyenjes', 'Siakago', 'Kiritiri', 'Ishiara', 'Manyatta'],
  'Garissa': ['Garissa Town', 'Dadaab', 'Masalani', 'Balambala', 'Bura', 'Modogashe'],
  'Homa Bay': ['Homa Bay Town', 'Oyugis', 'Kendu Bay', 'Mbita', 'Ndhiwa', 'Rangwe', 'Magunga'],
  'Isiolo': ['Isiolo Town', 'Merti', 'Garbatulla', 'Kinna', 'Oldonyiro'],
  'Kajiado': ['Kajiado Town', 'Ngong', 'Kitengela', 'Ongata Rongai', 'Loitokitok', 'Kiserian', 'Namanga', 'Isinya'],
  'Kakamega': ['Kakamega Town', 'Mumias', 'Butere', 'Malava', 'Shinyalu', 'Lurambi', 'Navakholo'],
  'Kericho': ['Kericho Town', 'Londiani', 'Litein', 'Kipkelion', 'Sosiot', 'Fort Ternan'],
  'Kiambu': ['Thika', 'Ruiru', 'Juja', 'Kikuyu', 'Limuru', 'Kiambu Town', 'Githunguri', 'Kabete', 'Gatundu', 'Githurai'],
  'Kilifi': ['Kilifi Town', 'Malindi', 'Mariakani', 'Mtwapa', 'Watamu', 'Kaloleni', 'Bamba'],
  'Kirinyaga': ['Kerugoya', 'Kutus', 'Sagana', 'Kagio', 'Wanguru', 'Baricho'],
  'Kisii': ['Kisii Town', 'Ogembo', 'Keroka', 'Suneka', 'Nyamache', 'Kenyenya', 'Marani'],
  'Kisumu': ['CBD / Town', 'Kondele', 'Nyalenda', 'Manyatta', 'Mamboleo', 'Dunga', 'Riat', 'Ahero', 'Maseno', 'Muhoroni', 'Kombewa'],
  'Kitui': ['Kitui Town', 'Mwingi', 'Mutomo', 'Kabati', 'Kwa Vonza', 'Migwani', 'Zombe'],
  'Kwale': ['Kwale Town', 'Ukunda', 'Diani', 'Msambweni', 'Kinango', 'Lunga Lunga', 'Tiwi'],
  'Laikipia': ['Nanyuki', 'Nyahururu', 'Rumuruti', 'Kinamba', 'Doldol', 'Sipili'],
  'Lamu': ['Lamu Town', 'Mpeketoni', 'Witu', 'Hindi', 'Faza'],
  'Machakos': ['Machakos Town', 'Athi River', 'Mavoko', 'Kangundo', 'Mwala', 'Matungulu', 'Tala', 'Masii', 'Kithimani'],
  'Makueni': ['Wote', 'Makindu', 'Emali', 'Kibwezi', 'Mtito Andei', 'Tawa', 'Kathonzweni'],
  'Mandera': ['Mandera Town', 'Elwak', 'Rhamu', 'Takaba', 'Lafey'],
  'Marsabit': ['Marsabit Town', 'Moyale', 'Laisamis', 'North Horr', 'Sololo'],
  'Meru': ['Meru Town', 'Maua', 'Nkubu', 'Timau', 'Mikinduri', 'Githongo'],
  'Migori': ['Migori Town', 'Rongo', 'Awendo', 'Kehancha', 'Isebania', 'Muhuru Bay'],
  'Mombasa': ['Island / CBD', 'Nyali', 'Bamburi', 'Likoni', 'Changamwe', 'Kisauni', 'Mvita', 'Jomvu'],
  'Murang\u2019a': ['Murang\u2019a Town', 'Kenol', 'Kangema', 'Kandara', 'Maragua', 'Saba Saba'],
  'Nairobi': ['CBD / Town', 'Westlands', 'Kasarani', 'Embakasi', 'Dagoretti', 'Langata', 'Starehe', 'Kamukunji', 'Makadara', 'Ruaraka', 'Mathare', 'Kibra', 'Roysambu'],
  'Nakuru': ['CBD / Town', 'Nakuru East', 'Nakuru West', 'Rongai', 'Naivasha', 'Gilgil', 'Molo', 'Njoro', 'Subukia', 'Bahati'],
  'Nandi': ['Kapsabet', 'Nandi Hills', 'Baraton', 'Mosoriot', 'Kabiyet', 'Chepterwai'],
  'Narok': ['Narok Town', 'Kilgoris', 'Ololulunga', 'Suswa', 'Ntulele', 'Maasai Mara'],
  'Nyamira': ['Nyamira Town', 'Nyansiongo', 'Keroka', 'Ekerenyo', 'Magwagwa'],
  'Nyandarua': ['Ol Kalou', 'Nyahururu', 'Engineer', 'Mairo Inya', 'Njabini', 'Kipipiri'],
  'Nyeri': ['Nyeri Town', 'Karatina', 'Othaya', 'Mweiga', 'Naromoru', 'Mukurweini'],
  'Samburu': ['Maralal', 'Baragoi', 'Wamba', "Archer's Post", 'Suguta Marmar'],
  'Siaya': ['Siaya Town', 'Bondo', 'Ugunja', 'Yala', 'Ukwala', 'Boro'],
  'Taita-Taveta': ['Wundanyi', 'Voi', 'Taveta', 'Mwatate', 'Maungu'],
  'Tana River': ['Hola', 'Bura', 'Garsen', 'Madogo', 'Bangale'],
  'Tharaka-Nithi': ['Chuka', 'Ndagani', 'Kathwana', 'Chogoria', 'Marimanti', 'Magumoni'],
  'Trans Nzoia': ['Kitale', 'Kiminini', 'Endebess', 'Saboti', 'Matunda'],
  'Turkana': ['Lodwar', 'Kakuma', 'Lokichar', 'Kalokol', 'Lokitaung'],
  'Uasin Gishu': ['Eldoret CBD', 'Eldoret East', 'Eldoret West', 'Turbo', 'Ziwa', 'Moiben', 'Burnt Forest', 'Kesses'],
  'Vihiga': ['Mbale', 'Chavakali', 'Mudete', 'Luanda', 'Emuhaya', 'Serem'],
  'Wajir': ['Wajir Town', 'Habaswein', 'Buna', 'Griftu', 'Eldas'],
  'West Pokot': ['Kapenguria', 'Makutano', 'Chepareria', 'Ortum', 'Kacheliba']
};

module.exports = { COUNTIES, SUB_REGIONS };
