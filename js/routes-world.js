// Journeys across Africa, Asia, Latin America and Oceania (same format as routes.js).
(function(){
  const W = t => ['Wikipedia: ' + t, 'https://en.wikipedia.org/wiki/' + encodeURIComponent(t.replace(/ /g, '_'))];
  const S = (d, t, lat, lon) => ({d, t, lat, lon});

  window.ROUTES = (window.ROUTES || []).concat([
    { id: 'mansa-musa-1324', t: 'Mansa Musa’s pilgrimage to Mecca', cat: 'odd', people: ['Mansa Musa'],
      d: 'The ruler of the Mali Empire crossed the Sahara to Mecca with a huge caravan. He gave away so much gold in Cairo that its value there fell for years. The route and dates are approximate.',
      src: [W('Mansa Musa')],
      stops: [S('1324-01-01', 'Leaves the Mali Empire (Niani)', 11.38, -8.38), S('1324-03-01', 'Walata, at the edge of the Sahara', 17.03, -7.03),
              S('1324-07-01', 'Cairo, where his gold floods the market', 30.04, 31.24), S('1324-11-01', 'Mecca', 21.42, 39.83),
              S('1325-06-01', 'Back through Cairo', 30.04, 31.24), S('1325-12-01', 'Timbuktu, where he builds a mosque', 16.77, -3.01)] },

    { id: 'xuanzang-629', t: 'Xuanzang’s pilgrimage to India', cat: 'milestone', people: ['Xuanzang'],
      d: 'The Chinese monk Xuanzang travelled overland to India to collect Buddhist scriptures and returned after sixteen years. His account, the Great Tang Records on the Western Regions, is a key source for Central Asia and India. Dates are approximate.',
      src: [W('Xuanzang')],
      stops: [S('0629-08-01', 'Leaves Chang’an', 34.26, 108.94), S('0630-01-01', 'Turpan', 42.95, 89.18), S('0630-06-01', 'Samarkand', 39.65, 66.96),
              S('0630-09-01', 'Bamiyan', 34.82, 67.83), S('0631-06-01', 'Kashmir', 34.08, 74.80), S('0637-01-01', 'Studies at Nalanda', 25.14, 85.44),
              S('0643-01-01', 'Kanauj, at the court of Harsha', 27.06, 79.92), S('0644-06-01', 'Khotan', 37.11, 79.93), S('0645-02-01', 'Returns to Chang’an', 34.26, 108.94)] },

    { id: 'tasman-1642', t: 'Abel Tasman’s voyage', cat: 'milestone', people: ['Abel Tasman'],
      d: 'The Dutch explorer Abel Tasman sailed from Batavia and became the first European to reach Tasmania, New Zealand, Tonga and Fiji.',
      src: [W('Abel Tasman')],
      stops: [S('1642-08-14', 'Leaves Batavia (Jakarta)', -6.13, 106.81), S('1642-09-05', 'Mauritius', -20.16, 57.50),
              S('1642-11-24', 'Sights Tasmania', -42.88, 145.30), S('1642-12-13', 'Sights New Zealand', -42.00, 171.30),
              S('1643-01-21', 'Tonga', -21.13, -175.20), S('1643-02-06', 'Fiji', -16.50, 179.50), S('1643-06-15', 'Back in Batavia', -6.13, 106.81)] },

    { id: 'cortes-1519', t: 'Cortés marches on Tenochtitlan', cat: 'war', people: ['Hernán Cortés', 'Moctezuma II', 'La Malinche'],
      d: 'Hernán Cortés landed on the Mexican coast, allied with the Tlaxcalans, entered the Aztec capital Tenochtitlan, was driven out, and returned to besiege and take it in 1521.',
      src: [W('Spanish conquest of the Aztec Empire')],
      stops: [S('1519-02-18', 'Sails from Cuba', 21.80, -84.00), S('1519-04-22', 'Lands at Veracruz', 19.20, -96.13),
              S('1519-09-23', 'Alliance with Tlaxcala', 19.32, -98.24), S('1519-10-18', 'Massacre at Cholula', 19.06, -98.30),
              S('1519-11-08', 'Enters Tenochtitlan', 19.43, -99.13), S('1520-06-30', 'La Noche Triste: driven out of the city', 19.44, -99.17),
              S('1520-07-07', 'Battle of Otumba', 19.70, -98.76), S('1521-08-13', 'Fall of Tenochtitlan', 19.43, -99.13)] },

    { id: 'pizarro-1532', t: 'Pizarro and the fall of the Inca Empire', cat: 'war', people: ['Francisco Pizarro', 'Atahualpa'],
      d: 'Francisco Pizarro’s small Spanish force marched inland from the Peruvian coast, captured the Inca emperor Atahualpa at Cajamarca, and later took Cusco.',
      src: [W('Spanish conquest of the Inca Empire')],
      stops: [S('1532-05-01', 'Tumbes', -3.57, -80.45), S('1532-08-15', 'Founds San Miguel de Piura', -5.19, -80.63),
              S('1532-11-16', 'Captures Atahualpa at Cajamarca', -7.16, -78.51), S('1533-07-26', 'Atahualpa executed at Cajamarca', -7.16, -78.51),
              S('1533-11-15', 'Enters Cusco', -13.53, -71.97)] },

    { id: 'bolivar-1819', t: 'Bolívar’s march to Boyacá', cat: 'war', people: ['Simón Bolívar', 'Francisco de Paula Santander'],
      d: 'Simón Bolívar led his army from the plains of Venezuela over the Andes in the rainy season and defeated the Spanish at Boyacá, freeing New Granada (Colombia). Dates are approximate.',
      src: [W("Bolívar's campaign to liberate New Granada")],
      stops: [S('1819-05-26', 'Leaves Mantecal on the plains', 7.56, -69.15), S('1819-06-22', 'Crosses the Andes by the Páramo de Pisba', 5.73, -72.47),
              S('1819-07-25', 'Battle of Vargas Swamp', 5.80, -73.03), S('1819-08-07', 'Battle of Boyacá', 5.45, -73.41), S('1819-08-10', 'Enters Bogotá', 4.60, -74.07)] },

    { id: 'livingstone-1853', t: 'Livingstone crosses Africa', cat: 'milestone', people: ['David Livingstone'],
      d: 'David Livingstone travelled from the upper Zambezi west to the Atlantic coast and then east to the Indian Ocean, the first recorded crossing of southern Africa by a European. On the way he became the first European to see Victoria Falls. Dates are approximate.',
      src: [W('David Livingstone')],
      stops: [S('1853-11-11', 'Leaves Linyanti', -18.05, 23.93), S('1854-05-31', 'Reaches Luanda on the Atlantic', -8.84, 13.23),
              S('1855-09-11', 'Back at Linyanti', -18.05, 23.93), S('1855-11-16', 'Victoria Falls', -17.92, 25.86),
              S('1856-03-02', 'Tete on the Zambezi', -16.16, 33.59), S('1856-05-20', 'Reaches Quelimane on the Indian Ocean', -17.88, 36.89)] },

    { id: 'mungo-park-1795', t: 'Mungo Park reaches the Niger', cat: 'milestone', people: ['Mungo Park'],
      d: 'The Scottish explorer Mungo Park travelled inland from the Gambia River and reached the Niger at Ségou, confirming that it flows east. Dates are approximate.',
      src: [W('Mungo Park (explorer)')],
      stops: [S('1795-12-02', 'Leaves Pisania on the Gambia River', 13.47, -14.75), S('1796-03-01', 'Held captive by the Moors at Benowm', 15.50, -8.00),
              S('1796-07-20', 'Sees the Niger at Ségou', 13.45, -6.26), S('1796-08-01', 'Turns back at Silla', 13.80, -5.60),
              S('1797-06-10', 'Back at Pisania', 13.47, -14.75)] },

    { id: 'mandela-life', t: 'Nelson Mandela: the long walk to freedom', cat: 'politics', people: ['Nelson Mandela'],
      d: 'From a village in the Eastern Cape to Johannesburg, 27 years in prison, release in 1990, and the presidency of South Africa.',
      src: [W('Nelson Mandela')],
      stops: [S('1918-07-18', 'Born in Mvezo', -31.93, 28.40), S('1941-01-01', 'Moves to Johannesburg', -26.20, 28.05),
              S('1962-08-05', 'Arrested near Howick', -29.48, 30.23), S('1964-06-12', 'Sentenced to life; sent to Robben Island', -33.81, 18.37),
              S('1982-03-31', 'Moved to Pollsmoor Prison', -34.04, 18.48), S('1988-12-07', 'Victor Verster Prison, Paarl', -33.85, 18.94),
              S('1990-02-11', 'Walks free; speaks in Cape Town', -33.93, 18.42), S('1994-05-10', 'Inaugurated president in Pretoria', -25.74, 28.21),
              S('2013-12-05', 'Dies in Johannesburg', -26.13, 28.03)] },

    { id: 'kon-tiki-1947', t: 'The Kon-Tiki raft voyage', cat: 'odd', people: ['Thor Heyerdahl'],
      d: 'Thor Heyerdahl and five crew sailed a balsa-wood raft from Peru across the Pacific to show that ancient South Americans could have reached Polynesia. They wrecked on a reef after 101 days.',
      src: [W('Kon-Tiki expedition')],
      stops: [S('1947-04-28', 'Towed out from Callao, Peru', -12.05, -77.15), S('1947-06-15', 'Drifting west on the Humboldt Current', -9.00, -100.00),
              S('1947-07-30', 'Sights Puka-Puka', -14.81, -138.81), S('1947-08-07', 'Wrecks on the reef at Raroia', -16.03, -142.47)] },

    { id: 'mormon-trek-1846', t: 'The Mormon trek to Salt Lake', cat: 'place', people: ['Brigham Young'],
      d: 'Driven out of Nauvoo, Illinois, members of the Church of Jesus Christ of Latter-day Saints crossed Iowa, wintered on the Missouri, and in 1847 Brigham Young’s pioneer company reached the Salt Lake Valley.',
      src: [W('Mormon pioneers')],
      stops: [S('1846-02-04', 'Leave Nauvoo, Illinois', 40.55, -91.38), S('1846-06-14', 'Council Bluffs', 41.26, -95.86),
              S('1846-09-01', 'Winter Quarters (Omaha)', 41.33, -95.96), S('1847-06-01', 'Fort Laramie', 42.20, -104.56),
              S('1847-07-07', 'Fort Bridger', 41.32, -110.39), S('1847-07-24', 'Enter the Salt Lake Valley', 40.76, -111.89)] },

    { id: 'garibaldi-1860', t: 'Garibaldi’s Expedition of the Thousand', cat: 'war', people: ['Giuseppe Garibaldi'],
      d: 'Giuseppe Garibaldi sailed from near Genoa with about a thousand volunteers, landed in Sicily and fought his way to Naples, a key step in uniting Italy.',
      src: [W('Expedition of the Thousand')],
      stops: [S('1860-05-05', 'Sails from Quarto near Genoa', 44.40, 9.02), S('1860-05-11', 'Lands at Marsala', 37.80, 12.44),
              S('1860-05-15', 'Battle of Calatafimi', 37.91, 12.86), S('1860-05-27', 'Takes Palermo', 38.12, 13.36),
              S('1860-07-20', 'Battle of Milazzo', 38.22, 15.24), S('1860-09-07', 'Enters Naples', 40.85, 14.27)] }
  ]);
})();
