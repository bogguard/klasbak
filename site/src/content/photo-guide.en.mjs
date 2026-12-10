// The guide for schools that take their own school photos (English). Advice from practice, and
// in the "With Klasbak" section only what the app does today. **bold** is the only markup.
export default {
  path: '/en/school-photos/',
  meta: {
    title: 'Being your own school photographer: the guide | Klasbak',
    description:
      'Taking school photos with your own team: the gear you need, camera settings, light, the class photo, planning the day, working with children, editing and privacy. With a letter to parents and a checklist.',
  },
  link: 'Guide to taking your own photos',
  hero: {
    eyebrow: 'Guide · School photos',
    title: 'Being your own school photographer',
    lead: 'Good school photos don’t need an expensive photographer, they need good preparation. This guide takes you from the gear to the parents’ slip, with tips from a professional photographer.',
    facts: [
      { value: '± 2 min', label: 'per pupil, class photo included' },
      { value: '2', label: 'people per photo corner' },
      { value: '€150', label: 'to rent the gear for a day' },
    ],
    print: 'Print',
  },
  toc: 'Contents',
  sections: [
    {
      id: 'kort',
      title: 'In short',
      intro:
        'Only five minutes? These are the habits that make the difference between snapshots and school photos.',
      blocks: [
        {
          type: 'rules',
          items: [
            {
              title: 'Fix everything',
              text: 'Camera on manual, fixed white balance, tripod and stool on a tape mark. Then every photo looks like the one before.',
            },
            {
              title: 'Light from a flash',
              text: 'A flash with a large softbox gives the same light from 8:30 to 15:30. A window doesn’t.',
            },
            {
              title: 'Code, then portrait',
              text: 'For each child, photograph the barcode first, then the portraits. Klasbak puts them in the right place.',
            },
            {
              title: 'A helper',
              text: 'Someone who gets the next child ready, shows the code and straightens collars. The photographer stays with the child.',
            },
            {
              title: 'Talk, don’t say “cheese”',
              text: 'Asking a question gives a real smile. Four to eight photos are enough.',
            },
            {
              title: 'Consent',
              text: 'Parents know beforehand what happens and can say no. A child who doesn’t want to is never forced.',
            },
          ],
        },
      ],
    },
    {
      id: 'materiaal',
      title: 'What you need',
      intro:
        'Not a top camera, but a few things that bring calm and consistent photos. Many schools already have a camera; second-hand is fine.',
      blocks: [
        {
          type: 'kit',
          items: [
            {
              name: 'Camera',
              text: 'A mirrorless or DSLR camera from the last ten years. A smaller sensor (APS-C) is plenty.',
              price: '€300–600',
            },
            {
              name: 'Portrait lens',
              text: 'A 50 mm f/1.8, or 85 mm on a full-frame camera. No wide angle: it makes noses big.',
              price: '€100–250',
            },
            {
              name: 'Lens for the class photo',
              text: 'The camera’s standard lens (18–55 mm) will do.',
              price: 'usually at hand',
            },
            {
              name: 'Light',
              text: 'Two flashes or studio strobes on light stands, a large softbox (80–120 cm) and a wireless trigger. One flash and a reflector works too.',
              price: '€300–500',
            },
            {
              name: 'Background',
              text: 'A plain grey or off-white roll or a collapsible backdrop, with a stand.',
              price: '€60–120',
            },
            {
              name: 'Stool',
              text: 'Height-adjustable and **without a backrest**: children sit up straight and you hardly need to adjust.',
              price: '± €40',
            },
            {
              name: 'Tripod',
              text: 'For the camera, at the child’s eye level. Your hands stay free to talk.',
              price: '± €50',
            },
            {
              name: 'Small things',
              text: 'A second memory card, spare batteries, masking tape, a comb, hair clips, a small mirror and a cuddly toy or hand puppet for the toddlers.',
              price: '± €30',
            },
          ],
        },
        {
          type: 'tip',
          title: 'Rent or borrow first',
          text: 'A camera rental shop lends you a camera, lens, flashes and backdrop for a day for about €100 to €150. Or ask around: a parent or colleague often has the gear already. A kit of your own costs about €800–1,500 and lasts for years.',
        },
        {
          type: 'note',
          title: 'And with a phone?',
          text: 'It can be done, but only when there is no other way. Use the 2x or 3x lens, never the regular wide one, put the phone on a tripod and use plenty of soft light. Portrait mode often blurs hair and ears oddly: turn it off.',
        },
      ],
    },
    {
      id: 'instellingen',
      title: 'Setting up the camera',
      intro:
        'Fix everything before you start and don’t touch it afterwards. On automatic, the camera picks something different for every child, and that shows on the class list.',
      blocks: [
        {
          type: 'settings',
          caption: 'A good starting point with flashes',
          items: [
            { label: 'Mode', value: 'M' },
            { label: 'Shutter', value: '1/200' },
            { label: 'Aperture', value: 'f/8' },
            { label: 'ISO', value: '100' },
            { label: 'White balance', value: '5500 K' },
            { label: 'File', value: 'RAW+JPEG' },
            { label: 'Colour space', value: 'sRGB' },
            { label: 'Focus', value: '1 point' },
          ],
        },
        {
          type: 'list',
          items: [
            '**Manual (M).** Shutter speed 1/160 to 1/200 s: most flashes can’t keep up with anything faster.',
            '**f/5.6 to f/8.** f/1.8 sounds nice, but then one eye is sharp and the other isn’t. With children who move, f/8 is safer.',
            '**ISO 100 to 200.** The flash gives enough light; a low ISO gives smooth skin without grain.',
            '**Fixed white balance**, in Kelvin or set on a grey card. Otherwise every child gets a different skin tone.',
            '**RAW and fine JPEG.** The JPEG goes to the parents; the RAW file saves a photo that came out a bit dark.',
            '**sRGB.** Phones and photo labs show Adobe RGB dull.',
            '**One focus point** on the eye closest to the camera, or eye AF if your camera has it.',
            '**Set the camera’s clock right**, on the morning itself. Klasbak orders the photos by that time.',
          ],
        },
        {
          type: 'tip',
          title: 'One test shot at 100%',
          text: 'At the start, photograph a colleague and zoom in to 100% on the camera’s screen or a laptop. Are the eyelashes sharp? Is the skin not too bright? Adjust now, not after three classes.',
        },
      ],
    },
    {
      id: 'licht',
      title: 'Light and set-up',
      intro:
        'The classic set-up is simple: one large, soft light at an angle in front, and something on the other side to soften the shadow.',
      blocks: [
        {
          type: 'diagram',
          caption: 'Seen from above',
          legend: [
            'Background',
            'Child on the stool',
            'Main light: a softbox at 45°',
            'Reflector or a weaker flash',
            'Camera on a tripod, at the child’s eye level',
          ],
          labels: {
            toBackground: '1.5–2 m',
            toCamera: '2–3 m',
          },
        },
        {
          type: 'list',
          items: [
            '**Main light in front, at 45°**, a little above eye level and as close as the stand allows. Closer is softer.',
            '**On the other side** a white reflector or a second flash at half power. The shadow beside the nose turns soft, not black.',
            '**1.5 to 2 metres to the background.** No shadow falls on it and it stays nicely even.',
            '**Tape on the floor** for the stool, the tripod and the lights. If something moves, you put it back in a second.',
            '**A corner of its own**, away from a sunny window and out of the way. A classroom or the gym with a few chairs for those waiting is ideal.',
          ],
        },
        {
          type: 'tip',
          title: 'Glasses',
          text: 'See the light in the lenses? Raise the softbox and move it further to the side, or ask the child to lower their chin just a little. Glasses can stay on: that’s how parents know their child.',
        },
        {
          type: 'note',
          title: 'Prefer window light?',
          text: 'A large window without direct sun gives beautiful light. But it changes during the day: set the white balance again every hour and check a test shot for each class.',
        },
      ],
    },
    {
      id: 'klasfoto',
      title: 'The class photo',
      intro:
        'Twenty children looking well at the same moment: it’s a matter of preparation and speed.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Outside in the shade or on a cloudy day** gives the best light. Inside: a large room, with the light even across the whole group.',
            '**Three rows**: sitting, standing, and at the back on a bench. The tallest at the back, and each head between two heads of the row in front.',
            '**Shoot from slightly higher**, from a step ladder. Then you see the faces at the back too.',
            '**f/8 and the standard lens at about 35 mm.** Everyone is sharp, from the first row to the last.',
            '**Eight to ten photos in quick succession.** Someone always blinks; pick the best later, or paste a pair of eyes from the photo next to it in an editor.',
            '**Count heads** before you start, and don’t forget the teacher.',
          ],
        },
      ],
    },
    {
      id: 'dag',
      title: 'Planning the day',
      intro:
        'A good day depends on a good plan. Count one and a half to two minutes per child: a class of 22 is done in about 45 minutes, class photo included. With two photo corners it goes twice as fast.',
      blocks: [
        {
          type: 'roles',
          items: [
            {
              title: 'The photographer',
              text: 'Stays at the camera and with the child. Talks, jokes and glances at the screen every few shots.',
            },
            {
              title: 'The helper',
              text: 'Calls the next child, shows the barcode to the camera, straightens collars and ticks off the class list.',
            },
            {
              title: 'The teacher',
              text: 'Brings the class in small groups, combed and ready, and keeps the rest busy in class.',
            },
          ],
        },
        {
          type: 'timeline',
          items: [
            {
              time: 'Week before',
              text: 'Letter to parents, consent collected, class lists printed, a trial set-up with teachers.',
            },
            {
              time: '07:45',
              text: 'Set up along the tape, check test shots at 100%, check the camera’s clock.',
            },
            {
              time: '08:30',
              text: 'The first class. Start with an older class: they’re quick and you get into your rhythm.',
            },
            { time: '10:00', text: 'Short break: batteries, swap a memory card, a test shot.' },
            {
              time: '12:00',
              text: 'Lunch. Uploading the morning’s card to Klasbak already gives peace of mind.',
            },
            {
              time: '14:30',
              text: 'Last class, then the catch-up round for those who were absent or are still missing.',
            },
            {
              time: '15:30',
              text: 'Pack up. Check in Klasbak who still has no photo, before the photographer leaves.',
            },
          ],
        },
        {
          type: 'tip',
          title: 'Toddlers after a break',
          text: 'Toddlers are calmest after a break and before lunch. Don’t plan them last: after a long day of waiting, nobody manages a smile.',
        },
      ],
    },
    {
      id: 'klasbak',
      title: 'How it works with Klasbak',
      intro:
        'School photographers have worked like this for years: first a photo of a card with the name, then the portraits. Klasbak does the same with a barcode, and puts every photo with the right child.',
      blocks: [
        {
          type: 'steps',
          items: [
            {
              title: 'Create a photo day',
              text: 'Whoever manages the school photos creates a photo day under Management → School photos. Mark straight away who **may not be photographed**: those children are skipped.',
            },
            {
              title: 'Print the class lists',
              text: 'Per class a list with a barcode per pupil and, at the top, a code for the class photo. The school library’s reader card works too.',
            },
            {
              title: 'Code, then portraits',
              text: 'For each child, photograph their barcode first, **with the code in the middle of the photo**, then the portraits. For the class photo, photograph the class photo code first.',
            },
            {
              title: 'Upload the whole card',
              text: 'Choose “Upload photos” and drop in the whole memory card. Klasbak sorts by the camera’s time and removes location and camera data, without changing the quality. Two cameras? Upload each card separately.',
            },
            {
              title: 'Review',
              text: 'Per class you see who has photos and who hasn’t. A photo with the wrong child, or with nobody? Open it, type a name and press Enter. Delete the shots with closed eyes right away: parents get everything that’s there.',
            },
            {
              title: 'Open up and print slips',
              text: 'Whoever manages the school photos picks until when parents can download (30 days by default, at the latest 31 August) and prints the slips per class. Parents scan the QR code and save the original photos. Afterwards everything is deleted.',
            },
          ],
        },
        {
          type: 'tip',
          title: 'A photographer or a parent helping?',
          text: 'Give them their own account with the access **School photos: upload**. They can upload and sort photos, but don’t see codes and can’t open anything to parents.',
        },
      ],
    },
    {
      id: 'kinderen',
      title: 'Working with children',
      intro:
        'A school photo works when the child looks like themselves. Tricks don’t get you there; a calm, friendly approach does.',
      blocks: [
        {
          type: 'dodont',
          do: {
            title: 'Do',
            items: [
              'Crouch down and say the child’s name.',
              'Ask a question: “What’s in your lunch box today?”',
              'Show the photo on the screen: it reassures shy children.',
              'Let a shy child bring a friend to stand next to the camera.',
              'With toddlers: a cuddly toy or hand puppet on top of the camera.',
            ],
          },
          dont: {
            title: 'Don’t',
            items: [
              '“Say cheese”: it gives a forced smile.',
              'Touch hair or clothes without asking.',
              'Force a child who doesn’t want to.',
              'Single out or name children who may not be photographed: keep it discreet.',
              'Be alone with a child behind a closed door: always two adults or an open door.',
            ],
          },
        },
        {
          type: 'list',
          items: [
            '**Toddlers**: short and playful. Two or three good photos is plenty; after a minute their attention is gone.',
            '**Primary school**: humour works. A joke about the teacher does wonders.',
            '**Secondary school**: ask what they want, show the photo and let them try again if they like. Respect gives a better photo than a joke.',
          ],
        },
      ],
    },
    {
      id: 'nabewerken',
      title: 'Editing',
      intro:
        'With a good set-up there is little to edit. If you do adjust, keep it light and the same for everyone.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Free software**: darktable or RawTherapee. Paid: Lightroom.',
            '**One setting for the whole series** (exposure, white balance), then check the photos one by one.',
            '**At most a crumb or a spot** removed. Children’s faces are never altered.',
            '**Export as JPEG in sRGB**, quality 90 to 95, long side 4,000 to 6,000 pixels.',
            '**Export the barcode photos too** and keep the capture time in the files (the default). Otherwise Klasbak no longer knows which photo belongs to whom.',
          ],
        },
        {
          type: 'note',
          title: 'No time to edit?',
          text: 'Upload the JPEGs straight from the card. With fixed settings and a good flash they are ready for the parents as they are.',
        },
      ],
    },
    {
      id: 'privacy',
      title: 'Consent and privacy',
      intro:
        'Photos of children are personal data. With a few clear agreements, that’s well taken care of.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Ask parents for consent beforehand**, with the letter below. With older pupils (from about 12) ask for their own view too.',
            '**School photos are for the parents.** Using a photo on the website or in the school paper needs separate consent.',
            '**Whoever takes the photos keeps no copy.** Use the school’s camera and cards, and wipe the cards once the photos are in Klasbak. A hired photographer puts that in a data processing agreement.',
            '**Klasbak helps**: location and camera data are removed from the photos, parents only see their own child’s photos (and the class photo), and everything is deleted after the date you pick.',
            '**The class photo shows other children too.** Ask parents in the letter not to share it publicly on social media.',
          ],
        },
      ],
    },
    {
      id: 'brief',
      title: 'Letter to parents and checklist',
      intro: 'Adapt the letter for your school, and take the checklist with you on the day itself.',
      blocks: [
        {
          type: 'letter',
          title: 'Letter to parents',
          copy: 'Copy text',
          copied: 'Copied',
          text: `Dear parents

On [date] we take the school photos: a portrait of every child and a photo of the class. This year we take them ourselves, with [name of the photographer].

A few tips:
• Plain clothes look best. Fine stripes, large logos and prints are better avoided.
• Glasses can stay on.
• Is your child absent that day? There is a catch-up moment on [date].

After the photo day your child gets a slip with a personal code. With it you download the photos, until the date on the slip. After that they are deleted. [Price: the photos are free / cost € …]

The class photo shows other children too. Please don’t share it publicly on social media.

Would you rather your child is not photographed? Let us know before [date] via [email or the slip below]. Your child is then skipped, without anyone noticing.

Kind regards
[name], [school]`,
        },
        {
          type: 'checklist',
          title: 'Checklist for the day',
          groups: [
            {
              title: 'The week before',
              items: [
                'Letter sent and replies entered (“May not be photographed”)',
                'Photo day created in Klasbak',
                'Class lists printed, one folder per class',
                'Schedule per class shared with the teachers',
                'Trial set-up done, tape on the floor',
              ],
            },
            {
              title: 'The morning itself',
              items: [
                'Batteries charged, empty memory cards packed',
                'Camera clock right, camera on M, RAW+JPEG, sRGB',
                'Fixed white balance and a test shot checked at 100%',
                'Comb, mirror, hair clips, cuddly toy ready',
              ],
            },
            {
              title: 'After the day',
              items: [
                'Each card uploaded separately to Klasbak',
                'Reviewed: everyone has a photo, nothing left under “Not assigned yet”',
                'Failed shots deleted',
                'Catch-up moment planned for those still missing',
                'Memory cards wiped',
                'Opened to parents and slips handed out',
              ],
            },
          ],
        },
      ],
    },
  ],
  cta: {
    title: 'School photos in your own hands?',
    text: 'Klasbak puts every photo with the right child and gives parents a code. Questions or a tour? Mail us.',
    button: 'Mail',
    back: 'More about Klasbak',
  },
};
