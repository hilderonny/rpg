// The pages of the manual in their order. This is the only list of them; it draws the navigation and the button "Weiter".

/** @type {{ name: string, pages: { file: string, title: string }[] }[]} */
export const GROUPS = [
  {
    name: 'Loslegen',
    pages: [
      { file: 'index.html', title: 'Der Editor im Überblick' },
      { file: 'erstes-spiel.html', title: 'Dein erstes Spiel' },
    ],
  },
  {
    name: 'Tutorials',
    pages: [
      { file: 'wegweiser.html', title: 'Einen Wegweiser aufstellen' },
      { file: 'hebel-und-tuer.html', title: 'Ein Hebel öffnet eine Tür' },
      { file: 'haus-betreten.html', title: 'Ein Haus betreten' },
      { file: 'um-hilfe-bitten.html', title: 'Jemand bittet um Hilfe' },
      { file: 'schluessel-und-truhe.html', title: 'Schlüssel und Truhe' },
      { file: 'schwimmen-und-springen.html', title: 'Schwimmen und springen' },
    ],
  },
  {
    name: 'Nachschlagen',
    pages: [
      { file: 'tilesets.html', title: 'Tilesets malen' },
      { file: 'welten.html', title: 'Welten' },
      { file: 'objekte.html', title: 'Objekte' },
      { file: 'figuren.html', title: 'Figuren' },
      { file: 'logik.html', title: 'Alle Logikblöcke' },
      { file: 'gegenstaende.html', title: 'Gegenstände' },
      { file: 'klaenge.html', title: 'Klänge' },
      { file: 'design.html', title: 'Design' },
      { file: 'testen-und-sichern.html', title: 'Testen, spielen, sichern' },
    ],
  },
  {
    name: 'Beispiele',
    pages: [
      { file: 'beispiele.html', title: 'Fertige Logik zum Nachbauen' },
    ],
  },
];

if (globalThis.document) {
  const pages = GROUPS.flatMap((group) => group.pages);
  const name = location.pathname.split('/').at(-1) || 'index.html';
  const at = pages.findIndex(({ file }) => file === name);

  const make = (tag, text, fields = {}) => Object.assign(document.createElement(tag), { textContent: text, ...fields });
  const linkTo = ({ file, title }) => {
    const link = make('a', title, { href: file });
    if (file === name) link.setAttribute('aria-current', 'page');
    return link;
  };
  document.querySelector('nav').append(
    make('h2', 'Handbuch'),
    ...GROUPS.flatMap((group) => [make('h3', group.name), ...group.pages.map(linkTo)]),
  );

  const next = pages[at + 1];
  if (at >= 0 && next) {
    const line = make('div', '', { className: 'next' });
    line.append(make('a', `Weiter: ${next.title}`, { href: next.file, className: 'button' }));
    document.querySelector('main').append(line);
  }
}
