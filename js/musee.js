// The museum pictures that come with the site, in img/musee: engravings, paintings and photographs in the public domain, from the open collection
// of the Metropolitan Museum of Art in New York (CC0). Cut and put in the colours of the site by tools/musee.py.
const MET = 'https://www.metmuseum.org/art/collection/search/', FROGS = 'https://pdimagearchive.org/images/3128e3e9-b018-4a63-a7d7-7a6656a41bb7';
const it = (id, name, by, title, year, n, link = MET + n) => ({ id: 'musee/' + id, name, by, title, year, link });
export const MUSEUM = [
  it('squelette', 'squelette', 'Maître IAM de Zwolle', 'Memento mori', 'fin du XVe siècle', 367226),
  it('chaines', 'chaînes', 'Robert Howlett', 'Les chaînes du Great Eastern', '1857', 283083),
  it('grenouille', 'grenouille', 'Josef Maria Eder et Eduard Valenta', 'Grenouilles aux rayons X', '1896', 660050, FROGS),
  it('grenouille-2', 'autre grenouille', 'Josef Maria Eder et Eduard Valenta', 'Grenouilles aux rayons X', '1896', 660050, FROGS),
  it('danse', 'danse des morts', 'Anonyme allemand', 'La danse des morts', 'XVIe siècle', 334871),
  it('tolede', 'orage', 'Le Greco', 'Vue de Tolède', 'vers 1599', 436575),
  it('madeleine', 'bougies', 'Georges de La Tour', 'La Madeleine pénitente', 'vers 1640', 436839),
  it('parade', 'parade', 'Georges Seurat', 'Parade de cirque', '1888', 437654),
  it('regard', 'regard', 'Anonyme américain', 'Les yeux d’un amour', 'vers 1840', 16606),
];
// what is said under an example, from the pictures it uses
export const creditOf = (medias) => { const m = medias.map((id) => MUSEUM.find((x) => 'ex:' + x.id === id)).find(Boolean); return m ? `${m.by}, ${m.year}` : 'mots et motifs'; };
