export const COUNTIES = [
  'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa', 'Homa Bay',
  'Isiolo', 'Kajiado', 'Kakamega', 'Kericho', 'Kiambu', 'Kilifi', 'Kirinyaga', 'Kisii',
  'Kisumu', 'Kitui', 'Kwale', 'Laikipia', 'Lamu', 'Machakos', 'Makueni', 'Mandera',
  'Marsabit', 'Meru', 'Migori', 'Mombasa', 'Murang\u2019a', 'Nairobi', 'Nakuru', 'Nandi',
  'Narok', 'Nyamira', 'Nyandarua', 'Nyeri', 'Samburu', 'Siaya', 'Taita-Taveta', 'Tana River',
  'Tharaka-Nithi', 'Trans Nzoia', 'Turkana', 'Uasin Gishu', 'Vihiga', 'Wajir', 'West Pokot'
]

// Sub-regions / neighborhoods for major counties — helps men find brothers nearby
export const SUB_REGIONS = {
  'Nairobi': [
    'CBD / Town', 'Westlands', 'Kasarani', 'Embakasi', 'Dagoretti', 'Langata',
    'Starehe', 'Kamukunji', 'Makadara', 'Ruaraka', 'Mathare', 'Kibra', 'Roysambu'
  ],
  'Mombasa': [
    'Island / CBD', 'Nyali', 'Bamburi', 'Likoni', 'Changamwe', 'Kisauni', 'Mvita', 'Jomvu'
  ],
  'Kisumu': [
    'CBD / Town', 'Kondele', 'Nyalenda', 'Manyatta', 'Mamboleo', 'Dunga', 'Riat'
  ],
  'Nakuru': [
    'CBD / Town', 'Nakuru East', 'Nakuru West', 'Rongai', 'Naivasha', 'Gilgil', 'Molo'
  ],
  'Kiambu': [
    'Thika', 'Ruiru', 'Juja', 'Kikuyu', 'Limuru', 'Kiambu Town', 'Githunguri', 'Kabete'
  ],
  'Uasin Gishu': [
    'Eldoret CBD', 'Eldoret East', 'Eldoret West', 'Turbo', 'Ziwa', 'Moiben'
  ],
  'Machakos': [
    'Machakos Town', 'Athi River', 'Mavoko', 'Kangundo', 'Mwala', 'Matungulu'
  ],
  'Kajiado': [
    'Kajiado Town', 'Ngong', 'Kitengela', 'Ongata Rongai', 'Loitokitok', 'Kiserian'
  ]
}

export const AGE_GROUPS = [
  { value: 'young', label: 'Young man (18–25)', hint: 'Career, education and startup energy.' },
  { value: 'adult', label: 'Adult man (26+)', hint: 'Family, business, leadership and life experience.' }
]

export const INTERESTS = [
  'Business', 'Money', 'Technology', 'Fitness', 'Sports', 'Fatherhood',
  'Wellness', 'Health', 'Recovery', 'Farming', 'Transport', 'Construction',
  'Recreation', 'Mentorship', 'Leadership', 'Faith', 'Career', 'Education', 'Diaspora'
]

export const CATEGORIES = [
  'General', 'Business', 'Money', 'Career', 'Job Hunting',
  'Technology', 'Wellness', 'Health', 'Grief & Loss', 'Recovery',
  'Fatherhood', 'Relationships', 'Fitness', 'Sports', 'Faith',
  'Leadership', 'Mentorship', 'Land & Property', 'Diaspora', 'Education',
  'Encouragement'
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
