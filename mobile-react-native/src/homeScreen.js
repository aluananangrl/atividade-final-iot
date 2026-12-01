import React, { useEffect, useRef, useState } from "react";

import {
  View,
  Text,
  Button,
  Switch,
  TextInput,
  StyleSheet,
  ScrollView,
} from "react-native";

import api from "./axiox/axios";

const HomeScreen = () => {
  const [stateLED, setStateLED] = useState(null);
  const [luminosidade, setLuminosidade] = useState(null);
  const [modoAutomatico, setModoAutomatico] = useState(null);
  const [limiteLuz, setLimiteLuz] = useState("40");

  const [mensagem, setMensagem] = useState("Sincronizando...");
  const [enviando, setEnviando] = useState(false);

  const ocupado = useRef(false);
  const editandoLimite = useRef(false);

  // CONSULTA OS FEEDS
  async function atualizarDados() {
    if (ocupado.current) return;

    ocupado.current = true;

    try {
      const [led, ldr, modo, limite] = await Promise.allSettled([
        api.getLED(),
        api.getLuminosidade(),
        api.getModoAutomatico(),
        api.getLimiteLuz(),
      ]);

      if (led.status === "fulfilled") {
        const valor = String(led.value.data.value)
          .trim()
          .toLowerCase();

        if (valor === "true" || valor === "false") {
          setStateLED(valor === "true");
        }
      }

      if (ldr.status === "fulfilled") {
        const valor = Number(ldr.value.data.value);

        if (Number.isFinite(valor) && valor >= 0 && valor <= 100) {
          setLuminosidade(valor);
        }
      }

      if (modo.status === "fulfilled") {
        const valor = String(modo.value.data.value)
          .trim()
          .toLowerCase();

        setModoAutomatico(
          valor === "true" ? true :
          valor === "false" ? false : null
        );
      } else {
        setModoAutomatico(null);
      }

      if (limite.status === "fulfilled" && !editandoLimite.current) {
        setLimiteLuz(String(limite.value.data.value));
      }

      const sincronizado = [led, ldr, modo, limite].every(
        (resultado) => resultado.status === "fulfilled"
      );

      setMensagem(
        sincronizado
          ? "Dados sincronizados"
          : "Falha ao consultar alguns feeds."
      );

    } catch (error) {
      console.log(error.message);
      setMensagem("Erro ao consultar os feeds.");
    } finally {
      ocupado.current = false;
    }
  }

  // ATUALIZAÇÃO AUTOMÁTICA
  useEffect(() => {
    atualizarDados();

    const intervalo = setInterval(atualizarDados, 3000);

    return () => clearInterval(intervalo);
  }, []);

  // LIGAR OU DESLIGAR LED
  async function ledToggle() {
    if (
      ocupado.current ||
      modoAutomatico !== false ||
      stateLED === null
    ) return;

    ocupado.current = true;
    setEnviando(true);

    const novoEstado = !stateLED;

    try {
      await api.toggleLED(novoEstado);

      setStateLED(novoEstado);
      setMensagem("Comando enviado.");
    } catch (error) {
      setMensagem("Erro ao controlar LED.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  // ALTERAR MODO AUTOMÁTICO
  async function alterarModo(novoModo) {
    if (ocupado.current) return;

    ocupado.current = true;
    setEnviando(true);

    try {
      await api.setModoAutomatico(novoModo);

      setModoAutomatico(novoModo);

      setMensagem(
        novoModo
          ? "Modo automático ativado."
          : "Modo manual ativado."
      );
    } catch (error) {
      setMensagem("Erro ao alterar modo.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  // SALVAR LIMITE
  async function salvarLimite() {
    if (ocupado.current) return;

    const valor = Number(limiteLuz);

    if (
      limiteLuz.trim() === "" ||
      !Number.isInteger(valor) ||
      valor < 0 ||
      valor > 100
    ) {
      setMensagem("Digite um número inteiro de 0 a 100.");
      return;
    }

    ocupado.current = true;
    setEnviando(true);

    try {
      await api.setLimiteLuz(valor);

      editandoLimite.current = false;

      setMensagem("Limite atualizado.");
    } catch (error) {
      setMensagem("Erro ao atualizar limite.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>

      <Text style={styles.titulo}>
        Controle de iluminação IoT
      </Text>

      <Text style={styles.texto}>
        LED: {
          stateLED === null
            ? "Aguardando leitura"
            : stateLED
              ? "Ligado"
              : "Desligado"
        }
      </Text>

      <Text style={styles.texto}>
        Luminosidade: {
          luminosidade === null
            ? "Aguardando leitura"
            : `${luminosidade}%`
        }
      </Text>

      <View style={styles.linha}>
        <Text style={styles.texto}>
          Modo automático
        </Text>

        <Switch
          value={modoAutomatico === true}
          onValueChange={alterarModo}
          disabled={enviando || modoAutomatico === null}
        />
      </View>

      <Text style={styles.texto}>
        Limite de luminosidade (0 a 100)
      </Text>

      <TextInput
        style={styles.input}
        value={limiteLuz}
        keyboardType="number-pad"
        maxLength={3}
        onChangeText={(texto) => {
          editandoLimite.current = true;
          setLimiteLuz(texto);
        }}
      />

      <Button
        title="Salvar limite"
        onPress={salvarLimite}
        disabled={enviando}
        color="#164E82"
      />

      <Button
        title={stateLED ? "Desligar LED" : "Ligar LED"}
        onPress={ledToggle}
        disabled={
          enviando ||
          modoAutomatico !== false ||
          stateLED === null
        }
        color="#164E82"
      />

      {modoAutomatico === true && (
        <Text style={styles.aviso}>
          Controle manual bloqueado pelo modo automático.
        </Text>
      )}

      <Text style={styles.mensagem}>
        {mensagem}
      </Text>

    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
    gap: 16,
    backgroundColor: "#F4F6F9",
  },

  titulo: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#172B40",
  },

  texto: {
    fontSize: 18,
    color: "#172B40",
  },

  linha: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  input: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    padding: 12,
    fontSize: 18,
    backgroundColor: "#FFFFFF",
    color: "#172B40",
  },

  aviso: {
    color: "#B45309",
    fontSize: 15,
  },

  mensagem: {
    fontSize: 16,
    color: "#334155",
  },
});

export default HomeScreen;