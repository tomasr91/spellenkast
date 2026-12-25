// Uiterlijk per feestdag: iets op het logo (hoed), een hangertje per spel in de slinger, kleuren en een wens.
// Wanneer welke feestdag is, staat in window.seizoen bovenin index.html.
const ophang = '<circle class="gloed" cy="13" r="12"/><path class="draad" d="M0 0V5"/>';
const ster = 'M0 4.6 2.5 9.9 8.3 10.6 4 14.6 5.1 20.4 0 17.5-5.1 20.4-4 14.6-8.3 10.6-2.5 9.9Z';

export const FEEST = {
  kerst: {
    naam: 'Kerst', wens: 'Fijne kerst', kleuren: ['var(--rood)', 'var(--goud)', 'var(--groen)', 'var(--paars)'],
    hanger: '<circle class="gloed" cy="11" r="13"/><rect class="fit" x="-2.6" y="-1.5" width="5.2" height="5.5" rx="1.4"/>'
      + '<path class="peer" d="M-2.6 4C-5 6.5-5.6 9-5.2 11.4-4.6 14.6-2 17 0 19 2 17 4.6 14.6 5.2 11.4 5.6 9 5 6.5 2.6 4Z"/>'
      + '<path class="glans" d="M-2.7 8.2C-3.3 9.8-3.2 11.4-2.4 13"/>'
  },
  nieuwjaar: {
    naam: 'Nieuwjaar', wens: 'Gelukkig nieuwjaar', kleuren: ['var(--goud)'],
    hanger: `${ophang}<path class="peer" d="${ster}"/><path class="glans" d="M-1.2 9.6-2 11.6-4.6 12"/>`
  },
  pasen: {
    naam: 'Pasen', wens: 'Vrolijk Pasen', kleuren: ['#ef8fa6', '#f0bd3a', '#6cc3a4', '#a985dc'],
    hanger: `${ophang}<g class="peer"><path d="M0 4.6C4 4.6 6.8 10 6.8 14 6.8 18 4 20.6 0 20.6S-6.8 18-6.8 14C-6.8 10-4 4.6 0 4.6Z"/>`
      + '<path d="M-6.4 12.6-4.2 10.6-2.1 12.6 0 10.6 2.1 12.6 4.2 10.6 6.4 12.6" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>'
      + '<g fill="#fff"><circle cx="-3.4" cy="16" r="1"/><circle cy="17" r="1"/><circle cx="3.4" cy="16" r="1"/></g></g>',
    hoed: { b: 38, h: 30, l: 4, t: -22, r: 0, achter: true, svg: '<svg viewBox="0 0 48 38"><g stroke="#bfa6cf" stroke-width="1.6" stroke-linejoin="round"><path fill="#fffdf8" d="M12 38C3 24 3 5 11 2 19 1 23 20 22 38Z"/><path fill="#fffdf8" d="M26 38C25 24 27 6 35 4 41 3 47 9 46 17 45 21 41 20 39 17 38 24 37 31 36 38Z"/></g><path fill="#f3a5b7" d="M14 36C8 24 8 9 12 6 16 7 19 22 18 36ZM29.5 36C29 24 31 11 35 8.5 37 9 36 13 35.5 17 35 24 34 30 33 36Z"/><path fill="#e2d3ea" d="M35 4C41 3 47 9 46 17 45 21 41 20 39 17 38.5 11 37 7 35 4Z"/></svg>' }
  },
  koningsdag: {
    naam: 'Koningsdag', midden: -4, wens: 'Fijne Koningsdag', kleuren: ['#f47b16', '#c4283a', '#f47b16', '#2c55a5'],
    hanger: '<circle class="gloed" cy="10" r="12"/><g class="peer"><path d="M-8.5 0H8.500L0 18.500Z"/><path d="M-8.5 0H8.500L7.2 2.800H-7.200Z" fill="#fff" opacity=".35"/></g>',
    hoed: { b: 42, h: 31, l: -13, t: -18, r: -22, svg: '<svg viewBox="0 0 54 40"><path fill="#f47b16" d="M6 32 3 11 15 20 27 5 39 20 51 11 48 32Z"/><path fill="#d95f05" d="M39 20 51 11 48 32H36Z"/><path fill="#ffc23d" d="M5 30Q27 35 49 30L48 38Q27 42.5 6 38Z"/><g fill="#ffc23d"><circle cx="3.5" cy="10" r="3.4"/><circle cx="27" cy="4.5" r="4"/><circle cx="50.5" cy="10" r="3.4"/></g><g fill="#2c55a5"><circle cx="15" cy="36" r="2"/><circle cx="39" cy="36" r="2"/></g><circle cx="27" cy="37" r="2.3" fill="#c4283a"/></svg>' }
  },
  halloween: {
    naam: 'Halloween', wens: 'Happy Halloween', kleuren: ['#ee7a1a'],
    hanger: `${ophang}<g class="peer"><path fill="#4d8f4a" d="M-1.4 3.500H1.800L1.4 7.500H-1.400Z"/><ellipse cx="-4" cy="13" rx="4.8" ry="6.2"/><ellipse cx="4" cy="13" rx="4.8" ry="6.2"/><ellipse cy="13" rx="4.8" ry="6.7"/></g>`
      + '<path class="snuit" d="M-5 11.8-3.4 8.8-1.6 11.800ZM1.6 11.8 3.4 8.8 5 11.800ZM-5.4 14.200Q0 16.5 5.4 14.2 4 18.3 0 18.300T-5.4 14.200Z"/>',
    hoed: { b: 46, h: 37, l: -15, t: -21, r: -20, svg: '<svg viewBox="0 0 58 47"><path fill="#6a3fa3" d="M14 36C19 25 21 14 22 4 28 1 35 3 41 10 36 9 33 10 32 12 35 21 39 29 45 36Z"/><path fill="#54308a" d="M32 12C33 10 36 9 41 10 35 3 28 1 26 2 30 6 34 24 37 36H45C39 29 35 21 32 12Z"/><path fill="#ee7a1a" d="M16.5 30Q29 34 41 30L45 37Q29 42 14 37Z"/><path fill="#6a3fa3" d="M3 37Q29 45 55 37 58 39 55 42 29 51 3 42 0 39 3 37Z"/><rect x="25" y="31.5" width="8" height="7" rx="1.2" fill="none" stroke="#ffc23d" stroke-width="2"/></svg>' }
  },
  sinterklaas: {
    naam: 'Sinterklaas', wens: 'Fijne pakjesavond', kleuren: ['#d23a48', '#7a46b8', '#2f9b74', '#3f77c9'],
    hanger: `${ophang}<g class="peer"><rect x="-7" y="8.5" width="14" height="11.5" rx="1.6"/><path fill="#ffd36b" d="M-1.3 8.500H1.300V20H-1.300ZM-7 13H7V15.200H-7Z"/><path d="M0 8.500C-6.5 9-6 3.5-3 4.5-1.5 5-.5 7 0 8.5 .5 7 1.5 5 3 4.5 6 3.5 6.5 9 0 8.500Z" fill="none" stroke="#ffd36b" stroke-width="1.5"/></g>`,
    hoed: { b: 30, h: 38, l: -9, t: -25, r: -20, svg: '<svg viewBox="0 0 40 50"><path fill="#a92636" d="M8 44C2 30 5 16 20 2 35 16 38 30 32 44Z"/><path fill="#d23a48" stroke="#f0b93a" stroke-width="2.4" stroke-linejoin="round" d="M7 42C2 30 6 17 20 4 34 17 38 30 33 42Q20 46 7 42Z"/><path fill="#f0b93a" d="M18 14H22V21H28V25H22V36H18V25H12V21H18ZM6.5 38Q20 43 33.5 38L32.5 46Q20 50 7.5 46Z"/></svg>' }
  },
  oudjaar: {
    naam: 'Oudjaarsdag', wens: '', kleuren: ['#b9722d'],
    hanger: `${ophang}<g class="peer"><path d="M-.5 5C3 4 6.5 6 7.4 9.5 9 13.5 6.5 18.5 2.5 20-1.5 21.5-6 19.5-7.5 16-9 12-6.5 6-.5 5Z"/><g fill="#5f3410"><circle cx="-4" cy="14.5" r="1.1"/><circle cx="1.5" cy="17" r="1.1"/><circle cx="4.8" cy="13.2" r="1.1"/></g><path fill="#fff" d="M-6 9C-4 5.5 3 3.5 6.2 7.6 6.5 10 4.5 9.3 3.5 10.6 2 12.5 .5 10-1 11.2-2.5 12.5-3.5 10.5-6 9Z"/></g>`,
    hoed: { b: 31, h: 33, l: -10, t: -18, r: -18, svg: '<svg viewBox="0 0 42 44"><g stroke="#8a5cc0" stroke-width="3" stroke-linecap="round"><path d="M11 37 7 42M31 37 35 42"/></g><path fill="#eaa91f" d="M4 14C2 6 10 1 17 5ZM38 14C40 6 32 1 25 5Z"/><circle cx="21" cy="24" r="16" fill="#7a46b8"/><circle cx="21" cy="24" r="12.3" fill="#fffdf8"/><path d="M21 24 20.2 15.500M21 24 16.5 14.6" stroke="#2b1245" stroke-width="2.2" stroke-linecap="round"/><circle cx="21" cy="24" r="1.8" fill="#d23a48"/></svg>' }
  }
};
