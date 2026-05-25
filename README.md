# 💧 Calculadora de Irrigação Agrícola
[![Release](https://img.shields.io/github/v/release/acm-rgb/irrigacao-app)](https://github.com/acm-rgb/irrigacao-app/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![GitHub Pages](https://img.shields.io/badge/demo-online-brightgreen)](https://acm-rgb.github.io/irrigacao-app/)

Aplicação web que calcula a necessidade de irrigação usando dados climáticos em tempo real e parâmetros agronômicos personalizados.

## 🌱 Funcionalidades

- ✅ Cálculo baseado na fórmula **Hargreaves-Samani** (FAO)
- ✅ Integração com **Open-Meteo API** para clima em tempo real
- ✅ Parâmetros personalizáveis: Kc da cultura, capacidade do solo, área
- ✅ Histórico local (sem envio de dados a servidores)
- ✅ Interface responsiva e acessível

## 🔐 Segurança e Privacidade

Este projeto foi desenvolvido com foco em privacidade:

- 🚫 **Nenhuma chave de API** armazenada (Open-Meteo é pública)
- 🚫 **Coordenadas geográficas** não são salvas — usadas apenas para consulta climática
- 🚫 **Dados do histórico** ficam apenas no navegador do usuário (`localStorage`)
- 🚫 **Nenhum dado pessoal** é coletado ou transmitido

Veja [SECURITY.md](SECURITY.md) para detalhes.

## 🚀 Como Usar

### Online
Acesse a [demo no GitHub Pages](https://acm-rgb.github.io/irrigacao-app/)

### Local
```bash
git clone https://github.com/acm-rgb/irrigacao-app.git
cd irrigacao-app
# Abra index.html no navegador ou use Live Server (VS Code)