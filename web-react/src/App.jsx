import { useEffect, useRef, useState } from "react";
import api from "./api/adafruitApi";
import "./App.css";

function App() {
  // ESTADOS
  const [estadoLed, setEstadoLed] = useState(null);
  const [luminosidade, setLuminosidade] = useState(null);

  const [modoAutomatico, setModoAutomatico] = useState(null);
  const [limiteLuz, setLimiteLuz] = useState(null);
  const [limiteDigitado, setLimiteDigitado] = useState("40");

  const [mensagem, setMensagem] = useState("Sincronizando...");
  const [enviando, setEnviando] = useState(false);

  const ocupado = useRef(false);
  const editandoLimite = useRef(false);

  // CONSULTAR OS QUATRO FEEDS
  async function atualizarDados() {
    if (ocupado.current) return;

    ocupado.current = true;

    try {
      const [led, ldr, modo, limite] =
        await Promise.allSettled([
          api.getLED(),
          api.getLuminosidade(),
          api.getModoAutomatico(),
          api.getLimiteLuz(),
        ]);

      // ESTADO DO LED
      if (led.status === "fulfilled") {
        const valor = String(led.value.data.value)
          .trim()
          .toLowerCase();

        if (valor === "true" || valor === "false") {
          setEstadoLed(valor === "true");
        } else {
          setEstadoLed(null);
        }
      } else {
        setEstadoLed(null);
      }

      // LUMINOSIDADE
      if (ldr.status === "fulfilled") {
        const valor = Number(ldr.value.data.value);

        if (
          Number.isFinite(valor) &&
          valor >= 0 &&
          valor <= 100
        ) {
          setLuminosidade(valor);
        } else {
          setLuminosidade(null);
        }
      } else {
        setLuminosidade(null);
      }

      // MODO AUTOMÁTICO
      if (modo.status === "fulfilled") {
        const valor = String(modo.value.data.value)
          .trim()
          .toLowerCase();

        if (valor === "true" || valor === "false") {
          setModoAutomatico(valor === "true");
        } else {
          setModoAutomatico(null);
        }
      } else {
        setModoAutomatico(null);
      }

      // LIMITE DE LUMINOSIDADE
      if (limite.status === "fulfilled") {
        const valor = Number(limite.value.data.value);

        if (
          Number.isInteger(valor) &&
          valor >= 0 &&
          valor <= 100
        ) {
          setLimiteLuz(valor);

          // Não sobrescreve o valor enquanto o usuário digita
          if (!editandoLimite.current) {
            setLimiteDigitado(String(valor));
          }
        } else {
          setLimiteLuz(null);
        }
      } else {
        setLimiteLuz(null);
      }

      const sincronizado = [
        led,
        ldr,
        modo,
        limite,
      ].every(
        (resultado) => resultado.status === "fulfilled"
      );

      setMensagem(
        sincronizado
          ? "Dados sincronizados"
          : "Não foi possível consultar alguns feeds."
      );

    } catch (error) {
      console.error(error.message);
      setMensagem("Erro ao consultar os feeds.");
    } finally {
      ocupado.current = false;
    }
  }

  // CONSULTA A CADA 3 SEGUNDOS
  useEffect(() => {
    atualizarDados();

    const intervalo = setInterval(
      atualizarDados,
      3000
    );

    return () => clearInterval(intervalo);
  }, []);

  // CONTROLE MANUAL DO LED
  async function alternarLed() {
    if (
      ocupado.current ||
      estadoLed === null ||
      modoAutomatico !== false
    ) {
      return;
    }

    ocupado.current = true;
    setEnviando(true);

    const novoEstado = !estadoLed;

    try {
      await api.toggleLED(novoEstado);

      setEstadoLed(novoEstado);
      setMensagem("Comando enviado");

    } catch (error) {
      console.error(error.message);
      setMensagem("Não foi possível enviar o comando.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  // ALTERAR MODO AUTOMÁTICO
  async function alterarModo() {
    if (
      ocupado.current ||
      modoAutomatico === null
    ) {
      return;
    }

    ocupado.current = true;
    setEnviando(true);

    const novoModo = !modoAutomatico;

    try {
      await api.setModoAutomatico(novoModo);

      setModoAutomatico(novoModo);

      setMensagem(
        novoModo
          ? "Modo automático ativado."
          : "Modo manual ativado."
      );

    } catch (error) {
      console.error(error.message);
      setMensagem("Não foi possível alterar o modo.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  // SALVAR LIMITE DE LUMINOSIDADE
  async function salvarLimite(event) {
    event.preventDefault();

    if (ocupado.current) return;

    const valor = Number(limiteDigitado);

    if (
      limiteDigitado.trim() === "" ||
      !Number.isInteger(valor) ||
      valor < 0 ||
      valor > 100
    ) {
      setMensagem(
        "Digite um número inteiro entre 0 e 100."
      );

      return;
    }

    ocupado.current = true;
    setEnviando(true);

    try {
      await api.setLimiteLuz(valor);

      setLimiteLuz(valor);
      editandoLimite.current = false;

      setMensagem("Limite atualizado.");

    } catch (error) {
      console.error(error.message);
      setMensagem("Não foi possível atualizar o limite.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  return (
    <>
      {/* ATALHO DE ACESSIBILIDADE */}
      <a className="atalho" href="#conteudo">
        Ir para o conteúdo principal
      </a>

      {/* CABEÇALHO */}
      <header className="topo">
        <h1>Controle de iluminação IoT</h1>

        <p>
          Controle do LED e monitoramento da luminosidade.
        </p>
      </header>

      <main
        id="conteudo"
        className="conteudo"
        tabIndex={-1}
      >
        {/* CONTROLE DO LED */}
        <section
          className="card"
          aria-labelledby="secao-led"
        >
          <h2 id="secao-led">
            Controle do LED
          </h2>

          <p role="status" aria-live="polite">
            Estado atual:{" "}

            <strong>
              {estadoLed === null
                ? "Aguardando leitura"
                : estadoLed
                  ? "Ligado"
                  : "Desligado"}
            </strong>
          </p>

          <button
            type="button"
            onClick={alternarLed}
            aria-pressed={estadoLed === true}
            aria-describedby="aviso-led"
            disabled={
              enviando ||
              estadoLed === null ||
              modoAutomatico !== false
            }
            className="botao-principal"
          >
            Alternar LED
          </button>

          <p
            id="aviso-led"
            className={
              modoAutomatico === true ? "aviso" : ""
            }
          >
            {modoAutomatico === true
              ? "Controle manual bloqueado pelo modo automático."
              : modoAutomatico === null ||
                estadoLed === null
                ? "Aguardando sincronização."
                : estadoLed
                  ? "Pressione para desligar."
                  : "Pressione para ligar."}
          </p>
        </section>

        {/* LUMINOSIDADE */}
        <section
          className="card"
          aria-labelledby="secao-ldr"
        >
          <h2 id="secao-ldr">
            Luminosidade
          </h2>

          <p>
            Valor atual:{" "}

            <strong>
              {luminosidade === null
                ? "Aguardando leitura"
                : `${luminosidade}%`}
            </strong>
          </p>

          {luminosidade !== null && (
            <progress
              className="barra-luminosidade"
              value={luminosidade}
              max={100}
              aria-label="Luminosidade do ambiente"
            />
          )}

          <p>
            Ambiente:{" "}

            <strong>
              {luminosidade === null
                ? "Não identificado"
                : luminosidade < 30
                  ? "Escuro"
                  : "Claro"}
            </strong>
          </p>
        </section>

        {/* DESAFIO: MODO AUTOMÁTICO */}
        <section
          className="card"
          aria-labelledby="secao-automatico"
        >
          <h2 id="secao-automatico">
            Modo automático
          </h2>

          <p role="status" aria-live="polite">
            Modo atual:{" "}

            <strong>
              {modoAutomatico === null
                ? "Aguardando leitura"
                : modoAutomatico
                  ? "Automático"
                  : "Manual"}
            </strong>
          </p>

          <button
            type="button"
            className="botao-principal"
            onClick={alterarModo}
            aria-pressed={modoAutomatico === true}
            disabled={
              enviando ||
              modoAutomatico === null
            }
          >
            Modo automático
          </button>

          <p>
            {modoAutomatico === true
              ? "Pressione para retornar ao modo manual."
              : "Pressione para ativar o modo automático."}
          </p>

          <hr />

          {/* CONFIGURAÇÃO DO LIMITE */}
          <form
            className="form-limite"
            onSubmit={salvarLimite}
          >
            <label htmlFor="limite-luz">
              Limite de luminosidade (0 a 100)
            </label>

            <input
              id="limite-luz"
              className="campo-limite"
              type="number"
              min="0"
              max="100"
              step="1"
              required
              value={limiteDigitado}
              aria-describedby="ajuda-limite"
              onChange={(event) => {
                editandoLimite.current = true;

                setLimiteDigitado(
                  event.target.value
                );
              }}
            />

            <button
              type="submit"
              className="botao-principal"
              disabled={enviando}
            >
              Salvar limite
            </button>
          </form>

          <p>
            Limite configurado:{" "}

            <strong>
              {limiteLuz === null
                ? "Aguardando leitura"
                : `${limiteLuz}%`}
            </strong>
          </p>

          <p id="ajuda-limite">
            No modo automático, o LED acende quando
            a luminosidade fica abaixo do limite
            configurado e apaga quando atinge ou
            ultrapassa esse limite.
          </p>
        </section>

        {/* MENSAGENS DO SISTEMA */}
        <p
          className="mensagem"
          role="status"
          aria-live="polite"
        >
          {mensagem}
        </p>
      </main>
    </>
  );
}

export default App;