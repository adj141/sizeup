/* Building definitions for the bundled sample photos. Coordinates are in image pixels of the bundled JPEG. */
const BUILDINGS=(()=>{
// House: AI-generated photoreal mock from AJ's design set, cleaned. Native 1285x546.
const house={id:'house',name:'2-story house',W:1285,H:546,stories:2,atticName:'Attic',construction:'wood',floorSystem:'engineered',roofSystem:'truss',
 floors:[{f:'Roof',y0:0,y1:75},{f:'Attic',y0:75,y1:148},{f:'2',y0:148,y1:262},{f:'1',y0:262,y1:456},{f:'B',y0:456,y1:546}],
 bldg:{x0:232,x1:1129},eaves:[{x0:262,x1:1000,y:146,zone:'attic'}],ridge:{x0:350,x1:830,y:76},
 zones:[
  {id:'liv',name:'Living room',floor:'1',x0:280,x1:500,vol:1.2},
  {id:'kit',name:'Kitchen / family room (rear)',floor:'1',x0:480,x1:720,vol:1.4,hidden:true},
  {id:'foy',name:'Foyer & open stair',floor:'1',x0:500,x1:615,vol:1.0},
  {id:'gar',name:'Attached garage',floor:'1',x0:720,x1:1060,vol:1.6},
  {id:'hall2',name:'Floor 2 hallway',floor:'2',x0:520,x1:640,vol:.6,hidden:true},
  {id:'br1',name:'Bedroom 1 (A/B corner)',floor:'2',x0:290,x1:400,vol:.8},
  {id:'br2',name:'Bedroom 2 (front center)',floor:'2',x0:400,x1:610,vol:.9},
  {id:'br3',name:'Primary bedroom (A/D side, front to back)',floor:'2',x0:640,x1:860,vol:1.1},
  {id:'br4',name:'Bedroom 4 (rear, B/C corner)',floor:'2',x0:290,x1:500,vol:.8,hidden:true,rear:true},
  {id:'bsmt',name:'Basement (walk-out to Side C)',floor:'B',x0:280,x1:720,vol:1.5,hidden:true,rear:true},
  {id:'attic',name:'Attic',floor:'Attic',x0:262,x1:1000,vol:1.6,attic:true}],
 openings:[
  {id:'w2a',name:'Floor 2 window (Bedroom 1)',type:'window',side:'A',zone:'br1',x:348,y:191,w:40,h:77},
  {id:'w2b',name:'Floor 2 window (Bedroom 2, left)',type:'window',side:'A',zone:'br2',x:450,y:191,w:40,h:77},
  {id:'w2c',name:'Floor 2 window (Bedroom 2, right)',type:'window',side:'A',zone:'br2',x:562,y:191,w:40,h:77},
  {id:'w2d',name:'Floor 2 double window (Primary)',type:'window',side:'A',zone:'br3',x:729,y:191,w:90,h:77},
  {id:'w1a',cover:280,name:'Floor 1 window (Living, left)',type:'window',side:'A',zone:'liv',x:339,y:336,w:44,h:70},
  {id:'w1b',cover:280,name:'Floor 1 window (Living, right)',type:'window',side:'A',zone:'liv',x:444,y:336,w:44,h:70},
  {id:'fd',cover:280,name:'Front door',type:'door',side:'A',zone:'foy',x:557,y:359,w:50,h:115,front:true},
  {id:'gd',name:'Garage door',type:'garage',side:'A',zone:'gar',x:883,y:393,w:309,h:125},
  // Sides B / C / D: coordinates are in that side's own picture (illustrated views, see CREDITS.md). Not visible from Side A.
  {id:'rd',name:'Rear slider (Side C)',type:'door',side:'C',zone:'kit',hidden:true,x:700,y:327,w:112,h:94},
  {id:'w2r',name:'Rear bedroom windows (Side C)',type:'window',side:'C',zone:'br3',hidden:true,x:430,y:205,w:46,h:74},
  {id:'w2s',extra:true,name:'Side C floor 2 double window (Bedroom 4)',type:'window',side:'C',zone:'br4',hidden:true,x:860,y:205,w:96,h:74},
  {id:'w1k',extra:true,name:'Side C kitchen window',type:'window',side:'C',zone:'kit',hidden:true,x:930,y:312,w:64,h:56},
  {id:'gw',extra:true,name:'Side C garage window',type:'window',side:'C',zone:'gar',hidden:true,x:250,y:315,w:50,h:40},
  {id:'gsd',extra:true,name:'Side C garage service door',type:'door',side:'C',zone:'gar',hidden:true,x:470,y:326,w:44,h:96},
  {id:'bwo',extra:true,name:'Side C basement slider (walk-out)',type:'door',side:'C',zone:'bsmt',hidden:true,level:'B',x:700,y:443,w:112,h:92},
  {id:'bw1',extra:true,name:'Side C basement window',type:'window',side:'C',zone:'bsmt',hidden:true,level:'B',x:955,y:430,w:70,h:44},
  {id:'w2bB',extra:true,name:'Side B floor 2 window (Bedroom 1)',type:'window',side:'B',zone:'br1',hidden:true,x:640,y:203,w:44,h:74},
  {id:'w2b4',extra:true,name:'Side B floor 2 window (Bedroom 4)',type:'window',side:'B',zone:'br4',hidden:true,x:320,y:203,w:44,h:74},
  {id:'w1bB',extra:true,name:'Side B floor 1 window (Living)',type:'window',side:'B',zone:'liv',hidden:true,x:640,y:338,w:48,h:76},
  {id:'w1bk',extra:true,name:'Side B floor 1 window (Kitchen)',type:'window',side:'B',zone:'kit',hidden:true,x:320,y:338,w:48,h:76},
  {id:'bwB',extra:true,name:'Side B basement window',type:'window',side:'B',zone:'bsmt',hidden:true,level:'B',well:true,x:300,y:468,w:60,h:30},
  {id:'w2eD',extra:true,name:'Side D floor 2 window (Primary bedroom)',type:'window',side:'D',zone:'br3',hidden:true,x:470,y:196,w:44,h:70},
  {id:'gsdD',extra:true,name:'Side D garage side door',type:'door',side:'D',zone:'gar',hidden:true,x:641,y:396,w:46,h:110},
  {id:'gwD',extra:true,name:'Side D garage double window',type:'window',side:'D',zone:'gar',hidden:true,x:400,y:367,w:120,h:50},
  // Oct 29 (tap to vent): the small window at the centre of the Side C picture, floor 2, on the upstairs hall (Side C taps: hall2 x 600-680).
  // Last in the list so every older opening keeps its seeded glass-failure draw.
  {id:'w2h',extra:true,name:'Side C floor 2 hall window',type:'window',side:'C',zone:'hall2',hidden:true,x:650,y:195,w:44,h:54}],
 conns:[
  {id:'liv-foy',a:'liv',b:'foy',type:'open'},{id:'liv-kit',a:'liv',b:'kit',type:'open'},{id:'kit-foy',a:'kit',b:'foy',type:'open'},
  {id:'foy-hall2',a:'foy',b:'hall2',type:'stair'},{id:'gar-kit',a:'gar',b:'kit',type:'door',init:'closed',name:'Garage entry door'},
  {id:'hall2-br1',a:'hall2',b:'br1',type:'door',init:'open',name:'Bedroom 1 door'},
  {id:'hall2-br2',a:'hall2',b:'br2',type:'door',init:'closed',name:'Bedroom 2 door'},
  {id:'hall2-br3',a:'hall2',b:'br3',type:'door',init:'open',name:'Primary bedroom door'},
  {id:'br1-attic',a:'br1',b:'attic',type:'ceiling'},{id:'br2-attic',a:'br2',b:'attic',type:'ceiling'},{id:'br3-attic',a:'br3',b:'attic',type:'ceiling'},
  {id:'hall2-attic',a:'hall2',b:'attic',type:'ceiling'},{id:'gar-attic',a:'gar',b:'attic',type:'ceiling'},
  {id:'hall2-br4',a:'hall2',b:'br4',type:'door',init:'closed',name:'Bedroom 4 door'},{id:'br4-attic',a:'br4',b:'attic',type:'ceiling'},
  // basement: interior stair from the kitchen behind a door, and the floor assembly above it
  {id:'kit-bsmt',a:'kit',b:'bsmt',type:'door',init:'closed',name:'Basement stair door',stair:true},
  {id:'bsmt-liv',a:'bsmt',b:'liv',type:'floor'},{id:'bsmt-kit',a:'bsmt',b:'kit',type:'floor'}],
 roofSpots:{br1:{x:360,y:118},br2:{x:500,y:112},br3:{x:740,y:116},hall2:{x:600,y:110},attic:{x:600,y:110},gar:{x:900,y:300}},
 /* Builder truth for Sides B/C/D (hidden from the drill user). Pictures are illustrations drawn for this project, not photos. */
 views:{
  /* taps (Oct 26): where each room sits behind this side's wall, in this picture's coordinates, so tapping a wall picks the room behind it
     (incl. rooms with no window on this side, e.g. Bedroom 4 at the B/C corner). Roof/attic bands always pick the attic. */
  A:{taps:[{z:'br1',x0:232,x1:400,y0:148,y1:262},{z:'br2',x0:400,x1:625,y0:148,y1:262},{z:'br3',x0:625,x1:990,y0:148,y1:262},{z:'liv',x0:232,x1:500,y0:262,y1:456},{z:'foy',x0:500,x1:646,y0:262,y1:456},{z:'gar',x0:646,x1:1129,y0:262,y1:456}],zx:{br1:[290,400],br2:[400,610],hall2:[520,640],br3:[640,860]},stories:2,desc:'Front: 2 stories, porch, attached 2-car garage on the D end.'},
  B:{img:'house-b',taps:[{z:'br4',x0:200,x1:480,y0:146,y1:262},{z:'br1',x0:480,x1:760,y0:146,y1:262},{z:'kit',x0:200,x1:480,y0:262,y1:440},{z:'liv',x0:480,x1:880,y0:262,y1:440},{z:'bsmt',x0:200,x1:760,y0:440,y1:494}],illustrated:true,W:1000,H:546,stories:2,grade:494,
   floors:[{f:'Roof',y0:0,y1:46},{f:'Attic',y0:46,y1:146},{f:'2',y0:146,y1:262},{f:'1',y0:262,y1:440},{f:'B',y0:440,y1:494}],
   bldg:{x0:200,x1:760},eaves:[{x0:200,x1:252,y:146},{x0:708,x1:760,y:146}],eaveVents:[{x:480,w:40,y:104,kind:'gable'}],ridge:{x0:470,x1:490,y:46},roofSpots:{},
   hideZones:['gar'], // the 1-story garage wing is on the D end, entirely behind the house from Side B
  
   zx:{br4:[200,480],br1:[480,760]},zc:{liv:620,foy:620,kit:340,br1:620,br2:560,br3:500,br4:340,hall2:480,bsmt:380,gar:480,attic:480},
   desc:'Side B (left as you face the front): gable end, 2 stories, basement window at the rear corner as the grade drops. Overhead power lines from a pole to the service mast. Electric meter. Front porch at the A end.'},
  C:{img:'house-c',taps:[{z:'br3',x0:285,x1:600,y0:148,y1:262},{z:'hall2',x0:600,x1:680,y0:148,y1:262},{z:'br4',x0:680,x1:1023,y0:148,y1:262},{z:'gar',x0:150,x1:285,y0:200,y1:262},{z:'gar',x0:150,x1:565,y0:262,y1:378},{z:'kit',x0:565,x1:1023,y0:262,y1:378},{z:'bsmt',x0:565,x1:1023,y0:378,y1:494}],illustrated:true,W:1285,H:546,stories:3,grade:494,walkout:true,
   floors:[{f:'Roof',y0:0,y1:76},{f:'Attic',y0:76,y1:148},{f:'2',y0:148,y1:262},{f:'1',y0:262,y1:378},{f:'B',y0:378,y1:494}],
   bldg:{x0:156,x1:1023},eaves:[{x0:285,x1:1023,y:146}],ridge:{x0:455,x1:935,y:76},roofSpots:{br3:{x:450,y:112},hall2:{x:640,y:104},attic:{x:640,y:104},br4:{x:850,y:112},br1:{x:900,y:100},br2:{x:760,y:100}},
   zx:{br3:[285,600],hall2:[600,680],br4:[680,1023]},zc:{liv:880,foy:730,kit:760,gar:360,br1:900,br2:780,br3:450,br4:860,hall2:640,bsmt:790,attic:650},
   desc:'Side C (rear): 3 stories visible. The yard falls away to a walk-out basement with a slider and a window under the deck. Kitchen slider onto the deck at floor 1. Back-yard fence with a gate.'},
  D:{img:'house-d',taps:[{z:'br3',x0:180,x1:760,y0:146,y1:236},{z:'gar',x0:105,x1:885,y0:236,y1:300},{z:'gar',x0:130,x1:860,y0:300,y1:456}],illustrated:true,W:1000,H:546,stories:2,grade:456,
   floors:[{f:'Roof',y0:0,y1:50},{f:'Attic',y0:50,y1:146},{f:'2',y0:146,y1:300},{f:'1',y0:300,y1:456}],
   bldg:{x0:130,x1:860},eaves:[{x0:180,x1:232,y:146},{x0:708,x1:760,y:146}],eaveVents:[{x:470,w:40,y:108,kind:'gable'}],ridge:{x0:460,x1:480,y:44},roofSpots:{},
   zx:{br3:[180,760]},zc:{gar:480,br3:470,liv:300,foy:330,kit:640,br1:300,br2:340,br4:640,hall2:470,bsmt:640,attic:470},
   desc:'Side D (garage side): 1-story garage wing with a wide double window and, at the far end by the AC unit, a side door under a small roof with a light; the primary bedroom gable above. Neighbor\u2019s 2-story house about 20 ft away. Car on the side parking pad.'}},
 features:[
  {side:'B',type:'power',name:'Overhead power lines and service drop',x:270,y:110,w:440,h:150},
  {side:'B',type:'meter',name:'Electric meter',x:465,y:420,w:34,h:44},
  {side:'B',type:'porch',name:'Front porch (Side A end)',x:820,y:350,w:124,h:200},
  {side:'C',type:'fence',name:'Back-yard fence with a gate',x:640,y:522,w:1285,h:48},
  {side:'C',type:'porch',name:'Deck at floor-1 level over the walk-out',x:710,y:362,w:230,h:56},
  {side:'D',type:'exposure',name:'Exposure D: 2-story house about 20 ft away',x:48,y:280,w:96,h:540},
  {side:'D',type:'car',name:'Car on the side parking pad',x:885,y:458,w:230,h:80}],
 facts:{occupancy:'Single-family residential',construction:'Wood frame, brick veneer floor 1, asphalt shingle roof',stories:'2',exposures:'B: open yard / tree line · D: 2-story house ~20 ft',life:'Unknown. Car in driveway, early morning'},
 suggested:{origin:'liv',fuel:'modern',preburn:210}};
// Mixed-use: "Odd Fellows Hall, West End" by Cbaile19, CC0, Wikimedia Commons. Bundled at 1440x1077.
const S=1.5;const r=v=>Math.round(v*S);
const f3=[257,377,465,551,676,799],f2=[257,377,466,554,675,801];
const mixed={id:'mixed',name:'3-story mixed-use',W:1440,H:1077,stories:3,atticName:'Cockloft',construction:'ordinary',floorSystem:'dimensional',
 floors:[{f:'Roof',y0:0,y1:r(40)},{f:'Attic',y0:r(40),y1:r(100)},{f:'3',y0:r(100),y1:r(262)},{f:'2',y0:r(262),y1:r(485)},{f:'1',y0:r(485),y1:r(662)},{f:'B',y0:r(662),y1:1077}],
 bldg:{x0:r(180),x1:r(890)},eaves:[{x0:r(185),x1:r(885),y:r(58),zone:'attic'}],ridge:{x0:r(170),x1:r(900),y:r(36)},
 zones:[
  {id:'stL',name:'Store (left)',floor:'1',x0:r(180),x1:r(430),vol:1.8},
  {id:'stair',name:'Enclosed stair (all floors)',floor:'1',x0:r(430),x1:r(505),vol:.7},
  {id:'stR',name:'Store (right)',floor:'1',x0:r(505),x1:r(890),vol:2.0},
  {id:'a2L',name:'Apartment 2A (left)',floor:'2',x0:r(180),x1:r(510),vol:1.3},
  {id:'h2',name:'Floor 2 stair landing',floor:'2',x0:r(505),x1:r(530),vol:.4,hidden:true},
  {id:'a2R',name:'Apartment 2B (right)',floor:'2',x0:r(510),x1:r(890),vol:1.3},
  {id:'a3L',name:'Apartment 3A (left)',floor:'3',x0:r(180),x1:r(510),vol:1.3},
  {id:'h3',name:'Floor 3 stair landing',floor:'3',x0:r(505),x1:r(530),vol:.4,hidden:true},
  {id:'a3R',name:'Apartment 3B (right)',floor:'3',x0:r(510),x1:r(890),vol:1.3},
  {id:'attic',name:'Cockloft',floor:'Attic',x0:r(185),x1:r(885),vol:1.4,attic:true}],
 openings:[
  ...f3.map((x,i)=>({id:'w3'+i,name:`Floor 3 window ${i+1}`,type:'window',side:'A',zone:i<3?'a3L':'a3R',x:r(x),y:r(174),w:r(42),h:r(118)})),
  ...f2.map((x,i)=>({id:'w2'+i,name:`Floor 2 window ${i+1}`,type:'window',side:'A',zone:i<3?'a2L':'a2R',x:r(x),y:r(389),w:r(42),h:r(138)})),
  {id:'s1',name:'Store window 1',type:'window',side:'A',zone:'stL',x:r(265),y:r(590),w:r(56),h:r(100)},
  {id:'s2',name:'Store window 2',type:'window',side:'A',zone:'stL',x:r(361),y:r(590),w:r(57),h:r(100)},
  {id:'fd',name:'Stair door (center)',type:'door',side:'A',zone:'stair',x:r(468),y:r(598),w:r(62),h:r(120),front:true},
  {id:'s3',name:'Store window 3',type:'window',side:'A',zone:'stR',x:r(561),y:r(590),w:r(57),h:r(100)},
  {id:'s4',name:'Store window 4',type:'window',side:'A',zone:'stR',x:r(676),y:r(590),w:r(60),h:r(100)},
  {id:'sd',name:'Store door (right)',type:'door',side:'A',zone:'stR',x:r(805),y:r(593),w:r(68),h:r(106)},
  {id:'rdL',name:'Store rear door (Side C)',type:'door',side:'C',zone:'stL',hidden:true},
  {id:'sc',name:'Roof scuttle over stair',type:'roof',side:'Roof',zone:'h3',hidden:true}],
 conns:[
  {id:'stair-h2',a:'stair',b:'h2',type:'stair'},{id:'h2-h3',a:'h2',b:'h3',type:'stair'},
  {id:'stL-stair',a:'stL',b:'stair',type:'door',init:'closed',name:'Store L door to stair'},
  {id:'stR-stair',a:'stR',b:'stair',type:'door',init:'closed',name:'Store R door to stair'},
  {id:'h2-a2L',a:'h2',b:'a2L',type:'door',init:'closed',name:'Apt 2A door'},{id:'h2-a2R',a:'h2',b:'a2R',type:'door',init:'closed',name:'Apt 2B door'},
  {id:'h3-a3L',a:'h3',b:'a3L',type:'door',init:'closed',name:'Apt 3A door'},{id:'h3-a3R',a:'h3',b:'a3R',type:'door',init:'open',name:'Apt 3B door'},
  {id:'stL-a2L',a:'stL',b:'a2L',type:'ceiling'},{id:'stR-a2R',a:'stR',b:'a2R',type:'ceiling'},
  {id:'a2L-a3L',a:'a2L',b:'a3L',type:'ceiling'},{id:'a2R-a3R',a:'a2R',b:'a3R',type:'ceiling'},
  {id:'a3L-attic',a:'a3L',b:'attic',type:'ceiling'},{id:'a3R-attic',a:'a3R',b:'attic',type:'ceiling'},{id:'h3-attic',a:'h3',b:'attic',type:'ceiling'},
  {id:'stL-stR',a:'stL',b:'stR',type:'wall'}],
 roofSpots:{a3L:{x:r(330),y:r(40)},a3R:{x:r(700),y:r(40)},h3:{x:r(520),y:r(40)},attic:{x:r(520),y:r(40)}},
 // no pictures of B/C/D for this sample: the builder's text descriptions stand in
 views:{A:{stories:3},B:{stories:3,desc:'Side B: 2-story brick building about 10 ft away (exposure). No openings on this wall.'},
  C:{stories:3,desc:'Side C (rear): narrow service yard. Store rear door at grade; fire escape not present. Rear windows on floors 2 and 3 (not modelled).'},
  D:{stories:3,desc:'Side D: alley with a utility pole and overhead lines along the building.'}},
 features:[{side:'B',type:'exposure',name:'Exposure B: 2-story brick, about 10 ft away'},{side:'D',type:'power',name:'Utility pole and overhead lines in the alley'}],
 facts:{occupancy:'Mixed-use: commercial floor 1, residential 2–3',construction:'Ordinary (brick bearing walls, wood joists)',stories:'3',exposures:'B: 2-story brick, ~10 ft · D: alley, utility pole & overhead lines',life:'Apartments above; store closed. Occupants likely'},
 suggested:{origin:'a2L',fuel:'modern',preburn:720,openings:{w21:'failed'},doors:{'h2-a2L':'open'}}};
return {house,mixed};})();
if(typeof module!=='undefined')module.exports=BUILDINGS;
