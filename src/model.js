// Mesma unidade de venda em todas as séries: pacote, peça ou caixa, conforme o SKU.
export const items = [
  ["Mussarela 4 kg", "Laticínios", "Lia", "Vale Azul", 112, 3],
  ["Requeijão 1,8 kg", "Laticínios", "Lia", "Vale Azul", 39, 2],
  ["Farinha 25 kg", "Mercearia", "Rui", "Moinho Sul", 85, 4],
  ["Molho 2 kg", "Mercearia", "Rui", "Horta Viva", 18, 3],
  ["Calabresa 2,5 kg", "Frios", "Lia", "Serra Alta", 52, 2],
  ["Presunto 3 kg", "Frios", "Rui", "Serra Alta", 61, 3],
];
// demanda semanal, unidades faltantes na última semana, saldo final, proposta, causa simulada
const series = [
  [
    [310, 320, 302, 336, 328, 352, 360, 388],
    18,
    98,
    380,
    "Venda acima do plano",
  ],
  [[140, 132, 145, 146, 152, 142, 146, 150], 0, 215, 80, "Reposição regular"],
  [[224, 208, 216, 232, 224, 240, 230, 232], 0, 640, 180, "Lote antecipado"],
  [[205, 204, 210, 226, 220, 222, 244, 250], 5, 170, 260, "Atraso na entrega"],
  [
    [152, 165, 154, 168, 165, 184, 181, 190],
    0,
    160,
    120,
    "Alta no fim de semana",
  ],
  [[100, 124, 119, 110, 99, 101, 88, 84], 0, 235, 90, "Queda de pedidos"],
  [[202, 212, 224, 231, 225, 250, 240, 261], 6, 186, 260, "Pico de pedidos"],
  [[95, 99, 101, 106, 104, 108, 116, 120], 0, 87, 120, "Consumo crescente"],
  [[140, 152, 148, 151, 154, 161, 156, 168], 0, 180, 120, "Reposição regular"],
  [[187, 184, 176, 174, 163, 152, 159, 150], 0, 400, 150, "Fim de campanha"],
  [[130, 136, 138, 144, 150, 148, 160, 174], 12, 44, 160, "Entrega parcial"],
  [[72, 80, 78, 74, 77, 75, 80, 84], 0, 92, 60, "Reposição regular"],
];
export const sum = (a, f = (x) => x) => a.reduce((s, x) => s + f(x), 0);
export const mm = (a, i = a.length) => sum(a.slice(i - 4, i)) / 4;
export const base = series.map(([hist, miss, stock, offer, cause], id) => {
  const [sku, cat, buyer, industry, cost, lt] = items[id % 6];
  return {
    id,
    sku,
    cat,
    buyer,
    industry,
    cost,
    lt,
    hist,
    miss,
    stock,
    offer,
    cause,
    hub: id < 6 ? "Recife" : "Fortaleza",
  };
});
export function plan(r, adj = 0) {
  const { hist, stock, lt, cost, offer } = r,
    actual = hist.at(-1),
    raw = mm(hist),
    forecast = Math.round((raw * (100 + adj)) / 100),
    daily = forecast / 7,
    dde = stock / daily,
    excess = Math.max(0, stock - 2 * forecast),
    need = Math.max(0, Math.ceil((forecast * (lt + 7 + 2)) / 7) - stock),
    gap = Math.max(0, Math.ceil((forecast * lt) / 7) - stock),
    error = mm(hist, 7) - actual;
  return {
    ...r,
    actual,
    raw,
    adj,
    forecast,
    daily,
    dde,
    excess,
    need,
    gap,
    error,
    cash: need * cost,
    delta: (need - offer) * cost,
    reason: gap
      ? "Antecipar"
      : excess
        ? "Suspender"
        : need > offer
          ? "Ampliar"
          : need < offer
            ? "Reduzir"
            : "Manter",
  };
}
export function stats(rows) {
  const s = (f) => sum(rows, f),
    total = s((x) => x.actual),
    forecast = s((x) => x.forecast),
    errors = s((x) => Math.abs(x.error));
  return {
    total,
    forecast,
    fill: 100 * (1 - s((x) => x.miss) / total),
    rupture: (100 * s((x) => +(x.miss > 0))) / rows.length,
    dde: (7 * s((x) => x.stock * x.cost)) / s((x) => x.forecast * x.cost),
    over: s((x) => x.excess * x.cost),
    cash: s((x) => x.cash),
    delta: s((x) => x.delta),
    wape: (100 * errors) / total,
    bias: (100 * s((x) => x.error)) / total,
  };
}
export function saw([pizzas, g, lead, buffer, cycle]) {
  const d = (pizzas * g) / 1000,
    min = d * buffer,
    q = d * cycle;
  return { d, min, q, max: min + q, pp: min + d * lead, order: cycle - lead };
}
