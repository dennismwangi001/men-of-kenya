export const COUNTIES = [
  'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa', 'Homa Bay',
  'Isiolo', 'Kajiado', 'Kakamega', 'Kericho', 'Kiambu', 'Kilifi', 'Kirinyaga', 'Kisii',
  'Kisumu', 'Kitui', 'Kwale', 'Laikipia', 'Lamu', 'Machakos', 'Makueni', 'Mandera',
  'Marsabit', 'Meru', 'Migori', 'Mombasa', 'Murang\u2019a', 'Nairobi', 'Nakuru', 'Nandi',
  'Narok', 'Nyamira', 'Nyandarua', 'Nyeri', 'Samburu', 'Siaya', 'Taita-Taveta', 'Tana River',
  'Tharaka-Nithi', 'Trans Nzoia', 'Turkana', 'Uasin Gishu', 'Vihiga', 'Wajir', 'West Pokot'
]

// Sub-county towns / landmark centres for every county — powers the "sub-region"
// picker and the area chat rooms. Each list holds a handful of places local
// people know and can reach easily. Keep the keys in EXACT sync with
// server/src/counties.js SUB_REGIONS (key strings must match COUNTIES).
export const SUB_REGIONS = {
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
}

export const AGE_GROUPS = [
  { value: 'young', label: 'Young man (18–25)', hint: 'Career, education and startup energy.' },
  { value: 'adult', label: 'Adult man (26+)', hint: 'Family, business, leadership and life experience.' }
]

export const INTERESTS = [
  'Business', 'Money', 'Technology', 'Fitness', 'Sports', 'Football', 'Fatherhood',
  'Wellness', 'Health', 'Recovery', 'Farming', 'Transport', 'Construction',
  'Recreation', 'Mentorship', 'Leadership', 'Faith', 'Career', 'Education', 'Diaspora',
  'Politics'
]

export const CATEGORIES = [
  'General', 'Business', 'Money', 'Career', 'Job Hunting',
  'Technology', 'Wellness', 'Health', 'Grief & Loss', 'Recovery',
  'Fatherhood', 'Relationships', 'Fitness', 'Sports', 'Football',
  'Faith', 'Leadership', 'Mentorship', 'Land & Property', 'Diaspora', 'Education',
  'Encouragement', 'Politics'
]

export const REPORT_REASONS = [
  'Harassment or threats',
  'Bullying, shaming or humiliation',
  'Promoting violence',
  'Encouraging self-harm or suicide',
  'Tribe, religion or other discrimination',
  'Scam or exploitation',
  'Sharing private information',
  'Sharing someone\'s photos or private content without consent',
  'Impersonation (fake counsellor, investor or employer)',
  'Something else'
]

export const AGE_LABELS = { young: 'Young man', adult: 'Adult man' }

// Opportunity & mentorship board categories.
export const OPPORTUNITY_TYPES = [
  { value: 'job', label: 'Job' },
  { value: 'gig', label: 'Gig / hustle' },
  { value: 'tender', label: 'Tender / contract' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'mentorship_offer', label: 'Offering mentorship' },
  { value: 'mentorship_request', label: 'Seeking a mentor' }
]

export const OPPORTUNITY_LABELS = Object.fromEntries(OPPORTUNITY_TYPES.map((t) => [t.value, t.label]))

// Gentle visual grouping: mentorship types get the warm accent, the rest the cool one.
export const MENTORSHIP_TYPES = ['mentorship_offer', 'mentorship_request']

// Support reactions men can give each other — warmer than a single "like".
export const REACTIONS = [
  { key: 'strength', emoji: '\u{1F64F}', label: 'Strength' },
  { key: 'with_you', emoji: '\u{1F91D}', label: 'I\u2019m with you' },
  { key: 'respect', emoji: '\u{1F525}', label: 'Respect' }
]
