// Checklists brought over from Nektar (Task Definition Manager, Dec 2026).
// Maintenance inspections: each item rated A–D. Pre-use inspections: each item OK or defect, by kind of equipment.
export const RATINGS = [['A', 'Critical – must repair', 'red'], ['B', 'Working – signs of wear', 'amber'], ['C', 'Inspected – OK', 'green'], ['D', 'Inspected & repaired', 'blue']];

const CAB = ['Seat and seat belts', 'Cab mounts', 'Switches, gauges and controls', 'Windshield wipers & washer reservoir', 'HVAC controls – defrost / heat / A/C fan', 'Lights – head, tail, signal, hazard, brake', 'Cab air filters',
  'Floor pedals and controls', 'ROPS', 'ID tag present', 'Grab irons, steps, handholds', 'Mirrors, windows and glass', 'Fire extinguisher', 'Horn, backup alarm, lights', 'Work tools', 'Frame and body', 'Steering controls', 'Lift arms',
  'First aid kit', 'Spill kit', 'HSE manual', 'Registration / insurance / CVIP / SFC'];
const ENGINE = ['Belts / tensioner', 'Exhaust smoke', 'Unusual noise', 'Turbocharger', 'Intake system', 'Muffler / exhaust system', 'Fuel pumps', 'Fuel lines / clamps', 'Fuel shut-off system', 'Fuel leaks', 'Fuel injectors click / cut-out test',
  'Fuel tank cap vent & sediment drain', 'Engine fuel filters', 'Engine throttle function', 'Engine oil / filter', 'Oil leaks', 'Engine air filters', 'Engine valve adjustment'];
const COOL = ['Radiator core and grill', 'Fan assembly', 'Hoses / clamps / cap', 'Water pump', 'Coolant level', 'Coolant leaks', 'A/C condenser'];
const ELEC = ['Connections', 'Battery hold-down', 'Battery terminals / cables / mountings', 'Battery condition / cold cranking amps', 'Starter', 'Alternator', 'Master disconnect switch', 'Fault codes check / record / erase'];
const BRAKES = ['Tire pressure', 'Wheel balance', 'Alignment', 'Brake lining', 'Brake pads', 'Tire tread', 'Wear pattern', 'Rotor / drum', 'Breakaway system and battery', 'Brake lines', 'Parking brake'];

export const MAINT = {
  vehicle: { name: 'Vehicle maintenance inspection', sections: [['Operator cab', CAB], ['Engine', ENGINE],
    ['Steering', ['Steering column', 'Steering joints', 'DC motor', 'Power cylinder', 'Reservoir', 'Tie rods', 'Steering oil pump', 'Hydraulic oil']],
    ['Suspension', ['Upper control arm', 'Lower control arm', 'Stabilizer bar', 'Coil springs', 'Upper ball joint', 'Lower ball joint', 'Shock absorbers', 'Suspension air bags', 'Stabilizer links', 'Wheel bearings', 'Air bags and springs', 'Air lines and valves', 'Shackles', 'Leaf springs', 'U-bolts']],
    ['Cooling system', COOL], ['Fluids and lubricants', ['Engine oil', 'Steering oil', 'Brake fluid', 'Transmission oil', 'Diesel exhaust fluid (DEF)', 'Axle oil']],
    ['Brakes and tires', BRAKES], ['Electrical and battery', ELEC]] },
  heavy: { name: 'Skid steer / loader maintenance inspection', sections: [['Operator cab', CAB], ['Engine', ENGINE],
    ['Hydraulic', ['Lines / hoses', 'Control / linkage', 'Oil cooler', 'Cylinders / valves', 'Reservoir', 'Cycle times', 'Hydraulic oil', 'Hydraulic oil filters']],
    ['Cooling system', COOL],
    ['Undercarriage', ['Track condition', 'Rollers', 'Idlers', 'Sprockets', 'Track shoes / bolts', 'Pins / bushings', 'Track adjustment', 'Rock guards', 'Sprocket rings and sleeves', 'Tracks and drive lugs']],
    ['Fluids and lubricants', ['Grease points', 'Swing gear', 'Swing gearbox oil', 'Breathers', 'Swing gearbox lower bearing', 'Transaxle oil', 'Brake fluid', 'Transmission oil', 'Diesel exhaust fluid (DEF)', 'Axle oil']],
    ['Electrical and battery', ELEC], ['Brakes and tires', BRAKES],
    ['Attachments & structure', ['Bucket teeth / cutting edge', 'Dipper, boom & bucket pins & bushings', 'Ground-engaging tools', 'Welds / frame', 'Sheet metal', 'Swing lock / brake', 'Mower deck', 'Mower blades', 'Attachment – bucket', 'Attachment – sweeper', 'Attachment – blade', 'Trailer decks, ramps, latches, gates']]] },
  mower: { name: 'Mower / snow blower maintenance inspection', sections: [['Operator controls', ['Seat', 'Switches', 'Gauges', 'Oil alarm', 'Brake handle', 'Steering lever handles']],
    ['Engine', ['Oil level', 'Leaks', 'Unusual noise or vibration', 'Engine smoke', 'Carburetor', 'Air filter', 'Gas filter', 'Belts', 'Throttle']],
    ['Steering', ['Leaks', 'Hydraulic oil level', 'Tire pressure', 'Belts']],
    ['Attachments', ['Cutting blades', 'Snow brush', 'Grease points', 'Sprockets', 'Chain', 'Deck belts', 'Axle oil leaks', 'Axle oil level']],
    ['Electrical and battery', ['Battery holder', 'Battery', 'Battery terminals', 'Electrical system']]] },
  small: { name: 'Trimmer / blower / push mower / snow blower maintenance inspection', sections: [['Equipment body', ['Handle', 'Tires', 'Grease points', 'Gas tank', 'Control handle']],
    ['Engine', ['Carburetor', 'Air filter', 'Gas filter', 'Belts', 'Throttle', 'Leaks', 'Clutch', 'Coil']], ['Trimmer', ['Head', 'Head line', 'Head button']],
    ['Push mower', ['Blades', 'Safety blade bolts', 'Tires / levelers', 'Oil level']], ['Snow blower', ['Left rubber auger', 'Right rubber auger', 'Centre rubber auger']]] }
};
export const maintFor = a => !a ? 'vehicle' : ['Trucks', 'Trailers'].includes(a.cat) ? 'vehicle' : ['Heavy equipment', 'Tractors', 'Attachments'].includes(a.cat) ? 'heavy' : ['Mowers', 'Sweepers'].includes(a.cat) && !/PUSH|WALK BEHIND/i.test(a.desc || '') ? 'mower' : 'small';

export const PREUSE = {
  truck: ['Truck', ['Fuel / oil / antifreeze / brake fluid', 'Exhaust', 'Mirrors & horn', 'Wipers / washers / windshield', 'Lights', 'Tires & wheel nuts', 'Brakes / steering', '5th wheel / ball lock']],
  trailer: ['Trailer', ['Receiver hitch secured (pin)', 'Receiver ball', 'Hitch secure & locked', 'Safety chains criss-crossed', 'Lights', 'Tires & wheel nuts', 'Electrical plug / connectors', 'Deck condition', 'Load secured', 'Loading ramps secured']],
  heavy: ['Excavator, loader, packer & skid steer', ['Belts / hoses / air filter / wires / cables / terminals', 'Fuel / oil / coolant / hydraulic oil / transmission oil', 'Mirrors / horn / lights / strobes', 'Hydraulic cylinders / rods / pin locks',
    'Hydraulic hoses / lines / fittings', 'Tires / wheels / tracks / axles / sprockets / rollers', 'Drive / steering / braking / turret rotate', 'Unit starts / no instrument or system warnings', 'Lift arms / boom / dipper / attachment', 'Accessories / auxiliary controls']],
  mower: ['Mower / Gravely', ['Body', 'Engine oil', 'Hydraulic oil', 'Belts', 'Tires', 'Switches / handles', 'Deck', 'Starter / pull cord', 'Leaks']],
  push: ['Push mower', ['Body', 'Oil', 'Pull cord', 'Tires', 'Switches / handles', 'Collection bag', 'Blade', 'Primer bulb', 'Leaks']],
  trimmer: ['Trimmer / blower', ['Body', 'Switches / handles', 'Primer bulb', 'Trimmer head', 'Nylon line', 'Pull cord', 'Leaks']],
  washer: ['Pressure washer', ['Body', 'Oil', 'Hoses', 'Tires', 'Nozzle', 'Heater', 'Starter', 'Pull cord', 'Leaks']],
  saw: ['Tamper / chainsaw', ['Body', 'Switches / handles', 'Oil', 'Pull cord', 'Chain', 'Leaks']],
  snow: ['Snow thrower', ['Body', 'Oil', 'Pull cord / starter', 'Switches / handles', 'Auger / paddles', 'Chute', 'Leaks']],
  attach: ['Attachment', ['Body', 'Pins / couplers', 'Bolts / fasteners', 'Springs', 'Weld points', 'Brush / cutting edges', 'Corrosion', 'Hoses', 'Hydraulic cylinders']],
  sander: ['Sander', ['Body', 'Chain', 'Grease points', 'Spinner', 'Bearings', 'Tarp', 'Lights']]
};
export function preuseFor(a) {
  if (!a) return 'truck';
  const t = `${a.type || ''} ${a.desc || ''}`.toUpperCase();
  if (a.cat === 'Trucks') return 'truck';
  if (a.cat === 'Trailers') return 'trailer';
  if (/SANDER/.test(t)) return 'sander';
  if (a.cat === 'Attachments') return 'attach';
  if (['Heavy equipment', 'Tractors'].includes(a.cat)) return 'heavy';
  if (/PUSH|WALK BEHIND/.test(t)) return 'push';
  if (['Mowers', 'Sweepers'].includes(a.cat)) return 'mower';
  if (/SNOW THROWER/.test(t)) return 'snow';
  if (/PRES+URE WASHER/.test(t)) return 'washer';
  if (/TAMPER|CHAINSAW/.test(t)) return 'saw';
  return 'trimmer';
}
