#include <Arduino.h>
#include "AdafruitIO_WiFi.h"
#include "secrets.h"

// ==================================================
// PINOS DO CIRCUITO
// ==================================================

const int LED_PIN = 14;
const int BOTAO_PIN = 27;
const int LDR_PIN = 34;

// ==================================================
// CONEXÃO COM ADAFRUIT IO
// ==================================================

AdafruitIO_WiFi io(IO_USERNAME, IO_KEY, WIFI_SSID, WIFI_PASS);

// FEEDS
AdafruitIO_Feed *feedEstadoLed = io.feed("estadoled");
AdafruitIO_Feed *feedLuminosidade = io.feed("luminosidade");
AdafruitIO_Feed *feedModoAutomatico = io.feed("modoautomatico");
AdafruitIO_Feed *feedLimiteLuz = io.feed("limiteluz");

// ==================================================
// ESTADOS
// ==================================================

bool estadoLed = false;
bool modoAutomatico = false;

int limiteLuz = 50;
int luminosidadeAtual = 0;
int luminosidadeAnterior = -1;
int valorADC = 0;

// ==================================================
// DEBOUNCE DO BOTÃO
// ==================================================

int ultimaLeituraBotao = HIGH;
int estadoBotaoEstavel = HIGH;

unsigned long ultimaMudancaBotao = 0;
const unsigned long TEMPO_DEBOUNCE = 50;

// ==================================================
// CONTROLE DO LDR
// ==================================================

unsigned long ultimoEnvioLdr = 0;
const unsigned long INTERVALO_LDR = 5000;

unsigned long ultimaLeituraLdr = 0;
const unsigned long INTERVALO_LEITURA = 100;

// ==================================================
// CONTROLE AUTOMÁTICO
// ==================================================

bool estadoDesejadoAnterior = false;

unsigned long ultimaMudancaAutomatica = 0;
const unsigned long TEMPO_ESTABILIDADE = 1000;

// ==================================================
// PROTÓTIPOS DAS FUNÇÕES
// ==================================================

void handleEstadoLed(AdafruitIO_Data *data);
void handleModoAutomatico(AdafruitIO_Data *data);
void handleLimiteLuz(AdafruitIO_Data *data);

void atualizarLed();
void publicarEstadoLed();
void verificarBotao();
void controlarAutomatico();
void exibirInformacoes();

int lerLuminosidadePercentual();

// ==================================================
// SETUP
// ==================================================

void setup()
{
    Serial.begin(115200);

    pinMode(LED_PIN, OUTPUT);
    digitalWrite(LED_PIN, LOW);

    pinMode(BOTAO_PIN, INPUT_PULLUP);
    pinMode(LDR_PIN, INPUT);

    // ADC de 12 bits: 0 até 4095
    analogReadResolution(12);

    // Registra as callbacks
    feedEstadoLed->onMessage(handleEstadoLed);
    feedModoAutomatico->onMessage(handleModoAutomatico);
    feedLimiteLuz->onMessage(handleLimiteLuz);

    Serial.println("Conectando ao Adafruit IO...");

    io.connect();

    while (io.status() < AIO_CONNECTED)
    {
        Serial.print(".");
        delay(500);
    }

    Serial.println();
    Serial.println(io.statusText());

    // Primeira leitura do sensor
    luminosidadeAtual = lerLuminosidadePercentual();

    // Recupera os últimos valores dos feeds
    feedLimiteLuz->get();
    feedModoAutomatico->get();
    feedEstadoLed->get();

    Serial.println("Sistema iniciado!");
}

// ==================================================
// LOOP PRINCIPAL
// ==================================================

void loop()
{
    // Mantém a comunicação ativa
    io.run();

    // Verifica o botão físico
    verificarBotao();

    // Atualiza a leitura do LDR a cada 100 ms
    if (millis() - ultimaLeituraLdr >= INTERVALO_LEITURA)
    {
        ultimaLeituraLdr = millis();

        luminosidadeAtual = lerLuminosidadePercentual();
    }

    // Controle automático
    if (modoAutomatico)
    {
        controlarAutomatico();
    }

    // Publica a luminosidade a cada 5 segundos
    if (millis() - ultimoEnvioLdr >= INTERVALO_LDR)
    {
        ultimoEnvioLdr = millis();

        exibirInformacoes();

        // Publica somente quando o valor mudar
        if (luminosidadeAtual != luminosidadeAnterior)
        {
            if (feedLuminosidade->save(luminosidadeAtual))
            {
                luminosidadeAnterior = luminosidadeAtual;
            }
        }
    }
}

// ==================================================
// RECEBE O MODO AUTOMÁTICO
// ==================================================

void handleModoAutomatico(AdafruitIO_Data *data)
{
    String valor = data->toString();

    valor.trim();
    valor.toLowerCase();

    if (valor == "true")
    {
        modoAutomatico = true;

        estadoDesejadoAnterior =
            luminosidadeAtual < limiteLuz;

        ultimaMudancaAutomatica = millis();

        Serial.println("Modo AUTOMATICO ativado.");
    }
    else if (valor == "false")
    {
        modoAutomatico = false;

        Serial.println("Modo MANUAL ativado.");
    }
    else
    {
        Serial.println("Modo recebido invalido.");
    }
}

// ==================================================
// RECEBE O LIMITE DE LUMINOSIDADE
// ==================================================

void handleLimiteLuz(AdafruitIO_Data *data)
{
    String valor = data->toString();

    valor.trim();

    if (valor.length() == 0)
    {
        return;
    }

    char *fim;

    float novoLimite = strtof(valor.c_str(), &fim);

    // Valida o número recebido
    if (
        fim == valor.c_str() ||
        *fim != '\0' ||
        !isfinite(novoLimite) ||
        novoLimite < 0 ||
        novoLimite > 100 ||
        novoLimite != (int)novoLimite
    )
    {
        Serial.println("Limite invalido.");
        return;
    }

    limiteLuz = (int)novoLimite;

    ultimaMudancaAutomatica = millis();

    Serial.print("Novo limite: ");
    Serial.print(limiteLuz);
    Serial.println("%");
}

// ==================================================
// RECEBE COMANDOS DO LED
// ==================================================

void handleEstadoLed(AdafruitIO_Data *data)
{
    String valorRecebido = data->toString();

    valorRecebido.trim();
    valorRecebido.toLowerCase();

    if (
        valorRecebido != "true" &&
        valorRecebido != "false"
    )
    {
        Serial.println("Comando LED invalido.");
        return;
    }

    bool novoEstado = valorRecebido == "true";

    // Bloqueia comandos manuais no modo automático
    if (modoAutomatico)
    {
        if (novoEstado != estadoLed)
        {
            Serial.println(
                "Comando ignorado: modo automatico ativo."
            );
        }

        return;
    }

    estadoLed = novoEstado;

    atualizarLed();

    Serial.print("Comando recebido: ");
    Serial.println(estadoLed ? "LIGAR" : "DESLIGAR");
}

// ==================================================
// CONTROLE AUTOMÁTICO
// ==================================================

void controlarAutomatico()
{
    // Liga abaixo do limite
    // Desliga no limite ou acima

    bool deveLigar = luminosidadeAtual < limiteLuz;

    // Verifica se a condição mudou
    if (deveLigar != estadoDesejadoAnterior)
    {
        estadoDesejadoAnterior = deveLigar;

        ultimaMudancaAutomatica = millis();
    }

    // Aguarda 1 segundo de estabilidade
    if (
        millis() - ultimaMudancaAutomatica
        < TEMPO_ESTABILIDADE
    )
    {
        return;
    }

    // Só altera e publica quando o estado mudar
    if (deveLigar != estadoLed)
    {
        estadoLed = deveLigar;

        atualizarLed();
        publicarEstadoLed();

        Serial.print("LED automatico: ");
        Serial.println(estadoLed ? "LIGADO" : "DESLIGADO");
    }
}

// ==================================================
// ATUALIZA O LED FÍSICO
// ==================================================

void atualizarLed()
{
    digitalWrite(LED_PIN, estadoLed ? HIGH : LOW);
}

// ==================================================
// PUBLICA O ESTADO DO LED
// ==================================================

void publicarEstadoLed()
{
    String valor = estadoLed ? "true" : "false";

    if (feedEstadoLed->save(valor))
    {
        Serial.print("Estado enviado: ");
        Serial.println(valor);
    }
    else
    {
        Serial.println("Falha ao publicar estado do LED.");
    }
}

// ==================================================
// VERIFICA O BOTÃO FÍSICO
// ==================================================

void verificarBotao()
{
    int leituraAtual = digitalRead(BOTAO_PIN);

    if (leituraAtual != ultimaLeituraBotao)
    {
        ultimaMudancaBotao = millis();

        ultimaLeituraBotao = leituraAtual;
    }

    if (millis() - ultimaMudancaBotao >= TEMPO_DEBOUNCE)
    {
        if (leituraAtual != estadoBotaoEstavel)
        {
            estadoBotaoEstavel = leituraAtual;

            if (estadoBotaoEstavel == LOW)
            {
                if (modoAutomatico)
                {
                    Serial.println(
                        "Botao bloqueado: modo automatico ativo."
                    );

                    return;
                }

                estadoLed = !estadoLed;

                atualizarLed();
                publicarEstadoLed();

                Serial.print("Botao fisico: ");
                Serial.println(
                    estadoLed ? "LIGADO" : "DESLIGADO"
                );
            }
        }
    }
}

// ==================================================
// LEITURA DO SENSOR LDR
// ==================================================

int lerLuminosidadePercentual()
{
    long soma = 0;

    // Média de 20 leituras
    for (int i = 0; i < 20; i++)
    {
        soma += analogRead(LDR_PIN);
    }

    valorADC = soma / 20;

    // Converte para porcentagem
    int percentual = map(valorADC, 0, 4095, 0, 100);

    return constrain(percentual, 0, 100);
}

// ==================================================
// INFORMAÇÕES DO MONITOR SERIAL
// ==================================================

void exibirInformacoes()
{
    Serial.print("ADC: ");
    Serial.print(valorADC);

    Serial.print(" | Luminosidade: ");
    Serial.print(luminosidadeAtual);
    Serial.print("%");

    Serial.print(" | Limite: ");
    Serial.print(limiteLuz);
    Serial.print("%");

    Serial.print(" | Modo: ");
    Serial.print(modoAutomatico ? "AUTOMATICO" : "MANUAL");

    Serial.print(" | LED: ");
    Serial.println(estadoLed ? "LIGADO" : "DESLIGADO");
}