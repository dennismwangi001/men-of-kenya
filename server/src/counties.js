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

// Sub-county / neighbourhood areas for the major counties — used for area chat rooms.
// Keys must stay in sync with client/src/constants.js SUB_REGIONS.
const SUB_REGIONS = {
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
};

module.exports = { COUNTIES, SUB_REGIONS };
