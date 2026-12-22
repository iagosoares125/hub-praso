import React, { useState, useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  Boxes,
  ShoppingCart,
  BookOpen,
  ChartSpline,
  Download,
  ArrowUpRight,
  CalendarDays,
  RotateCcw,
  ChartPie,
  PackageCheck,
  Clock3,
  TriangleAlert,
  Wallet,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";
import { base, sum, plan, stats, mm, saw } from "./model";
import logo from "../praso.svg";
import "./style.css";
import "./bpmn.css";
const Library = lazy(() => import("./views/tools/Biblioteca"));
const pages = [
  ["inicio", "Visão geral", LayoutDashboard],
  ["demanda", "Previsão de demanda", ChartNoAxesCombined],
  ["estoques", "Serviço e estoque", Boxes],
  ["compras", "Plano de compras", ShoppingCart],
  ["serra", "Gráfico de serra", ChartSpline],
  ["biblioteca", "Biblioteca de processos", BookOpen],
];
const n = (v, d = 1) => v.toLocaleString("pt-BR", { maximumFractionDigits: d }),
  pct = (v) => n(v) + "%",
  br = (v) => "R$ " + n(v, 0),
  kg = (v) => n(v, 3) + " kg";
const ref = (
  <p className="ref">
    Referência • Abbas, A. e Goosheh, S.{" "}
    <a
      href="https://ecampusontario.pressbooks.pub/fundamentalsopsmgmt/"
      target="_blank"
      rel="noreferrer"
    >
      Fundamentals of Operations Management
    </a>
    , seções 3.7–3.8 e 8.5–8.7. Janelas, ajustes e reservas são premissas deste
    estudo.
  </p>
);
function Cards({ data }) {
  return (
    <div className="cards">
      {data.map(([title, value, sub, Icon, url]) => (
        <a className="panel metric" href={url} key={title}>
          <span>
            <Icon size={18} />
            {title}
            {url && <ArrowUpRight size={16} />}
          </span>
          <strong>{value}</strong>
          <small>{sub}</small>
        </a>
      ))}
    </div>
  );
}
function Graph({ rows }) {
  const actual = Array.from({ length: 8 }, (_, i) =>
      sum(rows, (r) => r.hist[i]),
    ),
    pred = Array.from({ length: 4 }, (_, i) =>
      sum(rows, (r) => mm(r.hist, i + 4)),
    ),
    future = sum(rows, (r) => r.forecast);
  const step = Math.ceil(Math.max(...actual, ...pred, future) / 4),
    x = (i) => 48 + i * 70,
    y = (v) => 211 - (v * 180) / (4 * step),
    points = (arr, start) =>
      arr.map((v, i) => [x(i + start), y(v)].join(",")).join(" ");
  return (
    <section className="panel graph">
      <div className="between">
        <h2>Demanda semanal</h2>
        <small>Unidades de venda</small>
      </div>
      <div className="legend">
        <i />
        Pedidos
        <i />
        Média móvel
        <i />
        Plano
      </div>
      <svg
        viewBox="0 0 650 250"
        role="img"
        aria-label="Histórico de pedidos e projeção semanal"
      >
        <defs>
          <linearGradient id="blue" x2="0" y2="1">
            <stop stopColor="#487cea" stopOpacity=".3" />
            <stop offset="1" stopColor="#487cea" stopOpacity=".015" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <path
              d={"M48 " + y(i * step) + "H616"}
              stroke="#dce6fd"
              strokeDasharray="4 4"
            />
            <text x="40" y={y(i * step) + 4} textAnchor="end">
              {n(i * step)}
            </text>
          </g>
        ))}
        <polygon
          fill="url(#blue)"
          points={"48,211 " + points(actual, 0) + " 538,211"}
        />
        <polyline
          fill="none"
          stroke="#2053ce"
          strokeWidth="3.5"
          points={points(actual, 0)}
        />
        <polyline
          fill="none"
          stroke="#7da2f7"
          strokeWidth="3"
          strokeDasharray="6 5"
          points={points([...pred, sum(rows, (r) => r.raw)], 4)}
        />
        <polyline
          fill="none"
          stroke="#dbac00"
          strokeWidth="3"
          strokeDasharray="5 4"
          points={points([actual[7], future], 7)}
        />
        {[...actual, future].map((v, i) => (
          <g key={i}>
            <circle
              cx={x(i)}
              cy={y(v)}
              r={i === 8 ? 7 : 5}
              fill={i === 8 ? "#fad705" : "#2053ce"}
              stroke="white"
              strokeWidth="2"
            >
              <title>{n(v)} un.</title>
            </circle>
            <text x={x(i)} y="235" textAnchor="middle">
              S{44 + i}
            </text>
          </g>
        ))}
        <text x="607" y={y(future) - 14} textAnchor="middle" fontWeight="bold">
          {n(future)}
        </text>
      </svg>
      <details>
        <summary>Ver série semanal</summary>
        <div className="scroll">
          <table>
            <tbody>
              {[
                ["Semana", ...actual.map((_, i) => 44 + i), 52],
                ["Pedidos", ...actual, "—"],
                ["MM4", "—", "—", "—", "—", ...pred, sum(rows, (r) => r.raw)],
                ["Plano", ...actual.map(() => "—"), future],
              ].map((line) => (
                <tr key={line[0]}>
                  {line.map((v, i) => (
                    <td key={i}>{typeof v === "number" ? n(v, 2) : v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
function exportRows(rows) {
  const data = [
    [
      "Hub",
      "SKU",
      "Comprador",
      "Categoria",
      "Indústria",
      ...Array.from({ length: 8 }, (_, i) => "Demanda S" + (44 + i)),
      "Faltas S51",
      "Saldo",
      "Custo unitário R$",
      "Prazo dias",
      "MM4 S52",
      "Ajuste %",
      "Plano S52",
      "DDE",
      "Excesso un",
      "Proposta",
      "Compra sugerida",
      "Antecipar un",
      "Caixa R$",
      "Diferença R$",
    ],
    ...rows.map((r) => [
      r.hub,
      r.sku,
      r.buyer,
      r.cat,
      r.industry,
      ...r.hist,
      r.miss,
      r.stock,
      r.cost,
      r.lt,
      r.raw,
      r.adj,
      r.forecast,
      n(r.dde, 2),
      r.excess,
      r.offer,
      r.need,
      r.gap,
      r.cash,
      r.delta,
    ]),
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        "\ufeff" +
          data
            .map((line) =>
              line.map((v) => String(v).replace(".", ",")).join(";"),
            )
            .join("\r\n"),
      ],
      { type: "text/csv;charset=utf-8" },
    ),
  );
  a.download = "sop-s52.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function Monitor({ page, filters, setFilters, adjust, setAdjust }) {
  const rows = base
    .filter((r) => Object.entries(filters).every(([k, v]) => !v || r[k] === v))
    .map((r) => plan(r, adjust[r.id]));
  const s = stats(rows),
    home = page === 0,
    dem = page === 1,
    buy = page === 3;
  const risk = rows.filter((r) => r.gap),
    over = rows.filter((r) => r.excess),
    alerts = [...risk, ...over].sort(
      (a, b) => b.gap - a.gap || b.excess * b.cost - a.excess * a.cost,
    );
  const metrics = [
    [
      "Previsão S52",
      n(s.forecast) + " un.",
      pct(100 * (s.forecast / s.total - 1)) + " vs. pedidos S51",
      ChartNoAxesCombined,
      "#demanda",
    ],
    [
      "Fill rate",
      pct(s.fill),
      n(sum(rows, (r) => r.miss)) + " un. não atendidas",
      PackageCheck,
      "#estoques",
    ],
    [
      "Cobertura",
      n(s.dde) + " dias",
      "DDE a custo • saldo final",
      Clock3,
      "#estoques",
    ],
    [
      "Excesso",
      br(s.over),
      over.length + " posições acima de 14 dias",
      Boxes,
      "#estoques",
    ],
  ];
  return (
    <>
      <div className="filters">
        <SlidersHorizontal size={18} />
        {[
          ["hub", "Hub"],
          ["cat", "Categoria"],
          ["buyer", "Comprador"],
          ["industry", "Indústria"],
          ["sku", "Produto"],
        ].map(([key, label]) => (
          <label key={key}>
            {label}
            <select
              value={filters[key] || ""}
              onChange={(e) =>
                setFilters({ ...filters, [key]: e.target.value })
              }
            >
              <option value="">Todos</option>
              {[...new Set(base.map((r) => r[key]))].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
        <button title="Limpar filtros" onClick={() => setFilters({})}>
          <RotateCcw size={16} />
        </button>
      </div>
      {!rows.length ? (
        <section className="panel">
          Nenhuma combinação encontrada.{" "}
          <button onClick={() => setFilters({})}>Limpar filtros</button>
        </section>
      ) : (
        <>
          <Cards
            data={
              dem
                ? [
                    metrics[0],
                    [
                      "Erro WAPE",
                      pct(s.wape),
                      "S51 • erro absoluto ponderado",
                      ChartPie,
                    ],
                    [
                      "Acurácia",
                      pct(100 - s.wape),
                      "100% − WAPE",
                      PackageCheck,
                    ],
                    [
                      "Viés",
                      pct(s.bias),
                      "S51 • negativo indica subprevisão",
                      ChartSpline,
                    ],
                  ]
                : buy
                  ? [
                      [
                        "Proposta",
                        br(s.cash - s.delta),
                        "Pedidos em análise",
                        ShoppingCart,
                      ],
                      [
                        "Compra sugerida",
                        br(s.cash),
                        n(sum(rows, (r) => r.need)) + " unidades",
                        Wallet,
                      ],
                      [
                        "Variação",
                        br(s.delta),
                        "Sugestão menos proposta",
                        ChartSpline,
                      ],
                      [
                        "Antecipação",
                        n(sum(rows, (r) => r.gap)) + " un.",
                        "Dentro da compra sugerida",
                        TriangleAlert,
                      ],
                    ]
                  : home
                    ? metrics
                    : [
                        metrics[1],
                        [
                          "Ruptura",
                          pct(s.rupture),
                          "Posições com falta na S51",
                          TriangleAlert,
                        ],
                        metrics[2],
                        metrics[3],
                      ]
            }
          />
          {(home || dem) && (
            <div className="split">
              <Graph rows={rows} />
              <section className="panel">
                <div className="between">
                  <h2>{home ? "Prioridades da semana" : "Ajuste comercial"}</h2>
                  {home && <b className="badge">{alerts.length}</b>}
                </div>
                {home ? (
                  <>
                    {alerts.map((r) => (
                      <a className="alert" href="#compras" key={r.id}>
                        <span className={r.gap ? "warn" : "cool"}>
                          {r.gap ? <TriangleAlert /> : <Boxes />}
                        </span>
                        <div>
                          <b>
                            {r.sku} · {r.hub}
                          </b>
                          <small>
                            {r.gap
                              ? "Antecipar " + r.gap + " un. antes da falta"
                              : br(r.excess * r.cost) + " acima do teto"}
                          </small>
                        </div>
                        <ChevronRight size={16} />
                      </a>
                    ))}
                    {!alerts.length && (
                      <p>
                        Sem falta projetada até a entrega ou excesso acima do
                        teto.
                      </p>
                    )}
                    <a className="link" href="#compras">
                      Analisar compras <ArrowUpRight size={16} />
                    </a>
                  </>
                ) : (
                  <>
                    <p>
                      Simule campanha, feriado ou sazonalidade na coluna Ajuste.
                      Cada alteração vale apenas para aquele produto e hub nesta
                      sessão.
                    </p>
                    <h3>
                      {n(
                        sum(rows, (r) => r.raw),
                        2,
                      )}{" "}
                      un. na base → {n(s.forecast)} no plano
                    </h3>
                    <p>
                      Compra recalculada em {br(s.cash)}. Impacto de{" "}
                      {br(s.cash - sum(rows, (r) => plan(r).cash))} frente ao
                      cenário sem ajustes.
                    </p>
                    <button onClick={() => setAdjust({})}>
                      Zerar todos os ajustes
                    </button>
                  </>
                )}
              </section>
            </div>
          )}
          <section className="panel">
            <div className="between">
              <h2>
                {
                  [
                    "Plano de ação",
                    "Previsão por produto",
                    "Atendimento e cobertura",
                    "Parecer de compra",
                  ][page]
                }
              </h2>
              <small>{rows.length} posições · SKU × hub</small>
            </div>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Produto / Hub",
                      ...(home
                        ? ["Comprador", "DDE", "Ação", "Compra", "Caixa"]
                        : dem
                          ? [
                              "MM4 S51",
                              "Pedidos S51",
                              "Erro¹",
                              "MM4 S52",
                              "Ajuste %",
                              "Plano S52",
                            ]
                          : buy
                            ? [
                                "Custo/un.",
                                "Prazo",
                                "Saldo",
                                "Proposta",
                                "Sugestão",
                                "Antecipar",
                                "Caixa",
                                "Diferença",
                                "Ação",
                              ]
                            : [
                                "Pedidos",
                                "Entregues",
                                "Fill rate",
                                "Saldo",
                                "DDE",
                                "Excesso",
                                "Causa simulada",
                              ]),
                    ].map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...rows]
                    .sort(
                      (a, b) =>
                        b.gap - a.gap || b.excess - a.excess || b.miss - a.miss,
                    )
                    .map((r) => {
                      const act = (
                        <b className={"pill " + (r.gap ? "warn" : "cool")}>
                          {r.reason}
                        </b>
                      );
                      return (
                        <tr key={r.id}>
                          <td>
                            <b>{r.sku}</b>
                            <small>
                              {r.hub} · {r.industry}
                            </small>
                          </td>
                          {(home
                            ? [
                                r.buyer,
                                n(r.dde) + " d",
                                act,
                                r.need,
                                br(r.cash),
                              ]
                            : dem
                              ? [
                                  mm(r.hist, 7),
                                  r.actual,
                                  r.error,
                                  r.raw,
                                  <select
                                    aria-label={"Ajuste " + r.sku + " " + r.hub}
                                    value={r.adj}
                                    onChange={(e) =>
                                      setAdjust({
                                        ...adjust,
                                        [r.id]: +e.target.value,
                                      })
                                    }
                                  >
                                    {[
                                      -20, -15, -10, -5, 0, 5, 10, 15, 20, 25,
                                      30,
                                    ].map((v) => (
                                      <option key={v} value={v}>
                                        {v}%
                                      </option>
                                    ))}
                                  </select>,
                                  r.forecast,
                                ]
                              : buy
                                ? [
                                    br(r.cost),
                                    r.lt + " d",
                                    r.stock,
                                    r.offer,
                                    r.need,
                                    r.gap,
                                    br(r.cash),
                                    br(r.delta),
                                    act,
                                  ]
                                : [
                                    r.actual,
                                    r.actual - r.miss,
                                    pct(100 * (1 - r.miss / r.actual)),
                                    r.stock,
                                    n(r.dde) + " d",
                                    r.excess + " un.",
                                    r.cause,
                                  ]
                          ).map((v, i) => (
                            <td key={i}>
                              {typeof v === "number" ? n(v, 2) : v}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
            {buy && (
              <p>
                Antecipe a parcela indicada antes de esgotar o saldo. Ela já
                integra a sugestão. Valide lote, validade, capacidade e verba
                com Compras e Finanças antes de liberar.
              </p>
            )}
            {dem && (
              <p>
                ¹ Erro = previsão − pedidos. A MM4 da semana usa as quatro
                anteriores, incluindo pedidos não atendidos. Para S52, aplique o
                ajuste à média de S48–51 e arredonde por SKU e hub para a
                unidade mais próxima.
              </p>
            )}
          </section>
          <details className="panel" open={!home}>
            <summary>Como interpretar os indicadores</summary>
            <p>
              <b>Períodos.</b> S51 (14–20/12/2026) encerrada e S52 (21–27/12)
              planejada. Uma unidade é uma embalagem comercial. A soma mede
              volumes, sem conversão para kg. Não há trânsito nem reservas no
              corte.
            </p>
            <p>
              <b>Previsão.</b> WAPE = soma dos erros absolutos por posição ÷
              pedidos totais. Viés usa erros com sinal. Ambos avaliam a MM4 da
              S51, sem ajustes. A média móvel reage com atraso a mudanças de
              tendência.
            </p>
            <p>
              <b>Serviço.</b> Fill rate = unidades entregues ÷ pedidas. Ruptura
              é a fração de posições SKU × hub com falta por estoque em algum
              momento da semana. Pode haver saldo após reposição.
            </p>
            <p>
              <b>Estoque.</b> DDE = valor do saldo ÷ custo diário previsto
              (plano semanal a custo ÷ 7). Excesso considera apenas o que
              superar 14 dias por posição, sem compensar faltas de outros itens.
            </p>
            <p>
              <b>Revisão semanal.</b> Compra = demanda diária × (prazo + 7 dias
              até a próxima revisão + 2 dias de segurança), arredondada para
              cima, menos saldo, com mínimo zero. Antecipação cobre o déficit
              até a primeira entrega. Repete-se a taxa da S52 no horizonte.
              Caixa representa custo dos produtos, sem frete, impostos
              adicionais ou prazos financeiros.
            </p>
            {ref}
          </details>
        </>
      )}
    </>
  );
}

const defaults = [100, 120, 2, 1, 5];
function Saw() {
  const [v, set] = useState(defaults),
    [p, g, l, b, c] = v,
    { d, min, q, max, pp, order } = saw(v);
  const x = (t) => 50 + (t * 700) / (c * 3),
    y = (z) => 242 - (z / max) * 202;
  return (
    <>
      <section className="panel">
        <div className="between">
          <h2>Mussarela • Pizzaria Forno da Vila</h2>
          <button onClick={() => set(defaults)}>Restaurar exemplo</button>
        </div>
        <p>
          Simule três ciclos de reposição com consumo uniforme, entrega integral
          e prazo fixo. Estoque em kg, tempo em dias corridos.
        </p>
        <div className="fields">
          {[
            "Pizzas por dia",
            "Gramas por pizza",
            "Prazo (dias)",
            "Reserva (dias)",
            "Ciclo (dias)",
          ].map((label, i) => (
            <label key={i}>
              {label} <b>{v[i]}</b>
              <input
                type="range"
                min={[20, 60, 1, 1, 2][i]}
                max={[300, 250, c - 1, 5, 10][i]}
                step={i < 2 ? 10 : 1}
                value={v[i]}
                onChange={(e) => {
                  const a = [...v];
                  a[i] = +e.target.value;
                  a[2] = Math.min(a[2], a[4] - 1);
                  set(a);
                }}
              />
            </label>
          ))}
        </div>
      </section>
      <Cards
        data={[
          ["Consumo diário", kg(d), p + " × " + g + " g ÷ 1.000", ChartPie],
          ["Estoque mínimo", kg(min), "Segurança para " + b + " dia(s)", Boxes],
          [
            "Ponto de pedido",
            kg(pp),
            "Consumo no prazo + reserva",
            ShoppingCart,
          ],
          [
            "Estoque máximo",
            kg(max),
            "Reserva + lote de " + kg(q),
            PackageCheck,
          ],
        ]}
      />
      <section className="panel">
        <h2>Estoque físico de mussarela</h2>
        <div className="scroll">
          <svg className="saw" viewBox="0 0 920 300">
            <rect
              x="50"
              y={y(min)}
              width="700"
              height={242 - y(min)}
              fill="#fff6d6"
            />
            {[
              [max, "Máximo"],
              [pp, "Pedido"],
              [min, "Mínimo"],
              [0, "Zero"],
            ].map(([z, t]) => (
              <g key={t}>
                <path
                  d={"M50 " + y(z) + "H759"}
                  stroke={z === pp ? "#cd9600" : "#7da2f7"}
                  strokeDasharray="5 4"
                />
                <text x="770" y={y(z) + 5}>
                  {t} · {kg(z)}
                </text>
              </g>
            ))}
            {[0, c, 2 * c].map((t) => (
              <g key={t}>
                <path
                  d={"M" + x(t) + " 40 L" + x(t + c) + " " + y(min) + " V40"}
                  stroke="#2053ce"
                  strokeWidth="3.5"
                  fill="none"
                />
                <path
                  d={"M" + x(t + order) + " " + y(pp) + "V242"}
                  stroke="#cd9600"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={x(t + order)}
                  cy={y(pp)}
                  r="6"
                  stroke="#976300"
                  fill="#fad705"
                />
                <circle cx={x(t + c)} cy="40" r="5" fill="#2053ce" />
                <text x={x(t + c)} y="22" textAnchor="middle">
                  +{kg(q)}
                </text>
              </g>
            ))}
            {Array.from(
              new Set([0, order, c, c + order, 2 * c, 2 * c + order, 3 * c]),
            ).map((t) => (
              <text key={t} x={x(t)} y="263" textAnchor="middle">
                {t}
              </text>
            ))}
            <text x="400" y="289" textAnchor="middle">
              Dias desde o primeiro recebimento
            </text>
          </svg>
        </div>
        <div className="note">
          No dia {order}, ao atingir {kg(pp)}, peça {kg(q)}. Durante {l} dia(s)
          serão consumidos {kg(l * d)}. No dia {c}, o estoque chega a {kg(min)}{" "}
          e volta a {kg(max)} com a entrega.
        </div>
        <p>
          Revisão contínua com lote fixo de {c} dias de consumo. O prazo é
          limitado a menos de um ciclo para evitar pedidos simultâneos. O mínimo
          é uma reserva definida em dias, sem garantia estatística de serviço.
          Confira a validade de cada lote e a capacidade de refrigeração antes
          de comprar.
        </p>
        {ref}
      </section>
    </>
  );
}
function App() {
  const route = () =>
    Math.max(
      0,
      pages.findIndex(([id]) => location.hash === "#" + id),
    );
  const [page, go] = useState(route),
    [filters, setFilters] = useState({}),
    [adjust, setAdjust] = useState({});
  useEffect(() => {
    function onChange() {
      go(route());
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  const rows = base
    .filter((r) => Object.entries(filters).every(([k, v]) => !v || r[k] === v))
    .map((r) => plan(r, adjust[r.id]));
  return (
    <>
      <aside>
        <div className="brand">
          <img src={logo} alt="Praso" />
          <b>HUB</b>
        </div>
        <nav>
          {pages.map(([id, label, Icon], i) => (
            <React.Fragment key={id}>
              {[0, 1, 4].includes(i) && (
                <h4>
                  {i === 0
                    ? "Planejamento"
                    : i === 1
                      ? "Monitoramento"
                      : "Ferramentas"}
                </h4>
              )}
              <a href={"#" + id} className={i === page ? "selected" : ""}>
                <Icon size={19} />
                {label}
              </a>
            </React.Fragment>
          ))}
        </nav>
        <div className="author">
          <b>IA</b>
          <div>
            Iago Alencar<small>Projeto de portfólio</small>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <span>
            HUB Supply <ChevronRight size={15} />{" "}
            {page >= 4 ? "Ferramentas" : page ? "Monitoramento" : "Início"}
          </span>
          <b>Dados fictícios</b>
        </header>
        <article>
          <div className="between title">
            <div>
              <div className="kicker">
                {page < 4 ? (
                  <>
                    <CalendarDays size={15} /> S&OP • 21 a 27 dez 2026
                  </>
                ) : (
                  "Planejamento de suprimentos"
                )}
              </div>
              <h1>{page === 0 ? "Abastecimento dos hubs" : pages[page][1]}</h1>
            </div>
            {page < 4 && (
              <button
                className="primary"
                disabled={!rows.length}
                onClick={() => exportRows(rows)}
              >
                <Download size={17} />
                Exportar CSV
              </button>
            )}
          </div>
          {page === 4 ? (
            <Saw />
          ) : page === 5 ? (
            <Suspense fallback={<p>Abrindo biblioteca…</p>}>
              <Library />
            </Suspense>
          ) : (
            <Monitor {...{ page, filters, setFilters, adjust, setAdjust }} />
          )}
          <footer>
            Estudo independente de Iago Alencar para a vaga de Analista de
            Planejamento (Supply). Dados, processos e políticas simulados. Marca
            da <a href="https://praso.com.br/">Praso</a> usada como referência
            visual. Sem vínculo oficial.
          </footer>
        </article>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
