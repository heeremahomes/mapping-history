// Hand-curated journeys: ordered, dated stops. Each shows as a sourced pin at its start;
// click it to see the numbered route. While the timeline is in its years, the route line shows on the map.
// Lines between stops are straight: they show the order of places, not the exact path travelled.
// "people" lists Wikipedia article titles, so the journey also appears on those people's own routes.
(function(){
  const W = t => ['Wikipedia: ' + t, 'https://en.wikipedia.org/wiki/' + encodeURIComponent(t.replace(/ /g, '_'))];
  const S = (d, t, lat, lon) => ({d, t, lat, lon});

  window.ROUTES = [
    { id: 'marquette-jolliet-1673', t: 'Marquette and Jolliet explore the Mississippi', cat: 'milestone',
      people: ['Jacques Marquette', 'Louis Jolliet'],
      d: 'Father Jacques Marquette and fur trader Louis Jolliet left St. Ignace in two canoes with five voyageurs, crossed Wisconsin to the Mississippi, followed it south to the Arkansas River, and came back by the Illinois River and the Chicago portage.',
      src: [['Wisconsin Historical Society: Expedition of Marquette and Joliet, 1673', 'https://www.wisconsinhistory.org/Records/Article/CS520'], ['Britannica: Jacques Marquette', 'https://www.britannica.com/biography/Jacques-Marquette']],
      stops: [S('1673-05-17', 'Set out from St. Ignace', 45.866, -84.727), S('1673-05-30', 'Green Bay and the Fox River', 44.53, -88.01),
              S('1673-06-07', 'Mascouten village on the upper Fox', 43.97, -88.94), S('1673-06-10', 'Portage to the Wisconsin River', 43.54, -89.46),
              S('1673-06-17', 'Reach the Mississippi', 43.04, -91.15), S('1673-07-16', 'Turn back near the mouth of the Arkansas River', 33.78, -91.07),
              S('1673-08-25', 'Chicago portage', 41.82, -87.68), S('1673-09-30', 'St. Francis Xavier mission, De Pere', 44.45, -88.06)] },

    { id: 'griffon-1679', t: 'Voyage of the Griffon', cat: 'odd', people: ['René-Robert Cavelier, Sieur de La Salle'],
      d: 'La Salle’s Griffon, the first sailing ship on the upper Great Lakes, sailed from the Niagara River to Green Bay. Sent back east loaded with furs, it vanished and has never been found.',
      src: [['Great Lakes Ships: Griffon (1679)', 'https://greatlakeships.org/2903269/data'], W('Le Griffon')],
      stops: [S('1679-08-07', 'Sails from the Niagara River', 43.07, -78.98), S('1679-08-11', 'Arrives at Detroit', 42.33, -83.05),
              S('1679-08-12', 'Lake St. Clair, named by Father Hennepin', 42.45, -82.70), S('1679-08-27', 'Arrives at Michilimackinac', 45.866, -84.727),
              S('1679-09-04', 'Islands of the Potawatomi, Green Bay', 45.39, -86.92), S('1679-09-18', 'Leaves Washington Harbor and is never seen again', 45.40, -86.90)] },

    { id: 'cadillac-1701', t: 'Cadillac’s voyage to found Detroit', cat: 'place', people: ['Antoine de la Mothe Cadillac'],
      d: 'Antoine de la Mothe Cadillac led a convoy of canoes from Lachine near Montreal by the Ottawa River route to the Detroit River, where he founded Fort Pontchartrain, today’s Detroit.',
      src: [W('Antoine de la Mothe Cadillac'), ['Michigan Manual: Chronology of Michigan History', 'https://www.legislature.mi.gov/documents/2021-2022/michiganmanual/2021-MM-P0003-P0019.pdf']],
      stops: [S('1701-06-05', 'Leaves Lachine', 45.43, -73.67), S('1701-06-20', 'Up the Ottawa River (Mattawa)', 46.31, -78.70),
              S('1701-07-01', 'Georgian Bay', 45.95, -80.90), S('1701-07-24', 'Founds Fort Pontchartrain (Detroit)', 42.329, -83.046)] },

    { id: 'cass-1820', t: 'The Lewis Cass expedition', cat: 'milestone', people: ['Lewis Cass', 'Henry Rowe Schoolcraft'],
      d: 'Michigan Territory’s governor Lewis Cass led a survey of the territory’s western part in four large canoes, to Lake Superior and the upper Mississippi, returning 124 days later.',
      src: [W('Lewis Cass expedition')],
      stops: [S('1820-05-24', 'Leaves Detroit', 42.33, -83.05), S('1820-05-26', 'Fort Gratiot', 43.00, -82.42),
              S('1820-06-06', 'Michilimackinac', 45.85, -84.617), S('1820-06-16', 'Council and treaty at Sault Ste. Marie', 46.495, -84.345),
              S('1820-06-28', 'Copper country at the Ontonagon River', 46.87, -89.31), S('1820-07-21', 'Cass Lake, the farthest point', 47.38, -94.60),
              S('1820-08-20', 'Green Bay', 44.51, -88.01), S('1820-09-01', 'Chicago', 41.88, -87.63), S('1820-09-24', 'Back in Detroit', 42.33, -83.05)] },

    { id: 'lewis-clark', t: 'The Lewis and Clark Expedition', cat: 'milestone', people: ['Meriwether Lewis', 'William Clark', 'Sacagawea'],
      d: 'The Corps of Discovery travelled up the Missouri River, over the Rocky Mountains and down the Columbia to the Pacific, then returned to St. Louis.',
      src: [W('Lewis and Clark Expedition')],
      stops: [S('1804-05-14', 'Leave Camp Dubois', 38.80, -90.10), S('1804-11-01', 'Winter at Fort Mandan', 47.29, -101.27),
              S('1805-06-13', 'Great Falls of the Missouri', 47.50, -111.30), S('1805-08-12', 'Cross the Continental Divide at Lemhi Pass', 44.97, -113.44),
              S('1805-09-20', 'Weippe Prairie, after the Bitterroots', 46.38, -115.94), S('1805-12-07', 'Winter at Fort Clatsop on the Pacific', 46.13, -123.88),
              S('1806-09-23', 'Return to St. Louis', 38.63, -90.20)] },

    { id: 'magellan-1519', t: 'Magellan–Elcano circumnavigation', cat: 'milestone', people: ['Ferdinand Magellan', 'Juan Sebastián Elcano'],
      d: 'The first voyage around the world. Magellan was killed at Mactan in 1521; Juan Sebastián Elcano brought the last ship, Victoria, home to Spain.',
      src: [W('Magellan expedition')],
      stops: [S('1519-09-20', 'Sail from Sanlúcar de Barrameda', 36.78, -6.35), S('1519-12-13', 'Rio de Janeiro', -22.90, -43.20),
              S('1520-03-31', 'Winter at Puerto San Julián', -49.30, -67.70), S('1520-11-01', 'Through the Strait of Magellan', -53.50, -70.90),
              S('1521-03-06', 'Guam', 13.44, 144.79), S('1521-04-27', 'Magellan killed at Mactan', 10.31, 124.00),
              S('1521-11-08', 'Tidore, the Spice Islands', 0.68, 127.40), S('1522-05-19', 'Round the Cape of Good Hope', -34.36, 18.47),
              S('1522-09-06', 'Victoria returns to Sanlúcar', 36.78, -6.35)] },

    { id: 'columbus-1492', t: 'Columbus’s first voyage', cat: 'milestone', people: ['Christopher Columbus'],
      d: 'Columbus sailed west from Spain with three ships, reached the Bahamas, Cuba and Hispaniola, lost the Santa María, and returned to Spain.',
      src: [W('Voyages of Christopher Columbus')],
      stops: [S('1492-08-03', 'Sail from Palos de la Frontera', 37.23, -6.89), S('1492-09-06', 'Leave the Canary Islands', 28.09, -17.11),
              S('1492-10-12', 'Landfall in the Bahamas', 24.05, -74.50), S('1492-10-28', 'Cuba', 21.07, -75.66),
              S('1492-12-25', 'Santa María wrecked; La Navidad on Hispaniola', 19.73, -72.03), S('1493-02-18', 'The Azores', 36.97, -25.10),
              S('1493-03-04', 'Lisbon', 38.72, -9.14), S('1493-03-15', 'Back at Palos', 37.23, -6.89)] },

    { id: 'beagle-1831', t: 'Darwin’s voyage on HMS Beagle', cat: 'milestone', people: ['Charles Darwin', 'Robert FitzRoy'],
      d: 'Charles Darwin sailed around the world on HMS Beagle. What he saw, especially in the Galápagos, shaped his theory of evolution.',
      src: [W('Second voyage of HMS Beagle')],
      stops: [S('1831-12-27', 'Leave Plymouth', 50.37, -4.14), S('1832-01-16', 'Cape Verde', 14.92, -23.51),
              S('1832-02-28', 'Salvador da Bahia', -12.97, -38.50), S('1832-04-04', 'Rio de Janeiro', -22.90, -43.20),
              S('1833-03-01', 'Falkland Islands', -51.70, -57.85), S('1834-07-23', 'Valparaíso', -33.05, -71.62),
              S('1835-09-15', 'Galápagos Islands', -0.90, -89.60), S('1835-11-15', 'Tahiti', -17.55, -149.56),
              S('1835-12-21', 'New Zealand', -35.25, 174.10), S('1836-01-12', 'Sydney', -33.86, 151.20),
              S('1836-04-01', 'Cocos (Keeling) Islands', -12.17, 96.83), S('1836-06-01', 'Cape Town', -33.92, 18.42),
              S('1836-10-02', 'Home at Falmouth', 50.15, -5.07)] },

    { id: 'napoleon-russia-1812', t: 'Napoleon’s invasion of Russia', cat: 'war', people: ['Napoleon', 'Mikhail Kutuzov'],
      d: 'Napoleon’s Grande Armée crossed the Niemen, fought its way to Moscow, and was destroyed on the winter retreat.',
      src: [W('French invasion of Russia')],
      stops: [S('1812-06-24', 'Cross the Niemen at Kovno', 54.90, 23.90), S('1812-06-28', 'Vilnius', 54.69, 25.28),
              S('1812-08-17', 'Battle of Smolensk', 54.78, 32.04), S('1812-09-07', 'Battle of Borodino', 55.52, 35.82),
              S('1812-09-14', 'Enter Moscow', 55.75, 37.62), S('1812-10-24', 'Retreat: Maloyaroslavets', 55.01, 36.46),
              S('1812-11-09', 'Retreat: Smolensk', 54.78, 32.05), S('1812-11-27', 'Crossing of the Berezina', 54.32, 28.35),
              S('1812-12-09', 'Vilnius', 54.69, 25.29), S('1812-12-14', 'Last troops recross the Niemen', 54.90, 23.91)] },

    { id: 'sherman-1864', t: 'Sherman’s March to the Sea', cat: 'war', people: ['William Tecumseh Sherman'],
      d: 'Union General William T. Sherman marched from Atlanta to Savannah, cutting a path of destruction across Georgia.',
      src: [W("Sherman's March to the Sea")],
      stops: [S('1864-11-15', 'Leave Atlanta', 33.75, -84.39), S('1864-11-23', 'Milledgeville, the state capital', 33.08, -83.23),
              S('1864-12-13', 'Capture of Fort McAllister', 31.89, -81.20), S('1864-12-21', 'Savannah taken', 32.08, -81.09)] },

    { id: 'lincoln-train-1865', t: 'Lincoln’s funeral train', cat: 'politics', people: ['Abraham Lincoln'],
      d: 'After his assassination, Abraham Lincoln’s body travelled by train through the North, largely retracing much of his 1861 journey to Washington in reverse, to his burial in Springfield, Illinois.',
      src: [W('Abraham Lincoln funeral train')],
      stops: [S('1865-04-21', 'Leaves Washington', 38.90, -77.03), S('1865-04-21', 'Baltimore', 39.29, -76.61),
              S('1865-04-22', 'Harrisburg', 40.27, -76.88), S('1865-04-23', 'Philadelphia', 39.95, -75.16),
              S('1865-04-25', 'New York City', 40.71, -74.00), S('1865-04-26', 'Albany', 42.65, -73.75),
              S('1865-04-27', 'Buffalo', 42.89, -78.88), S('1865-04-28', 'Cleveland', 41.50, -81.69),
              S('1865-04-29', 'Columbus', 39.96, -83.00), S('1865-04-30', 'Indianapolis', 39.77, -86.16),
              S('1865-05-01', 'Chicago', 41.88, -87.63), S('1865-05-03', 'Arrives in Springfield', 39.80, -89.65)] }
  ];
})();
