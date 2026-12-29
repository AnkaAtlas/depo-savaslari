// Eski defter çağrıları (ctx.menu.open('stok') gibi) tablette ilgili uygulamayı açar.
const ESKI = { yolculuk: 'harita' };
export function createMenu(ctx) {
  return { open: (tab, opts) => ctx.tablet.open(ESKI[tab] || tab, opts), toggle: () => ctx.tablet.toggle(), get tab() { return ctx.tablet.app; } };
}
