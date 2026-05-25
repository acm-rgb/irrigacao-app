document.addEventListener('DOMContentLoaded', () => {
  // 🔐 Sanitização básica de inputs numéricos
  const safeFloat = (val, min, max, fallback = null) => {
    const num = parseFloat(val);
    if (isNaN(num) || num < min || num > max) return fallback;
    return num;
  };

  const form = document.getElementById('form-irrigacao');
  const resultadoSection = document.getElementById('resultado');
  const msgResultado = document.getElementById('msg-resultado');
  const listaHistorico = document.getElementById('lista-historico');
  const btnLimpar = document.getElementById('limpar-historico');

  renderizarHistorico();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msgResultado.textContent = '⏳ Buscando dados climáticos...';
    resultadoSection.classList.remove('hidden');
    msgResultado.style.color = '#666';

    try {
      // 1️⃣ Coleta e valida dados
      const dados = {
        lat: safeFloat(document.getElementById('lat').value, -90, 90),
        lon: safeFloat(document.getElementById('lon').value, -180, 180),
        kc: safeFloat(document.getElementById('kc').value, 0.1, 2.0),
        area: safeFloat(document.getElementById('area').value, 1, 100000),
        solo: safeFloat(document.getElementById('solo').value, 10, 300),
      };

      if (Object.values(dados).includes(null)) {
        throw new Error('Verifique os valores preenchidos.');
      }

      // 2️⃣ Busca clima na Open-Meteo (sem chave, HTTPS)
      const clima = await buscarClimaOpenMeteo(dados.lat, dados.lon);
      
      // 3️⃣ Cálculo aprimorado
      const resultado = calcularIrrigacao({ ...dados, ...clima });

      // 4️⃣ Exibe resultado
      exibirResultado(resultado, dados.area);
      
      // 5️⃣ Salva histórico (apenas dados técnicos, sem coordenadas exatas)
      salvarNoHistorico({
        data: new Date().toLocaleString('pt-BR'),
        kc: dados.kc,
        area: dados.area,
        solo: dados.solo,
        temperatura: clima.temperatura,
        precipitacao: clima.precipitacao,
        umidade: clima.umidade,
        precisaIrrigar: resultado.precisa,
        volumeLitros: resultado.volume
      });

      form.reset();

    } catch (erro) {
      console.error('Erro no cálculo:', erro);
      msgResultado.textContent = `⚠️ ${erro.message || 'Erro ao processar dados.'}`;
      msgResultado.style.color = 'var(--erro)';
    }
  });

  // 🌤️ Função: Busca clima na Open-Meteo
  async function buscarClimaOpenMeteo(lat, lon) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,rain&daily=temperature_2m_max,temperature_2m_min&timezone=auto`;
    
    const res = await fetch(url, { 
      headers: { 'Accept': 'application/json' } 
    });
    
    if (!res.ok) throw new Error('Não foi possível obter dados climáticos.');
    
    const data = await res.json();
    return {
      temperatura: data.current.temperature_2m,
      umidade: data.current.relative_humidity_2m,
      precipitacao: data.current.rain || 0,
      tmax: data.daily.temperature_2m_max[0],
      tmin: data.daily.temperature_2m_min[0]
    };
  }

  // 🧮 Função: Cálculo com fórmula aprimorada
  function calcularIrrigacao(d) {
    // ET0 por Hargreaves-Samani simplificado
    const ra = calcularRadiacaoExtraterrestre(d.lat, new Date());
    const et0 = 0.0023 * (d.temperatura + 17.8) * Math.sqrt(Math.max(0, d.tmax - d.tmin)) * ra;
    
    const necessidadeMm = et0 * d.kc;
    
    // Precipitação efetiva ajustada por umidade
    const fatorUmidade = 1 - (d.umidade / 100) * 0.3;
    const precipEfetiva = d.precipitacao * fatorUmidade;
    
    // Déficit considerando capacidade do solo
    const deficitBruto = Math.max(0, necessidadeMm - precipEfetiva);
    const aguaDisponivel = Math.min(d.solo, precipEfetiva); // simplificação
    const deficitReal = Math.max(0, deficitBruto - (d.solo - aguaDisponivel));
    
    const precisa = deficitReal > 0.5;
    const volume = Math.round(deficitReal * d.area); // 1mm = 1L/m²

    return {
      precisa,
      volume,
      et0: et0.toFixed(2),
      deficit: deficitReal.toFixed(2),
      mensagem: precisa 
        ? `✅ Irrigar: ~${volume}L para ${d.area}m² (déficit: ${deficitReal.toFixed(1)}mm)`
        : `🌧️ Solo com água suficiente. Não irrigar.`
    };
  }

  // 🌍 Radiação extraterrestre aproximada (por latitude e dia do ano)
  function calcularRadiacaoExtraterrestre(lat, data) {
    const diaAno = Math.floor((data - new Date(data.getFullYear(), 0, 0)) / 86400000);
    const dr = 1 + 0.033 * Math.cos((2 * Math.PI / 365) * diaAno);
    const phi = lat * Math.PI / 180;
    const decl = 0.409 * Math.sin((2 * Math.PI / 365) * diaAno - 1.39);
    // Simplificação: valor médio diário em MJ/m²/dia
    return 35 * dr * (1 + 0.1 * Math.abs(Math.sin(phi + decl))); 
  }

  // 🖥️ Funções de UI (mantidas + pequenas melhorias)
  function exibirResultado(res, area) {
    msgResultado.innerHTML = `${res.mensagem}<br><small style="color:#666">ET0: ${res.et0} mm/dia | Déficit: ${res.deficit} mm</small>`;
    msgResultado.style.color = res.precisa ? 'var(--verde)' : 'var(--info)';
  }

  btnLimpar.addEventListener('click', () => {
    if (confirm('Apagar histórico local?')) {
      localStorage.removeItem('historicoIrrigacao');
      renderizarHistorico();
    }
  });

  function salvarNoHistorico(registro) {
    const historico = JSON.parse(localStorage.getItem('historicoIrrigacao') || '[]');
    historico.unshift(registro);
    if (historico.length > 50) historico.pop();
    localStorage.setItem('historicoIrrigacao', JSON.stringify(historico));
    renderizarHistorico();
  }

  function renderizarHistorico() {
    const historico = JSON.parse(localStorage.getItem('historicoIrrigacao') || '[]');
    listaHistorico.innerHTML = historico.length === 0 
      ? '<li style="color:#888">Nenhum cálculo registrado.</li>'
      : historico.map(r => 
          `<li>${r.data} | ${r.temperatura}°C | ${r.precipitacao}mm | U:${r.umidade}% | Solo:${r.solo}mm | Kc:${r.kc} → ${r.precisaIrrigar ? `Irrigar (${r.volumeLitros}L)` : 'OK'}</li>`
        ).join('');
  }

  function mostrarErro(msg) {
    msgResultado.textContent = `⚠️ ${msg}`;
    msgResultado.style.color = 'var(--erro)';
    resultadoSection.classList.remove('hidden');
  }
});