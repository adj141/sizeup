/* What's New (Oct 21). One entry per release, newest first. To publish a release, add an entry at the top:
   v = release id (also the version label), date = shown to the user, items = 1-3 short plain-language bullets for firefighters. */
const CHANGELOG=[
 {v:'2027.01.05.1',date:'Jan 1, 2027',title:'Clearer debrief details',items:[
  'Opening a unit or any other item in the debrief no longer shows its text over the debrief list, and the detail text has proper margins.']},
 {v:'2027.01.05',date:'Jan 1, 2027',title:'Instructor crew drills in the guided path',items:[
  'Instructor, chosen under Practicing as, runs a crew drill with the same steps and the instructor controls under the clock on every step.',
  'In a crew drill the main buttons read Next: Size-Up, Next: Report and Next: Assign. Answers start hidden until the instructor reveals them, and Reassess shows the same updates as in Officer mode.',
  'The Inject event menu is easier to read on iPhone, and buttons and text were checked again for size and contrast on every screen.']},
 {v:'2027.01.04',date:'Jan 1, 2027',title:'Reassess, and one place to end the drill',items:[
  'After assigning, the Reassess step shows what changed and what you have done so far, and its update notice shows only the latest change. Assign Units goes back to Assign.',
  'Follow-up reports, command, the checklist and the timeline are in sheets on the Reassess step.',
  'End opens one sheet: Finish & Debrief, Keep Playing, Reset to Arrival or New Building.']},
 {v:'2027.01.03',date:'Jan 1, 2027',title:'Assign step and one order path',items:[
  'Assign is now step 4 with quick chips Stretch a hoseline, Water supply, and Primary search above the unit list.',
  'Hoseline targets are listed by floor, in building order, and you choose where each line goes. An order takes 2 taps from a quick chip or 3 taps from a unit row.',
  'Quick Order and the Units tab are removed now that Assign holds the chips and unit rows.']},
 {v:'2027.01.02',date:'Jan 1, 2027',title:'Guided drill: Arrive, Size-up, Report',items:[
  'The drill now walks you through steps shown at the top: Arrive, Size-up, Report, Assign, Reassess.',
  'Each step has one main button. On Report, Transmit sends your initial report and moves on.',
  'The i button on the picture is now Facts, and clock speed is under the T+ time.']},
 {v:'2027.01.01',date:'Jan 1, 2027',title:'A simpler start',items:[
  'The start screen lets you pick a building and who you are practicing as: Officer, or Instructor for a crew drill.',
  'What\'s New no longer opens by itself. After an update, a small row on the start screen opens it.',
  'Conditions is now Scene setup. It shows the defaults, so you can start the drill right away, and Command Practice has its own row.']},
 {v:'2026.12.31.2',date:'Dec 31, 2026',title:'Garage doors: no glow on a closed door, clearer burned-through opening',items:[
  'A closed garage door no longer has a fire glow on it. Smoke can still leak around its edges.',
  'A garage door that has burned through now has a sharp, charred edge and only a few small, uneven pieces of the door left.']},
 {v:'2026.12.31',date:'Dec 31, 2026',title:'Garage fires: burned-through door, late updates and spread into the house',items:[
  'A garage door that has burned through now looks like an open doorway: a dark opening with a few broken panel pieces left, with the flames and glow inside it. A closed garage door looks the same as before.',
  'Late in a fire, the updates now say when flames stop showing from a room and when a fire is dying down, instead of "no major change" while things change. The FLASHOVER badge clears once the visible flames in the flashed room die down, and shows again only if that room is back at flashover conditions.',
  'The closed door between the garage and the house can now burn through after 20:00 of a hot garage (teaching value, editable), and fire can then spread into the house.']},
 {v:'2026.12.29',date:'Dec 29, 2026',title:'Easier to read and tap',items:[
  'Buttons, tabs and menus now have larger tap areas, and the side and bottom tab labels are easier to read.',
  'Gray text and colored buttons have stronger contrast on every screen, and the training prototype label is the same clear gray throughout.']},
 {v:'2026.12.25',date:'Dec 25, 2026',title:'More natural smoke, and house fires that take hold',items:[
  'Smoke is redrawn. It rises as one rolling column that widens as it climbs. Flames no longer end in straight lines at eaves and porch windows, and the glowing line across the middle of burning windows and garage doors is gone. Garage fires show separate tongues of flame instead of a solid yellow mass.',
  'With Window Glass on Fails from heat, windows near a growing modern-contents fire can now break on their own, so the fire gets air and grows. Before, a closed house fire always starved.',
  'Set Window Glass to Holds for a closed-up house where the fire starves, as it did in FSRI testing.']},
 {v:'2026.12.24',date:'Dec 24, 2026',title:'Split-level houses and garage fires',items:[
  'A closed garage fire no longer smothers itself. Garage windows break and the overhead door burns through, so the fire gets out.',
  'On your own photo, tap Split level in Check openings to set an eave line and levels for each side. Each side gets its own rooms, garage, roof and walled-off attic, so a ranch wing is no longer treated as two stories. After 15 minutes of heavy burning, a lower attic fire breaks into the upstairs room beside it.',
  'Set the number of levels right in Check openings. Tall openings at ground level are now marked as doors.']},
 {v:'2026.12.20.2',date:'Dec 20, 2026',title:'Garage attack and shorter lists',items:[
  'After the garage door is forced, a hoseline can go in through it, or put exterior water through it once it is open.',
  'Picking where a hoseline goes now shows only the burning area first. Other rooms, the attic and exterior water fold behind a tap.',
  'The company panel no longer runs off the right edge of a phone.']},
 {v:'2026.12.20',date:'Dec 20, 2026',title:'Glow, garages and size-up fixes',items:[
  'A fire behind closed windows now shows as a flickering orange glow well before flashover, and it still shows once soot darkens the glass.',
  'On your own photo, tap a window or door in Check openings and tick In the garage. The app makes an Attached garage you can pick as the fire room.',
  'In a solo drill the fire floor stays hidden until you lock in your size-up, and the debrief total now matches the Fix, Watch and Good lists.']},
 {v:'2026.12.01.2',date:'Dec 1, 2026',title:'Tap where the fire starts',items:[
  'After you press Looks right, you can tap the photo to pick the room where the fire starts, including when you are zoomed in.']},
 {v:'2026.12.01',date:'Dec 1, 2026',title:'Taps and zoom on iPhone',items:[
  'Tapping a window, the + / − / Fit buttons, or Add now works the first time, even after you pinch to zoom.',
  'Pinch-zoom and one-finger drag stay under your fingers and no longer jump or get stuck when you lift a finger.',
  'The zoom readout no longer covers the grade handle, and the A–D side tabs stay tappable while you check openings.']},
 {v:'2026.11.30',date:'Nov 30, 2026',title:'Eave, grade and zoom',items:[
  'You can drag the eave and grade lines by the handle on the right, or anywhere along the dashed line.',
  'Pinch with two fingers to zoom the photo, slide with two fingers to pan, or use the + / − and Fit buttons. When you are zoomed in, drag with one finger to move the photo.',
  'Window and door boxes now sit on the glass, and Looks right is the same width as the Add row.']},
 {v:'2026.11.29',date:'Nov 29, 2026',title:'Easier to mark openings',items:[
  'To add a missed window or door, press Add, then draw a box around the glass or tap it. Pinch the photo to zoom and slide with two fingers to pan. A second tap no longer deletes a mark — press Delete, or use Undo and Redo.',
  'Check openings now opens zoomed in on the house, with larger handles, so a missed opening is easier to mark and adjust. Drag a corner or the box itself to fix the outline.']},
 {v:'2026.11.26',date:'Nov 26, 2026',title:'Finding the windows',items:[
  'After you upload a photo of a house, the tool finds windows and doors and draws light outlines for you to check. You can remove, add or resize them, then press Looks right.',
  'Smoke and fire now show only inside the openings you confirmed, with soft edges, so a missed mark no longer paints a black box on the siding or trees.',
  'The photo stays on your phone. If the finder cannot load, you can still place the eave and grade and mark openings by hand.']},
 {v:'2026.11.12',date:'Nov 12, 2026',title:'A hole in the roof',items:[
  'When you order a vertical vent, you see the hole being cut where you tapped, then smoke and flame coming out of it. From the back of the house the column rises behind the ridge.',
  'A hole over the fire, with a door open and no water, flashes the room and shows flame at the hole in about 15–30 seconds (UL FSRI). A hole away from the fire takes more than 3 minutes. Pick a 4×4 or 4×8 ft hole; neither slows the fire without water.',
  'Cut time is 4:00 from the aerial or 5:00 off ground ladders (teaching values: FSRI did not time roof cuts). The small hall window on Side C was taken out, so a kitchen fire again shows only kitchen-window seepage on Side C at 2:05.']},
 {v:'2026.10.29.3',date:'Oct 29, 2026',title:'Tap to vent',items:[
  'Vent by tapping the picture: press Vent on the photo, or pick Horizontal or Vertical vent for a company, then tap the window, door or roof you want. A small sheet shows what it is, how to vent it and who will do it. Then press Vent.',
  'Openings you can tap have a light outline, and each side tab shows how many it has. A List button lists every opening, for sides with no picture.',
  'The small hall window on floor 2 of Side C is now a real window in the drill.']},
 {v:'2026.10.29.2',date:'Oct 29, 2026',title:'Bigger building view',items:[
  'On the Drill screen the building photo is bigger and fills the width, with no black bars. The whole building stays in view on every side.',
  'Updates now show in a strip under the photo instead of over it. Tap More to see recent updates.',
  'The side tabs and the Side and Floor labels moved to a row above the photo.']},
  {v:'2026.10.29',date:'Oct 29, 2026',title:'Reset starts fresh',items:[
   'After you end a drill, Reset to Arrival and Start Drill now clear everything: the clock, the fire, your units, your locked-in size-up and its answers, the checklist and the radio report.']},
 {v:'2026.10.26.2',date:'Oct 26, 2026',title:'Eaves follow the attic',items:[
   'A room fire no longer puts smoke out of the eaves on its own. Early on, its smoke shows at the gaps around its windows and doors, as in the UL FSRI bedroom fire experiments.',
   'Eave smoke now means smoke has reached the attic: from an attic fire, or once a room fire has filled the attic above it (in the sample house about 6 to 9 minutes after ignition).']},
 {v:'2026.10.26',date:'Oct 26, 2026',title:'Tap the right room',items:[
   'Tapping a wall on Side B, C or D now picks the room that is really behind it, including rooms with no window on that side (for example Bedroom 4 at the B/C corner), the basement and the garage.']},
 {v:'2026.10.23',date:'Oct 23, 2026',title:'Smoky windows',items:[
   'A window in a smoke-filled room now still looks like a closed window: the glass darkens, but the frame and panes stay visible. Before, it turned solid black and looked like it had already failed.',
   'Glass still falls out only when the room gets close to flashover, on every floor and every side of the house.']},
 {v:'2026.10.22.2',date:'Oct 22, 2026',title:'Windows and flashover',items:[
   'Windows now fall out only when the room is close to flashover, as in the UL FSRI house fire experiments. A closed-up house stays starved for air and the fire dies down until someone opens it up.',
   'Give a starved fire air (a vent, an opened door) and it flashes over about 1½ to 4½ minutes later unless water gets there first. The debrief names the opening.',
   'Smoke seeping around closed windows and doors is now scored as gray and no thicker than Moderate, matching the picture.']},
 {v:'2026.10.22',date:'Oct 22, 2026',title:'Smoke you can read',items:[
   'Smoke seeping around a closed window or door now looks light, the way it did in the UL FSRI house fire experiments. Heavy, pushing smoke means a real opening: a failed window or an open door.',
   'No more smoke cloud floating in the sky away from the house. Smoke from a window around the corner now rises at the corner of the roof.']},
 {v:'2026.10.21',date:'Oct 21, 2026',title:'New look',items:[
   'Cleaner, phone-style screens: fewer words, one main button per screen, tabs during the drill.',
   'Tap a unit to assign it from a pop-up list. Command transfer, scene facts and quick orders open the same way.',
   'Version number and this What’s New list, under About.']},
 {v:'2026.10.19',date:'Oct 19, 2026',title:'Attic fires',items:[
   'Attic fires start where you tap and spread from there, breathing through the soffit and ridge vents.',
   'Flames at the eaves only after the roof burns through. The fire keeps burning the structure and warns of truss roof collapse.',
   'Attic smoke shows as light wisps from the vents, heaviest over the fire. Sharper picture on phones.']},
 {v:'2026.10.14',date:'Oct 14, 2026',title:'Basement timing',items:[
   'Basement windows fail only near basement flashover, so a closed basement fire stays starved for air.',
   'The first-floor collapse clock runs only while the basement fire is severe.']},
 {v:'2026.10.13',date:'Oct 13, 2026',title:'Command and companies',items:[
   'The first-arriving officer is the IC and assigns every company. The chief stays staged until command is transferred by radio.',
   'Force the garage door, give the medic firefighting tasks, and pick tasks from shorter lists. Garage Sides C and D redrawn.',
   'Fires burn into the structure instead of burning out. Ceiling burn-through, basement floor collapse, and smoke fixes for garage and basement fires.']},
 {v:'2026.10.11',date:'Oct 11, 2026',title:'360 and command practice',items:[
   'Walk all four sides (360) and send a follow-up report. Walk-out basements.',
   'Optional command practice: guided radio report, command position, benchmarks, PAR and command transfer.',
   'Basement smoke comes out where it really leaks, not straight up through the roof.']},
 {v:'2026.10.09',date:'Oct 9, 2026',title:'First release',items:[
   'Photograph a building, set the fire, and run a size-up drill.',
   'Companies and dispatch, task times, time of day and weather, with wind-driven fire.',
   'Fire goes out when water reaches it. Smoke at the eaves only from the right floors.']}
];
