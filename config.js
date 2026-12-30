// Change these to your own shop details. Everything on the site reads from here.
module.exports = {
  name: 'Rosette',
  tagline: 'Crafted slowly, shared happily.',
  phone: '+91 00000 00000',
  whatsapp: '',               // digits only with country code, e.g. 919812345678. Empty hides the button.
  email: 'hello@example.com',
  address: 'Your street, Your area, Mumbai',
  hours: '9 AM to 9 PM, every day',
  instagram: '',              // full profile URL. Empty hides the link.
  currency: '₹',
  deliveryFee: 99,
  freeDeliveryOver: 1500,
  // Custom cake pricing
  builder: {
    sizes:   { '0.5 kg': 700, '1 kg': 1200, '2 kg': 2200, '3 kg': 3200 },
    flavors: {
      'Vanilla bean': 0,
      'Strawberry blush': 100,
      'Belgian chocolate': 150,
      'Red velvet': 150,
      'Lavender berry': 200,
      'Butterscotch praline': 150,
      'Pistachio rose': 250,
    },
    tiers:   { 1: 0, 2: 600, 3: 1400 },
    finishes:{ 'Whipped cream': 0, 'Lambeth swags': 350, 'Rosette swirls': 250, 'Pearl & gold': 300 },
    drips:   { 'Glossy drip': 100, 'Clean cream': 0 },
    toppings:{ Berries: 200, Macarons: 250, 'Chocolate curls': 150, Flowers: 300, Candles: 120, 'Chocolate sails': 220, Topper: 150 },
    minSizeForTiers: { 1: 0.5, 2: 2, 3: 3 },
    leadDays: 2,
  },
};
