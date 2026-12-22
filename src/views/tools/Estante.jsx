import React from "react";
// Biblioteca de processos — a mesma estante 3D de livros da Biblioteca do Hub (portada da estante "complete-shelf",
// mintdotgg/mint-playground, MIT). Ao abrir um livro, um pop-up mostra primeiro o fluxograma BPMN e depois como funciona.
import { useEffect, useMemo, useRef, useState } from "react";
import "./estante/estante.css";
import { MotorEstante } from "./estante/motor.js";
import { LIVROS, MARCA, SELO, TOTAL_ETAPAS } from "./estante/livros.js";
import { PROCESSOS } from "../../lib/processos.js";
import Bpmn from "../../components/Bpmn.jsx";

function Seta({ direcao }) {
  return (
    <span aria-hidden="true" className={`arrow-icon arrow-icon--${direcao}`}>
      <span />
    </span>
  );
}

/** Cores do cenário lidas do tema atual. */
function coresDoTema(el) {
  const s = getComputedStyle(el);
  const t = (nome, padrao) => s.getPropertyValue(nome).trim() || padrao;
  return {
    fundo: t("--page", "#f9f6eb"),
    parede: t("--surface-2", "#fcf9f3"),
    chao: t("--surface-3", "#f8f3e5"),
    prateleira: "#2053ce",
    prateleiraBorda: "#09276c",
  };
}

const doisDigitos = (n) => String(n).padStart(2, "0");

/** Pop-up do processo: 1 = fluxograma BPMN, 2 = como funciona. */
export default function Estante({ onAbrir, inicial, fallback }) {
  const canvasRef = useRef(null);
  const motorRef = useRef(null);
  const [ativo, setAtivo] = useState(inicial || 0);
  const [selecionado, setSelecionado] = useState(null);
  const [modo, setModo] = useState("browse");
  const [pronto, setPronto] = useState(false);
  const livroAtivo = LIVROS[ativo];
  const livroSelecionado = useMemo(
    () => (selecionado === null ? null : LIVROS[selecionado]),
    [selecionado],
  );
  const focado = modo !== "browse";

  useEffect(() => {
    let cancelado = false;
    let motor = null;
    async function iniciar() {
      if (document.fonts?.ready) await document.fonts.ready;
      if (cancelado || !canvasRef.current) return;
      motor = new MotorEstante(
        canvasRef.current,
        LIVROS,
        {
          onActiveIndex: setAtivo,
          onMode: (proximo, indice) => {
            setModo(proximo);
            setSelecionado(indice);
            if (proximo === "inspect" && indice !== null) onAbrir(indice); // livro aberto: mostra o processo (onAbrir = setState, estável)
          },
          onError:()=>{if(!cancelado)fallback(false)},onReady: () => {
            setPronto(true);
            if (inicial) motorRef.current?.browseTo(inicial); // só depois de os livros existirem
          },
        },
        coresDoTema(canvasRef.current),
      );
      motorRef.current = motor;
    }
    void iniciar().catch(()=>{if(!cancelado)fallback(false)});
    return () => {
      cancelado = true;
      motor?.dispose();
      motorRef.current = null;
    };
  }, [inicial, onAbrir]);

  return (
    <div
      className={`mt-shelf ${pronto ? "is-ready" : ""} ${focado ? "is-focused" : "is-browsing"}`}
    >
      <canvas
        ref={canvasRef}
        className="shelf-canvas"
        role="application"
        tabIndex={0}
        aria-label={`Estante com ${LIVROS.length} processos. Arraste ou use as setas do teclado para percorrer. Enter abre o processo.`}
      />

      <header className="shelf-header">
        <div className="wordmark" aria-label={`${MARCA}, ${SELO}`}>
          <span>{MARCA}</span>
          <span className="wordmark__divider" />
          <span>{SELO}</span>
        </div>
        <div className="edition-mark">
          <span>{doisDigitos(LIVROS.length)} PROCESSOS</span>
          <span>{TOTAL_ETAPAS} ETAPAS</span>
        </div>
      </header>

      <section className="browse-caption" aria-hidden={focado}>
        <p className="eyebrow">
          <span>{doisDigitos(ativo + 1)}</span>
          <span className="eyebrow__line" />
          <span>{doisDigitos(LIVROS.length)}</span>
        </p>
        <h2>{livroAtivo.shortTitle}</h2>
        <p className="browse-caption__author">{livroAtivo.author}</p>
        <button
          type="button"
          className="inspect-button"
          disabled={focado}
          onClick={() => onAbrir(ativo)}
          aria-label={`Abrir ${livroAtivo.title}`}
        >
          <span>Abrir o livro</span>
          <span aria-hidden="true">↗</span>
        </button>
      </section>

      <button
        type="button"
        className="shelf-arrow shelf-arrow--left"
        aria-label="Processo anterior"
        disabled={focado || ativo === 0}
        onClick={() => motorRef.current?.browseBy(-1)}
      >
        <Seta direcao="left" />
      </button>
      <button
        type="button"
        className="shelf-arrow shelf-arrow--right"
        aria-label="Próximo processo"
        disabled={focado || ativo === LIVROS.length - 1}
        onClick={() => motorRef.current?.browseBy(1)}
      >
        <Seta direcao="right" />
      </button>

      <nav className="shelf-index" aria-label="Posição na estante">
        <div
          className="shelf-index__ticks"
          style={{ gridTemplateColumns: `repeat(${LIVROS.length}, 1fr)` }}
        >
          {LIVROS.map((livro, i) => (
            <button
              key={livro.id}
              type="button"
              className={i === ativo ? "is-active" : ""}
              aria-label={`Ir para ${livro.title}`}
              aria-current={i === ativo ? "true" : undefined}
              disabled={focado}
              onClick={() => motorRef.current?.browseTo(i)}
            >
              <span />
            </button>
          ))}
        </div>
        <div className="input-hint" aria-hidden="true">
          <span>ARRASTE</span>
          <i />
          <span>ROLE</span>
          <i />
          <span>SETAS</span>
        </div>
      </nav>

      <aside
        className="book-details"
        aria-hidden={!focado}
        aria-label={
          livroSelecionado
            ? `Processo ${livroSelecionado.title}`
            : "Detalhe do processo"
        }
      >
        {livroSelecionado ? (
          <div className="book-details__inner">
            <button
              type="button"
              className="back-button"
              onClick={() => motorRef.current?.returnToShelf()}
            >
              <Seta direcao="left" />
              <span>Voltar para a estante</span>
            </button>
            <div className="book-details__position">
              <span>{doisDigitos(selecionado + 1)}</span>
              <span>{doisDigitos(LIVROS.length)}</span>
            </div>
            <div className="book-details__copy">
              <p className="eyebrow">{SELO}</p>
              <h3>{livroSelecionado.title}</h3>
              <p className="book-details__author">{livroSelecionado.author}</p>
              <p className="book-details__description">
                {livroSelecionado.description}
              </p>
              <ul className="book-details__tabelas">
                {PROCESSOS[selecionado].etapas.map(([t, quem]) => (
                  <li key={t}>
                    <button type="button" onClick={() => onAbrir(selecionado)}>
                      {t}
                      <small>{quem}</small>
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="official-link"
                onClick={() => onAbrir(selecionado)}
              >
                <span>Ver fluxograma BPMN e etapas</span>
                <span aria-hidden="true">↗</span>
              </button>
            </div>
            <div className="focus-controls">
              <span>Arraste para girar</span>
              <span>Role para aproximar</span>
              <button
                type="button"
                onClick={() => motorRef.current?.resetFocusView()}
              >
                Recentralizar
              </button>
            </div>
          </div>
        ) : null}
      </aside>

      <div className="loading-screen" aria-hidden={pronto}>
        <div className="loading-screen__mark">
          <span />
          <span />
          <span />
        </div>
        <p>Montando {LIVROS.length} livros</p>
      </div>
    </div>
  );
}

