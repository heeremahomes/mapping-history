// Guided tours: the map and timeline move to each stop while a short text tells the story.
// "open" (optional) is the id of a pin to open with "More about this".
(function(){
  const W = t => ['Wikipedia: ' + t, 'https://en.wikipedia.org/wiki/' + encodeURIComponent(t.replace(/ /g, '_'))];
  const GRPM = ['Grand Rapids Public Museum: GR175', 'https://www.grpm.org/gr175/'];

  window.TOURS = [
    { id: 'furniture-city', t: 'Grand Rapids becomes Furniture City',
      d: 'From a fur-trading post at the rapids to the furniture capital of America, in nine stops.',
      src: [GRPM, ['City of Grand Rapids: History', 'https://www.grandrapidsmi.gov/explore-and-play/history-of-grand-rapids/']],
      stops: [
        {y: 1826, lat: 42.9635, lon: -85.6705, z: 13, t: 'A trading post at the rapids', open: 'gr-campau',
         text: 'Louis Campau, a fur trader from Detroit, built a cabin, trading post and blacksmith shop on the east bank of the Grand River, where Ottawa trails met at the rapids.'},
        {y: 1838, lat: 42.9625, lon: -85.666, z: 13, t: 'A village with timber all around', open: 'gr-village',
         text: 'Grand Rapids became a village in 1838. Furniture was already being made here, from the hardwood forests that surrounded the town.'},
        {y: 1850, lat: 42.969, lon: -85.669, z: 13, t: 'A city of 2,686 people', open: 'gr-city',
         text: 'Twelve years later it was chartered as a city. The river powered sawmills and the first workshops.'},
        {y: 1858, lat: 42.96, lon: -85.68, z: 12, t: 'The railroad arrives', open: 'mi-gr-railroad-1858',
         text: 'The railroad reached Grand Rapids in 1858, connecting its workshops to customers across the country.'},
        {y: 1876, lat: 39.97, lon: -75.21, z: 10, t: 'Famous overnight, in Philadelphia', open: 'gr-expo',
         text: 'At the 1876 Centennial Exposition in Philadelphia, Grand Rapids furniture won national attention. Buyers started coming to Grand Rapids instead.'},
        {y: 1878, lat: 42.966, lon: -85.671, z: 13, t: 'The Furniture Market begins', open: 'mi-gr-furnitureexpo-1878',
         text: 'The city’s first furniture exhibition drew buyers from across the nation. Twice-yearly furniture markets made Grand Rapids the place to buy.'},
        {y: 1880, lat: 42.9705, lon: -85.6785, z: 14, t: 'Power from the river', open: 'gr-hydro',
         text: 'Water from the West Side canal turned turbines in the factories. Grand Rapids claims America’s first industrial use of hydroelectric power, in 1880–81.'},
        {y: 1883, lat: 42.98, lon: -85.675, z: 13, t: 'The great log jam', open: 'mi-gr-logjam-1883',
         text: 'The logs that fed the mills came down the river. In 1883 heavy rains piled them into a huge jam on the Grand.'},
        {y: 1909, lat: 42.9532, lon: -85.6596, z: 15, t: 'Furniture money builds Heritage Hill', open: 'mi-gr-meyermay-1909',
         text: 'The furniture boom paid for grand houses on the hill east of downtown, including Frank Lloyd Wright’s Meyer May House.'}
      ] },

    { id: 'ww2', t: 'World War II in 13 stops',
      d: 'From the invasion of Poland to the surrender in Tokyo Bay, with a stop at Michigan’s bomber plant.',
      src: [W('World War II'), W('Willow Run')],
      stops: [
        {y: 1939, lat: 54.41, lon: 18.67, z: 6, t: 'September 1, 1939: Germany invades Poland',
         text: 'German forces attacked Poland; the first shots were fired at Westerplatte near Danzig. Britain and France declared war two days later.'},
        {y: 1940, lat: 51.03, lon: 2.37, z: 6, t: 'May–June 1940: Dunkirk',
         text: 'As Germany overran France, more than 300,000 Allied soldiers were evacuated from the beaches of Dunkirk.'},
        {y: 1940, lat: 51.50, lon: -0.12, z: 6, t: 'Summer–fall 1940: the Battle of Britain',
         text: 'The Royal Air Force fought off the German air force over Britain. The Blitz on London followed.'},
        {y: 1941, lat: 52.08, lon: 23.65, z: 5, t: 'June 22, 1941: Germany invades the Soviet Union',
         text: 'Operation Barbarossa opened the war’s largest front, from the Baltic to the Black Sea.'},
        {y: 1941, lat: 21.36, lon: -157.95, z: 7, t: 'December 7, 1941: Pearl Harbor',
         text: 'Japan attacked the U.S. fleet at Pearl Harbor, Hawaii. The United States entered the war.'},
        {y: 1942, lat: 42.24, lon: -83.53, z: 9, t: '1942–45: Michigan, the Arsenal of Democracy',
         text: 'Ford’s Willow Run plant near Ypsilanti built B-24 Liberator bombers on an assembly line. Detroit’s auto plants turned to tanks, engines and planes.'},
        {y: 1942, lat: 28.20, lon: -177.35, z: 6, t: 'June 1942: Midway',
         text: 'U.S. carriers sank four Japanese carriers near Midway Atoll, turning the tide in the Pacific.'},
        {y: 1942, lat: 30.83, lon: 28.95, z: 6, t: 'Fall 1942: El Alamein',
         text: 'British and Commonwealth forces defeated Rommel’s army in the Egyptian desert.'},
        {y: 1943, lat: 48.71, lon: 44.51, z: 6, t: 'February 1943: Stalingrad',
         text: 'After months of fighting in the city, the German Sixth Army surrendered at Stalingrad.'},
        {y: 1944, lat: 49.37, lon: -0.87, z: 7, t: 'June 6, 1944: D-Day',
         text: 'Allied armies landed on the beaches of Normandy, opening a second front in Western Europe.'},
        {y: 1945, lat: 52.52, lon: 13.40, z: 6, t: 'April–May 1945: Berlin falls',
         text: 'Soviet forces took Berlin. Germany surrendered on May 8, 1945.'},
        {y: 1945, lat: 34.39, lon: 132.45, z: 7, t: 'August 1945: Hiroshima and Nagasaki',
         text: 'The United States dropped atomic bombs on Hiroshima (August 6) and Nagasaki (August 9).'},
        {y: 1945, lat: 35.35, lon: 139.75, z: 8, t: 'September 2, 1945: surrender in Tokyo Bay',
         text: 'Japan signed the surrender aboard the USS Missouri, ending the war.'}
      ] },

    { id: 'shipwrecks', t: 'Great Lakes shipwrecks',
      d: 'Ten wrecks from the Griffon to the Edmund Fitzgerald, and the November storms that sank many of them.',
      src: [W('List of shipwrecks of the Great Lakes'), W('Great Lakes Storm of 1913'), W('SS Edmund Fitzgerald')],
      stops: [
        {y: 1679, lat: 45.40, lon: -86.90, z: 7, t: '1679: the Griffon vanishes', open: 'rt-griffon-1679',
         text: 'La Salle’s Griffon, the first sailing ship on the upper lakes, left Washington Harbor loaded with furs and was never seen again.'},
        {y: 1860, lat: 42.17, lon: -87.60, z: 8, t: '1860: the Lady Elgin',
         text: 'The steamer Lady Elgin sank off Winnetka, Illinois after a collision in a storm. About 300 people died, one of the deadliest wrecks on the open lakes.'},
        {y: 1880, lat: 42.95, lon: -86.60, z: 7, t: '1880: the Alpena',
         text: 'The side-wheeler Alpena disappeared in an October gale on Lake Michigan on her way to Chicago, with everyone aboard.'},
        {y: 1905, lat: 46.78, lon: -92.09, z: 9, t: '1905: the Mataafa Storm at Duluth',
         text: 'The freighter Mataafa broke apart just outside Duluth harbor while crowds watched from shore. The storm wrecked or damaged dozens of ships.'},
        {y: 1912, lat: 44.27, lon: -87.40, z: 8, t: '1912: the Christmas Tree Ship',
         text: 'The schooner Rouse Simmons sank off Two Rivers, Wisconsin carrying Christmas trees to Chicago.'},
        {y: 1913, lat: 44.50, lon: -82.30, z: 6, t: 'November 1913: the "White Hurricane"',
         text: 'The deadliest storm in Great Lakes history sank a dozen or more ships and killed more than 250 sailors, most of them on Lake Huron.'},
        {y: 1915, lat: 41.887, lon: -87.635, z: 13, t: '1915: the Eastland capsizes in Chicago',
         text: 'Loaded with Western Electric employees for a company picnic, the Eastland rolled over while still tied to the dock in the Chicago River. 844 people died.'},
        {y: 1958, lat: 45.45, lon: -86.10, z: 7, t: '1958: the Carl D. Bradley',
         text: 'The limestone carrier Carl D. Bradley broke in two in a storm on northern Lake Michigan. Two of her 35 crew survived.'},
        {y: 1966, lat: 44.25, lon: -82.80, z: 7, t: '1966: the Daniel J. Morrell',
         text: 'The Daniel J. Morrell broke apart in a storm on Lake Huron off Michigan’s Thumb. One crewman survived, after nearly two days on a raft.'},
        {y: 1975, lat: 46.999, lon: -85.108, z: 7, t: 'November 10, 1975: the Edmund Fitzgerald', open: 'rt-edmund-fitzgerald-1975',
         text: 'The Edmund Fitzgerald sank in a November storm on Lake Superior with all 29 crew, about 17 miles from Whitefish Bay.'}
      ] }
  ];
})();
